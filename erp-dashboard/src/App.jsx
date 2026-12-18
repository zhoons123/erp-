import { useCallback, useEffect, useState } from 'react';
import { fetchData, postAction, IS_DEMO } from './api.js';
import KpiCards from './components/KpiCards.jsx';
import DistrictChart from './components/DistrictChart.jsx';
import OutcomePie from './components/OutcomePie.jsx';
import DistrictDetail from './components/DistrictDetail.jsx';
import DistrictTable from './components/DistrictTable.jsx';
import RecordForm from './components/RecordForm.jsx';
import RecordList from './components/RecordList.jsx';

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null); // null = 서울 전체
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchData());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // 저장 → 서버가 돌려준 최신 데이터로 화면 갱신
  const send = async (body, message) => {
    setSaving(true);
    setError('');
    try {
      setData(await postAction(body));
      setToast(message);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setSaving(false);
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
          <p className="muted">서울시 자치구별 유기동물 처리 현황 · 2025 통계 + 추가 기록</p>
        </div>
        <div className="top-actions">
          {selected && <button className="ghost" onClick={() => setSelected(null)}>서울 전체 보기</button>}
          <button className="ghost" onClick={load} disabled={loading}>{loading ? '새로고침 중…' : '새로고침'}</button>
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
        />
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
