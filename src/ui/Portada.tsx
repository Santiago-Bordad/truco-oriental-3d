import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore';
import { onlineDisponible } from '../net/supabase';

export default function Portada() {
  const online = useAppStore((s) => s.online);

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

      <div className="estado">
        <span className={online ? 'punto verde' : 'punto gris'} />
        {online ? 'Con conexión' : 'Sin conexión (modo offline)'}
        {' · '}
        {onlineDisponible ? 'Servidor configurado' : 'Servidor aún sin configurar'}
        {' · '}v{__APP_VERSION__}
      </div>
    </div>
  );
}
