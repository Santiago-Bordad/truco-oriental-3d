import { idCarta, mazoCompleto, type Carta } from './cartas';
import { crearConfig, puntosDeMalas, type ReglasConfig } from './config';
import { poder } from './jerarquia';
import {
  esCantoEnvidoValido,
  NOMBRE_TRUCO,
  PUNTOS_CON_FLOR_ENVIDO_NO_QUERIDO,
  PUNTOS_CON_FLOR_ENVIDO_QUERIDO,
  PUNTOS_CONTRA_FLOR_NO_QUERIDA,
  PUNTOS_FLOR,
  puntosEnvido,
  puntosTrucoNoQuerido,
  puntosTrucoQuerido,
  valorFalta,
  type CantoFlor,
  type NivelTruco,
} from './puntaje';
import { crearRng, mezclar } from './rng';
import { calcularEnvido, calcularFlor } from './tanto';
import type {
  Accion,
  Baza,
  Equipo,
  Evento,
  MotivoPuntos,
  Partida,
  Pendiente,
  Resultado,
  Ronda,
} from './tipos';

const JUGADORES_POR_MODO = { '1v1': 2, '2v2': 4, '3v3': 6 } as const;

/** Error de regla: la acción no es válida en este estado. */
export class JugadaInvalida extends Error {}

function invalida(msg: string): never {
  throw new JugadaInvalida(msg);
}

export const equipoDe = (jugador: number): Equipo => (jugador % 2) as Equipo;
export const rival = (e: Equipo): Equipo => (1 - e) as Equipo;

// ───────────────────────── Creación ─────────────────────────

export function crearPartida(
  opciones: { config?: Partial<ReglasConfig>; semilla?: number; repartidor?: number } = {},
): Partida {
  const config = crearConfig(opciones.config);
  const jugadores = JUGADORES_POR_MODO[config.modo];
  return {
    config,
    jugadores,
    puntos: [0, 0],
    repartidor: (opciones.repartidor ?? 0) % jugadores,
    numeroRonda: 0,
    semilla: opciones.semilla ?? 1,
    fase: 'esperando_reparto',
    ronda: null,
    perros: null,
    pica: null,
    proximaEsPica: false,
    ganador: null,
  };
}

// ───────────────────────── API principal ─────────────────────────

/** Aplica una acción. Puro: no modifica `partida`; devuelve el estado nuevo y los eventos. */
export function aplicar(partida: Partida, accion: Accion): Resultado {
  const p = structuredClone(partida);
  const eventos: Evento[] = [];
  try {
    if (p.fase === 'terminada') invalida('La partida terminó');
    switch (accion.tipo) {
      case 'repartir':
        repartir(p, eventos);
        break;
      case 'echar_perros':
        echarPerros(p, accion.jugador, eventos);
        break;
      default: {
        const r = rondaActiva(p);
        if (!participa(r, accion.jugador)) invalida('Ese jugador no juega esta ronda');
        anotarOcasionDeFlor(r, accion);
        switch (accion.tipo) {
          case 'jugar_carta':
            jugarCarta(p, r, accion.jugador, accion.carta, eventos);
            break;
          case 'cantar_envido':
            cantarEnvido(r, accion.jugador, accion.canto, eventos);
            break;
          case 'cantar_truco':
            cantarTruco(r, accion.jugador, eventos);
            break;
          case 'cantar_flor':
            cantarFlor(p, r, accion.jugador, accion.canto, eventos);
            break;
          case 'responder':
            responder(p, r, accion.jugador, accion.respuesta, eventos);
            break;
          case 'irse_al_mazo':
            irseAlMazo(p, r, accion.jugador, eventos);
            break;
          case 'responder_perros':
            responderPerros(p, r, accion.jugador, accion.tanto, accion.truco, eventos);
            break;
        }
      }
    }
    return { ok: true, partida: p, eventos };
  } catch (e) {
    if (e instanceof JugadaInvalida) return { ok: false, error: e.message };
    throw e;
  }
}

/** Igual que `aplicar` pero tira error si la acción no es válida (cómodo en tests y bots). */
export function aplicarOError(partida: Partida, accion: Accion): Partida {
  const r = aplicar(partida, accion);
  if (!r.ok) throw new JugadaInvalida(r.error);
  return r.partida;
}

