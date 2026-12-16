import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore';
import { onlineDisponible } from '../net/supabase';
import { useGraficos, type Calidad } from '../store/useGraficos';
import { PUNTOS_PRESET } from '../engine/config';

const CALIDADES: { id: Calidad; nombre: string }[] = [
  { id: 'baja', nombre: 'Baja' },
  { id: 'media', nombre: 'Media' },
  { id: 'alta', nombre: 'Alta' },
];

export default function Portada({
  onJugar,
}: {
  onJugar: (config: { puntosTotales: number; conFlor: boolean }) => void;
}) {
  const online = useAppStore((s) => s.online);
  const { calidad, elegidaPorUsuario, renderSoftware, elegirCalidad } = useGraficos();
  const [configurando, setConfigurando] = useState(false);
  const [puntos, setPuntos] = useState(30);
  const [conFlor, setConFlor] = useState(true);

  return (
    <div className="portada">
      <motion.header
        className="titulo"
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: 'easeOut' }}
      >
        <h1>
          <span className="titulo-truco">Truco</span>
          <span className="titulo-uy">UY</span>
        </h1>
        <motion.div
          className="titulo-adorno"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.5, duration: 0.9, ease: 'easeOut' }}
          aria-hidden
        >
          <span />
          <i>◆</i>
          <span />
        </motion.div>
        <motion.p
          className="titulo-lema"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.9 }}
        >
          Envido · Flor · Truco
        </motion.p>
      </motion.header>

      <motion.nav
        className="menu"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.1, duration: 0.6 }}
      >
        <AnimatePresence mode="wait">
          {!configurando ? (
            <motion.div key="botones" className="menu-botones" exit={{ opacity: 0 }}>
              <button
                type="button"
                className="menu-principal"
                onClick={() => setConfigurando(true)}
              >
                Jugar contra la máquina
              </button>
              <button type="button" disabled>
                Online · próximamente
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="config"
              className="menu-config"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <h2>Configurar partida</h2>
              <div className="opcion">
                <span>A cuántos puntos</span>
                <div className="chips">
                  {PUNTOS_PRESET.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={p === puntos ? 'activo' : ''}
                      onClick={() => setPuntos(p)}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="opcion">
                <span>Flor</span>
                <div className="chips">
                  <button
                    type="button"
                    className={conFlor ? 'activo' : ''}
                    onClick={() => setConFlor(true)}
                  >
                    Con flor
                  </button>
                  <button
                    type="button"
                    className={!conFlor ? 'activo' : ''}
                    onClick={() => setConFlor(false)}
                  >
                    Sin flor
                  </button>
                </div>
              </div>
              <p className="opcion-nota">
                1 contra 1 contra Don Ramón. Malas y buenas de {Math.ceil(puntos / 2)}.
              </p>
              <div className="fila">
                <button type="button" onClick={() => setConfigurando(false)}>
                  Volver
                </button>
                <button
                  type="button"
                  className="menu-principal"
                  onClick={() => onJugar({ puntosTotales: puntos, conFlor })}
                >
                  ¡A jugar!
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      <div className="pie">
        {renderSoftware && (
          <p className="aviso">
            Tu navegador está dibujando sin placa de video y el juego va a andar lento. Activá la
            “aceleración por hardware” en la configuración del navegador.
          </p>
        )}
        <div className="calidad" role="group" aria-label="Calidad gráfica">
          <span>Gráficos{elegidaPorUsuario ? '' : ' (auto)'}:</span>
          {CALIDADES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={c.id === calidad ? 'activo' : ''}
              aria-pressed={c.id === calidad}
              onClick={() => elegirCalidad(c.id)}
            >
              {c.nombre}
            </button>
          ))}
        </div>
        <div className="estado">
          <span className={online ? 'punto verde' : 'punto gris'} />
          {online ? 'Con conexión' : 'Sin conexión (modo offline)'}
          {' · '}
          {onlineDisponible ? 'Servidor configurado' : 'Servidor aún sin configurar'}
          {' · '}v{__APP_VERSION__}
        </div>
      </div>
    </div>
  );
}
