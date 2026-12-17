import { idCarta, mazoCompleto, parseCarta, type CartaId } from '../engine';
import { PUNTOS_MAX, PUNTOS_MIN } from '../engine/config';

/** Una mano armada a gusto para probar reglas (Modo de prueba). */
export interface Escenario {
  nombre: string;
  mias: CartaId[];
  bot: CartaId[];
  muestra: CartaId;
  /** Puntaje de cada uno al arrancar: [vos, bot]. */
  puntos: [number, number];
  puntosTotales: number;
  /** Quién es mano en la primera ronda. */
  mano: 'yo' | 'bot';
}

export const ESCENARIOS_ARMADOS: Escenario[] = [
  {
    nombre: 'Flor contra flor',
    mias: ['5o', '6o', '7o'], // 38 de flor (sin piezas: suma + 20)
    bot: ['1e', '4e', '6e'], // 31 de flor
    muestra: '4c',
    puntos: [0, 0],
    puntosTotales: 30,
    mano: 'yo',
  },
  {
    // Probá las tres cosas: cantar Flor, cantar Envido callándola, o tirar sin cantarla.
    nombre: 'Flor no cantada / envido con flor',
    mias: ['7c', '6c', '5c'], // 38 de flor; 33 de envido
    bot: ['5b', '4b', '3e'], // sin flor, 29 de envido
    muestra: '3o',
    puntos: [0, 0],
    puntosTotales: 30,
    mano: 'yo',
  },
  {
    nombre: 'Regla del 12',
    mias: ['12o', '3c', '7b'], // la muestra es el 2 de oro: el 12 de oro vale como el 2
    bot: ['1e', '7e', '4b'],
    muestra: '2o',
    puntos: [0, 0],
    puntosTotales: 30,
    mano: 'bot',
  },
  {
    nombre: 'Triple parda',
    mias: ['3c', '2b', '7c'],
    bot: ['3b', '2c', '7b'],
    muestra: '4o',
    puntos: [0, 0],
    puntosTotales: 30,
    mano: 'yo',
  },
  {
    nombre: 'Falta envido en buenas',
    mias: ['7c', '6c', '1b'], // 33
    bot: ['5e', '4e', '12c'], // 29
    muestra: '3o',
    puntos: [20, 25],
    puntosTotales: 30,
    mano: 'yo',
  },
  {
    nombre: 'Envido empatado (gana la mano)',
    mias: ['7c', '6c', '1b'], // 33
    bot: ['7b', '6b', '1e'], // 33
    muestra: '3o',
    puntos: [0, 0],
    puntosTotales: 30,
    mano: 'bot',
  },
  {
    nombre: 'Pasando de malas a buenas',
    mias: ['1e', '1b', '3o'],
    bot: ['7o', '2c', '6b'],
    muestra: '5c',
    puntos: [14, 14],
    puntosTotales: 30,
    mano: 'yo',
  },
];

/** null si está bien; si no, el problema en palabras. */
export function validarEscenario(e: Escenario): string | null {
  const todas = [...e.mias, ...e.bot, e.muestra];
  if (e.mias.length !== 3 || e.bot.length !== 3) return 'Cada uno tiene que tener 3 cartas.';
  const ids = new Set(mazoCompleto().map(idCarta));
  for (const c of todas) {
    if (!ids.has(c)) return `La carta "${c}" no existe en la baraja.`;
  }
  if (new Set(todas).size !== todas.length) return 'Hay cartas repetidas.';
  if (e.puntosTotales < PUNTOS_MIN || e.puntosTotales > PUNTOS_MAX) {
    return `Se juega a entre ${PUNTOS_MIN} y ${PUNTOS_MAX} puntos.`;
  }
  for (const p of e.puntos) {
    if (!Number.isInteger(p) || p < 0 || p >= e.puntosTotales) {
      return `El puntaje inicial tiene que estar entre 0 y ${e.puntosTotales - 1}.`;
    }
  }
  return null;
}

export const cartasDe = (ids: CartaId[]) => ids.map(parseCarta);

const CLAVE = 'truco-uy:escenarios';

export function escenariosGuardados(): Escenario[] {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
    return Array.isArray(datos)
      ? (datos as Escenario[]).filter((e) => e && validarEscenario(e) === null)
      : [];
  } catch {
    return [];
  }
}

export function guardarEscenario(e: Escenario) {
  const lista = escenariosGuardados().filter((x) => x.nombre !== e.nombre);
  localStorage.setItem(CLAVE, JSON.stringify([...lista, e]));
}

export function borrarEscenario(nombre: string) {
  const lista = escenariosGuardados().filter((x) => x.nombre !== nombre);
  localStorage.setItem(CLAVE, JSON.stringify(lista));
}