/** Lo que hay que contestar antes de seguir jugando (en orden de prioridad). */
export function pendiente(r: Ronda): Pendiente | null {
  if (r.terminada) return null;
  if (r.perros?.estado === 'esperando')
    return { tipo: 'perros', equipo: rival(r.perros.equipoEcha) };
  if (r.flor.estado === 'contestando') return { tipo: 'flor', equipo: rival(r.flor.equipoUltimo!) };
  if (r.envido.estado === 'cantando') {
    const ultimo = r.envido.cantos.at(-1)!;
    return { tipo: 'envido', equipo: rival(equipoDe(ultimo.jugador)) };
  }
  if (r.truco.propuesta) {
    return { tipo: 'truco', equipo: rival(equipoDe(r.truco.propuesta.jugador)) };
  }
  return null;
}

// ───────────────────────── Reparto ─────────────────────────

function repartir(p: Partida, eventos: Evento[]) {
  if (p.fase !== 'esperando_reparto') invalida('No es momento de repartir');

  const participantes = elegirParticipantes(p);
  const rng = crearRng((p.semilla ^ Math.imul(p.numeroRonda + 1, 0x9e3779b1)) >>> 0);
  const mazo = mezclar(mazoCompleto(), rng);
  const manos: Carta[][] = Array.from({ length: p.jugadores }, () => []);
  for (const j of participantes) manos[j] = mazo.splice(0, 3);
  const muestra = mazo.shift()!;
  iniciarRonda(p, participantes, manos, muestra, eventos);
}

/** Orden de juego desde la mano (el de la derecha del que reparte). Maneja el pico a pico. */
function elegirParticipantes(p: Partida): number[] {
  const n = p.jugadores;
  const desdeMano = Array.from({ length: n }, (_, k) => (p.repartidor + 1 + k) % n);

  if (!p.pica && p.proximaEsPica && picaEnRango(p)) {
    // Cada jugador del terceto contra el que tiene enfrente (asiento + 3).
    p.pica = {
      pares: desdeMano.slice(0, 3).map((j) => [j, (j + 3) % n] as [number, number]),
      indice: 0,
    };
  }
  if (p.pica) return [...p.pica.pares[p.pica.indice]!];
  return desdeMano;
}

function picaEnRango(p: Partida): boolean {
  if (!p.config.picaPica || p.jugadores !== 6) return false;
  const hasta = p.config.picaPicaHasta ?? puntosDeMalas(p.config.puntosTotales);
  return Math.max(...p.puntos) < hasta;
}

/**
 * Arranca una ronda con cartas dadas. La usa el reparto normal y también los tests
 * y el tutorial (que necesitan manos fijas).
 */
export function iniciarRondaConCartas(
  partida: Partida,
  manosPorAsiento: Carta[][],
  muestra: Carta,
  participantes?: number[],
): { partida: Partida; eventos: Evento[] } {
  const p = structuredClone(partida);
  if (p.fase !== 'esperando_reparto') throw new JugadaInvalida('No es momento de repartir');
  const eventos: Evento[] = [];
  const orden = participantes ?? elegirParticipantes(p);
  const manos: Carta[][] = Array.from({ length: p.jugadores }, (_, j) =>
    orden.includes(j) ? [...(manosPorAsiento[j] ?? [])] : [],
  );
  iniciarRonda(p, orden, manos, muestra, eventos);
  return { partida: p, eventos };
}

function iniciarRonda(
  p: Partida,
  participantes: number[],
  manos: Carta[][],
  muestra: Carta,
  eventos: Evento[],
) {
  // Siempre se juega con flor.
  const florEnMano = participantes.filter((j) => calcularFlor(manos[j]!, muestra) !== null);

  const r: Ronda = {
    participantes,
    muestra,
    manos,
    iniciales: manos.map((m) => [...m]),
    bazas: [{ inicia: participantes[0]!, jugadas: [] }],
    turno: participantes[0]!,
    envido: { estado: 'disponible', cantos: [] },
    flor: {
      estado: 'abierta',
      jugadores: florEnMano,
      cantadas: [],
      negadas: [],
      pudieron: [],
      cobradas: [],
      ultimoCanto: null,
      equipoUltimo: null,
    },
    truco: { nivel: 0, palabra: null, propuesta: null },
    perros: null,
    terminada: false,
    ganador: null,
  };
  p.ronda = r;
  p.fase = 'en_ronda';
  eventos.push({ tipo: 'reparto', repartidor: p.repartidor, participantes, muestra });

  if (p.perros !== null) {
    // Echaron los perros: primero contesta el otro equipo, con todo junto.
    r.perros = { equipoEcha: p.perros, estado: 'esperando' };
    p.perros = null;
  }
}

