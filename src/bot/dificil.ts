import {
  calcularEnvido,
  calcularFlor,
  equipoDe,
  esCantoEnvidoValido,
  ganadorDeRonda,
  idCarta,
  mazoCompleto,
  poder,
  puntosEnvido,
  puntosTrucoNoQuerido,
  puntosTrucoQuerido,
  valorFalta,
  type Accion,
  type Carta,
  type CantoEnvido,
  type Equipo,
  type Partida,
  type Ronda,
} from '../engine';
import { decidirBasico } from './basico';
import { elegirCarta, prepararDecision, responder } from './comun';

/**
 * Bot Difícil.
 * - Cuenta las cartas: sabe cuáles ya salieron y simula las manos posibles del rival con
 *   las que faltan (si el rival no cantó flor en su turno, descarta las manos con flor).
 * - Decide cada canto por lo que gana y lo que arriesga, y se adapta al puntaje
 *   (si no querer le hace perder el partido, quiere; si querer y perder lo hunde, se cuida).
 * - Miente a veces: canta truco o envido con malas cartas.
 * Por ahora la simulación es 1 contra 1; en 2v2 y 3v3 juega como el Medio.
 */
const SIMULACIONES = 140;
const PROB_FAROL_TRUCO = 0.14;
const PROB_FAROL_ENVIDO = 0.07;

type Muestreo = { mano: Carta[]; peso: number };

