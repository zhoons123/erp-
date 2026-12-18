/** 추가한 기록 목록 — 수정 / 삭제 */
export default function RecordList({ records, filterDistrict, saving, onEdit, onDelete, emptiesAnimal = () => false }) {
  const list = filterDistrict ? records.filter((r) => r.district === filterDistrict) : records;
  return (
    <section className="card">
      <div className="card-head">
        <h2>추가 기록 {filterDistrict ? `· ${filterDistrict}` : ''}</h2>
        <span className="muted">{list.length}건</span>
      </div>
      <div className="scroll short">
        <table className="grid">
          <thead>
            <tr><th>등록일시</th><th>자치구</th><th>동물</th><th>처리결과</th><th>수량</th><th>메모</th><th></th></tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.createdAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td>{r.district}</td>
                <td>{r.animal}</td>
                <td>{r.outcome}</td>
                <td className="num">{r.qty}</td>
                <td className="memo">{r.memo}</td>
                <td className="row-actions">
                  <button className="link" disabled={saving} onClick={() => onEdit(r)}>수정</button>
                  <button className="link danger" disabled={saving}
                    onClick={() => confirm(
                      `${r.district} ${r.animal} ${r.outcome} ${r.qty}마리 기록을 삭제할까요?` +
                      (emptiesAnimal(r) ? `\n\n삭제하면 '${r.animal}' 숫자가 0이 되어 '${r.animal}' 종류도 자동으로 삭제돼요.` : ''),
                    ) && onDelete(r)}>삭제</button>
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={7} className="empty">아직 추가한 기록이 없어요</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