function tieneFlorSinCantar(r: Ronda, j: number): boolean {
  return r.flor.jugadores.includes(j) && !r.flor.cantadas.includes(j);
}

/**
 * La flor la canta cada uno (no es automática). Se puede cantar en tu turno antes de tirar
 * tu primera carta, o al contestar un envido o un truco de la primera mano.
 * Si tirás la primera carta, o cantás o contestás un envido sin cantarla, la callaste.
 */
function puedeCantarFlor(r: Ronda, j: number): boolean {
  return tieneFlorSinCantar(r, j) && !r.flor.negadas.includes(j) && !yaJugoPrimera(r, j);
}

/** Antes de cada acción: quien tiene flor sin cantar ya tuvo ocasión; con envido, la calla. */
function anotarOcasionDeFlor(r: Ronda, accion: Accion) {
  if (!('jugador' in accion)) return;
  const j = accion.jugador;
  if (!tieneFlorSinCantar(r, j)) return;
  if (!r.flor.pudieron.includes(j)) r.flor.pudieron.push(j);
  const tocaEnvido =
    accion.tipo === 'cantar_envido' ||
    (accion.tipo === 'responder' && pendiente(r)?.tipo === 'envido');
  if (tocaEnvido && !r.flor.negadas.includes(j)) r.flor.negadas.push(j);
}

/**
 * Al terminar la ronda se dan vuelta las cartas: cada flor que se calló (teniendo ocasión
 * de cantarla) le da 3 puntos al otro equipo. Devuelve true si con eso terminó la partida.
 */
function cobrarFloresNegadas(p: Partida, r: Ronda, eventos: Evento[]): boolean {
  const calladas = r.flor.jugadores.filter(
    (j) => !r.flor.cantadas.includes(j) && (r.flor.pudieron.includes(j) || yaJugoPrimera(r, j)),
  );
  for (const j of calladas) {
    eventos.push({ tipo: 'flor_negada', jugador: j, valor: florDe(p, r, j)! });
    if (p.config.penalizarFlorNegada) {
      if (sumar(p, rival(equipoDe(j)), PUNTOS_FLOR, 'flor_negada', eventos)) return true;
    }
  }
  return false;
}

function declararFlor(r: Ronda, j: number, eventos: Evento[]) {
  r.flor.cantadas.push(j);
  eventos.push({ tipo: 'canto', jugador: j, canto: 'flor' });
  // Si alguien tiene flor, el envido no se juega.
  if (r.envido.estado !== 'resuelto') {
    r.envido.estado = 'anulado';
    r.envido.cantos = [];
  }
  // Flor contra flor: si el otro equipo ya cantó una que no se cobró, se abre el contrapunto.
  const eq = equipoDe(j);
  const rivalConFlor = r.flor.cantadas.some(
    (x) => equipoDe(x) !== eq && !r.flor.cobradas.includes(x),
  );
  if (r.flor.estado !== 'contestando' && rivalConFlor) {
    r.flor.estado = 'contestando';
    r.flor.ultimoCanto = 'flor';
    r.flor.equipoUltimo = rival(eq);
  }
}

/** Cobra 3 puntos por cada flor cantada que no entró en un contrapunto. */
function cobrarFlores(p: Partida, r: Ronda, eventos: Evento[]): boolean {
  const pendientes = r.flor.cantadas.filter((j) => !r.flor.cobradas.includes(j));
  r.flor.cobradas.push(...pendientes);
  for (const e of [0, 1] as Equipo[]) {
    const n = pendientes.filter((j) => equipoDe(j) === e).length;
    if (n > 0 && sumar(p, e, PUNTOS_FLOR * n, 'flor', eventos)) return true;
  }
  return false;
}

