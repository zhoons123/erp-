import { useEffect, useState } from 'react';
import App from './App.jsx';
import Home from './pages/Home.jsx';
import ResourceView from './pages/ResourceView.jsx';

// 주소 뒤 # 으로 화면을 나눈다 (웹앱 화면 안에서도 동작)
//   #/                         첫 화면
//   #/dashboard                대시보드
//   #/resources/districts      항목 목록
//   #/resources/districts/강남구  항목 하나
function parse(hash) {
  const parts = decodeURIComponent(hash.replace(/^#\/?/, '')).split('/').filter(Boolean);
  if (parts[0] === 'dashboard') return { page: 'dashboard' };
  if (parts[0] === 'resources' && parts[1]) return { page: 'resource', name: parts[1], id: parts[2] };
  return { page: 'home' };
}

export default function Root() {
  const [route, setRoute] = useState(() => parse(window.location.hash));

  useEffect(() => {
    const onHash = () => setRoute(parse(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (path) => {
    const next = '#' + path;
    try {
      if (window.location.hash !== next) window.location.hash = next;
    } catch {
      /* 주소를 바꿀 수 없는 환경이면 화면만 바꾼다 */
    }
    setRoute(parse(next));
    window.scrollTo(0, 0);
  };

  if (route.page === 'dashboard') return <App onHome={() => go('/')} />;
  if (route.page === 'resource') return <ResourceView name={route.name} id={route.id} go={go} />;
  return <Home go={go} />;
}
