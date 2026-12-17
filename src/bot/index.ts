import { accionesValidas, aplicar, idCarta, type Accion, type Partida } from '../engine';
import { decidirBasico } from './basico';
import { decidirDificil } from './dificil';
import { decidirFacil } from './facil';

export type Dificultad = 'facil' | 'medio' | 'dificil';

export const DIFICULTADES: { id: Dificultad; nombre: string; descripcion: string }[] = [
  { id: 'facil', nombre: 'Fácil', descripcion: 'Juega casi al azar y canta poco.' },
  { id: 'medio', nombre: 'Medio', descripcion: 'Heurísticas sólidas, sin mentir.' },
  {
    id: 'dificil',
    nombre: 'Difícil',
    descripcion: 'Cuenta cartas, miente a veces y juega según el puntaje.',
  },
];

const BOTS = { facil: decidirFacil, medio: decidirBasico, dificil: decidirDificil };

/** Qué hace el bot sentado en `yo`, o null si no le toca. Nunca devuelve una jugada inválida. */
export function decidirBot(
  partida: Partida,
  yo: number,
  dificultad: Dificultad,
  azar: () => number = Math.random,
): Accion | null {
  const flor = decidirFlor(partida, yo, dificultad, azar);
  if (flor) return flor;
  const accion = BOTS[dificultad](partida, yo, azar);
  if (!accion || dificultad === 'medio') return accion;
  // Red de seguridad: si la jugada no es válida, decide el Medio.
  const clave = canonica(accion);
  if (accionesValidas(partida, yo).some((a) => canonica(a) === clave)) return accion;
  return decidirBasico(partida, yo, azar);
}

/** Probabilidad de que el Fácil se olvide de cantar la flor (y pague el castigo). */
export const OLVIDO_FLOR_FACIL = 0.3;
const olvidos = new Map<string, boolean>();

/**
 * La flor no se canta sola: el bot decide. Medio y Difícil la cantan siempre que pueden
 * (callarla nunca conviene, porque al final se descubre y el rival se cobra 3).
 * El Fácil a veces se olvida; lo decide una vez por ronda.
 */
export function decidirFlor(
  partida: Partida,
  yo: number,
  dificultad: Dificultad,
  azar: () => number,
): Accion | null {
  const accion: Accion = { tipo: 'cantar_flor', jugador: yo, canto: 'flor' };
  if (!aplicar(partida, accion).ok) return null;
  if (dificultad !== 'facil') return accion;
  const r = partida.ronda!;
  const clave = `${partida.numeroRonda}:${yo}:${r.iniciales[yo]!.map(idCarta).join(',')}`;
  if (!olvidos.has(clave)) {
    if (olvidos.size > 200) olvidos.clear();
    olvidos.set(clave, azar() < OLVIDO_FLOR_FACIL);
  }
  return olvidos.get(clave) ? null : accion;
}

function canonica(a: Accion): string {
  return JSON.stringify(a, Object.keys(a).sort());
}