// ───────────────────────── Cartas y manos ─────────────────────────

function jugarCarta(p: Partida, r: Ronda, j: number, cartaId: string, eventos: Evento[]) {
  const pend = pendiente(r);
  if (pend) invalida(`Hay que responder primero (${pend.tipo})`);
  if (r.turno !== j) invalida('No es tu turno');
  const mano = r.manos[j]!;
  const idx = mano.findIndex((c) => idCarta(c) === cartaId);
  if (idx < 0) invalida('No tenés esa carta');
  const [c] = mano.splice(idx, 1);
  const baza = r.bazas.at(-1)!;
  baza.jugadas.push({ jugador: j, carta: c! });
  eventos.push({ tipo: 'carta', jugador: j, carta: c! });

  if (baza.jugadas.length < r.participantes.length) {
    r.turno = siguiente(r, j);
    return;
  }

  // Se completó la mano (baza)
  resolverBaza(baza, r);
  eventos.push({
    tipo: 'baza',
    numero: r.bazas.length,
    resultado: baza.resultado!,
    jugador: baza.ganadorJugador,
  });
  // Terminada la primera mano ya cantaron todos los que tenían flor: se cobran.
  if (r.bazas.length === 1 && cobrarFlores(p, r, eventos)) return;

  const ganador = ganadorDeRonda(
    r.bazas.map((b) => b.resultado!),
    equipoDe(r.participantes[0]!),
  );
  if (ganador !== null) {
    finalizarRonda(p, r, ganador, puntosTrucoQuerido(r.truco.nivel), 'truco', eventos);
    return;
  }
  // La mano siguiente la empieza quien ganó la anterior (si fue parda, la mano).
  const inicia = baza.ganadorJugador ?? r.participantes[0]!;
  r.bazas.push({ inicia, jugadas: [] });
  r.turno = inicia;
}

function siguiente(r: Ronda, j: number): number {
  const i = r.participantes.indexOf(j);
  return r.participantes[(i + 1) % r.participantes.length]!;
}

/** Gana la mano el equipo que tiró la carta más alta; si las más altas empatan, es parda. */
export function resolverBaza(baza: Baza, r: Pick<Ronda, 'muestra'>) {
  const mejor: Partial<Record<Equipo, { poder: number; jugador: number }>> = {};
  for (const { jugador, carta } of baza.jugadas) {
    const e = equipoDe(jugador);
    const pw = poder(carta, r.muestra);
    if (!mejor[e] || pw > mejor[e]!.poder) mejor[e] = { poder: pw, jugador };
  }
  const a = mejor[0]!;
  const b = mejor[1]!;
  if (a.poder === b.poder) {
    baza.resultado = 'parda';
    baza.ganadorJugador = undefined;
  } else {
    const g = a.poder > b.poder ? a : b;
    baza.resultado = equipoDe(g.jugador);
    baza.ganadorJugador = g.jugador;
  }
}

/**
 * Quién gana la ronda según los resultados de las manos (null: todavía no se sabe).
 * - Mejor de tres.
 * - Primera parda → gana quien gane la segunda.
 * - Primera y segunda pardas → gana quien gane la tercera.
 * - Las tres pardas → gana el equipo de la mano (el de la derecha del que repartió).
 * - Tercera parda → gana quien ganó la primera.
 * - Primera ganada y segunda parda → gana quien ganó la primera.
 */
export function ganadorDeRonda(
  resultados: readonly (Equipo | 'parda')[],
  equipoMano: Equipo,
): Equipo | null {
  const [a, b, c] = resultados;
  if (a === undefined || b === undefined) return null;
  if (a !== 'parda') {
    if (b === a || b === 'parda') return a;
    if (c === undefined) return null;
    return c === 'parda' ? a : c;
  }
  if (b !== 'parda') return b;
  if (c === undefined) return null;
  return c === 'parda' ? equipoMano : c;
}

// ───────────────────────── Envido ─────────────────────────

function yaJugoPrimera(r: Ronda, j: number): boolean {
  return r.bazas.length > 1 || r.bazas[0]!.jugadas.some((x) => x.jugador === j);
}

