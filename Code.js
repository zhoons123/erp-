/**
 * 유기동물 보호 현황 미니 ERP — Apps Script 백엔드
 *
 * 시트 구성
 *  - 시트1          : 처음 붙여넣은 통계표 (건드리지 않음)
 *  - 원본           : 자치구 × 동물 × 처리결과 현재 숫자 (2025 통계에서 시작)
 *  - 기록           : 화면에서 입력한 내역 (추가·수정·삭제 이력)
 *  - 현황           : 원본을 자치구별 한 줄로 펼친 표 (자동 계산, 시트에서 보기용)
 *
 * 화면에서 기록을 추가·수정·삭제하면 그 수량만큼 원본 숫자가 바로 늘거나 줄어든다.
 * (기록 추가 → 원본 +수량, 기록 삭제 → 원본 −수량, 기록 수정 → 옛 값 빼고 새 값 더함)
 * 동물 종류는 원본 시트의 '동물' 열에서 자동으로 읽는다 → 원본에 행을 추가하면 새 동물이 생긴다.
 */

const SHEET_SOURCE = '시트1';
const SHEET_BASE = '원본';
const SHEET_LOG = '기록';
const SHEET_STATUS = '현황';
const SHEET_TRASH = '삭제된 동물'; // 동물 종류를 지울 때 지운 줄을 옮겨 두는 보관 탭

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

