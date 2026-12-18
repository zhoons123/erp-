import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { OUTCOMES } from '../api.js';
import { OUTCOME_COLORS } from './colors.js';

/** 선택 범위의 처리결과 비율 */
export default function OutcomePie({ scope }) {
  const animals = Object.keys(scope.animals);
  const data = OUTCOMES.map((o) => ({
    name: o.label,
    key: o.key,
    value: animals.reduce((s, a) => s + scope.animals[a][o.key], 0),
  }));
  return (
    <section className="card">
      <div className="card-head"><h2>처리결과 비율 · {scope.district}</h2></div>
      <ResponsiveContainer width="100%" height={320}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} paddingAngle={2}
            label={({ percent }) => `${(percent * 100).toFixed(0)}%`} isAnimationActive={false}>
            {data.map((d) => <Cell key={d.key} fill={OUTCOME_COLORS[d.key]} />)}
          </Pie>
          <Tooltip formatter={(v) => `${v.toLocaleString()}마리`} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </section>
  );
}
