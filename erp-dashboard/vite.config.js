import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 일반 빌드: dist/
// npm run build:gas → JS·CSS를 HTML 한 파일에 담아 ../Dashboard.html 로 (웹앱 주소에서 보여줄 화면)
export default defineConfig(({ mode }) => {
  if (mode !== 'gas') return { plugins: [react()] }
  const env = loadEnv('development', process.cwd(), 'VITE_')
  return {
    plugins: [react(), viteSingleFile()],
    define: {
      // Apps Script 안에서는 google.script.run 으로 데이터를 읽으므로 API 주소는 비움
      'import.meta.env.VITE_API_URL': JSON.stringify(''),
      // 첫 화면의 '직접 실행해 보기'·주소 안내에 쓸 공개 주소
      'import.meta.env.VITE_WEBAPP_URL': JSON.stringify(env.VITE_WEBAPP_URL || env.VITE_API_URL || ''),
    },
    build: { outDir: 'dist-gas', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  }
})
