import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchData, postAction, IS_DEMO } from './api.js';
import KpiCards from './components/KpiCards.jsx';
import DistrictChart from './components/DistrictChart.jsx';
import OutcomePie from './components/OutcomePie.jsx';
import DistrictDetail from './components/DistrictDetail.jsx';
import DistrictTable from './components/DistrictTable.jsx';
import RecordForm from './components/RecordForm.jsx';
import RecordList from './components/RecordList.jsx';

const SYNC_MS = 10000; // 시트를 직접 고친 내용도 10초 안에 화면에 반영

export default function App({ onHome }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null); // null = 서울 전체
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState('');
  const [syncedAt, setSyncedAt] = useState(null);
  const seq = useRef(0); // 늦게 도착한 옛 응답이 새 데이터를 덮지 않도록
  const busy = useRef(false);

  const apply = (d) => { setData(d); setSyncedAt(new Date()); };

  // quiet=true: 자동 동기화 (로딩 표시·오류 배너 없이 조용히)
  const load = useCallback(async (quiet = false) => {
    const my = ++seq.current;
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const d = await fetchData();
      if (my === seq.current) apply(d);
    } catch (e) {
      if (!quiet) setError(e.message);
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // 자동 동기화: 주기적으로 + 탭으로 돌아왔을 때
  useEffect(() => {
    const tick = () => { if (!document.hidden && !busy.current) load(true); };
    const timer = setInterval(tick, SYNC_MS);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // 저장 → 서버가 돌려준 최신 데이터로 화면 갱신
  const send = async (body, message) => {
    setSaving(true);
    busy.current = true;
    const my = ++seq.current;
    setError('');
    try {
      const d = await postAction(body);
      if (my === seq.current) apply(d);
      setToast(d.autoDeleted ? `${message} · '${d.autoDeleted}' 숫자가 0이 되어 종류도 삭제했어요` : message);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setSaving(false);
      busy.current = false;
    }
  };

  const handleSubmit = async (form) => {
    const ok = editing
      ? await send({ ...form, id: editing.id, action: 'update' }, '기록을 수정했어요')
      : await send({ ...form, action: 'add' }, `${form.district} ${form.animal} ${form.qty}마리를 추가했어요`);
    if (ok) setEditing(null);
    return ok;
  };

  if (loading && !data) return <div className="center">불러오는 중…</div>;
  if (!data) return <div className="center error-box">불러오지 못했어요: {error} <button onClick={load}>다시 시도</button></div>;

  const scope = selected ? data.districts.find((d) => d.district === selected) : data.seoul;
  const newCount = data.records
    .filter((r) => !selected || r.district === selected)
    .reduce((s, r) => s + r.qty, 0);
  const toggle = (name) => setSelected((cur) => (cur === name ? null : name));

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>유기동물 보호 현황 미니 ERP</h1>
          <p className="muted">
            서울시 자치구별 유기동물 처리 현황 · 구글 시트와 자동 동기화
            {syncedAt && <span className="sync"> · 마지막 동기화 {syncedAt.toLocaleTimeString('ko-KR')}</span>}
          </p>
        </div>
        <div className="top-actions">
          {onHome && <button className="ghost" onClick={onHome}>← 첫 화면</button>}
          {selected && <button className="ghost" onClick={() => setSelected(null)}>서울 전체 보기</button>}
          <button className="ghost" onClick={() => load()} disabled={loading}>{loading ? '새로고침 중…' : '새로고침'}</button>
        </div>
      </header>

      {IS_DEMO && (
        <div className="banner">샘플 모드: Apps Script 주소(VITE_API_URL)가 없어서 브라우저 안에서만 저장돼요. 새로고침하면 추가한 기록이 사라져요.</div>
      )}
      {error && <div className="banner error">{error}</div>}

      <KpiCards scope={scope} newCount={newCount} />

      <div className="row two">
        <DistrictChart districts={data.districts} selected={selected} onSelect={toggle} />
        <OutcomePie scope={scope} />
      </div>

      <div className="row two">
        <RecordForm
          districtNames={data.meta.districtNames}
          animals={data.meta.animals}
          defaultDistrict={selected}
          editing={editing}
          saving={saving}
          onSubmit={handleSubmit}
          onCancel={() => setEditing(null)}
          protectedAnimals={data.meta.protectedAnimals || []}
          onDeleteAnimal={async (name) => {
            const n = data.seoul.animals[name]?.total || 0;
            const m = data.records.filter((r) => r.animal === name).length;
            const ok = confirm(
              `'${name}' 종류를 삭제할까요?\n\n원본 숫자 ${n.toLocaleString()}마리와 추가 기록 ${m}건이 함께 지워져요.\n` +
              `(지운 줄은 구글 시트의 '삭제된 동물' 탭에 보관돼요)`,
            );
            if (!ok) return;
            if (editing?.animal === name) setEditing(null);
            await send({ action: 'deleteAnimal', name }, `'${name}' 종류를 삭제했어요`);
          }}
          onAddAnimal={(name) => send({ action: 'addAnimal', name }, `'${name}'을(를) 동물 종류에 추가했어요`)}
        />
        <DistrictDetail scope={scope} />
      </div>

      <div className="row two">
        <DistrictTable districts={data.districts} selected={selected} onSelect={toggle} />
        <RecordList
          records={data.records}
          filterDistrict={selected}
          saving={saving}
          onEdit={(r) => { setEditing(r); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          onDelete={(r) => send({ action: 'delete', id: r.id }, '기록을 삭제했어요')}
          emptiesAnimal={(r) =>
            !(data.meta.protectedAnimals || []).includes(r.animal) &&
            data.meta.animals.length > 1 &&
            (data.seoul.animals[r.animal]?.total || 0) - r.qty === 0}
        />
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