/** 시트에서 원본 탭을 직접 고치면 현황 탭을 자동으로 다시 계산 (단순 트리거) */
function onEdit(e) {
  const name = e && e.range && e.range.getSheet().getName();
  if (name === SHEET_BASE) refreshStatusSheet();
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

/** 원본 행 → 자치구별 현재 총계 */
function buildSummary(baseRows) {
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
  const districts = order.slice().sort(byKo_).map(n => map[n]); // 자치구 가나다순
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

/**
 * 현황 시트를 원본을 가리키는 수식(SUMIFS)으로 만든다.
 * 수식이라서 원본 숫자가 어떤 방법으로 바뀌든(웹 입력·시트 직접 수정) 현황이 바로 따라 바뀐다.
 * 자치구·동물 목록이 그대로면 다시 쓰지 않는다.
 */
function refreshStatusSheet() {
  const { baseRows } = readAll_();
  const { animals, districts } = buildSummary(baseRows);
  const header = ['자치구', '합계'];
  animals.forEach(a => {
    header.push(a + ' 소계');
    OUTCOME_LABELS.forEach(l => header.push(a + ' ' + l));
  });
  const names = districts.map(d => d.district);

  const sh = getOrCreate_(SpreadsheetApp.getActive(), SHEET_STATUS);
  if (sh.getLastRow() === names.length + 2 && sh.getLastColumn() === header.length) {
    const curHeader = sh.getRange(1, 1, 1, header.length).getValues()[0].join('|');
    const curNames = sh.getRange(3, 1, names.length, 1).getValues().map(r => r[0]).join('|');
    const isFormula = String(sh.getRange(2, 2).getFormula()).charAt(0) === '=';
    if (isFormula && curHeader === header.join('|') && curNames === names.join('|')) return;
  }

  const baseCol = ['C', 'D', 'E', 'F']; // 원본 시트의 처리결과 열
  const rowFormulas = (r) => {
    const row = [names[r - 3]];
    const subCells = [];
    let col = 3;
    animals.forEach(a => {
      const sub = colLetter_(col);
      subCells.push(sub + r);
      row.push('=SUM(' + colLetter_(col + 1) + r + ':' + colLetter_(col + OUTCOMES.length) + r + ')');
      baseCol.forEach(bc => {
        row.push("=SUMIFS('" + SHEET_BASE + "'!$" + bc + ":$" + bc + ",'" + SHEET_BASE + "'!$A:$A,$A" + r +
          ",'" + SHEET_BASE + "'!$B:$B,\"" + a + '")');
      });
      col += 1 + OUTCOMES.length;
    });
    row.splice(1, 0, '=' + subCells.join('+'));
    return row;
  };
  const last = names.length + 2;
  const seoulRow = ['서울시 합계'].concat(header.slice(1).map((_, i) => {
    const c = colLetter_(i + 2);
    return '=SUM(' + c + '3:' + c + last + ')';
  }));
  const values = [header, seoulRow];
  for (let r = 3; r <= last; r++) values.push(rowFormulas(r));

  sh.clear();
  sh.getRange(1, 1, values.length, header.length).setValues(values);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold');
  sh.getRange(2, 1, 1, header.length).setFontWeight('bold').setBackground('#f1f3f4');
  sh.setFrozenRows(2);
  sh.setFrozenColumns(1);
}

/* ───────────────────────── 3. 웹앱 ───────────────────────── */

/**
 * GET
 *  - 웹앱 주소 그대로 열면  → 대시보드 화면 (Dashboard.html = React 빌드 결과)
 *  - ?api=1 을 붙이면       → 전체 현황 JSON (React가 호출)
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.resource) return json_(getResource_(p.resource, p.id));
  if (p.api) return json_(getData_());
  sortBase_();          // 원본 시트를 자치구 가나다순으로 (이미 정렬돼 있으면 그대로)
  refreshStatusSheet(); // 현황 표 구조가 바뀌었으면 다시 만듦 (그대로면 바로 끝남)
  return HtmlService.createHtmlOutputFromFile('Dashboard')
    .setTitle('유기동물 보호 현황 미니 ERP')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * 항목별 데이터 (첫 화면의 Resources)
 *  ?resource=districts            자치구별 현황 (25개)      &id=강남구 → 한 자치구
 *  ?resource=animals              동물 종류별 합계          &id=토끼   → 한 동물 (자치구별 숫자 포함)
 *  ?resource=outcomes             처리결과별 합계 (4개)
 *  ?resource=records              화면에서 추가한 기록       &id=기록ID → 기록 하나
 *  ?resource=summary              서울시 전체 합계
 */
const RESOURCES = ['districts', 'animals', 'outcomes', 'records', 'summary'];

function getResource_(name, id) {
  if (RESOURCES.indexOf(name) < 0) return { ok: false, error: '없는 resource: ' + name + ' (가능: ' + RESOURCES.join(', ') + ')' };
  const d = getData_();
  const sumOutcome = (scope, key) => d.meta.animals.reduce((s, a) => s + scope.animals[a][key], 0);
  let data;
  if (name === 'districts') {
    data = d.districts;
  } else if (name === 'animals') {
    data = d.meta.animals.map(a => {
      const o = { name: a, total: d.seoul.animals[a].total, protected: d.meta.protectedAnimals.indexOf(a) >= 0 };
      OUTCOMES.forEach(x => (o[x.key] = d.seoul.animals[a][x.key]));
      if (id) o.byDistrict = d.districts.map(x => ({ district: x.district, total: x.animals[a].total }));
      return o;
    });
  } else if (name === 'outcomes') {
    data = OUTCOMES.map(o => ({ key: o.key, label: o.label, total: sumOutcome(d.seoul, o.key) }));
  } else if (name === 'records') {
    data = d.records;
  } else {
    data = d.seoul;
  }
  if (id && Array.isArray(data)) {
    const k = String(id).trim();
    const one = data.filter(x => x.district === k || x.name === k || x.key === k || String(x.id) === k)[0];
    if (!one) return { ok: false, error: name + '에서 찾을 수 없음: ' + k };
    return { ok: true, resource: name, id: k, updatedAt: d.updatedAt, data: one };
  }
  return { ok: true, resource: name, count: Array.isArray(data) ? data.length : undefined, updatedAt: d.updatedAt, data: data };
}

/* 웹앱 화면에서 google.script.run 으로 부르는 함수 */
function apiResource(name, id) { return getResource_(name, id); }

/** 전체 현황 + 최근 기록 */
function getData_() {
  migrateLogIntoBase_();
  const { baseRows, logRows } = readAll_();
  const summary = buildSummary(baseRows);
  const records = logRows.map(r => ({
    id: r[0],
    createdAt: r[1] instanceof Date ? r[1].toISOString() : String(r[1]),
    district: r[2],
    animal: r[3],
    outcome: r[4],
    qty: Number(r[5]) || 0,
    memo: r[6] || '',
  })).reverse();

  return {
    ok: true,
    updatedAt: new Date().toISOString(),
    meta: {
      animals: summary.animals,
      protectedAnimals: RAW_ANIMALS, // 시트1 통계에서 온 동물은 지울 수 없음
      outcomes: OUTCOMES,
      districtNames: summary.districts.map(d => d.district),
    },
    seoul: summary.seoul,
    districts: summary.districts,
    records: records,
  };
}

/**
 * POST (Content-Type: text/plain 로 JSON 문자열 전송)
 *  { action: 'add',    district, animal, outcome, qty, memo }
 *  { action: 'update', id, district, animal, outcome, qty, memo }
 *  { action: 'delete', id }
 */
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: '요청 형식 오류' }); }
  return json_(handlePost_(body));
}

