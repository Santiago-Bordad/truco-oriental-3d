import { idCarta, type Carta } from './cartas';
import { poder } from './jerarquia';
import { aplicar, equipoDe, pendiente } from './motor';
import type { Accion, Partida, Ronda } from './tipos';

/** Lo que ve un jugador: sus cartas, y de los demás solo cuántas les quedan. */
export interface VistaRonda extends Omit<Ronda, 'manos' | 'iniciales' | 'flor'> {
  flor: Pick<Ronda['flor'], 'estado' | 'cantadas' | 'ultimoCanto' | 'equipoUltimo'>;
  misCartas: Carta[];
  cartasRestantes: number[];
}
export interface VistaPartida extends Omit<Partida, 'ronda' | 'semilla'> {
  ronda: VistaRonda | null;
}

/**
 * Estado visible para `jugador`. Oculta las manos ajenas y la semilla del reparto.
 * (Las flores y envidos solo se conocen por los eventos, cuando se cantan.)
 */
export function vistaJugador(partida: Partida, jugador: number): VistaPartida {
  const { ronda, semilla: _semilla, ...resto } = partida;
  void _semilla;
  if (!ronda) return { ...resto, ronda: null };
  const { manos, iniciales: _iniciales, flor, ...r } = ronda;
  void _iniciales;
  return {
    ...resto,
    ronda: {
      ...r,
      // Quién tiene flor solo se sabe cuando la canta.
      flor: {
        estado: flor.estado,
        cantadas: [...flor.cantadas],
        ultimoCanto: flor.ultimoCanto,
        equipoUltimo: flor.equipoUltimo,
      },
      misCartas: [...(manos[jugador] ?? [])],
      cartasRestantes: manos.map((m) => m.length),
    },
  };
}

/** Todas las acciones que `jugador` puede hacer ahora (para la interfaz y los bots). */
export function accionesValidas(partida: Partida, jugador: number): Accion[] {
  const candidatas: Accion[] = [];
  if (partida.fase === 'esperando_reparto') {
    candidatas.push({ tipo: 'echar_perros', jugador });
  }
  const r = partida.ronda;
  if (partida.fase === 'en_ronda' && r && !r.terminada) {
    for (const c of r.manos[jugador] ?? []) {
      candidatas.push({ tipo: 'jugar_carta', jugador, carta: idCarta(c) });
    }
    for (const canto of ['envido', 'real_envido', 'falta_envido'] as const) {
      candidatas.push({ tipo: 'cantar_envido', jugador, canto });
    }
    for (const canto of [
      'flor',
      'la_mia_es_flor',
      'con_flor_envido',
      'contra_flor_al_resto',
    ] as const) {
      candidatas.push({ tipo: 'cantar_flor', jugador, canto });
    }
    candidatas.push({ tipo: 'cantar_truco', jugador });
    candidatas.push({ tipo: 'responder', jugador, respuesta: 'quiero' });
    candidatas.push({ tipo: 'responder', jugador, respuesta: 'no_quiero' });
    candidatas.push({ tipo: 'irse_al_mazo', jugador });
    for (const tanto of ['quiero', 'no_quiero'] as const) {
      for (const truco of ['quiero', 'no_quiero'] as const) {
        candidatas.push({ tipo: 'responder_perros', jugador, tanto, truco });
      }
    }
  }
  return candidatas.filter((a) => aplicar(partida, a).ok);
}

/**
 * Qué se juega solo cuando se le vence el tiempo a `jugador`:
 * si su equipo tiene que contestar algo, "no quiero" (o lo más conservador);
 * si es su turno, la carta más baja. null si no le toca nada.
 */
export function accionPorTiempo(partida: Partida, jugador: number): Accion | null {
  const r = partida.ronda;
  if (partida.fase !== 'en_ronda' || !r || r.terminada || !r.participantes.includes(jugador)) {
    return null;
  }
  const pend = pendiente(r);
  if (pend) {
    if (pend.equipo !== equipoDe(jugador)) return null;
    if (pend.tipo === 'perros') {
      return { tipo: 'responder_perros', jugador, tanto: 'no_quiero', truco: 'no_quiero' };
    }
    if (pend.tipo === 'flor' && r.flor.ultimoCanto === 'flor') {
      return { tipo: 'cantar_flor', jugador, canto: 'la_mia_es_flor' };
    }
    return { tipo: 'responder', jugador, respuesta: 'no_quiero' };
  }
  if (r.turno !== jugador) return null;
  const mano = [...(r.manos[jugador] ?? [])];
  mano.sort((a, b) => poder(a, r.muestra) - poder(b, r.muestra));
  return { tipo: 'jugar_carta', jugador, carta: idCarta(mano[0]!) };
}
