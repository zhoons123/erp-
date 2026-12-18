import { OUTCOMES } from '../api.js';

/** 선택 범위의 동물 × 처리결과 표 */
export default function DistrictDetail({ scope }) {
  const animals = Object.keys(scope.animals);
  return (
    <section className="card">
      <div className="card-head"><h2>{scope.district} 상세</h2></div>
      <table className="grid">
        <thead>
          <tr>
            <th>동물</th>
            {OUTCOMES.map((o) => <th key={o.key}>{o.label}</th>)}
            <th>소계</th>
          </tr>
        </thead>
        <tbody>
          {animals.map((a) => (
            <tr key={a}>
              <td>{a}</td>
              {OUTCOMES.map((o) => <td key={o.key} className="num">{scope.animals[a][o.key].toLocaleString()}</td>)}
              <td className="num strong">{scope.animals[a].total.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>합계</td>
            {OUTCOMES.map((o) => (
              <td key={o.key} className="num">
                {animals.reduce((s, a) => s + scope.animals[a][o.key], 0).toLocaleString()}
              </td>
            ))}
            <td className="num strong">{scope.total.toLocaleString()}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
