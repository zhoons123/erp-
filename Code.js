/**
 * 유기동물 보호 현황 미니 ERP — Apps Script 백엔드
 *
 * 시트 구성
 *  - 시트1          : 처음 붙여넣은 통계표 (건드리지 않음)
 *  - 원본           : 시트1을 정리한 기준 데이터 (2025 통계, 자치구 × 동물 × 처리결과)
 *  - 기록           : 새로 들어온 동물 기록 (화면에서 추가·수정·삭제)
 *  - 현황           : 원본 + 기록을 합친 현재 총계 (자동 계산, 시트에서 보기용)
 *
 * 현재 총계 = 원본(2025 통계) + 기록에 쌓인 수량
 * 동물 종류는 원본 시트의 '동물' 열에서 자동으로 읽는다 → 원본에 행을 추가하면 새 동물이 생긴다.
 */

const SHEET_SOURCE = '시트1';
const SHEET_BASE = '원본';
const SHEET_LOG = '기록';
const SHEET_STATUS = '현황';

const RAW_ANIMALS = ['개', '고양이', '기타']; // 시트1 통계표에 있는 동물 (파싱용)
const OUTCOMES = [
  { key: 'returned', label: '인도(주인)' },
  { key: 'adopted', label: '입양 기증' },
  { key: 'died', label: '폐사안락사' },
  { key: 'held', label: '계류 방사' },
];
const OUTCOME_LABELS = OUTCOMES.map(o => o.label);

const BASE_HEADER = ['자치구', '동물'].concat(OUTCOME_LABELS);
const LOG_HEADER = ['ID', '등록일시', '자치구', '동물', '처리결과', '수량', '메모'];

/* ───────────────────────── 1. 최초 1회 실행 ───────────────────────── */

/**
 * 편집기에서 직접 한 번 실행: 시트1 → 원본 정리, 기록·현황 시트 생성.
 * 원본에 이미 데이터가 있으면 덮어쓰지 않는다 (직접 추가한 동물 보호).
 */
function setup() {
  const ss = SpreadsheetApp.getActive();
  const base = getOrCreate_(ss, SHEET_BASE);
  if (base.getLastRow() < 2) resetBaseFromRaw();

  const log = getOrCreate_(ss, SHEET_LOG);
  if (log.getLastRow() === 0) {
    log.getRange(1, 1, 1, LOG_HEADER.length).setValues([LOG_HEADER]).setFontWeight('bold');
    log.setFrozenRows(1);
  }

  refreshStatusSheet();
}

/** 원본 시트를 시트1 통계로 다시 만든다 (직접 추가한 동물 행은 지워짐 — 필요할 때만 실행) */
function resetBaseFromRaw() {
  const ss = SpreadsheetApp.getActive();
  const rows = parseRaw(ss.getSheetByName(SHEET_SOURCE).getDataRange().getDisplayValues());
  const base = getOrCreate_(ss, SHEET_BASE);
  base.clear();
  base.getRange(1, 1, 1, BASE_HEADER.length).setValues([BASE_HEADER]).setFontWeight('bold');
  base.getRange(2, 1, rows.length, BASE_HEADER.length).setValues(rows);
  base.setFrozenRows(1);
}

/** 시트에서 원본·기록 탭을 직접 고치면 현황 탭을 자동으로 다시 계산 (단순 트리거) */
function onEdit(e) {
  const name = e && e.range && e.range.getSheet().getName();
  if (name === SHEET_BASE || name === SHEET_LOG) refreshStatusSheet();
}

/**
 * 시트1의 병합 머리글 표를 [자치구, 동물, 인도, 입양, 폐사안락사, 계류방사] 행으로 바꾼다.
 * 열 위치: C 합계 | D 개 소계, E~H 개 4개 결과 | I 고양이 소계, J~M | N 기타 소계, O~R
 */
function parseRaw(raw) {
  const num = v => {
    const s = String(v).replace(/,/g, '').trim();
    return s === '' || s === '-' ? 0 : Number(s);
  };
  const startCol = { '개': 4, '고양이': 9, '기타': 14 }; // 결과 4개가 시작하는 0-based 열
  const subtotalCol = { '개': 3, '고양이': 8, '기타': 13 };
  const out = [];

  raw.forEach(r => {
    const district = String(r[1] || '').trim();
    if (!district || district === '소계' || district.indexOf('자치구') === 0) return;
    if (!/구$/.test(district)) return; // 머리글·빈 줄 건너뛰기
    RAW_ANIMALS.forEach(animal => {
      const c = startCol[animal];
      const counts = [num(r[c]), num(r[c + 1]), num(r[c + 2]), num(r[c + 3])];
      const sum = counts.reduce((a, b) => a + b, 0);
      if (sum !== num(r[subtotalCol[animal]])) {
        throw new Error(district + ' ' + animal + ' 소계 불일치: ' + sum + ' ≠ ' + r[subtotalCol[animal]]);
      }
      out.push([district, animal].concat(counts));
    });
  });
  return out;
}

/* ───────────────────────── 2. 집계 ───────────────────────── */

function emptyCounts_() {
  const o = { total: 0 };
  OUTCOMES.forEach(x => (o[x.key] = 0));
  return o;
}

function emptyDistrict_(name, animals) {
  const d = { district: name, total: 0, animals: {} };
  animals.forEach(a => (d.animals[a] = emptyCounts_()));
  return d;
}

/** 원본 시트의 '동물' 열에 나온 순서대로 동물 목록 */
function animalsOf_(baseRows) {
  const list = [];
  baseRows.forEach(r => { const a = String(r[1]).trim(); if (a && list.indexOf(a) < 0) list.push(a); });
  return list;
}

