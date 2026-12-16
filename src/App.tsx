import { Suspense, lazy, useEffect } from 'react';
import Portada from './ui/Portada';
import { useAppStore } from './store/useAppStore';

const HolaMundoScene = lazy(() => import('./scenes/HolaMundoScene'));

export default function App() {
  const setOnline = useAppStore((s) => s.setOnline);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [setOnline]);

  return (
    <main className="app">
      <div className="escena">
        <Suspense fallback={null}>
          <HolaMundoScene />
        </Suspense>
      </div>
      <Portada />
    </main>
  );
}
