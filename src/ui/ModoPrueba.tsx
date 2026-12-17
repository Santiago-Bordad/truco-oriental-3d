import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { idCarta, mazoCompleto, nombreCarta, parseCarta, type CartaId } from '../engine';
import { PUNTOS_PRESET } from '../engine/config';
import { DIFICULTADES, type Dificultad } from '../bot';
import {
  borrarEscenario,
  ESCENARIOS_ARMADOS,
  escenariosGuardados,
  guardarEscenario,
  validarEscenario,
  type Escenario,
} from '../game/escenarios';
import { urlCarta } from '../game/imagenes';

type Lugar = { quien: 'mias' | 'bot'; i: number } | { quien: 'muestra' };
const LUGARES: Lugar[] = [
  { quien: 'mias', i: 0 },
  { quien: 'mias', i: 1 },
  { quien: 'mias', i: 2 },
  { quien: 'bot', i: 0 },
  { quien: 'bot', i: 1 },
  { quien: 'bot', i: 2 },
  { quien: 'muestra' },
];

interface Borrador {
  nombre: string;
  mias: (CartaId | null)[];
  bot: (CartaId | null)[];
  muestra: CartaId | null;
  puntos: [number, number];
  puntosTotales: number;
  mano: 'yo' | 'bot';
}

const VACIO: Borrador = {
  nombre: '',
  mias: [null, null, null],
  bot: [null, null, null],
  muestra: null,
  puntos: [0, 0],
  puntosTotales: 30,
  mano: 'yo',
};

const PALOS: { letra: string; nombre: string }[] = [
  { letra: 'o', nombre: 'Oros' },
  { letra: 'c', nombre: 'Copas' },
  { letra: 'e', nombre: 'Espadas' },
  { letra: 'b', nombre: 'Bastos' },
];
const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

const leer = (b: Borrador, l: Lugar) => (l.quien === 'muestra' ? b.muestra : b[l.quien][l.i]!);
const mismo = (a: Lugar, b: Lugar) =>
  a.quien === b.quien && (a.quien === 'muestra' || (b.quien !== 'muestra' && a.i === b.i));

function poner(b: Borrador, l: Lugar, id: CartaId | null): Borrador {
  if (l.quien === 'muestra') return { ...b, muestra: id };
  const lista = [...b[l.quien]];
  lista[l.i] = id;
  return { ...b, [l.quien]: lista };
}

function aBorrador(e: Escenario): Borrador {
  return { ...e, mias: [...e.mias], bot: [...e.bot], puntos: [...e.puntos] };
}

function aEscenario(b: Borrador): Escenario | null {
  if (b.mias.includes(null) || b.bot.includes(null) || !b.muestra) return null;
  return {
    ...b,
    nombre: b.nombre || 'Sin nombre',
    mias: b.mias as CartaId[],
    bot: b.bot as CartaId[],
    muestra: b.muestra,
  };
}

