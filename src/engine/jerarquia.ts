import { mazoCompleto, type Carta, type Numero } from './cartas';

/** Piezas de mayor a menor: 2, 4, 5, 11 (Perico), 10 (Perica). */
export const ORDEN_PIEZAS: readonly Numero[] = [2, 4, 5, 11, 10];

/** Resto de mayor a menor (las cartas iguales de distinto palo empatan: parda). */
export const ORDEN_RESTO: readonly Numero[] = [3, 2, 1, 12, 11, 10, 7, 6, 5, 4];

/**
 * Rango de pieza (0 = el 2, el mejor; 4 = la Perica) o null si no es pieza.
 * Regla del 12: si la muestra es una pieza, el 12 del mismo palo toma su valor.
 */
export function rangoPieza(c: Carta, muestra: Carta): number | null {
  if (c.palo !== muestra.palo) return null;
  const i = ORDEN_PIEZAS.indexOf(c.numero);
  if (i >= 0) return i;
  if (c.numero === 12) {
    const j = ORDEN_PIEZAS.indexOf(muestra.numero);
    if (j >= 0) return j;
  }
  return null;
}

export function esPieza(c: Carta, muestra: Carta): boolean {
  return rangoPieza(c, muestra) !== null;
}

/** Matas: 1 de espadas, 1 de bastos (de arriba); 7 de espadas, 7 de oros (de abajo). */
export function rangoMata(c: Carta): number | null {
  if (c.numero === 1 && c.palo === 'espada') return 0;
  if (c.numero === 1 && c.palo === 'basto') return 1;
  if (c.numero === 7 && c.palo === 'espada') return 2;
  if (c.numero === 7 && c.palo === 'oro') return 3;
  return null;
}

/** Poder de la carta para ganar una mano: más alto gana; iguales empatan (parda). */
export function poder(c: Carta, muestra: Carta): number {
  const p = rangoPieza(c, muestra);
  if (p !== null) return 100 - p;
  const m = rangoMata(c);
  if (m !== null) return 90 - m;
  return 50 - ORDEN_RESTO.indexOf(c.numero);
}

export type Categoria = 'pieza' | 'mata' | 'resto';

export function categoria(c: Carta, muestra: Carta): Categoria {
  if (esPieza(c, muestra)) return 'pieza';
  if (rangoMata(c) !== null) return 'mata';
  return 'resto';
}

/**
 * Las 40 cartas de mayor a menor para una muestra dada (para la pestaña Reglas).
 * La carta de la muestra no se juega, pero se lista marcada.
 */
export function jerarquiaSegunMuestra(
  muestra: Carta,
): { carta: Carta; poder: number; categoria: Categoria; esMuestra: boolean }[] {
  return (
    mazoCompleto()
      .map((c) => ({
        carta: c,
        poder: poder(c, muestra),
        categoria: categoria(c, muestra),
        esMuestra: c.numero === muestra.numero && c.palo === muestra.palo,
      }))
      // A igual poder, la carta de la muestra (que no se juega) va después.
      .sort((a, b) => b.poder - a.poder || Number(a.esMuestra) - Number(b.esMuestra))
  );
}