function cantarEnvido(
  r: Ronda,
  j: number,
  canto: 'envido' | 'real_envido' | 'falta_envido',
  eventos: Evento[],
) {
  const pend = pendiente(r);
  if (r.envido.estado === 'anulado' || r.flor.cantadas.length > 0) {
    invalida('Hay flor: el envido no se juega');
  }
  if (r.envido.estado === 'resuelto') invalida('El envido ya se jugó');

  if (r.envido.estado === 'disponible') {
    if (yaJugoPrimera(r, j)) invalida('El envido se canta antes de jugar tu primera carta');
    if (r.truco.nivel > 0) invalida('Ya se quiso el truco: no se puede cantar envido');
    const enTurno = pend === null && r.turno === j;
    // "El envido está primero": contestar al truco con envido.
    const contestaTruco =
      pend?.tipo === 'truco' && pend.equipo === equipoDe(j) && r.truco.propuesta?.nivel === 1;
    if (!enTurno && !contestaTruco) invalida('No podés cantar envido ahora');
    r.envido.estado = 'cantando';
  } else {
    // Reviro
    if (pend?.tipo !== 'envido' || pend.equipo !== equipoDe(j)) {
      invalida('No te toca contestar el envido');
    }
    if (
      !esCantoEnvidoValido(
        r.envido.cantos.map((c) => c.canto),
        canto,
      )
    ) {
      invalida('Ese reviro no es válido');
    }
  }
  r.envido.cantos.push({ canto, jugador: j });
  eventos.push({ tipo: 'canto', jugador: j, canto });
}

/** Mejor tanto de cada equipo; los empates los gana el más cercano a la mano. */
function mejorTanto(
  r: Ronda,
  jugadores: readonly number[],
  calcular: (j: number) => number | null,
): { equipo: Equipo; jugador: number; valor: number } | null {
  let mejor: { equipo: Equipo; jugador: number; valor: number } | null = null;
  for (const j of r.participantes) {
    if (!jugadores.includes(j)) continue;
    const v = calcular(j);
    if (v === null) continue;
    if (!mejor || v > mejor.valor) mejor = { equipo: equipoDe(j), jugador: j, valor: v };
  }
  return mejor;
}

function envidoDe(r: Ronda, j: number) {
  return calcularEnvido(r.iniciales[j]!, r.muestra);
}

function florDe(p: Partida, r: Ronda, j: number) {
  return calcularFlor(r.iniciales[j]!, r.muestra, {
    florSinPiezaSuma20: p.config.florSinPiezaSuma20,
  });
}

function resolverEnvido(p: Partida, r: Ronda, querido: boolean, eventos: Evento[]) {
  const cadena = r.envido.cantos.map((c) => c.canto);
  const cantor = equipoDe(r.envido.cantos.at(-1)!.jugador);
  r.envido.estado = 'resuelto';
  if (!querido) {
    sumar(p, cantor, puntosEnvido(cadena, false, p.puntos, p.config), 'envido_no_querido', eventos);
    return;
  }
  const pts = puntosEnvido(cadena, true, p.puntos, p.config);
  for (const j of r.participantes) {
    eventos.push({ tipo: 'tanto', jugador: j, tipoTanto: 'envido', valor: envidoDe(r, j) });
  }
  const g = mejorTanto(r, r.participantes, (j) => envidoDe(r, j))!;
  sumar(p, g.equipo, pts, 'envido', eventos);
}

// ───────────────────────── Flor ─────────────────────────

