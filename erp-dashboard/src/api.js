// Apps Script 웹앱과 통신하는 곳.
// .env 에 VITE_API_URL 이 없으면 브라우저 안에서만 도는 '샘플 모드'로 동작한다.
// 같은 웹앱 주소가 화면(그냥 열기)과 데이터(?api=1)를 모두 제공한다.
import { DEMO_BASE_ROWS } from './demoData.js';

export const API_URL = import.meta.env.VITE_API_URL || '';
// 웹앱 주소로 열린 화면(Apps Script 안)에서는 google.script.run 으로 서버 함수를 직접 부른다.
const GAS = typeof window !== 'undefined' && window.google && window.google.script && window.google.script.run;
export const IS_DEMO = !API_URL && !GAS;
// 첫 화면에 보여 줄 공개 주소 (웹앱 화면 안에서도 보이도록 빌드 때 넣음)
export const PUBLIC_URL = import.meta.env.VITE_WEBAPP_URL || API_URL;

function callGas(fn, ...args) {
  return new Promise((resolve, reject) => {
    GAS.withSuccessHandler((d) => (d && d.ok ? resolve(d) : reject(new Error((d && d.error) || '알 수 없는 오류'))))
      .withFailureHandler((e) => reject(new Error(e && e.message ? e.message : String(e))))
      [fn](...args);
  });
}

export const OUTCOMES = [
  { key: 'returned', label: '인도(주인)' },
  { key: 'adopted', label: '입양 기증' },
  { key: 'died', label: '폐사안락사' },
  { key: 'held', label: '계류 방사' },
];

export async function fetchData() {
  if (GAS) return callGas('apiGet');
  if (IS_DEMO) return demo.get();
  const res = await fetch(API_URL + (API_URL.includes('?') ? '&' : '?') + 'api=1', { cache: 'no-store' });
  return unwrap(res);
}

/** 항목별 데이터: districts · animals · outcomes · records · summary (+ id) */
export async function fetchResource(name, id) {
  if (GAS) return callGas('apiResource', name, id || '');
  if (IS_DEMO) return demo.get().then((d) => buildResource(d, name, id));
  return unwrap(await fetch(resourceUrl(API_URL, name, id), { cache: 'no-store' }));
}

export function resourceUrl(base, name, id) {
  return base + (base.includes('?') ? '&' : '?') + 'resource=' + name + (id ? '&id=' + encodeURIComponent(id) : '');
}

/** Code.js 의 getResource_ 와 같은 모양 (샘플 모드용) */
function buildResource(d, name, id) {
  const animals = d.meta.animals;
  const sum = (scope, key) => animals.reduce((s, a) => s + scope.animals[a][key], 0);
  let data;
  if (name === 'districts') data = d.districts;
  else if (name === 'animals')
    data = animals.map((a) => {
      const o = { name: a, total: d.seoul.animals[a].total, protected: d.meta.protectedAnimals.includes(a) };
      OUTCOMES.forEach((x) => (o[x.key] = d.seoul.animals[a][x.key]));
      if (id) o.byDistrict = d.districts.map((x) => ({ district: x.district, total: x.animals[a].total }));
      return o;
    });
  else if (name === 'outcomes') data = OUTCOMES.map((o) => ({ key: o.key, label: o.label, total: sum(d.seoul, o.key) }));
  else if (name === 'records') data = d.records;
  else if (name === 'summary') data = d.seoul;
  else return Promise.reject(new Error('없는 resource: ' + name));
  if (id && Array.isArray(data)) {
    const one = data.find((x) => x.district === id || x.name === id || x.key === id || String(x.id) === id);
    if (!one) return Promise.reject(new Error(name + '에서 찾을 수 없음: ' + id));
    return { ok: true, resource: name, id, updatedAt: new Date().toISOString(), data: one };
  }
  return { ok: true, resource: name, count: Array.isArray(data) ? data.length : undefined, updatedAt: new Date().toISOString(), data };
}

/** action: 'add' | 'update' | 'delete' */
export async function postAction(body) {
  if (GAS) return callGas('apiPost', body);
  if (IS_DEMO) return demo.post(body);
  // text/plain 으로 보내야 브라우저가 사전요청(CORS preflight)을 하지 않는다.
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  return unwrap(res);
}

async function unwrap(res) {
  if (!res.ok) throw new Error(`서버 응답 오류 (${res.status})`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || '알 수 없는 오류');
  return data;
}

