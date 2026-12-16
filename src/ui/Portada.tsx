import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore';
import { onlineDisponible } from '../net/supabase';
import { useGraficos, type Calidad } from '../store/useGraficos';

const CALIDADES: { id: Calidad; nombre: string }[] = [
  { id: 'baja', nombre: 'Baja' },
  { id: 'media', nombre: 'Media' },
  { id: 'alta', nombre: 'Alta' },
];

export default function Portada() {
  const online = useAppStore((s) => s.online);
  const { calidad, elegidaPorUsuario, renderSoftware, elegirCalidad } = useGraficos();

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
