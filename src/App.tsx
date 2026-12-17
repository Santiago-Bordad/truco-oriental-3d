import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import Portada from './ui/Portada';
import HUD from './ui/juego/HUD';
import Opciones from './ui/Opciones';
import Creditos from './ui/Creditos';
import ModoPrueba from './ui/ModoPrueba';
import MenuPausa from './ui/juego/MenuPausa';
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
  const pausado = useJuego((s) => s.pausado);
  const pausar = useJuego((s) => s.pausar);
  const [ventana, setVentana] = useState<Ventana>(null);

  const salirDeLaPartida = () => {
    setVentana(null);
    salir();
    irA('inicio');
  };

  // Esc: cierra la ventana abierta; si no hay, abre o cierra el menú de pausa.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (ventana) setVentana(null);
      else if (pantalla === 'juego') pausar(!useJuego.getState().pausado);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ventana, pantalla, pausar]);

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
      {pantalla === 'juego' && <HUD onMenu={() => pausar(true)} onSalir={salirDeLaPartida} />}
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
        {pantalla === 'juego' && pausado && (
          <MenuPausa
            key="pausa"
            onVolver={() => pausar(false)}
            onOpciones={() => setVentana('opciones')}
            onSalir={salirDeLaPartida}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {ventana === 'opciones' && <Opciones key="o" onCerrar={() => setVentana(null)} />}
        {ventana === 'creditos' && <Creditos key="c" onCerrar={() => setVentana(null)} />}
      </AnimatePresence>
    </main>
  );
}
