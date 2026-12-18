import { useEffect, useState } from 'react';
import { OUTCOMES } from '../api.js';

const blank = (district, animal) => ({ district: district || '', animal: animal || '', outcome: OUTCOMES[0].label, qty: 1, memo: '' });

/** 동물 추가 / 기록 수정 폼 */
export default function RecordForm({ districtNames, animals, protectedAnimals = [], defaultDistrict, editing, saving, onSubmit, onCancel, onAddAnimal, onDeleteAnimal }) {
  const [form, setForm] = useState(blank(defaultDistrict, animals[0]));
  const [newAnimal, setNewAnimal] = useState('');

  const addAnimal = () => {
    const name = newAnimal.trim();
    if (!name || saving) return;
    onAddAnimal(name).then((ok) => {
      if (!ok) return;
      setNewAnimal('');
      setForm((f) => ({ ...f, animal: name })); // 방금 추가한 동물을 바로 선택
    });
  };

  const animalsKey = animals.join('|');
  useEffect(() => {
    setForm(editing ? { ...editing } : (f) => ({ ...blank(defaultDistrict, animals[0]), animal: animals.includes(f.animal) ? f.animal : animals[0], outcome: f.outcome }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, defaultDistrict, animalsKey]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = form.district && form.animal && Number(form.qty) >= 1 && Number.isInteger(Number(form.qty));

  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    onSubmit({ ...form, qty: Number(form.qty) }).then((ok) => ok && !editing && setForm((f) => ({ ...f, qty: 1, memo: '' })));
  };

  return (
    <section className="card">
      <div className="card-head"><h2>{editing ? '기록 수정' : '동물 추가'}</h2></div>
      <form className="form" onSubmit={submit}>
        <label>자치구
          <select value={form.district} onChange={set('district')} required>
            <option value="" disabled>선택</option>
            {districtNames.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label>동물
          <select value={form.animal} onChange={set('animal')}>
            {animals.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
        <label>처리결과
          <select value={form.outcome} onChange={set('outcome')}>
            {OUTCOMES.map((o) => <option key={o.key}>{o.label}</option>)}
          </select>
        </label>
        <label>수량
          <input type="number" min="1" step="1" value={form.qty} onChange={set('qty')} />
        </label>
        <label className="wide">메모
          <input value={form.memo} onChange={set('memo')} placeholder="선택 입력" />
        </label>
        <div className="wide add-animal">
          <span>목록에 없는 동물</span>
          <input value={newAnimal} maxLength={10} placeholder="새 동물 이름 (예: 햄스터)"
            onChange={(e) => setNewAnimal(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAnimal(); } }} />
          <button type="button" className="ghost" disabled={!newAnimal.trim() || saving} onClick={addAnimal}>동물 종류 추가</button>
        </div>
        <div className="wide animal-chips">
          <span>등록된 동물</span>
          {animals.map((a) => (
            <span key={a} className="chip">
              {a}
              {!protectedAnimals.includes(a) && (
                <button type="button" className="chip-x" title={`${a} 종류 삭제`} aria-label={`${a} 종류 삭제`}
                  disabled={saving} onClick={() => onDeleteAnimal(a)}>×</button>
              )}
            </span>
          ))}
        </div>
        <div className="actions">
          {editing && <button type="button" className="ghost" onClick={onCancel}>취소</button>}
          <button type="submit" disabled={!valid || saving}>{saving ? '저장 중…' : editing ? '수정 저장' : '추가'}</button>
        </div>
      </form>
    </section>
  );
}
