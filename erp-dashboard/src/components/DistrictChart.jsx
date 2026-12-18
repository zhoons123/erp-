import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';
import { OUTCOMES } from '../api.js';
import { animalColor, OUTCOME_COLORS } from './colors.js';

/** 자치구별 누적 막대 — 동물별 / 처리결과별 전환 */
export default function DistrictChart({ districts, selected, onSelect }) {
  const [mode, setMode] = useState('animal');
  const animals = Object.keys(districts[0]?.animals || {});

  const rows = districts.map((d) => {
    const row = { name: d.district, total: d.total };
    if (mode === 'animal') animals.forEach((a) => (row[a] = d.animals[a].total));
    else OUTCOMES.forEach((o) => (row[o.label] = animals.reduce((s, a) => s + d.animals[a][o.key], 0)));
    return row;
  });

  const series =
    mode === 'animal'
      ? animals.map((a, i) => ({ key: a, color: animalColor(a, i) }))
      : OUTCOMES.map((o) => ({ key: o.label, color: OUTCOME_COLORS[o.key] }));

  return (
    <section className="card">
      <div className="card-head">
        <h2>자치구별 처리 두수</h2>
        <div className="seg">
          <button className={mode === 'animal' ? 'on' : ''} onClick={() => setMode('animal')}>동물별</button>
          <button className={mode === 'outcome' ? 'on' : ''} onClick={() => setMode('outcome')}>처리결과별</button>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 40 }}
          onClick={(e) => e?.activeLabel && onSelect(e.activeLabel)}>
          <CartesianGrid vertical={false} stroke="#eceef1" />
          <XAxis dataKey="name" angle={-45} textAnchor="end" interval={0} tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip />
          <Legend verticalAlign="top" height={30} />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} stackId="a" fill={s.color} cursor="pointer"
              fillOpacity={1} isAnimationActive={false}
              shape={(p) => <rect x={p.x} y={p.y} width={p.width} height={p.height} fill={s.color}
                opacity={!selected || p.payload.name === selected ? 1 : 0.35} />} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <p className="hint">막대를 누르면 그 자치구를 선택해요.</p>
    </section>
  );
}
