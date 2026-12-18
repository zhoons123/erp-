// dist-gas/index.html → ../Dashboard.html (clasp push 대상)
import { copyFileSync } from 'node:fs'
copyFileSync('dist-gas/index.html', '../Dashboard.html')
console.log('Dashboard.html 갱신 완료')
