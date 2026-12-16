import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore';
import { onlineDisponible } from '../net/supabase';

export default function Portada() {
  const online = useAppStore((s) => s.online);

  return (
    <div className="portada">
      <motion.h1
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      >
        Truco Oriental 3D
      </motion.h1>
      <motion.p
        className="subtitulo"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6, duration: 0.8 }}
      >
        ¡Hola, mundo! La pulpería está abriendo sus puertas…
      </motion.p>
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