/* 웹앱 화면(Dashboard.html)에서 google.script.run 으로 부르는 함수 */
function apiGet() { return getData_(); }
function apiPost(body) { return handlePost_(body); }

/** 추가·수정·삭제를 처리하고 최신 데이터를 돌려준다 (doPost·apiPost 공용) */
function handlePost_(body) {
  migrateLogIntoBase_();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActive();
    const log = ss.getSheetByName(SHEET_LOG);
    let reduced = null; // 숫자가 줄어든 동물 (0이 되면 자동 삭제 대상)

    if (body.action === 'add') {
      const rec = validate_(body);
      applyToBase_([{ rec: rec, sign: 1 }]);
      const id = Utilities.getUuid().slice(0, 8);
      log.appendRow([id, new Date(), rec.district, rec.animal, rec.outcome, rec.qty, rec.memo]);
    } else if (body.action === 'update') {
      const rec = validate_(body);
      const row = findRow_(log, body.id);
      const old = logRowToRec_(log.getRange(row, 1, 1, LOG_HEADER.length).getValues()[0]);
      applyToBase_([{ rec: old, sign: -1 }, { rec: rec, sign: 1 }]);
      reduced = old.animal;
      log.getRange(row, 3, 1, 5).setValues([[rec.district, rec.animal, rec.outcome, rec.qty, rec.memo]]);
    } else if (body.action === 'delete') {
      const row = findRow_(log, body.id);
      const old = logRowToRec_(log.getRange(row, 1, 1, LOG_HEADER.length).getValues()[0]);
      applyToBase_([{ rec: old, sign: -1 }]);
      reduced = old.animal;
      log.deleteRow(row);
    } else {
      if (body.action === 'addAnimal') addAnimal_(body.name);
      else if (body.action === 'deleteAnimal') deleteAnimal_(body.name);
      else throw new Error('알 수 없는 action: ' + body.action);
    }

    const autoDeleted = reduced && autoDeleteIfEmpty_(reduced) ? reduced : null;

    refreshStatusSheet();
    const data = getData_(); // 바뀐 최신 데이터를 바로 돌려줌
    if (autoDeleted) data.autoDeleted = autoDeleted;
    return data;
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  } finally {
    lock.releaseLock();
  }
}

/* ───────────────────────── 원본 숫자 반영 ───────────────────────── */

/**
 * 원본 시트의 (자치구, 동물, 처리결과) 칸에 수량을 더하거나 뺀다.
 * changes: [{ rec: {district, animal, outcome, qty}, sign: 1 | -1 }]
 * 모두 계산해 본 뒤 0 미만이 되는 칸이 없을 때만 한꺼번에 쓴다.
 */
