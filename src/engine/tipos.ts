import type { Carta, CartaId } from './cartas';
import type { ReglasConfig } from './config';
import type { CantoEnvido, CantoFlor, NivelTruco } from './puntaje';

/**
 * Asientos: 0..n-1. El siguiente en jugar es el de la derecha: (i + 1) % n.
 * Los equipos se alternan: equipo = i % 2 (en 2v2, 0 y 2 son compañeros).
 */
export type Equipo = 0 | 1;
export type Respuesta = 'quiero' | 'no_quiero';

export interface Jugada {
  jugador: number;
  carta: Carta;
}

export interface Baza {
  inicia: number;
  jugadas: Jugada[];
  /** Equipo que ganó la mano, o 'parda'. undefined mientras se juega. */
  resultado?: Equipo | 'parda';
  /** Jugador que tiró la carta ganadora (no hay si fue parda). */
  ganadorJugador?: number;
}

export interface EstadoEnvido {
  /** disponible: se puede cantar · cantando: hay que responder · resuelto · anulado (hay flor). */
  estado: 'disponible' | 'cantando' | 'resuelto' | 'anulado';
  cantos: { canto: CantoEnvido; jugador: number }[];
}

export interface EstadoFlor {
  /** abierta: nada pendiente · contestando: flor contra flor, el otro equipo tiene que responder. */
  estado: 'abierta' | 'contestando';
  /** Quiénes tienen flor (secreto: solo lo sabe el motor hasta que la cantan). */
  jugadores: number[];
  /** Quiénes ya la cantaron, en orden. La canta cada uno (botón "Flor"), antes de su primera carta. */
  cantadas: number[];
  /** Tenían flor y cantaron o contestaron un envido: la callaron y ya no la pueden cantar. */
  negadas: number[];
  /** Tenían flor y ya hicieron algo en la ronda (tuvieron ocasión de cantarla). */
  pudieron: number[];
  /** Flores cuyos puntos ya se cobraron o se definieron en el contrapunto. */
  cobradas: number[];
  ultimoCanto: CantoFlor | null;
  equipoUltimo: Equipo | null;
}

export interface EstadoTruco {
  /** Nivel querido: 0 sin gritos, 1 truco, 2 retruco, 3 vale cuatro. */
  nivel: NivelTruco;
  /** Equipo que tiene la palabra para subir (null: cualquiera, todavía nadie gritó). */
  palabra: Equipo | null;
  /** Grito esperando respuesta. */
  propuesta: { nivel: 1 | 2 | 3; jugador: number } | null;
}

export interface EstadoPerros {
  equipoEcha: Equipo;
  estado: 'esperando' | 'resuelto';
}

export interface Ronda {
  /** Jugadores de esta ronda en orden de juego, empezando por la mano. */
  participantes: number[];
  muestra: Carta;
  /** Cartas en la mano de cada asiento (vacío si no participa). */
  manos: Carta[][];
  /** Las 3 cartas que recibió cada asiento (para envido, flor y repetición). */
  iniciales: Carta[][];
  bazas: Baza[];
  turno: number;
  envido: EstadoEnvido;
  flor: EstadoFlor;
  truco: EstadoTruco;
  perros: EstadoPerros | null;
  terminada: boolean;
  ganador: Equipo | null;
}

export interface EstadoPica {
  /** Duelos 1v1 de esta ronda de pico a pico (cada jugador contra el de enfrente). */
  pares: [number, number][];
  indice: number;
}

export interface Partida {
  config: ReglasConfig;
  jugadores: number;
  puntos: [number, number];
  repartidor: number;
  /** Rondas jugadas (las sub-rondas del pico a pico cuentan aparte). */
  numeroRonda: number;
  semilla: number;
  fase: 'esperando_reparto' | 'en_ronda' | 'terminada';
  ronda: Ronda | null;
  /** Equipo que echó los perros para la próxima ronda. */
  perros: Equipo | null;
  pica: EstadoPica | null;
  /** Si la próxima ronda corresponde a pico a pico (se alterna con 3v3). */
  proximaEsPica: boolean;
  ganador: Equipo | null;
}

export type Accion =
  | { tipo: 'repartir' }
  | { tipo: 'jugar_carta'; jugador: number; carta: CartaId }
  | { tipo: 'cantar_envido'; jugador: number; canto: CantoEnvido }
  | { tipo: 'cantar_truco'; jugador: number }
  | { tipo: 'cantar_flor'; jugador: number; canto: CantoFlor }
  | { tipo: 'responder'; jugador: number; respuesta: Respuesta }
  | { tipo: 'irse_al_mazo'; jugador: number }
  | { tipo: 'echar_perros'; jugador: number }
  | { tipo: 'responder_perros'; jugador: number; tanto: Respuesta; truco: Respuesta };

export type MotivoPuntos =
  | 'envido'
  | 'envido_no_querido'
  | 'flor'
  | 'con_flor_envido'
  | 'contra_flor_al_resto'
  | 'flor_negada'
  | 'falta_envido_perros'
  | 'truco'
  | 'truco_no_querido'
  | 'mazo';

export type Evento =
  | { tipo: 'reparto'; repartidor: number; participantes: number[]; muestra: Carta }
  | { tipo: 'carta'; jugador: number; carta: Carta }
  | { tipo: 'baza'; numero: number; resultado: Equipo | 'parda'; jugador?: number }
  | { tipo: 'canto'; jugador: number; canto: string }
  | { tipo: 'respuesta'; jugador: number; respuesta: Respuesta | string }
  | { tipo: 'tanto'; jugador: number; tipoTanto: 'envido' | 'flor'; valor: number }
  | { tipo: 'puntos'; equipo: Equipo; puntos: number; motivo: MotivoPuntos }
  /** Al dar vuelta las cartas se descubre una flor que no se cantó. */
  | { tipo: 'flor_negada'; jugador: number; valor: number }
  | { tipo: 'ronda_terminada'; ganador: Equipo }
  | { tipo: 'partida_terminada'; ganador: Equipo };

export type Resultado =
  { ok: true; partida: Partida; eventos: Evento[] } | { ok: false; error: string };

/** Quién tiene que contestar algo antes de que siga el juego. */
export type Pendiente =
  | { tipo: 'perros'; equipo: Equipo }
  | { tipo: 'flor'; equipo: Equipo }
  | { tipo: 'envido'; equipo: Equipo }
  | { tipo: 'truco'; equipo: Equipo };