/* ───────── 샘플 모드: Code.gs 의 buildSummary 와 같은 계산 ───────── */

function emptyCounts() {
  const o = { total: 0 };
  OUTCOMES.forEach((x) => (o[x.key] = 0));
  return o;
}
function emptyDistrict(name, animals) {
  const d = { district: name, total: 0, animals: {} };
  animals.forEach((a) => (d.animals[a] = emptyCounts()));
  return d;
}

function summarize(baseRows, records) {
  const animals = [...new Set(baseRows.map((r) => r[1]))];
  const map = new Map();
  const get = (n) => {
    if (!map.has(n)) map.set(n, emptyDistrict(n, animals));
    return map.get(n);
  };
  const add = (district, animal, key, qty) => {
    const d = get(district);
    d.animals[animal][key] += qty;
    d.animals[animal].total += qty;
    d.total += qty;
  };
  baseRows.forEach((r) => OUTCOMES.forEach((o, i) => add(r[0], r[1], o.key, r[2 + i])));
  records.forEach((r) => {
    const o = OUTCOMES.find((x) => x.label === r.outcome);
    if (o) add(r.district, r.animal, o.key, r.qty);
  });
  const districts = [...map.values()].sort((a, b) => (a.district < b.district ? -1 : a.district > b.district ? 1 : 0)); // 가나다순
  const seoul = emptyDistrict('서울시 합계', animals);
  districts.forEach((d) => {
    seoul.total += d.total;
    animals.forEach((a) =>
      Object.keys(seoul.animals[a]).forEach((k) => (seoul.animals[a][k] += d.animals[a][k])),
    );
  });
  return { animals, districts, seoul };
}

const demo = {
  base: DEMO_BASE_ROWS.map((r) => r.slice()),
  records: [],
  get() {
    const { animals, districts, seoul } = summarize(this.base, this.records);
    return Promise.resolve({
      ok: true,
      meta: { animals, protectedAnimals: ['개', '고양이', '기타'], outcomes: OUTCOMES, districtNames: districts.map((d) => d.district) },
      seoul,
      districts,
      records: [...this.records].reverse(),
    });
  },
  post(b) {
    const reduced = b.action === 'delete' || b.action === 'update' ? (this.records.find((r) => r.id === b.id) || {}).animal : null;
    if (b.action === 'add') {
      this.records.push({ ...rest(b), id: Math.random().toString(36).slice(2, 10), createdAt: new Date().toISOString(), qty: Number(b.qty) });
    } else if (b.action === 'update') {
      this.records = this.records.map((r) => (r.id === b.id ? { ...r, ...rest(b), qty: Number(b.qty) } : r));
    } else if (b.action === 'addAnimal') {
      const name = String(b.name || '').trim();
      if (!name) return Promise.reject(new Error('동물 이름을 입력해 주세요'));
      if (this.base.some((r) => r[1] === name)) return Promise.reject(new Error('이미 있는 동물이에요: ' + name));
      [...new Set(this.base.map((r) => r[0]))].forEach((d) => this.base.push([d, name, 0, 0, 0, 0]));
    } else if (b.action === 'deleteAnimal') {
      if (['개', '고양이', '기타'].includes(b.name)) return Promise.reject(new Error('기본 통계 동물(개·고양이·기타)은 지울 수 없어요'));
      this.base = this.base.filter((r) => r[1] !== b.name);
      this.records = this.records.filter((r) => r.animal !== b.name);
    } else if (b.action === 'delete') {
      this.records = this.records.filter((r) => r.id !== b.id);
    }
    // 숫자가 줄어 0이 된 동물은 자동 삭제 (Code.js 의 autoDeleteIfEmpty_ 와 같은 규칙)
    if (reduced && !['개', '고양이', '기타'].includes(reduced)) {
      const { seoul, animals } = summarize(this.base, this.records);
      if (animals.length > 1 && seoul.animals[reduced] && seoul.animals[reduced].total === 0) {
        this.base = this.base.filter((r) => r[1] !== reduced);
        this.records = this.records.filter((r) => r.animal !== reduced);
        return this.get().then((d) => ({ ...d, autoDeleted: reduced }));
      }
    }
    return this.get();
  },
};

function rest(b) {
  const { action, ...rec } = b; // eslint-disable-line no-unused-vars
  return rec;
}