function applyToBase_(changes) {
  const base = SpreadsheetApp.getActive().getSheetByName(SHEET_BASE);
  const rows = dataRows_(base);
  const touched = {};
  changes.forEach(c => {
    const r = c.rec;
    const i = rows.findIndex(x => String(x[0]).trim() === r.district && String(x[1]).trim() === r.animal);
    const col = OUTCOME_LABELS.indexOf(r.outcome);
    if (i < 0 || col < 0) throw new Error('원본에 없는 항목: ' + r.district + ' ' + r.animal + ' ' + r.outcome);
    const next = (Number(rows[i][2 + col]) || 0) + c.sign * r.qty;
    if (next < 0) throw new Error(r.district + ' ' + r.animal + ' ' + r.outcome + ' 숫자가 0보다 작아져요');
    rows[i][2 + col] = next;
    touched[i] = true;
  });
  Object.keys(touched).forEach(i => {
    base.getRange(Number(i) + 2, 3, 1, OUTCOMES.length).setValues([rows[i].slice(2, 2 + OUTCOMES.length)]);
  });
}

/**
 * 한 번만 실행: 이 방식으로 바꾸기 전에 쌓인 기록을 원본 숫자에 더한다.
 * (예전에는 원본 + 기록을 화면에서 합쳤기 때문에, 그 기록들을 원본에 옮겨 담아야 합계가 같다)
 */
function migrateLogIntoBase_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('LOG_IN_BASE') === '1') return;
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (props.getProperty('LOG_IN_BASE') === '1') return;
    const logRows = dataRows_(SpreadsheetApp.getActive().getSheetByName(SHEET_LOG));
    if (logRows.length) applyToBase_(logRows.map(r => ({ rec: logRowToRec_(r), sign: 1 })));
    props.setProperty('LOG_IN_BASE', '1');
    refreshStatusSheet();
  } finally {
    lock.releaseLock();
  }
}

