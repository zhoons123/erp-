import { useMemo, useState } from 'react';

/** 자치구 목록 — 검색, 정렬, 행 클릭으로 선택 */
export default function DistrictTable({ districts, selected, onSelect }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 1 }) // 기본: 자치구 가나다순;
  const animals = Object.keys(districts[0]?.animals || {});

  const rows = useMemo(() => {
    const val = (d) => (sort.key === 'name' ? d.district : sort.key === 'total' ? d.total : d.animals[sort.key].total);
    return districts
      .filter((d) => d.district.includes(q.trim()))
      .sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir);
  }, [districts, q, sort]);

  const th = (key, label) => (
    <th key={key} className="sortable" onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : key === 'name' ? 1 : -1 }))}>
      {label}{sort.key === key ? (sort.dir < 0 ? ' ▼' : ' ▲') : ''}
    </th>
  );

  return (
    <section className="card">
      <div className="card-head">
        <h2>자치구 목록</h2>
        <input className="search" placeholder="자치구 검색" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="scroll">
        <table className="grid">
          <thead>
            <tr>{th('name', '자치구')}{animals.map((a) => th(a, a))}{th('total', '합계')}</tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.district} className={d.district === selected ? 'sel' : ''} onClick={() => onSelect(d.district)}>
                <td>{d.district}</td>
                {animals.map((a) => <td key={a} className="num">{d.animals[a].total.toLocaleString()}</td>)}
                <td className="num strong">{d.total.toLocaleString()}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={animals.length + 2} className="empty">검색 결과가 없어요</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
