import { motion } from 'framer-motion';
import type { Burbuja } from '../../store/useJuego';

/** Resalta la palabra del canto dentro del último verso. */
function VersoResaltado({ verso, palabra }: { verso: string; palabra: string | null }) {
  if (!palabra) return <>{verso}</>;
  const i = verso.toLowerCase().lastIndexOf(palabra);
  if (i < 0) return <>{verso}</>;
  return (
    <>
      {verso.slice(0, i)}
      <strong className="canto-resaltado">{verso.slice(i, i + palabra.length)}</strong>
      {verso.slice(i + palabra.length)}
    </>
  );
}

/** Globo de diálogo: el nombre del canto en grande o la frase verso por verso. */
export default function Globo({
  burbuja,
  lado,
}: {
  burbuja: Burbuja;
  lado: 'izquierda' | 'abajo';
}) {
  const { versos } = burbuja;
  return (
    <motion.div
      key={burbuja.id}
      className={`globo globo-${lado} ${versos ? 'globo-verso' : ''}`}
      initial={{
        opacity: 0,
        scale: 0.7,
        x: lado === 'izquierda' ? -10 : 0,
        y: lado === 'abajo' ? 10 : 0,
      }}
      animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 22 }}
    >
      {versos ? (
        versos.map((v, i) => (
          <motion.p
            key={i}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.75 }}
          >
            {i === versos.length - 1 ? <VersoResaltado verso={v} palabra={burbuja.resaltar} /> : v}
          </motion.p>
        ))
      ) : (
        <span className="globo-titulo">{burbuja.titulo}</span>
      )}
    </motion.div>
  );
}
