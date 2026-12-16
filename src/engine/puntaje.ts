import { puntosDeMalas, type ReglasConfig } from './config';

export type CantoEnvido = 'envido' | 'real_envido' | 'falta_envido';
export type CantoFlor = 'flor' | 'la_mia_es_flor' | 'con_flor_envido' | 'contra_flor_al_resto';

/** Truco: nivel 1 = truco, 2 = retruco, 3 = vale cuatro. */
export const NOMBRE_TRUCO = ['', 'truco', 'retruco', 'vale_cuatro'] as const;
export type NivelTruco = 0 | 1 | 2 | 3;

/** Puntos de la ronda con el truco querido en ese nivel (0 = sin gritos: 1 punto). */
export function puntosTrucoQuerido(nivel: NivelTruco): number {
  return nivel + 1;
}

/** Puntos para el que gritó, si no se lo quieren: truco 1, retruco 2, vale cuatro 3. */
export function puntosTrucoNoQuerido(nivelPropuesto: 1 | 2 | 3): number {
  return nivelPropuesto;
}

export const PUNTOS_FLOR = 3;
export const PUNTOS_CON_FLOR_ENVIDO_QUERIDO = 5;
export const PUNTOS_CON_FLOR_ENVIDO_NO_QUERIDO = 4;
/** 3 de la flor del desafiante + 3 de la flor del que no quiso (decisión 3.11.5). */
export const PUNTOS_CONTRA_FLOR_NO_QUERIDA = 6;

/**
 * Lo que vale la falta envido: lo que le falta al que va ganando para terminar el partido.
 * Variante opcional "según malas/buenas": si el que va ganando está en malas,
 * vale lo que le falta para salir de las malas.
 */
export function valorFalta(puntos: readonly [number, number], config: ReglasConfig): number {
  const lider = Math.max(puntos[0], puntos[1]);
  const malas = puntosDeMalas(config.puntosTotales);
  if (config.faltaEnvidoPorMalasBuenas && lider < malas) return malas - lider;
  return Math.max(1, config.puntosTotales - lider);
}

/** ¿Se puede cantar `nuevo` después de esta cadena de envidos? */
export function esCantoEnvidoValido(cadena: readonly CantoEnvido[], nuevo: CantoEnvido): boolean {
  if (cadena.length === 0) return true;
  if (cadena.includes('falta_envido')) return false;
  if (nuevo === 'envido') return cadena.length === 1 && cadena[0] === 'envido';
  if (nuevo === 'real_envido') return !cadena.includes('real_envido');
  return true; // falta envido
}

/**
 * Puntos de una cadena de envidos.
 * - Querida: se suman (envido 2, real envido 3); si hay falta envido, vale la falta.
 * - No querida: el que cantó se lleva lo acumulado querido hasta el canto anterior
 *   (1 si era el primer canto). Con la opción apagada, siempre 1.
 */
export function puntosEnvido(
  cadena: readonly CantoEnvido[],
  querido: boolean,
  puntos: readonly [number, number],
  config: ReglasConfig,
): number {
  if (cadena.length === 0) throw new Error('Cadena de envido vacía');
  if (querido) {
    if (cadena.includes('falta_envido')) return valorFalta(puntos, config);
    return cadena.reduce((s, c) => s + (c === 'envido' ? 2 : 3), 0);
  }
  if (cadena.length === 1 || !config.reviroNoQueridoAcumulaAnterior) return 1;
  return puntosEnvido(cadena.slice(0, -1), true, puntos, config);
}
