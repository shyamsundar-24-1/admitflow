import { useEffect, useState } from 'react';
import { ClientDashboard } from './pages/ClientDashboard';
import { CommandCenter } from './pages/CommandCenter';
import { DemoSimulator } from './pages/DemoSimulator';

export function navigate(to: string): void {
  window.history.pushState({}, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export default function App() {
  const [path, setPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const demoMatch = path.match(/^\/demo\/([^/]+)$/);
  if (demoMatch) {
    return <DemoSimulator slug={decodeURIComponent(demoMatch[1])} onNavigate={navigate} />;
  }

  const dashMatch = path.match(/^\/dashboard\/([^/]+)$/);
  if (dashMatch) {
    return <ClientDashboard slug={decodeURIComponent(dashMatch[1])} onNavigate={navigate} />;
  }

  return <CommandCenter onNavigate={navigate} />;
}
