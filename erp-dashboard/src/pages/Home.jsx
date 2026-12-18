import { useEffect, useState } from 'react';
import { fetchData, fetchResource, PUBLIC_URL, resourceUrl, IS_DEMO } from '../api.js';
import { RESOURCES } from './resources.js';

const BASE = PUBLIC_URL || 'https://script.google.com/macros/s/배포ID/exec';

/** 첫 화면: 소개 · 직접 실행해 보기 · Resources · 주소 예시 */
export default function Home({ go }) {
  const [counts, setCounts] = useState({});
  const [output, setOutput] = useState('');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    fetchData()
      .then((d) =>
        setCounts({
          districts: d.districts.length,
          animals: d.meta.animals.length,
          outcomes: d.meta.outcomes.length,
          records: d.records.length,
          summary: d.seoul.total,
        }),
      )
      .catch(() => {});
  }, []);

  const tryUrl = resourceUrl(BASE, 'districts', '강남구');
  const run = async () => {
    setRunning(true);
    try {
      setOutput(JSON.stringify(await fetchResource('districts', '강남구'), null, 2));
    } catch (e) {
      setOutput('오류: ' + e.message);
    } finally {
      setRunning(false);
    }
  };

  const routes = [
    { method: 'GET', path: '?resource=districts', to: '/resources/districts' },
    { method: 'GET', path: '?resource=districts&id=강남구', to: '/resources/districts/강남구' },
    { method: 'GET', path: '?resource=animals', to: '/resources/animals' },
    { method: 'GET', path: '?resource=animals&id=토끼', to: '/resources/animals/토끼' },
    { method: 'GET', path: '?resource=outcomes', to: '/resources/outcomes' },
    { method: 'GET', path: '?resource=records', to: '/resources/records' },
    { method: 'GET', path: '?resource=summary', to: '/resources/summary' },
    { method: 'POST', path: '{ action: "add" | "update" | "delete", … }', to: '/dashboard', note: '대시보드에서 기록 추가·수정·삭제' },
  ];

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-badge">{'{ }'} Open Data · Mini ERP</div>
        <h1>유기동물 보호 현황 API</h1>
        <p className="hero-sub">
          서울시 25개 자치구의 유기동물 처리 현황을 구글 시트에 담고, 누구나 JSON으로 꺼내 쓸 수 있게 만든 미니 ERP예요.
          <br />
          대시보드에서 입력하면 시트와 이 API에 바로 반영돼요.
        </p>
        <div className="hero-actions">
          <button onClick={() => go('/dashboard')}>대시보드 열기</button>
          <button className="ghost" onClick={() => document.getElementById('resources').scrollIntoView({ behavior: 'smooth' })}>
            Resources 둘러보기
          </button>
        </div>
        {IS_DEMO && <p className="hero-note">샘플 모드로 실행 중이에요 (웹앱 주소가 설정되지 않음)</p>}
      </section>

      <section className="home-section">
        <h2>직접 실행해 보기</h2>
        <p className="muted">아래 코드를 그대로 실행하면 강남구 현황을 받아 와요. 브라우저 콘솔이나 Node.js 어디서든 동작해요.</p>
        <pre className="code">
          <span className="c-fn">fetch</span>(<span className="c-str">'{tryUrl}'</span>){'\n'}
          {'  '}.then((response) =&gt; response.json()){'\n'}
          {'  '}.then((json) =&gt; console.log(json))
        </pre>
        <div className="run-row">
          <button onClick={run} disabled={running}>{running ? '실행 중…' : '실행'}</button>
          {output && <button className="ghost" onClick={() => setOutput('')}>지우기</button>}
        </div>
        {output && <pre className="code output">{output}</pre>}
      </section>

      <section className="home-section" id="resources">
        <h2>Resources</h2>
        <p className="muted">항목을 누르면 그 데이터를 볼 수 있어요. 모든 값은 구글 시트에서 실시간으로 읽어요.</p>
        <div className="res-list">
          {RESOURCES.map((r) => (
            <button key={r.name} className="res-item" onClick={() => go('/resources/' + r.name)}>
              <span className="res-path">/{r.name}</span>
              <span className="res-title">{r.title}</span>
              <span className="res-desc">{r.desc}</span>
              <span className="res-count">
                {counts[r.name] == null ? '…' : r.name === 'summary' ? `${counts.summary.toLocaleString()}마리` : `${counts[r.name]}${r.unit}`}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="home-section">
        <h2>주소 예시</h2>
        <p className="muted">웹앱 주소 뒤에 붙여서 쓰면 돼요. 누르면 결과를 볼 수 있어요.</p>
        <div className="routes">
          {routes.map((r) => (
            <button key={r.path} className="route" onClick={() => go(r.to)}>
              <span className={`method ${r.method.toLowerCase()}`}>{r.method}</span>
              <code>{r.path}</code>
              {r.note && <span className="muted">{r.note}</span>}
            </button>
          ))}
        </div>
      </section>

      <footer className="home-foot">
        데이터: 서울열린데이터광장 「서울시 유기동물보호 현황 통계」(2025) · 호랑이·토끼·이구아나 등 추가 동물 수치는 과제용 가상 데이터
      </footer>
    </div>
  );
}
