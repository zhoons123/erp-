import { useEffect, useState } from 'react';
import { fetchResource, OUTCOMES, PUBLIC_URL, resourceUrl } from '../api.js';
import DistrictDetail from '../components/DistrictDetail.jsx';
import { findResource, RESOURCES } from './resources.js';

const n = (v) => (Number(v) || 0).toLocaleString();

/** 항목 화면: /resources/:name(/:id) — 표 보기와 JSON 보기 */
export default function ResourceView({ name, id, go }) {
  const [loaded, setLoaded] = useState(null); // { key, res } — 어떤 항목의 데이터인지 함께 저장
  const [error, setError] = useState('');
  const key = name + '/' + (id || '');
  // 항목을 바꾼 직후엔 이전 항목 데이터가 남아 있으므로, 지금 항목의 데이터일 때만 그린다
  const res = loaded && loaded.key === key ? loaded.res : null;
  const [view, setView] = useState('table');
  const info = findResource(name);

  useEffect(() => {
    let alive = true;
    setError('');
    fetchResource(name, id)
      .then((r) => alive && setLoaded({ key: name + '/' + (id || ''), res: r }))
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [name, id]);

  const url = PUBLIC_URL ? resourceUrl(PUBLIC_URL, name, id) : '';
  const open = (key) => go(`/resources/${name}/${encodeURIComponent(key)}`);

  return (
    <div className="home">
      <nav className="crumbs">
        <button className="link" onClick={() => go('/')}>첫 화면</button>
        <span>/</span>
        <button className="link" onClick={() => go('/resources/' + name)} disabled={!id}>{name}</button>
        {id && (<><span>/</span><span>{id}</span></>)}
      </nav>

      <header className="res-head">
        <div>
          <h1><code>/{name}{id ? `/${id}` : ''}</code></h1>
          <p className="muted">{info ? `${info.title} — ${info.desc}` : '알 수 없는 항목이에요.'}</p>
        </div>
        <div className="seg">
          <button className={view === 'table' ? 'on' : ''} onClick={() => setView('table')}>표</button>
          <button className={view === 'json' ? 'on' : ''} onClick={() => setView('json')}>JSON</button>
        </div>
      </header>

      {url && (
        <div className="endpoint">
          <span className="method get">GET</span>
          <code>{url}</code>
          <a href={url} target="_blank" rel="noreferrer">새 창에서 열기 ↗</a>
        </div>
      )}

      {error && <div className="banner error">{error}</div>}
      {!res && !error && <div className="center">불러오는 중…</div>}

      {res && view === 'json' && <pre className="code output tall">{JSON.stringify(res, null, 2)}</pre>}
      {res && view === 'table' && (
        <Table name={name} id={id} data={res.data} open={open} go={go} />
      )}

      {!id && (
        <div className="other-res">
          다른 항목:{' '}
          {RESOURCES.filter((r) => r.name !== name).map((r) => (
            <button key={r.name} className="link" onClick={() => go('/resources/' + r.name)}>/{r.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Table({ name, id, data, open, go }) {
  if (name === 'summary' || (name === 'districts' && id)) {
    return (
      <>
        <DistrictDetail scope={data} />
        <div className="run-row"><button className="ghost" onClick={() => go('/dashboard')}>대시보드에서 보기</button></div>
      </>
    );
  }

  if (name === 'districts') {
    const animals = Object.keys(data[0]?.animals || {});
    return (
      <section className="card">
        <p className="hint">자치구를 누르면 그 자치구의 상세가 나와요.</p>
        <div className="scroll">
          <table className="grid clickable">
            <thead><tr><th>자치구</th>{animals.map((a) => <th key={a}>{a}</th>)}<th>합계</th></tr></thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.district} onClick={() => open(d.district)}>
                  <td>{d.district}</td>
                  {animals.map((a) => <td key={a} className="num">{n(d.animals[a].total)}</td>)}
                  <td className="num strong">{n(d.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (name === 'animals' && id) {
    return (
      <>
        <section className="card">
          <table className="grid">
            <thead><tr>{OUTCOMES.map((o) => <th key={o.key}>{o.label}</th>)}<th>합계</th></tr></thead>
            <tbody><tr>{OUTCOMES.map((o) => <td key={o.key} className="num">{n(data[o.key])}</td>)}<td className="num strong">{n(data.total)}</td></tr></tbody>
          </table>
          <p className="hint">{data.protected ? '기본 통계 동물이라 삭제할 수 없어요.' : '대시보드에서 추가한 동물이에요.'}</p>
        </section>
        <section className="card">
          <div className="card-head"><h2>자치구별 {data.name}</h2></div>
          <div className="scroll">
            <table className="grid clickable">
              <thead><tr><th>자치구</th><th>마릿수</th></tr></thead>
              <tbody>
                {(data.byDistrict || []).map((d) => (
                  <tr key={d.district} onClick={() => go('/resources/districts/' + encodeURIComponent(d.district))}>
                    <td>{d.district}</td><td className="num">{n(d.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  if (name === 'animals') {
    return (
      <section className="card">
        <p className="hint">동물을 누르면 자치구별 숫자가 나와요.</p>
        <table className="grid clickable">
          <thead><tr><th>동물</th>{OUTCOMES.map((o) => <th key={o.key}>{o.label}</th>)}<th>합계</th><th>구분</th></tr></thead>
          <tbody>
            {data.map((a) => (
              <tr key={a.name} onClick={() => open(a.name)}>
                <td>{a.name}</td>
                {OUTCOMES.map((o) => <td key={o.key} className="num">{n(a[o.key])}</td>)}
                <td className="num strong">{n(a.total)}</td>
                <td className="muted">{a.protected ? '기본 통계' : '추가'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  }

  if (name === 'outcomes') {
    const total = data.reduce((s, o) => s + o.total, 0) || 1;
    return (
      <section className="card">
        <table className="grid">
          <thead><tr><th>처리결과</th><th>마릿수</th><th>비율</th><th></th></tr></thead>
          <tbody>
            {data.map((o) => (
              <tr key={o.key}>
                <td>{o.label}</td>
                <td className="num">{n(o.total)}</td>
                <td className="num">{((o.total / total) * 100).toFixed(1)}%</td>
                <td className="bar-cell"><span className={`bar ${o.key}`} style={{ width: `${(o.total / total) * 100}%` }} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  }

  if (name === 'records' && id) {
    const rows = [
      ['ID', data.id], ['등록일시', new Date(data.createdAt).toLocaleString('ko-KR')], ['자치구', data.district],
      ['동물', data.animal], ['처리결과', data.outcome], ['수량', `${data.qty}마리`], ['메모', data.memo || '—'],
    ];
    return (
      <section className="card">
        <table className="grid kv"><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
        <div className="run-row"><button className="ghost" onClick={() => go('/dashboard')}>대시보드에서 수정·삭제</button></div>
      </section>
    );
  }

  if (name === 'records') {
    return (
      <section className="card">
        <p className="hint">{data.length ? '기록을 누르면 상세가 나와요.' : '아직 추가한 기록이 없어요. 대시보드에서 동물을 추가해 보세요.'}</p>
        <div className="scroll">
          <table className="grid clickable">
            <thead><tr><th>등록일시</th><th>자치구</th><th>동물</th><th>처리결과</th><th>수량</th><th>메모</th></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id} onClick={() => open(String(r.id))}>
                  <td>{new Date(r.createdAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td>{r.district}</td><td>{r.animal}</td><td>{r.outcome}</td>
                  <td className="num">{r.qty}</td><td className="memo">{r.memo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  return <pre className="code output">{JSON.stringify(data, null, 2)}</pre>;
}
