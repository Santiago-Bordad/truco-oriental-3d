import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import Portada from './ui/Portada';
import HUD from './ui/juego/HUD';
import Opciones from './ui/Opciones';
import Creditos from './ui/Creditos';
import ModoPrueba from './ui/ModoPrueba';
import { useAppStore } from './store/useAppStore';
import { useGraficos } from './store/useGraficos';
import { useJuego } from './store/useJuego';
import { cargarFrases } from './game/frases';
import { iniciarMusica } from './audio/musica';

const EscenaMenu = lazy(() => import('./scenes/EscenaMenu'));
const EscenaJuego = lazy(() => import('./scenes/juego/EscenaJuego'));

type Ventana = 'opciones' | 'creditos' | null;

export default function App() {
  const setOnline = useAppStore((s) => s.setOnline);
  const pantalla = useAppStore((s) => s.pantalla);
  const irA = useAppStore((s) => s.irA);
  const calidad = useGraficos((s) => s.calidad);
  const iniciar = useJuego((s) => s.iniciar);
  const salir = useJuego((s) => s.salir);
  const [ventana, setVentana] = useState<Ventana>(null);

  useEffect(() => {
    void cargarFrases();
    iniciarMusica();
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
      {pantalla === 'juego' && (
        <HUD
          onOpciones={() => setVentana('opciones')}
          onSalir={() => {
            salir();
            irA('inicio');
          }}
        />
      )}
      {pantalla === 'inicio' && (
        <Portada
          onJugar={(opciones) => {
            iniciar(opciones);
            irA('juego');
          }}
          onPrueba={() => irA('prueba')}
          onOpciones={() => setVentana('opciones')}
          onCreditos={() => setVentana('creditos')}
        />
      )}
      {pantalla === 'prueba' && (
        <ModoPrueba
          onVolver={() => irA('inicio')}
          onJugar={(escenario, dificultad) => {
            iniciar({ puntosTotales: escenario.puntosTotales, dificultad, escenario });
            irA('juego');
          }}
        />
      )}
      <AnimatePresence>
        {ventana === 'opciones' && <Opciones key="o" onCerrar={() => setVentana(null)} />}
        {ventana === 'creditos' && <Creditos key="c" onCerrar={() => setVentana(null)} />}
      </AnimatePresence>
    </main>
  );
}
