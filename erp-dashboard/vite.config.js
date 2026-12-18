import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 일반 빌드: dist/
// npm run build:gas → JS·CSS를 HTML 한 파일에 담아 ../Dashboard.html 로 (웹앱 주소에서 보여줄 화면)
export default defineConfig(({ mode }) => {
  if (mode !== 'gas') return { plugins: [react()] }
  return {
    plugins: [react(), viteSingleFile()],
    // Apps Script 안에서는 google.script.run 을 쓰므로 웹앱 주소를 넣지 않는다
    define: { 'import.meta.env.VITE_API_URL': JSON.stringify('') },
    build: { outDir: 'dist-gas', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  }
})
