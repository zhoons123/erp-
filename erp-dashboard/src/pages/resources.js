// 첫 화면과 항목 화면이 같이 쓰는 Resources 설명
export const RESOURCES = [
  { name: 'districts', title: '자치구별 현황', unit: '개 자치구', desc: '25개 자치구마다 동물별·처리결과별 숫자', example: '강남구' },
  { name: 'animals', title: '동물 종류', unit: '종', desc: '동물 종류별 서울 전체 합계', example: '토끼' },
  { name: 'outcomes', title: '처리결과', unit: '가지', desc: '인도 · 입양 · 폐사안락사 · 계류방사 합계' },
  { name: 'records', title: '추가 기록', unit: '건', desc: '대시보드에서 입력한 기록 (등록일시 · 수량 · 메모)' },
  { name: 'summary', title: '서울시 합계', unit: '', desc: '서울 전체를 동물 × 처리결과로 합친 값' },
];

export const findResource = (name) => RESOURCES.find((r) => r.name === name);