function cantarFlor(p: Partida, r: Ronda, j: number, canto: CantoFlor, eventos: Evento[]) {
  const pend = pendiente(r);
  if (canto === 'flor') {
    if (!r.flor.jugadores.includes(j)) invalida('No tenés flor');
    if (r.flor.cantadas.includes(j)) invalida('Ya cantaste la flor');
    if (!puedeCantarFlor(r, j)) invalida('Ya no podés cantar la flor: la callaste');
    const enTurno = pend === null && r.turno === j;
    // También se canta al contestar un envido (lo anula) o un truco de la primera mano.
    const contestando =
      pend !== null &&
      pend.equipo === equipoDe(j) &&
      (pend.tipo === 'envido' || pend.tipo === 'truco');
    if (!enTurno && !contestando) invalida('Ahora no podés cantar la flor');
    declararFlor(r, j, eventos);
    return;
  }
  if (pend?.tipo !== 'flor' || pend.equipo !== equipoDe(j))
    invalida('No te toca contestar la flor');
  const ultimo = r.flor.ultimoCanto;
  const permitido =
    (ultimo === 'flor' &&
      ['la_mia_es_flor', 'con_flor_envido', 'contra_flor_al_resto'].includes(canto)) ||
    (ultimo === 'con_flor_envido' && canto === 'contra_flor_al_resto');
  if (!permitido) invalida('Ese canto de flor no corresponde');

  eventos.push({ tipo: 'canto', jugador: j, canto });
  if (canto === 'la_mia_es_flor') {
    // Los 3 puntos se los lleva la flor de mayor puntaje.
    cerrarContrapunto(r);
    const g = revelarFlores(p, r, eventos);
    sumar(p, g.equipo, PUNTOS_FLOR, 'flor', eventos);
    return;
  }
  r.flor.ultimoCanto = canto;
  r.flor.equipoUltimo = equipoDe(j);
}

function revelarFlores(p: Partida, r: Ronda, eventos: Evento[], jugadores = r.flor.cantadas) {
  for (const j of jugadores) {
    eventos.push({ tipo: 'tanto', jugador: j, tipoTanto: 'flor', valor: florDe(p, r, j)! });
  }
  return mejorTanto(r, jugadores, (j) => florDe(p, r, j))!;
}

/** El contrapunto define los puntos de todas las flores cantadas hasta ahora. */
function cerrarContrapunto(r: Ronda) {
  r.flor.estado = 'abierta';
  r.flor.cobradas = [...r.flor.cantadas];
}

function responderFlor(p: Partida, r: Ronda, querido: boolean, eventos: Evento[]) {
  const desafiante = r.flor.equipoUltimo!;
  const canto = r.flor.ultimoCanto;
  cerrarContrapunto(r);
  if (canto === 'con_flor_envido') {
    if (querido) {
      const g = revelarFlores(p, r, eventos);
      sumar(p, g.equipo, PUNTOS_CON_FLOR_ENVIDO_QUERIDO, 'con_flor_envido', eventos);
    } else {
      sumar(p, desafiante, PUNTOS_CON_FLOR_ENVIDO_NO_QUERIDO, 'con_flor_envido', eventos);
    }
    return;
  }
  // Contra flor al resto
  if (querido) {
    const g = revelarFlores(p, r, eventos);
    ganarPartida(p, g.equipo, 'contra_flor_al_resto', eventos);
  } else {
    sumar(p, desafiante, PUNTOS_CONTRA_FLOR_NO_QUERIDA, 'contra_flor_al_resto', eventos);
  }
}

// ───────────────────────── Truco ─────────────────────────

function cantarTruco(r: Ronda, j: number, eventos: Evento[]) {
  const pend = pendiente(r);
  const eq = equipoDe(j);
  const t = r.truco;

  if (pend === null) {
    if (r.turno !== j) invalida('No es tu turno');
    if (t.palabra !== null && t.palabra !== eq) invalida('La palabra la tiene el otro equipo');
    if (t.nivel >= 3) invalida('Ya se quiso el vale cuatro');
    t.propuesta = { nivel: (t.nivel + 1) as 1 | 2 | 3, jugador: j };
  } else if (pend.tipo === 'truco' && pend.equipo === eq) {
    // Subir directamente: se da por querido el grito anterior.
    const prop = t.propuesta!;
    if (prop.nivel >= 3) invalida('No hay nada más alto que el vale cuatro');
    t.nivel = prop.nivel;
    t.palabra = eq;
    t.propuesta = { nivel: (prop.nivel + 1) as 1 | 2 | 3, jugador: j };
  } else {
    invalida(`Hay que responder primero (${pend.tipo})`);
  }
  eventos.push({ tipo: 'canto', jugador: j, canto: NOMBRE_TRUCO[t.propuesta.nivel] });
}

function resolverTruco(p: Partida, r: Ronda, j: number, querido: boolean, eventos: Evento[]) {
  const prop = r.truco.propuesta!;
  r.truco.propuesta = null;
  if (querido) {
    r.truco.nivel = prop.nivel as NivelTruco;
    r.truco.palabra = equipoDe(j);
    return;
  }
  finalizarRonda(
    p,
    r,
    equipoDe(prop.jugador),
    puntosTrucoNoQuerido(prop.nivel),
    'truco_no_querido',
    eventos,
  );
}

