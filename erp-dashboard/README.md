# 유기동물 보호 현황 미니 ERP (React)

서울시 자치구별 유기동물 처리 현황(2025 통계)에 새로 들어온 동물 기록을 더해 관리하는 대시보드.

- 데이터: Google Sheets (`원본` + `기록` → `현황`)
- 백엔드: Apps Script 웹앱 (`../Code.js` (clasp 프로젝트))
- 프론트: React + Vite + Recharts

## 실행

```bash
npm install
npm run dev
```

## Apps Script 연결

1. Apps Script 편집기 → 배포 → 새 배포 → 웹 앱 (실행: 나 / 액세스: 모든 사용자)
2. 나온 `…/exec` 주소를 이 폴더의 `.env` 파일에 넣는다.

   ```
   VITE_API_URL=https://script.google.com/macros/s/배포ID/exec
   ```
3. `npm run dev` 를 다시 실행한다. 상단의 "샘플 모드" 안내가 사라지면 연결된 것.

`.env` 가 없으면 샘플 모드로 동작한다 (브라우저 안에서만 저장, 새로고침 시 초기화).

## 구성

| 파일 | 역할 |
|---|---|
| `src/App.jsx` | 상태 관리(useState/useEffect), 불러오기·저장 |
| `src/api.js` | Apps Script GET/POST, 샘플 모드 |
| `components/KpiCards.jsx` | 총 처리 두수 · 처리결과별 두수와 비율 · 신규 기록 |
| `components/DistrictChart.jsx` | 자치구별 누적 막대 (동물별 / 처리결과별) |
| `components/OutcomePie.jsx` | 처리결과 비율 도넛 |
| `components/DistrictDetail.jsx` | 선택 자치구의 동물 × 처리결과 표 |
| `components/DistrictTable.jsx` | 자치구 목록 (검색 · 정렬 · 선택) |
| `components/RecordForm.jsx` | 동물 추가 / 기록 수정 폼 |
| `components/RecordList.jsx` | 추가 기록 목록 (수정 · 삭제) |
