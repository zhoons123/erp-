const ANIMAL_PALETTE = { 개: '#3b6fd8', 고양이: '#e8833a', 기타: '#7a9a6b', 호랑이: '#c9a227', 토끼: '#b06ab3', 이구아나: '#2aa198' };
const EXTRA = ['#5b8def', '#d9534f', '#8e6c8a', '#4f9d9d', '#a0785a', '#6c757d'];
export const animalColor = (name, i = 0) => ANIMAL_PALETTE[name] || EXTRA[i % EXTRA.length];
export const OUTCOME_COLORS = { returned: '#3b6fd8', adopted: '#2f9e6b', died: '#d64545', held: '#9aa3ad' };