export function decidirDificil(
  partida: Partida,
  yo: number,
  azar: () => number = Math.random,
): Accion | null {
  const ctx = prepararDecision(partida, yo);
  if (!ctx) return null;
  const { r, pend, puede } = ctx;
  if (r.participantes.length !== 2) return decidirBasico(partida, yo, azar);
  if (pend && (pend.tipo === 'flor' || pend.tipo === 'perros')) {
    return decidirBasico(partida, yo, azar);
  }

  const rivalJ = r.participantes.find((j) => j !== yo)!;
  const eq = equipoDe(yo);
  const total = partida.config.puntosTotales;
  const suyos = partida.puntos[(1 - eq) as Equipo];
  const mios = partida.puntos[eq];
  const soyMano = r.participantes[0] === yo;
  const miEnvido = calcularEnvido(r.iniciales[yo]!, r.muestra);
  const muestreos = muestrearRival(r, yo, rivalJ, azar);

  /** Probabilidad de ganar el truco; si el rival cantó, se pesan más sus manos fuertes. */
  const probTruco = (rivalCanto: boolean) => {
    let gana = 0;
    let suma = 0;
    for (const m of muestreos) {
      const w = rivalCanto
        ? 0.25 + fuerzaCartas([...jugadasDe(r, rivalJ), ...m.mano], r) ** 2 * 1.5
        : 1;
      suma += w;
      if (simularTruco(r, yo, rivalJ, m.mano)) gana += w;
    }
    return suma > 0 ? gana / suma : 0.5;
  };

  /** Probabilidad de ganar el envido (empate: gana el que es mano). */
  const probEnvido = (rivalCanto: boolean) => {
    let gana = 0;
    let suma = 0;
    for (const m of muestreos) {
      const suEnvido = calcularEnvido([...jugadasDe(r, rivalJ), ...m.mano], r.muestra);
      const w = rivalCanto ? 0.3 + Math.max(0, suEnvido - 20) / 13 : 1;
      suma += w;
      if (miEnvido > suEnvido || (miEnvido === suEnvido && soyMano)) gana += w;
    }
    return suma > 0 ? gana / suma : 0.5;
  };

  // ── Contestar ──
  if (pend?.tipo === 'envido') {
    const cadena = r.envido.cantos.map((c) => c.canto);
    const p = probEnvido(true);
    const siQuiero = puntosEnvido(cadena, true, partida.puntos, partida.config);
    const siNo = puntosEnvido(cadena, false, partida.puntos, partida.config);
    if (suyos + siNo >= total) return responder(yo, true); // no querer es perder igual
    const subir = (canto: CantoEnvido) =>
      esCantoEnvidoValido(cadena, canto)
        ? { tipo: 'cantar_envido' as const, jugador: yo, canto }
        : null;
    if (p > 0.85 && !cadena.includes('falta_envido')) {
      const falta = valorFalta(partida.puntos, partida.config);
      if (falta > siQuiero + 2 && azar() < 0.5) return subir('falta_envido') ?? responder(yo, true);
      if (azar() < 0.6) return subir('real_envido') ?? responder(yo, true);
    }
    let umbral = (siQuiero - siNo) / (2 * siQuiero) + 0.12;
    if (suyos + siQuiero >= total) umbral += 0.15; // si pierdo, se termina el partido
    if (mios + siQuiero >= total) umbral -= 0.1; // si gano, termino yo
    return responder(yo, p > umbral);
  }

  if (pend?.tipo === 'truco') {
    // El envido está primero.
    const conEnvido = puede((a) => a.tipo === 'cantar_envido');
    if (conEnvido) {
      const pe = probEnvido(false);
      if (pe > 0.62) {
        const real = puede((a) => a.tipo === 'cantar_envido' && a.canto === 'real_envido');
        return pe > 0.82 && real && azar() < 0.5 ? real : conEnvido;
      }
    }
    const nivel = r.truco.propuesta?.nivel ?? 1;
    const siQuiero = puntosTrucoQuerido(nivel);
    const siNo = puntosTrucoNoQuerido(nivel);
    const p = probTruco(true);
    if (suyos + siNo >= total) return responder(yo, true);
    const subir = puede((a) => a.tipo === 'cantar_truco');
    if (subir && p > 0.78 && azar() < 0.7) return subir;
    let umbral = (siQuiero - siNo) / (2 * siQuiero) + 0.12;
    if (suyos + siQuiero >= total) umbral += 0.15;
    if (mios + siQuiero >= total) umbral -= 0.1;
    return responder(yo, p > umbral);
  }

  if (pend || r.turno !== yo) return null;

  // ── En mi turno ──
  const cantarEnvido = puede((a) => a.tipo === 'cantar_envido');
  if (cantarEnvido) {
    const pe = probEnvido(false);
    const falta = valorFalta(partida.puntos, partida.config);
    const elegir = (canto: CantoEnvido) =>
      puede((a) => a.tipo === 'cantar_envido' && a.canto === canto);
    if (pe > 0.88 && falta >= 4 && mios + falta >= total && azar() < 0.6) {
      return elegir('falta_envido') ?? cantarEnvido;
    }
    if (pe > 0.8 && azar() < 0.5) return elegir('real_envido') ?? cantarEnvido;
    if (pe > 0.6 && azar() < 0.85) return elegir('envido') ?? cantarEnvido;
    // Farol: canta envido con poco, siendo mano.
    if (pe < 0.35 && soyMano && azar() < PROB_FAROL_ENVIDO) return elegir('envido') ?? cantarEnvido;
  }

  const gritar = puede((a) => a.tipo === 'cantar_truco');
  if (gritar) {
    const p = probTruco(false);
    const nivel = r.truco.nivel;
    if (p > 0.72 && azar() < (nivel === 0 ? 0.75 : 0.55)) return gritar;
    // Mentira: grita con malas, más si el rival está lejos de ganar.
    const farol = PROB_FAROL_TRUCO * (total - suyos > 6 ? 1 : 0.4);
    if (p < 0.3 && nivel === 0 && azar() < farol) return gritar;
  }

  const carta = elegirCarta(r, yo);
  return carta ? { tipo: 'jugar_carta', jugador: yo, carta: idCarta(carta) } : null;
}

function jugadasDe(r: Ronda, j: number): Carta[] {
  return r.bazas.flatMap((b) => b.jugadas.filter((x) => x.jugador === j).map((x) => x.carta));
}

/** Cartas que el bot no vio: ni en su mano, ni la muestra, ni jugadas. */
export function cartasOcultas(r: Ronda, yo: number): Carta[] {
  const vistas = new Set<string>([
    ...r.iniciales[yo]!.map(idCarta),
    idCarta(r.muestra),
    ...r.bazas.flatMap((b) => b.jugadas.map((j) => idCarta(j.carta))),
  ]);
  return mazoCompleto().filter((c) => !vistas.has(idCarta(c)));
}

