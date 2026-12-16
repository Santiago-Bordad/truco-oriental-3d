import { Suspense, lazy, useEffect } from 'react';
import Portada from './ui/Portada';
import HUD from './ui/juego/HUD';
import { useAppStore } from './store/useAppStore';
import { useGraficos } from './store/useGraficos';
import { useJuego } from './store/useJuego';
import { cargarFrases } from './game/frases';

const EscenaMenu = lazy(() => import('./scenes/EscenaMenu'));
const EscenaJuego = lazy(() => import('./scenes/juego/EscenaJuego'));

export default function App() {
  const setOnline = useAppStore((s) => s.setOnline);
  const pantalla = useAppStore((s) => s.pantalla);
  const irA = useAppStore((s) => s.irA);
  const calidad = useGraficos((s) => s.calidad);
  const iniciar = useJuego((s) => s.iniciar);
  const salir = useJuego((s) => s.salir);

  useEffect(() => {
    void cargarFrases();
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [setOnline]);

  const clases = ['app', calidad === 'baja' ? 'ligero' : '', pantalla === 'juego' ? 'en-juego' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <main className={clases}>
      <div className="escena">
        <Suspense fallback={null}>
          {pantalla === 'juego' ? <EscenaJuego /> : <EscenaMenu />}
        </Suspense>
      </div>
      {pantalla === 'juego' ? (
        <HUD
          onSalir={() => {
            salir();
            irA('inicio');
          }}
        />
      ) : (
        <Portada
          onJugar={(config) => {
            iniciar(config);
            irA('juego');
          }}
        />
      )}
    </main>
  );
}
