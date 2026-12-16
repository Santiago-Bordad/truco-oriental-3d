/** Baraja española de 40 cartas (sin 8, sin 9 y sin comodines). */

export type Palo = 'espada' | 'basto' | 'oro' | 'copa';
export const PALOS: readonly Palo[] = ['espada', 'basto', 'oro', 'copa'];

export type Numero = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;
export const NUMEROS: readonly Numero[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export interface Carta {
  readonly numero: Numero;
  readonly palo: Palo;
}

/** Identificador corto: número + inicial del palo. Ej.: "1e", "12b", "4o", "7c". */
export type CartaId = string;

const LETRA: Record<Palo, string> = { espada: 'e', basto: 'b', oro: 'o', copa: 'c' };
const PALO_DE_LETRA: Record<string, Palo> = { e: 'espada', b: 'basto', o: 'oro', c: 'copa' };
const NOMBRE_PALO: Record<Palo, string> = {
  espada: 'espadas',
  basto: 'bastos',
  oro: 'oros',
  copa: 'copas',
};

export function carta(numero: Numero, palo: Palo): Carta {
  return { numero, palo };
}

export function idCarta(c: Carta): CartaId {
  return `${c.numero}${LETRA[c.palo]}`;
}

export function parseCarta(id: CartaId): Carta {
  const m = /^(\d{1,2})([eboc])$/.exec(id);
  const numero = m ? (Number(m[1]) as Numero) : null;
  const palo = m ? PALO_DE_LETRA[m[2]!] : undefined;
  if (!numero || !palo || !NUMEROS.includes(numero)) {
    throw new Error(`Carta inválida: "${id}"`);
  }
  return { numero, palo };
}

/** Atajo para tests y tutorial: parsea varias cartas separadas por espacios. */
export function cartas(ids: string): Carta[] {
  return ids.trim().split(/\s+/).map(parseCarta);
}

export function mismaCarta(a: Carta, b: Carta): boolean {
  return a.numero === b.numero && a.palo === b.palo;
}

export function mazoCompleto(): Carta[] {
  return PALOS.flatMap((palo) => NUMEROS.map((numero) => carta(numero, palo)));
}

export function nombreCarta(c: Carta): string {
  return `${c.numero} de ${NOMBRE_PALO[c.palo]}`;
}