/** Manos posibles del rival, coherentes con lo que se sabe de la flor. */
function muestrearRival(r: Ronda, yo: number, rivalJ: number, azar: () => number): Muestreo[] {
  const ocultas = cartasOcultas(r, yo);
  const k = r.manos[rivalJ]!.length;
  const jugadas = jugadasDe(r, rivalJ);
  const cantoFlor = r.flor.cantadas.includes(rivalJ);
  // Si ya tuvo turno (tiró alguna carta) y no cantó flor, no tiene.
  const sinFlor = !cantoFlor && jugadas.length > 0;
  const salida: Muestreo[] = [];
  for (let s = 0; s < SIMULACIONES; s++) {
    let mano: Carta[] = [];
    for (let intento = 0; intento < 25; intento++) {
      mano = tomar(ocultas, k, azar);
      if (!cantoFlor && !sinFlor) break;
      const tiene = calcularFlor([...jugadas, ...mano], r.muestra) !== null;
      if (tiene === cantoFlor) break;
    }
    salida.push({ mano, peso: 1 });
  }
  return salida;
}

function tomar(cartas: Carta[], k: number, azar: () => number): Carta[] {
  const copia = [...cartas];
  const out: Carta[] = [];
  for (let i = 0; i < k && copia.length > 0; i++) {
    out.push(copia.splice(Math.floor(azar() * copia.length), 1)[0]!);
  }
  return out;
}

function fuerzaCartas(cartas: Carta[], r: Ronda): number {
  if (cartas.length === 0) return 0;
  const v = (c: Carta) => {
    const p = poder(c, r.muestra);
    if (p >= 96) return 1;
    if (p >= 87) return 0.85;
    return Math.max(0, (p - 40) / 14);
  };
  const vals = cartas.map(v);
  return Math.min(
    1,
    Math.max(...vals) * 0.6 + (vals.reduce((a, b) => a + b, 0) / vals.length) * 0.4,
  );
}

/** Juega el resto de la ronda con una política sencilla para los dos. ¿Gana mi equipo? */
function simularTruco(r: Ronda, yo: number, rivalJ: number, suMano: Carta[]): boolean {
  const eq = equipoDe(yo);
  const pw = (c: Carta) => poder(c, r.muestra);
  const manos = new Map<number, Carta[]>([
    [yo, [...r.manos[yo]!]],
    [rivalJ, [...suMano]],
  ]);
  const resultados: (Equipo | 'parda')[] = [];
  let lider = r.participantes[0]!;
  let enMesa: { jugador: number; carta: Carta }[] = [];
  for (const b of r.bazas) {
    if (b.resultado !== undefined) {
      resultados.push(b.resultado);
      lider = b.ganadorJugador ?? lider;
    } else {
      lider = b.inicia;
      enMesa = [...b.jugadas];
    }
  }
  const equipoMano = equipoDe(r.participantes[0]!);

  while (ganadorDeRonda(resultados, equipoMano) === null && resultados.length < 3) {
    const orden = [lider, lider === yo ? rivalJ : yo];
    for (const j of orden) {
      if (enMesa.some((x) => x.jugador === j)) continue;
      const mano = manos.get(j)!;
      if (mano.length === 0) break;
      mano.sort((a, b) => pw(a) - pw(b));
      let carta: Carta;
      const contra = enMesa.find((x) => x.jugador !== j);
      if (contra) {
        carta = mano.find((c) => pw(c) > pw(contra.carta)) ?? mano[0]!;
      } else {
        carta = resultados.length === 0 && mano.length === 3 ? mano[1]! : mano.at(-1)!;
      }
      mano.splice(mano.indexOf(carta), 1);
      enMesa.push({ jugador: j, carta });
    }
    if (enMesa.length < 2) break;
    const [a, b] = enMesa as [(typeof enMesa)[0], (typeof enMesa)[0]];
    if (pw(a.carta) === pw(b.carta)) {
      resultados.push('parda');
    } else {
      const g = pw(a.carta) > pw(b.carta) ? a : b;
      resultados.push(equipoDe(g.jugador));
      lider = g.jugador;
    }
    enMesa = [];
  }
  return ganadorDeRonda(resultados, equipoMano) === eq;
}
