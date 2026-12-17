/**
 * Configuración de reglas de una partida.
 * Los valores por defecto son los del reglamento (PROMPT.md, secciones 3 y 3.11).
 * El motor es puro: no importa React ni nada de red.
 */

export type Modo = '1v1' | '2v2' | '3v3';

export interface ReglasConfig {
  /** A cuántos puntos se juega (6–60). Malas y buenas = la mitad. */
  puntosTotales: number;
  modo: Modo;
  /** Segundos por acción; null = sin límite (solo privadas y contra bots). */
  tiempoPorTurno: 15 | 25 | 40 | null;
  /** Pico a pico en 3v3: se alternan rondas 3v3 y rondas 1v1 contra el de enfrente. */
  picaPica: boolean;
  /** Hasta qué puntaje (del que va ganando) se juega pico a pico. null = mientras se está en malas. */
  picaPicaHasta: number | null;
  senasPermitidas: boolean;
  /** false (por defecto): la falta vale lo que le falta al que va ganando para terminar el partido. */
  faltaEnvidoPorMalasBuenas: boolean;
  /** Si se rechaza un reviro, el que cantó se lleva lo acumulado querido hasta el canto anterior. */
  reviroNoQueridoAcumulaAnterior: boolean;
  /** Flor sin piezas (3 del mismo palo): suma las 3 cartas + 20 (por defecto). Apagada: sin el +20. */
  florSinPiezaSuma20: boolean;
  /**
   * true (por defecto): si alguien tenía flor y no la cantó, al terminar la ronda se descubre
   * y el otro equipo se cobra 3 puntos. false: esa flor simplemente se pierde.
   */
  penalizarFlorNegada: boolean;
  /** false (por defecto): echar los perros sin restricciones. true: solo el equipo que va perdiendo. */
  limitarEcharPerros: boolean;
  /** Bonus de ELO por margen de victoria (solo ranked, calculado en el servidor). */
  bonusMargenElo: boolean;
}

export const PUNTOS_MIN = 6;
export const PUNTOS_MAX = 60;
export const PUNTOS_PRESET = [15, 18, 24, 30, 40] as const;

export const REGLAS_POR_DEFECTO: Readonly<ReglasConfig> = Object.freeze({
  puntosTotales: 30,
  modo: '1v1',
  tiempoPorTurno: 25,
  picaPica: false,
  picaPicaHasta: null,
  senasPermitidas: true,
  faltaEnvidoPorMalasBuenas: false,
  reviroNoQueridoAcumulaAnterior: true,
  florSinPiezaSuma20: true,
  penalizarFlorNegada: true,
  limitarEcharPerros: false,
  bonusMargenElo: false,
});

/** Las ranked siempre usan esta configuración (30 puntos, 25 s). */
export const REGLAS_RANKED: Readonly<ReglasConfig> = REGLAS_POR_DEFECTO;

/** Puntos que dura la etapa de malas (la mitad del total, redondeando hacia arriba). */
export function puntosDeMalas(puntosTotales: number): number {
  return Math.ceil(puntosTotales / 2);
}

export function crearConfig(parcial: Partial<ReglasConfig> = {}): ReglasConfig {
  const config: ReglasConfig = { ...REGLAS_POR_DEFECTO, ...parcial };
  if (
    !Number.isInteger(config.puntosTotales) ||
    config.puntosTotales < PUNTOS_MIN ||
    config.puntosTotales > PUNTOS_MAX
  ) {
    throw new RangeError(
      `puntosTotales debe ser un entero entre ${PUNTOS_MIN} y ${PUNTOS_MAX} (llegó ${config.puntosTotales})`,
    );
  }
  return config;
}
