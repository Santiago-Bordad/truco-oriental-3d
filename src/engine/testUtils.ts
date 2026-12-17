// Ayudas para tests y para el tutorial: armar rondas con cartas fijas y jugar acciones en cadena.
import { cartas, parseCarta } from './cartas';
import type { Modo, ReglasConfig } from './config';
import { aplicar, crearPartida, iniciarRondaConCartas } from './motor';
import type { Accion, Evento, Partida } from './tipos';

const N: Record<Modo, number> = { '1v1': 2, '2v2': 4, '3v3': 6 };

/**
 * Partida con una ronda ya repartida con estas cartas.
 * Por defecto reparte el último asiento, así la mano es el asiento 0.
 */
export function rondaCon(opciones: {
  manos: string[];
  muestra: string;
  modo?: Modo;
  config?: Partial<ReglasConfig>;
  repartidor?: number;
  puntos?: [number, number];
  perros?: 0 | 1;
}): { partida: Partida; eventos: Evento[] } {
  const modo = opciones.modo ?? '1v1';
  let p = crearPartida({
    config: { modo, ...opciones.config },
    repartidor: opciones.repartidor ?? N[modo] - 1,
  });
  if (opciones.puntos) p = { ...p, puntos: [...opciones.puntos] };
  if (opciones.perros !== undefined) p = { ...p, perros: opciones.perros, numeroRonda: 1 };
  return iniciarRondaConCartas(p, opciones.manos.map(cartas), parseCarta(opciones.muestra));
}

/** Aplica acciones en orden; falla con un mensaje claro si alguna no es válida. */
export function jugar(
  partida: Partida,
  ...acciones: Accion[]
): { partida: Partida; eventos: Evento[] } {
  let p = partida;
  const eventos: Evento[] = [];
  acciones.forEach((a, i) => {
    const r = aplicar(p, a);
    if (!r.ok) throw new Error(`Acción #${i + 1} (${JSON.stringify(a)}) inválida: ${r.error}`);
    p = r.partida;
    eventos.push(...r.eventos);
  });
  return { partida: p, eventos };
}

// Atajos para escribir acciones
export const tira = (jugador: number, carta: string): Accion => ({
  tipo: 'jugar_carta',
  jugador,
  carta,
});
export const truco = (jugador: number): Accion => ({ tipo: 'cantar_truco', jugador });
export const quiero = (jugador: number): Accion => ({
  tipo: 'responder',
  jugador,
  respuesta: 'quiero',
});
export const noQuiero = (jugador: number): Accion => ({
  tipo: 'responder',
  jugador,
  respuesta: 'no_quiero',
});
export const envido = (
  jugador: number,
  canto: 'envido' | 'real_envido' | 'falta_envido' = 'envido',
): Accion => ({ tipo: 'cantar_envido', jugador, canto });
export const flor = (
  jugador: number,
  canto: 'flor' | 'la_mia_es_flor' | 'con_flor_envido' | 'contra_flor_al_resto' = 'flor',
): Accion => ({ tipo: 'cantar_flor', jugador, canto });
export const mazo = (jugador: number): Accion => ({ tipo: 'irse_al_mazo', jugador });