/** 원본 행 + 기록 행 → 자치구별 현재 총계 */
function buildSummary(baseRows, logRows) {
  const animals = animalsOf_(baseRows);
  const map = {};
  const order = [];
  const get = name => {
    if (!map[name]) { map[name] = emptyDistrict_(name, animals); order.push(name); }
    return map[name];
  };
  const add = (district, animal, outcomeKey, qty) => {
    const d = get(district);
    d.animals[animal][outcomeKey] += qty;
    d.animals[animal].total += qty;
    d.total += qty;
  };

  baseRows.forEach(r => {
    OUTCOMES.forEach((o, i) => add(String(r[0]).trim(), String(r[1]).trim(), o.key, Number(r[2 + i]) || 0));
  });
  logRows.forEach(r => {
    const o = OUTCOMES.find(x => x.label === r[4]);
    if (!o || animals.indexOf(r[3]) < 0 || !map[r[2]]) return;
    add(r[2], r[3], o.key, Number(r[5]) || 0);
  });

  const districts = order.map(n => map[n]);
  const seoul = emptyDistrict_('서울시 합계', animals);
  districts.forEach(d => {
    seoul.total += d.total;
    animals.forEach(a => {
      seoul.animals[a].total += d.animals[a].total;
      OUTCOMES.forEach(o => (seoul.animals[a][o.key] += d.animals[a][o.key]));
    });
  });
  return { animals, districts, seoul };
}

function readAll_() {
  const ss = SpreadsheetApp.getActive();
  const baseRows = dataRows_(ss.getSheetByName(SHEET_BASE));
  const logRows = dataRows_(ss.getSheetByName(SHEET_LOG));
  return { baseRows, logRows };
}

/** 현황 시트를 원본+기록 기준으로 다시 쓴다 (시트에서 바로 보기 위함) */
function refreshStatusSheet() {
  const { baseRows, logRows } = readAll_();
  const { animals, districts, seoul } = buildSummary(baseRows, logRows);
  const header = ['자치구', '합계'];
  animals.forEach(a => {
    header.push(a + ' 소계');
    OUTCOME_LABELS.forEach(l => header.push(a + ' ' + l));
  });
  const toRow = d => {
    const row = [d.district, d.total];
    animals.forEach(a => {
      row.push(d.animals[a].total);
      OUTCOMES.forEach(o => row.push(d.animals[a][o.key]));
    });
    return row;
  };
  const values = [header, toRow(seoul)].concat(districts.map(toRow));

  const sh = getOrCreate_(SpreadsheetApp.getActive(), SHEET_STATUS);
  sh.clear();
  sh.getRange(1, 1, values.length, header.length).setValues(values);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold');
  sh.getRange(2, 1, 1, header.length).setFontWeight('bold').setBackground('#f1f3f4');
  sh.setFrozenRows(2);
  sh.setFrozenColumns(1);
}

/* ───────────────────────── 3. 웹앱 (React가 호출) ───────────────────────── */

/** GET → 전체 현황 + 최근 기록 */
function doGet() {
  const { baseRows, logRows } = readAll_();
  const summary = buildSummary(baseRows, logRows);
  const records = logRows.map(r => ({
    id: r[0],
    createdAt: r[1] instanceof Date ? r[1].toISOString() : String(r[1]),
    district: r[2],
    animal: r[3],
    outcome: r[4],
    qty: Number(r[5]) || 0,
    memo: r[6] || '',
  })).reverse();

  return json_({
    ok: true,
    meta: { animals: summary.animals, outcomes: OUTCOMES, districtNames: summary.districts.map(d => d.district) },
    seoul: summary.seoul,
    districts: summary.districts,
    records: records,
  });
}

/**
 * POST (Content-Type: text/plain 로 JSON 문자열 전송)
 *  { action: 'add',    district, animal, outcome, qty, memo }
 *  { action: 'update', id, district, animal, outcome, qty, memo }
 *  { action: 'delete', id }
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActive();
    const log = ss.getSheetByName(SHEET_LOG);

    if (body.action === 'add') {
      const rec = validate_(body);
      const id = Utilities.getUuid().slice(0, 8);
      log.appendRow([id, new Date(), rec.district, rec.animal, rec.outcome, rec.qty, rec.memo]);
    } else if (body.action === 'update') {
      const rec = validate_(body);
      const row = findRow_(log, body.id);
      log.getRange(row, 3, 1, 5).setValues([[rec.district, rec.animal, rec.outcome, rec.qty, rec.memo]]);
    } else if (body.action === 'delete') {
      log.deleteRow(findRow_(log, body.id));
    } else {
      throw new Error('알 수 없는 action: ' + body.action);
    }

    refreshStatusSheet();
    return doGet(); // 바뀐 최신 데이터를 바로 돌려줌
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

/* ───────────────────────── 도우미 ───────────────────────── */

function validate_(b) {
  const baseRows = dataRows_(SpreadsheetApp.getActive().getSheetByName(SHEET_BASE));
  const names = baseRows.map(r => r[0]);
  const animals = animalsOf_(baseRows);
  if (names.indexOf(b.district) < 0) throw new Error('없는 자치구: ' + b.district);
  if (animals.indexOf(b.animal) < 0) throw new Error('동물은 ' + animals.join('/') + ' 중 하나');
  if (OUTCOME_LABELS.indexOf(b.outcome) < 0) throw new Error('처리결과 값이 올바르지 않음');
  const qty = Number(b.qty);
  if (!Number.isInteger(qty) || qty < 1) throw new Error('수량은 1 이상의 정수');
  return { district: b.district, animal: b.animal, outcome: b.outcome, qty: qty, memo: String(b.memo || '') };
}

function findRow_(sheet, id) {
  const ids = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  throw new Error('기록을 찾을 수 없음: ' + id);
}

function dataRows_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
}

function getOrCreate_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
