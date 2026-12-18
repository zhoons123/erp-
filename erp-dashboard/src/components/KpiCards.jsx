import { OUTCOMES } from '../api.js';

const pct = (n, d) => (d ? ((n / d) * 100).toFixed(1) : '0.0');

/** 선택한 범위(서울 전체 또는 자치구)의 KPI 카드 */
export default function KpiCards({ scope, newCount }) {
  const sum = (key) => Object.values(scope.animals).reduce((s, a) => s + a[key], 0);
  const total = scope.total;

  const cards = [
    { label: '총 처리 두수', value: total.toLocaleString(), sub: `${scope.district} 기준` },
    ...OUTCOMES.map((o) => ({
      label: o.label,
      value: sum(o.key).toLocaleString(),
      sub: `전체의 ${pct(sum(o.key), total)}%`,
      tone: o.key === 'died' ? 'warn' : o.key === 'adopted' ? 'good' : '',
    })),
    { label: '신규 기록 (2025 이후)', value: newCount.toLocaleString(), sub: '화면에서 추가한 두수' },
  ];

  return (
    <section className="kpis">
      {cards.map((c) => (
        <div key={c.label} className={`kpi ${c.tone || ''}`}>
          <div className="kpi-label">{c.label}</div>
          <div className="kpi-value">{c.value}</div>
          <div className="kpi-sub">{c.sub}</div>
        </div>
      ))}
    </section>
  );
}