// ───────────────────────── Respuestas y mazo ─────────────────────────

function responder(
  p: Partida,
  r: Ronda,
  j: number,
  respuesta: 'quiero' | 'no_quiero',
  eventos: Evento[],
) {
  const pend = pendiente(r);
  if (!pend || pend.equipo !== equipoDe(j)) invalida('No hay nada que te toque responder');
  if (pend.tipo === 'perros') invalida('A los perros se contesta todo junto');
  const querido = respuesta === 'quiero';
  if (pend.tipo === 'flor' && r.flor.ultimoCanto === 'flor') {
    invalida('A la flor se contesta con la mía es flor, con flor envido o contra flor al resto');
  }
  eventos.push({ tipo: 'respuesta', jugador: j, respuesta });
  if (pend.tipo === 'flor') responderFlor(p, r, querido, eventos);
  else if (pend.tipo === 'envido') resolverEnvido(p, r, querido, eventos);
  else resolverTruco(p, r, j, querido, eventos);
}

/** Me voy al mazo: el rival se lleva lo que valía la ronda en ese momento. */
function irseAlMazo(p: Partida, r: Ronda, j: number, eventos: Evento[]) {
  const pend = pendiente(r);
  const eq = equipoDe(j);
  const enTurno = pend === null && r.turno === j;
  const contestandoTruco = pend?.tipo === 'truco' && pend.equipo === eq;
  if (!enTurno && !contestandoTruco) invalida('No podés irte al mazo ahora');
  eventos.push({ tipo: 'canto', jugador: j, canto: 'me_voy_al_mazo' });
  finalizarRonda(p, r, rival(eq), puntosTrucoQuerido(r.truco.nivel), 'mazo', eventos);
}

// ───────────────────────── Echar los perros ─────────────────────────

function echarPerros(p: Partida, j: number, eventos: Evento[]) {
  if (p.fase !== 'esperando_reparto') invalida('Los perros se echan antes de repartir');
  if (p.numeroRonda === 0) invalida('Los perros se echan antes de la ronda siguiente');
  if (p.perros !== null) invalida('Ya se echaron los perros');
  if (p.pica || (p.proximaEsPica && picaEnRango(p))) {
    invalida('No se echan los perros en el pico a pico');
  }
  if (j < 0 || j >= p.jugadores) invalida('Jugador inválido');
  const eq = equipoDe(j);
  if (p.config.limitarEcharPerros && p.puntos[eq] >= p.puntos[rival(eq)]) {
    invalida('Solo puede echar los perros el equipo que va perdiendo');
  }
  p.perros = eq;
  eventos.push({ tipo: 'canto', jugador: j, canto: 'echar_los_perros' });
}

/**
 * El equipo al que le echaron los perros contesta todo junto:
 * el tanto (contra flor al resto si tiene flor, falta envido si no) y el truco.
 * Después se resuelve: si hay flor en los dos equipos vale la contra flor;
 * si hay flor en uno solo, se cobra la flor; si no hay flor, vale la falta envido.
 */
