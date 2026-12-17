import { motion } from 'framer-motion';
import ControlesVolumen from '../ControlesVolumen';

/** Menú de pausa (Esc o ☰): volumen, opciones y salir. El juego queda detenido mientras está abierto. */
export default function MenuPausa({
  onVolver,
  onOpciones,
  onSalir,
}: {
  onVolver: () => void;
  onOpciones: () => void;
  onSalir: () => void;
}) {
  return (
    <motion.div
      className="modal-fondo"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onVolver}
    >
      <motion.div
        className="modal menu-pausa"
        role="dialog"
        aria-label="Pausa"
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-cabeza">
          <h2>Pausa</h2>
        </header>
        <section className="seccion-opciones">
          <h3>Volumen</h3>
          <ControlesVolumen />
        </section>
        <div className="menu-pausa-botones">
          <button type="button" className="primario" onClick={onVolver} autoFocus>
            Volver al juego
          </button>
          <button type="button" onClick={onOpciones}>
            Configuración
          </button>
          <button type="button" className="salir-partida" onClick={onSalir}>
            Salir de la partida
          </button>
        </div>
        <p className="nota">Esc para volver.</p>
      </motion.div>
    </motion.div>
  );
}