function logRowToRec_(r) {
  return { district: String(r[2]).trim(), animal: String(r[3]).trim(), outcome: String(r[4]).trim(), qty: Number(r[5]) || 0 };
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

/* ───────────────────────── 동물 종류 추가 · 정렬 ───────────────────────── */

/** 새 동물 종류: 모든 자치구에 0으로 된 줄을 원본에 추가 */
function addAnimal_(rawName) {
  const name = String(rawName || '').trim();
  if (!name) throw new Error('동물 이름을 입력해 주세요');
  if (name.length > 10) throw new Error('동물 이름은 10자 이하로 입력해 주세요');
  if (/[=+\-@'"]/.test(name.charAt(0)) || /[,|]/.test(name)) throw new Error('동물 이름에 쓸 수 없는 문자가 있어요');
  const base = SpreadsheetApp.getActive().getSheetByName(SHEET_BASE);
  const rows = dataRows_(base);
  if (animalsOf_(rows).indexOf(name) >= 0) throw new Error('이미 있는 동물이에요: ' + name);
  const districts = [];
  rows.forEach(r => { const d = String(r[0]).trim(); if (d && districts.indexOf(d) < 0) districts.push(d); });
  const add = districts.sort(byKo_).map(d => [d, name].concat(OUTCOMES.map(() => 0)));
  base.getRange(base.getLastRow() + 1, 1, add.length, BASE_HEADER.length).setValues(add);
  sortBase_();
}

/**
 * 동물 종류 삭제: 그 동물의 원본 줄과 기록 줄을 지우고 '삭제된 동물' 탭에 옮겨 둔다.
 * 시트1 통계에서 온 동물(개·고양이·기타)과 마지막 하나 남은 동물은 지울 수 없다.
 */
function deleteAnimal_(rawName) {
  const name = String(rawName || '').trim();
  if (RAW_ANIMALS.indexOf(name) >= 0) throw new Error('기본 통계 동물(' + RAW_ANIMALS.join('·') + ')은 지울 수 없어요');
  const ss = SpreadsheetApp.getActive();
  const base = ss.getSheetByName(SHEET_BASE);
  const log = ss.getSheetByName(SHEET_LOG);
  const baseRows = dataRows_(base);
  const animals = animalsOf_(baseRows);
  if (animals.indexOf(name) < 0) throw new Error('없는 동물이에요: ' + name);
  if (animals.length <= 1) throw new Error('동물이 하나는 남아 있어야 해요');

  const isIt = r => String(r[1]).trim() === name;
  const logRows = dataRows_(log);
  const isItLog = r => String(r[3]).trim() === name;

  // 1) 보관 탭에 먼저 옮겨 적기 (지우기 전에)
  const trash = getOrCreate_(ss, SHEET_TRASH);
  if (trash.getLastRow() === 0) {
    trash.getRange(1, 1, 1, 4).setValues([['삭제일시', '동물', '어느 탭', '지운 줄 (원래 값 그대로)']]).setFontWeight('bold');
    trash.setFrozenRows(1);
  }
  const now = new Date();
  const moved = baseRows.filter(isIt).map(r => [now, name, SHEET_BASE, JSON.stringify(r)])
    .concat(logRows.filter(isItLog).map(r => [now, name, SHEET_LOG, JSON.stringify(r)]));
  if (moved.length) trash.getRange(trash.getLastRow() + 1, 1, moved.length, 4).setValues(moved);

  // 2) 원본·기록에서 그 줄들만 빼고 다시 쓰기
  rewriteRows_(base, baseRows, baseRows.filter(r => !isIt(r)));
  rewriteRows_(log, logRows, logRows.filter(r => !isItLog(r)));
}

/**
 * 기록을 지우거나 고쳐서 어떤 동물의 서울 전체 숫자가 0이 되면 그 동물 종류를 자동 삭제.
 * 새로 추가해 아직 0인 동물은 숫자가 줄어든 적이 없으니 지우지 않는다.
 * 기본 통계 동물(개·고양이·기타)과 마지막 남은 동물은 지우지 않는다.
 */
function autoDeleteIfEmpty_(name) {
  if (RAW_ANIMALS.indexOf(name) >= 0) return false;
  const rows = dataRows_(SpreadsheetApp.getActive().getSheetByName(SHEET_BASE));
  const animals = animalsOf_(rows);
  if (animals.indexOf(name) < 0 || animals.length <= 1) return false;
  const total = rows.filter(r => String(r[1]).trim() === name)
    .reduce((s, r) => s + OUTCOMES.reduce((t, o, i) => t + (Number(r[2 + i]) || 0), 0), 0);
  if (total !== 0) return false;
  deleteAnimal_(name);
  return true;
}

/** 시트의 데이터 줄(2행부터)을 kept 로 바꿔 쓴다 */
function rewriteRows_(sheet, oldRows, kept) {
  if (oldRows.length === kept.length) return;
  const cols = sheet.getLastColumn();
  sheet.getRange(2, 1, oldRows.length, cols).clearContent();
  if (kept.length) sheet.getRange(2, 1, kept.length, cols).setValues(kept.map(r => r.slice(0, cols)));
}

/** 원본 시트 행을 자치구 가나다순으로 정렬 (같은 자치구 안의 동물 순서는 유지) */
function sortBase_() {
  const base = SpreadsheetApp.getActive().getSheetByName(SHEET_BASE);
  const rows = dataRows_(base);
  if (rows.length < 2) return;
  const animals = animalsOf_(rows);
  const sorted = rows.map((r, i) => ({ r: r, i: i })).sort((a, b) =>
    byKo_(String(a.r[0]).trim(), String(b.r[0]).trim()) ||
    animals.indexOf(String(a.r[1]).trim()) - animals.indexOf(String(b.r[1]).trim()) || a.i - b.i
  ).map(x => x.r);
  if (sorted.every((r, i) => r === rows[i])) return; // 이미 정렬됨
  base.getRange(2, 1, sorted.length, sorted[0].length).setValues(sorted);
}

/** 한글 가나다순 비교 (유니코드 한글 음절 순서 = 가나다순) */
function byKo_(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

function dataRows_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
}

/** 1 → A, 27 → AA */
function colLetter_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function getOrCreate_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