function responderPerros(
  p: Partida,
  r: Ronda,
  j: number,
  tanto: 'quiero' | 'no_quiero',
  truco: 'quiero' | 'no_quiero',
  eventos: Evento[],
) {
  const pend = pendiente(r);
  if (pend?.tipo !== 'perros' || pend.equipo !== equipoDe(j)) {
    invalida('No te toca contestar los perros');
  }
  const echa = r.perros!.equipoEcha;
  const contesta = equipoDe(j);
  r.perros!.estado = 'resuelto';
  const flores = r.flor.jugadores;
  const equiposConFlor = new Set(flores.map(equipoDe));
  const enLey = equiposConFlor.has(contesta);
  eventos.push({
    tipo: 'respuesta',
    jugador: j,
    respuesta: `${enLey ? 'en_ley' : 'a_punto'}:${tanto}:${truco}`,
  });

  // 1) El tanto (las flores quedan cantadas y cobradas con la respuesta)
  r.envido.estado = flores.length > 0 ? 'anulado' : 'resuelto';
  r.flor.cantadas = [...flores];
  r.flor.cobradas = [...flores];
  let termino: boolean;
  if (equiposConFlor.size === 2) {
    if (tanto === 'quiero') {
      const g = revelarFlores(p, r, eventos, flores);
      termino = ganarPartida(p, g.equipo, 'contra_flor_al_resto', eventos);
    } else {
      termino = sumar(p, echa, PUNTOS_CONTRA_FLOR_NO_QUERIDA, 'contra_flor_al_resto', eventos);
    }
  } else if (equiposConFlor.size === 1) {
    for (const f of flores) eventos.push({ tipo: 'canto', jugador: f, canto: 'flor' });
    termino = sumar(p, equipoDe(flores[0]!), PUNTOS_FLOR * flores.length, 'flor', eventos);
  } else if (tanto === 'quiero') {
    for (const x of r.participantes) {
      eventos.push({ tipo: 'tanto', jugador: x, tipoTanto: 'envido', valor: envidoDe(r, x) });
    }
    const g = mejorTanto(r, r.participantes, (x) => envidoDe(r, x))!;
    termino = sumar(p, g.equipo, valorFalta(p.puntos, p.config), 'falta_envido_perros', eventos);
  } else {
    termino = sumar(p, echa, 1, 'falta_envido_perros', eventos);
  }
  if (termino) return;

  // 2) El truco
  if (truco === 'quiero') {
    r.truco.nivel = 1;
    r.truco.palabra = contesta;
  } else {
    finalizarRonda(p, r, echa, puntosTrucoNoQuerido(1), 'truco_no_querido', eventos);
  }
}

// ───────────────────────── Puntos y fin de ronda ─────────────────────────

function rondaActiva(p: Partida): Ronda {
  if (p.fase !== 'en_ronda' || !p.ronda || p.ronda.terminada) invalida('No hay una ronda en juego');
  return p.ronda;
}

function participa(r: Ronda, j: number): boolean {
  return r.participantes.includes(j);
}

/** Suma puntos. Devuelve true si con eso se terminó la partida. */
function sumar(
  p: Partida,
  equipo: Equipo,
  puntos: number,
  motivo: MotivoPuntos,
  eventos: Evento[],
): boolean {
  p.puntos[equipo] += puntos;
  eventos.push({ tipo: 'puntos', equipo, puntos, motivo });
  if (p.puntos[equipo] >= p.config.puntosTotales) {
    terminarPartida(p, equipo, eventos);
    return true;
  }
  return false;
}

function ganarPartida(p: Partida, equipo: Equipo, motivo: MotivoPuntos, eventos: Evento[]) {
  const faltan = Math.max(0, p.config.puntosTotales - p.puntos[equipo]);
  return sumar(p, equipo, faltan, motivo, eventos);
}

function terminarPartida(p: Partida, equipo: Equipo, eventos: Evento[]) {
  p.fase = 'terminada';
  p.ganador = equipo;
  if (p.ronda && !p.ronda.terminada) {
    p.ronda.terminada = true;
    p.ronda.ganador = equipo;
  }
  eventos.push({ tipo: 'partida_terminada', ganador: equipo });
}

function finalizarRonda(
  p: Partida,
  r: Ronda,
  ganador: Equipo,
  puntos: number,
  motivo: MotivoPuntos,
  eventos: Evento[],
) {
  r.terminada = true;
  r.ganador = ganador;
  r.truco.propuesta = null;
  eventos.push({ tipo: 'ronda_terminada', ganador });
  if (cobrarFlores(p, r, eventos)) return;
  if (cobrarFloresNegadas(p, r, eventos)) return;
  if (sumar(p, ganador, puntos, motivo, eventos)) return;

  p.fase = 'esperando_reparto';
  p.numeroRonda++;
  if (p.pica) {
    p.pica.indice++;
    if (p.pica.indice < p.pica.pares.length) return; // sigue el próximo duelo, mismo repartidor
    p.pica = null;
    p.proximaEsPica = false;
  } else {
    p.proximaEsPica = picaEnRango(p);
  }
  // Al final de cada ronda se rota quién reparte (hacia la derecha).
  p.repartidor = (p.repartidor + 1) % p.jugadores;
}
