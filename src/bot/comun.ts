import {
  accionesValidas,
  equipoDe,
  pendiente,
  poder,
  type Accion,
  type Carta,
  type Partida,
  type Pendiente,
  type Ronda,
} from '../engine';

/** Lo que necesita cualquier bot para decidir, o null si no le toca hacer nada. */
export interface Contexto {
  r: Ronda;
  pend: Pendiente | null;
  validas: Accion[];
  puede: (pred: (a: Accion) => boolean) => Accion | null;
}

export function prepararDecision(partida: Partida, yo: number): Contexto | null {
  const r = partida.ronda;
  if (partida.fase !== 'en_ronda' || !r || r.terminada || !r.participantes.includes(yo))
    return null;
  // Si no me toca contestar ni jugar, no hay nada que pensar.
  const pend = pendiente(r);
  if (pend ? pend.equipo !== equipoDe(yo) : r.turno !== yo) return null;
  const validas = accionesValidas(partida, yo);
  if (validas.length === 0) return null;
  return { r, pend, validas, puede: (pred) => validas.find(pred) ?? null };
}

export function responder(jugador: number, si: boolean): Accion {
  return { tipo: 'responder', jugador, respuesta: si ? 'quiero' : 'no_quiero' };
}

/** 0 a 1: qué tan buena es la mano para el truco, contando las manos ya ganadas. */
export function fuerzaMano(r: Ronda, yo: number): number {
  const valor = (c: Carta) => {
    const p = poder(c, r.muestra);
    if (p >= 96) return 1; // pieza
    if (p >= 87) return 0.85; // mata
    return Math.max(0, (p - 40) / 14); // 3 ≈ 0.7 … 4 ≈ 0.07
  };
  const cartas = r.manos[yo]!;
  const eq = equipoDe(yo);
  const ganadas = r.bazas.filter((b) => b.resultado === eq).length;
  const perdidas = r.bazas.filter(
    (b) => b.resultado !== undefined && b.resultado !== 'parda' && b.resultado !== eq,
  ).length;
  if (cartas.length === 0) return ganadas > perdidas ? 1 : 0;
  const mejor = Math.max(...cartas.map(valor));
  const promedio = cartas.reduce((s, c) => s + valor(c), 0) / cartas.length;
  return Math.min(1, Math.max(0, mejor * 0.6 + promedio * 0.4 + (ganadas - perdidas) * 0.2));
}

/** La carta justa: la más baja que gana la mano; si no se puede ganar, la más baja. */
export function elegirCarta(r: Ronda, yo: number): Carta | null {
  const mano = [...r.manos[yo]!].sort((a, b) => poder(a, r.muestra) - poder(b, r.muestra));
  if (mano.length === 0) return null;
  const baza = r.bazas.at(-1)!;
  const eq = equipoDe(yo);
  const rivales = baza.jugadas.filter((j) => equipoDe(j.jugador) !== eq);
  const companeros = baza.jugadas.filter((j) => equipoDe(j.jugador) === eq);

  if (rivales.length > 0) {
    const mejorRival = Math.max(...rivales.map((j) => poder(j.carta, r.muestra)));
    const mejorMio = Math.max(0, ...companeros.map((j) => poder(j.carta, r.muestra)));
    if (mejorMio > mejorRival) return mano[0]!; // ya gana el compañero
    return mano.find((c) => poder(c, r.muestra) > mejorRival) ?? mano[0]!;
  }
  // Abro la mano
  const perdiPrimera =
    r.bazas[0]?.resultado !== undefined &&
    r.bazas[0].resultado !== eq &&
    r.bazas[0].resultado !== 'parda';
  if (perdiPrimera) return mano.at(-1)!; // obligado a ganar
  if (r.bazas.length === 1 && mano.length === 3) return mano[1]!; // en primera, la del medio
  return mano.at(-1)!;
}
