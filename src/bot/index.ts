import { accionesValidas, type Accion, type Partida } from '../engine';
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
  const accion = BOTS[dificultad](partida, yo, azar);
  if (!accion || dificultad === 'medio') return accion;
  // Red de seguridad: si la jugada no es válida, decide el Medio.
  const clave = canonica(accion);
  if (accionesValidas(partida, yo).some((a) => canonica(a) === clave)) return accion;
  return decidirBasico(partida, yo, azar);
}

function canonica(a: Accion): string {
  return JSON.stringify(a, Object.keys(a).sort());
}
