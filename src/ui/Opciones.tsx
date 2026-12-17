import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useOpciones, VELOCIDAD_VOZ_MAX } from '../store/useOpciones';
import ControlesVolumen, { Deslizador, Interruptor } from './ControlesVolumen';
import { useGraficos, type Calidad } from '../store/useGraficos';
import { alCargarVoces, decir, hayVoz, vocesEnEspanol } from '../audio/voz';

const CALIDADES: { id: Calidad; nombre: string }[] = [
  { id: 'baja', nombre: 'Baja' },
  { id: 'media', nombre: 'Media' },
  { id: 'alta', nombre: 'Alta' },
];

/** Ventana de Opciones: sonido, voz, gráficos y modo de prueba. Sirve en el menú y en la mesa. */
export default function Opciones({ onCerrar }: { onCerrar: () => void }) {
  const o = useOpciones();
  const { calidad, elegidaPorUsuario, elegirCalidad } = useGraficos();
  const [voces, setVoces] = useState(() => vocesEnEspanol());
  useEffect(() => alCargarVoces(() => setVoces(vocesEnEspanol())), []);

  return (
    <motion.div
      className="modal-fondo"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCerrar}
    >
      <motion.div
        className="modal"
        role="dialog"
        aria-label="Opciones"
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-cabeza">
          <h2>Opciones</h2>
          <button type="button" className="cerrar" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </header>

        <section className="seccion-opciones">
          <h3>Sonido</h3>
          <ControlesVolumen />
          {hayVoz() ? (
            <>
              <div className="fila-opcion">
                <span>Velocidad de la voz</span>
                <Deslizador
                  etiqueta="Velocidad de la voz"
                  min={0.5}
                  max={VELOCIDAD_VOZ_MAX}
                  paso={0.05}
                  valor={o.velocidadVoz}
                  deshabilitado={!o.voz}
                  onCambiar={(v) => o.cambiar({ velocidadVoz: v })}
                />
                <span className="valor">{o.velocidadVoz.toFixed(2)}×</span>
              </div>
              <div className="fila-opcion">
                <span>Voz</span>
                <select
                  value={o.nombreVoz ?? ''}
                  disabled={!o.voz}
                  onChange={(e) => o.cambiar({ nombreVoz: e.target.value || null })}
                >
                  <option value="">Automática (la más rioplatense)</option>
                  {voces.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!o.voz}
                  onClick={() => decir('¡Truco! Y si no te gusta, cebate otro mate.', true)}
                >
                  Probar
                </button>
              </div>
              {voces.length === 0 && (
                <p className="nota">
                  Tu navegador no tiene voces en español instaladas: se va a usar la que haya.
                </p>
              )}
            </>
          ) : (
            <p className="nota">Este navegador no puede leer en voz alta.</p>
          )}
        </section>

        <section className="seccion-opciones">
          <h3>Gráficos{elegidaPorUsuario ? '' : ' (elegidos solos)'}</h3>
          <div className="chips">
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
        </section>

        <section className="seccion-opciones">
          <h3>Avanzado</h3>
          <div className="fila-opcion">
            <span>
              Modo de prueba
              <small>Elegís las cartas, la muestra y el puntaje para probar reglas.</small>
            </span>
            <Interruptor
              etiqueta="Modo de prueba"
              activo={o.modoPrueba}
              onCambiar={(v) => o.cambiar({ modoPrueba: v })}
            />
          </div>
        </section>
      </motion.div>
    </motion.div>
  );
}