/** Pantalla del Modo de prueba: armás la primera mano a gusto y la jugás. */
export default function ModoPrueba({
  onJugar,
  onVolver,
}: {
  onJugar: (escenario: Escenario, dificultad: Dificultad) => void;
  onVolver: () => void;
}) {
  const [b, setB] = useState<Borrador>(() => aBorrador(ESCENARIOS_ARMADOS[0]!));
  const [lugar, setLugar] = useState<Lugar>({ quien: 'mias', i: 0 });
  const [dificultad, setDificultad] = useState<Dificultad>('medio');
  const [guardados, setGuardados] = useState(() => escenariosGuardados());

  const usadas = useMemo(
    () => new Set([...b.mias, ...b.bot, b.muestra].filter((x): x is CartaId => !!x)),
    [b],
  );
  const escenario = aEscenario(b);
  const problema = escenario ? validarEscenario(escenario) : 'Faltan cartas por elegir.';

  /** Pone la carta en el lugar elegido (si ya estaba en otro, la saca de ahí). */
  const elegir = (id: CartaId) => {
    let nuevo = b;
    for (const l of LUGARES) if (leer(nuevo, l) === id) nuevo = poner(nuevo, l, null);
    nuevo = poner(nuevo, lugar, id);
    setB(nuevo);
    const siguiente = LUGARES.find((l) => !leer(nuevo, l) && !mismo(l, lugar));
    if (siguiente) setLugar(siguiente);
  };

  const completarAlAzar = () => {
    const libres = mazoCompleto()
      .map(idCarta)
      .filter((id) => !usadas.has(id))
      .sort(() => Math.random() - 0.5);
    let nuevo = b;
    for (const l of LUGARES) if (!leer(nuevo, l)) nuevo = poner(nuevo, l, libres.pop()!);
    setB(nuevo);
  };

  const cargar = (e: Escenario) => {
    setB(aBorrador(e));
    setLugar({ quien: 'mias', i: 0 });
  };

  const hueco = (l: Lugar, titulo: string, key?: number) => {
    const id = leer(b, l);
    const activo = mismo(l, lugar);
    return (
      <button
        key={key}
        type="button"
        className={`hueco ${activo ? 'activo' : ''} ${id ? 'lleno' : ''}`}
        onClick={() => setLugar(l)}
        onDoubleClick={() => setB(poner(b, l, null))}
        title={id ? `${nombreCarta(parseCarta(id))} (doble clic para sacarla)` : titulo}
      >
        {id ? <img src={urlCarta(id)} alt={nombreCarta(parseCarta(id))} /> : <span>{titulo}</span>}
      </button>
    );
  };

  return (
    <motion.div className="prueba" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <header className="prueba-cabeza">
        <button type="button" onClick={onVolver}>
          ← Volver
        </button>
        <h2>Modo de prueba</h2>
        <select
          aria-label="Escenarios"
          value=""
          onChange={(e) => {
            const [tipo, nombre] = e.target.value.split('|');
            const lista = tipo === 'g' ? guardados : ESCENARIOS_ARMADOS;
            const esc = lista.find((x) => x.nombre === nombre);
            if (esc) cargar(esc);
          }}
        >
          <option value="">Cargar escenario…</option>
          <optgroup label="Armados">
            {ESCENARIOS_ARMADOS.map((e) => (
              <option key={e.nombre} value={`a|${e.nombre}`}>
                {e.nombre}
              </option>
            ))}
          </optgroup>
          {guardados.length > 0 && (
            <optgroup label="Tus escenarios">
              {guardados.map((e) => (
                <option key={e.nombre} value={`g|${e.nombre}`}>
                  {e.nombre}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </header>

      <div className="prueba-cuerpo">
        <div className="prueba-mesa">
          <div className="fila-huecos">
            <h3>Don Ramón</h3>
            {[0, 1, 2].map((i) => hueco({ quien: 'bot', i }, `Carta ${i + 1}`, i))}
          </div>
          <div className="fila-huecos">
            <h3>Muestra</h3>
            {hueco({ quien: 'muestra' }, 'Muestra')}
          </div>
          <div className="fila-huecos">
            <h3>Vos</h3>
            {[0, 1, 2].map((i) => hueco({ quien: 'mias', i }, `Carta ${i + 1}`, i))}
          </div>
          <div className="fila">
            <button type="button" onClick={completarAlAzar}>
              Completar al azar
            </button>
            <button
              type="button"
              onClick={() => setB({ ...VACIO, puntosTotales: b.puntosTotales })}
            >
              Vaciar
            </button>
          </div>
        </div>

        <div className="prueba-baraja" aria-label="Baraja">
          {PALOS.map((p) => (
            <div key={p.letra} className="fila-palo">
              {NUMEROS.map((n) => {
                const id = `${n}${p.letra}`;
                return (
                  <button
                    key={id}
                    type="button"
                    className={usadas.has(id) ? 'carta-baraja usada' : 'carta-baraja'}
                    onClick={() => elegir(id)}
                    title={nombreCarta(parseCarta(id))}
                  >
                    <img src={urlCarta(id)} alt={nombreCarta(parseCarta(id))} loading="lazy" />
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="prueba-ajustes">
          <div className="opcion">
            <span>A cuántos puntos</span>
            <div className="chips">
              {PUNTOS_PRESET.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={p === b.puntosTotales ? 'activo' : ''}
                  onClick={() => setB({ ...b, puntosTotales: p })}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="opcion">
            <span>Puntaje al arrancar</span>
            <div className="fila izquierda">
              <label>
                Vos{' '}
                <input
                  type="number"
                  min={0}
                  max={b.puntosTotales - 1}
                  value={b.puntos[0]}
                  onChange={(e) => setB({ ...b, puntos: [Number(e.target.value), b.puntos[1]] })}
                />
              </label>
              <label>
                Don Ramón{' '}
                <input
                  type="number"
                  min={0}
                  max={b.puntosTotales - 1}
                  value={b.puntos[1]}
                  onChange={(e) => setB({ ...b, puntos: [b.puntos[0], Number(e.target.value)] })}
                />
              </label>
            </div>
          </div>
          <div className="opcion">
            <span>Es mano</span>
            <div className="chips">
              <button
                type="button"
                className={b.mano === 'yo' ? 'activo' : ''}
                onClick={() => setB({ ...b, mano: 'yo' })}
              >
                Vos
              </button>
              <button
                type="button"
                className={b.mano === 'bot' ? 'activo' : ''}
                onClick={() => setB({ ...b, mano: 'bot' })}
              >
                Don Ramón
              </button>
            </div>
          </div>
          <div className="opcion">
            <span>Dificultad</span>
            <div className="chips">
              {DIFICULTADES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={d.id === dificultad ? 'activo' : ''}
                  onClick={() => setDificultad(d.id)}
                >
                  {d.nombre}
                </button>
              ))}
            </div>
          </div>
          <div className="opcion">
            <span>Guardar este escenario</span>
            <div className="fila izquierda">
              <input
                type="text"
                placeholder="Nombre"
                value={b.nombre}
                maxLength={40}
                onChange={(e) => setB({ ...b, nombre: e.target.value })}
              />
              <button
                type="button"
                disabled={!escenario || !!problema || !b.nombre.trim()}
                onClick={() => {
                  guardarEscenario({ ...escenario!, nombre: b.nombre.trim() });
                  setGuardados(escenariosGuardados());
                }}
              >
                Guardar
              </button>
              {guardados.some((g) => g.nombre === b.nombre.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    borrarEscenario(b.nombre.trim());
                    setGuardados(escenariosGuardados());
                  }}
                >
                  Borrar
                </button>
              )}
            </div>
          </div>
          {problema && <p className="aviso-prueba">{problema}</p>}
          <button
            type="button"
            className="menu-principal"
            disabled={!escenario || !!problema}
            onClick={() => escenario && onJugar(escenario, dificultad)}
          >
            Jugar esta mano
          </button>
        </div>
      </div>
    </motion.div>
  );
}
