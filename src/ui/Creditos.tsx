import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { urlCarta } from '../game/imagenes';

interface Fuentes {
  baraja: string;
  autores: string;
  licencia: string;
  fuente: string;
  cartas: { id: string; archivo: string; pagina: string; licencia: string }[];
}

export default function Creditos({ onCerrar }: { onCerrar: () => void }) {
  const [fuentes, setFuentes] = useState<Fuentes | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}cards/fuentes.json`)
      .then((r) => r.json() as Promise<Fuentes>)
      .then(setFuentes)
      .catch(() => setFuentes(null));
  }, []);

  return (
    <motion.div
      className="modal-fondo"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCerrar}
    >
      <motion.div
        className="modal creditos"
        role="dialog"
        aria-label="Créditos"
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-cabeza">
          <h2>Créditos</h2>
          <button type="button" className="cerrar" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </header>

        <section className="seccion-opciones">
          <h3>Cartas</h3>
          <div className="creditos-cartas">
            {['1e', '1b', '7e', '7o'].map((id) => (
              <img key={id} src={urlCarta(id)} alt="" loading="lazy" />
            ))}
          </div>
          <p>
            Baraja española de <strong>Heraclio Fournier</strong> (Vitoria, 1878), dibujada por{' '}
            <strong>Ignacio Díaz Olano</strong> y <strong>Emilio Soubrier</strong>. Las imágenes son
            de <strong>dominio público</strong> y vienen de Wikimedia Commons (Museo Fournier de
            Naipes de Álava).
          </p>
          {fuentes && (
            <details>
              <summary>Ver el origen de cada una de las 40 cartas</summary>
              <ul className="lista-fuentes">
                {fuentes.cartas.map((c) => (
                  <li key={c.id}>
                    <a href={c.pagina} target="_blank" rel="noreferrer">
                      {c.archivo}
                    </a>{' '}
                    · {c.licencia}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="nota">El dorso de las cartas es un diseño propio del juego.</p>
        </section>

        <section className="seccion-opciones">
          <h3>Música y voz</h3>
          <p>
            La milonga de fondo está compuesta y generada por código para este juego (guitarra
            sintetizada). La voz que lee los cantos es la de tu sistema (Web Speech API).
          </p>
        </section>

        <section className="seccion-opciones">
          <h3>Tipografías</h3>
          <p>
            Playfair Display (Claus Eggers Sørensen) y Cinzel (Natanael Gama), con licencia SIL Open
            Font License 1.1.
          </p>
        </section>

        <section className="seccion-opciones">
          <h3>Todo lo demás</h3>
          <p>
            La pulpería, la mesa, Don Ramón y los efectos están hechos por código. Las frases son
            versos tradicionales del truco y versos nuevos escritos para el juego.
          </p>
        </section>
      </motion.div>
    </motion.div>
  );
}
