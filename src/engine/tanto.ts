import type { Carta, Palo } from './cartas';
import { esPieza, rangoPieza } from './jerarquia';

/** Valor de las piezas para envido y flor: 2 = 30, 4 = 29, 5 = 28, 11 = 27, 10 = 27. */
const VALOR_PIEZA = [30, 29, 28, 27, 27] as const;

/** Valor de una carta para envido y flor. Los 10, 11 y 12 que no son pieza ("negras") valen 0. */
export function valorTanto(c: Carta, muestra: Carta): number {
  const r = rangoPieza(c, muestra);
  if (r !== null) return VALOR_PIEZA[r]!;
  return c.numero >= 10 ? 0 : c.numero;
}

/**
 * Hay flor con: 3 cartas del mismo palo; al menos 2 piezas;
 * o 1 pieza y las otras dos del mismo palo.
 */
export function tieneFlor(mano: readonly Carta[], muestra: Carta): boolean {
  if (mano.length !== 3) return false;
  const piezas = mano.filter((c) => esPieza(c, muestra));
  const resto = mano.filter((c) => !esPieza(c, muestra));
  if (piezas.length >= 2) return true;
  if (piezas.length === 1) return resto[0]!.palo === resto[1]!.palo;
  return mano.every((c) => c.palo === mano[0]!.palo);
}

/**
 * Envido de una mano de 3 cartas.
 * - Con pieza: valor de la pieza + la carta más alta de las otras dos.
 * - Sin pieza, con 2 del mismo palo: se suman y se agregan 20.
 * - Sin pieza y 3 palos distintos: la carta más alta.
 * (Con 2 piezas hay flor y el envido no se juega; igual se calcula: la otra pieza suma su último dígito.)
 */
export function calcularEnvido(mano: readonly Carta[], muestra: Carta): number {
  const valor = (c: Carta) => valorTanto(c, muestra);
  const piezas = mano.filter((c) => esPieza(c, muestra)).sort((a, b) => valor(b) - valor(a));

  if (piezas.length > 0) {
    const mejor = piezas[0]!;
    const otras = mano.filter((c) => c !== mejor);
    const extra = Math.max(...otras.map((c) => (esPieza(c, muestra) ? valor(c) % 10 : valor(c))));
    return valor(mejor) + extra;
  }

  let mejor = Math.max(...mano.map(valor));
  const porPalo = new Map<Palo, number[]>();
  for (const c of mano) porPalo.set(c.palo, [...(porPalo.get(c.palo) ?? []), valor(c)]);
  for (const valores of porPalo.values()) {
    if (valores.length >= 2) {
      const [a, b] = [...valores].sort((x, y) => y - x);
      mejor = Math.max(mejor, a! + b! + 20);
    }
  }
  return mejor;
}

export interface OpcionesFlor {
  /** Flor sin piezas (3 del mismo palo): suma 20 extra (por defecto true). */
  florSinPiezaSuma20?: boolean;
}

/**
 * Puntos de la flor, o null si no hay flor.
 * Sin piezas: se suman las 3 cartas + 20 (las negras valen 0). Ej.: 7, 6 y 5 de copas = 38.
 * Con piezas: se suman las 3 cartas. Si hay más de una pieza, la más alta vale completa y las
 * demás suman solo su último dígito. Las negras suman 0.
 */
export function calcularFlor(
  mano: readonly Carta[],
  muestra: Carta,
  opciones: OpcionesFlor = {},
): number | null {
  if (!tieneFlor(mano, muestra)) return null;
  const valor = (c: Carta) => valorTanto(c, muestra);
  const piezas = mano.filter((c) => esPieza(c, muestra)).sort((a, b) => valor(b) - valor(a));
  const resto = mano.filter((c) => !esPieza(c, muestra));

  let total = resto.reduce((s, c) => s + valor(c), 0);
  piezas.forEach((c, i) => {
    total += i === 0 ? valor(c) : valor(c) % 10;
  });
  if (piezas.length === 0 && (opciones.florSinPiezaSuma20 ?? true)) total += 20;
  return total;
}
