import { describe, expect, it } from 'vitest';
import { carta, mazoCompleto, NUMEROS, PALOS, parseCarta, idCarta, type Carta } from './cartas';
import {
  categoria,
  esPieza,
  jerarquiaSegunMuestra,
  ORDEN_PIEZAS,
  poder,
  rangoPieza,
} from './jerarquia';

const c = parseCarta;

describe('baraja', () => {
  it('tiene 40 cartas, sin 8 ni 9, todas distintas', () => {
    const mazo = mazoCompleto();
    expect(mazo).toHaveLength(40);
    expect(mazo.some((x) => (x.numero as number) === 8 || (x.numero as number) === 9)).toBe(false);
    expect(new Set(mazo.map(idCarta)).size).toBe(40);
  });

  it('ida y vuelta de identificadores', () => {
    for (const x of mazoCompleto()) expect(parseCarta(idCarta(x))).toEqual(x);
    expect(() => parseCarta('8e')).toThrow();
    expect(() => parseCarta('1x')).toThrow();
  });
});

describe('jerarquía con muestra 3 de oros', () => {
  const m = c('3o');
  const gana = (a: string, b: string) => poder(c(a), m) > poder(c(b), m);
  const empata = (a: string, b: string) => poder(c(a), m) === poder(c(b), m);

  it('piezas: 2 > 4 > 5 > 11 (Perico) > 10 (Perica)', () => {
    expect(gana('2o', '4o')).toBe(true);
    expect(gana('4o', '5o')).toBe(true);
    expect(gana('5o', '11o')).toBe(true);
    expect(gana('11o', '10o')).toBe(true);
  });

  it('la Perica le gana a todas las matas', () => {
    expect(gana('10o', '1e')).toBe(true);
  });

  it('matas: 1 de espadas > 1 de bastos > 7 de espadas > 7 de oros', () => {
    expect(gana('1e', '1b')).toBe(true);
    expect(gana('1b', '7e')).toBe(true);
    expect(gana('7e', '7o')).toBe(true);
  });

  it('la mata más baja le gana a cualquier 3', () => {
    expect(gana('7o', '3e')).toBe(true);
  });

  it('resto: 3 > 2 > 1 > 12 > 11 > 10 > 7 > 6 > 5 > 4', () => {
    const orden = ['3e', '2e', '1o', '12e', '11e', '10e', '7c', '6e', '5e', '4e'];
    for (let i = 0; i < orden.length - 1; i++) expect(gana(orden[i]!, orden[i + 1]!)).toBe(true);
  });

  it('cartas iguales de distinto palo empatan (parda)', () => {
    expect(empata('3e', '3c')).toBe(true);
    expect(empata('6b', '6c')).toBe(true);
    expect(empata('1o', '1c')).toBe(true); // los 1 que no son matas
    expect(empata('7b', '7c')).toBe(true); // los 7 que no son matas
  });

  it('el 2 que no es de la muestra es resto (debajo del 3)', () => {
    expect(categoria(c('2e'), m)).toBe('resto');
    expect(gana('3c', '2e')).toBe(true);
  });

  it('el 12 de la muestra es un 12 común si la muestra no es pieza', () => {
    expect(esPieza(c('12o'), m)).toBe(false);
    expect(empata('12o', '12e')).toBe(true);
  });
});

describe('regla del 12', () => {
  for (const palo of PALOS) {
    ORDEN_PIEZAS.forEach((numeroPieza, rango) => {
      it(`muestra ${numeroPieza} de ${palo}: el 12 de ${palo} vale como esa pieza`, () => {
        const muestra = carta(numeroPieza, palo);
        const doce = carta(12, palo);
        expect(rangoPieza(doce, muestra)).toBe(rango);
        expect(categoria(doce, muestra)).toBe('pieza');
      });
    });
    for (const n of [1, 3, 6, 7, 12] as const) {
      it(`muestra ${n} de ${palo}: el 12 no es pieza`, () => {
        expect(esPieza(carta(12, palo), carta(n, palo))).toBe(false);
      });
    }
  }

  it('el 12 heredado se ubica entre las otras piezas', () => {
    // Muestra: 4 de copas → el 12 de copas vale como el 4 (entre el 2 y el 5).
    const m = c('4c');
    expect(poder(c('2c'), m)).toBeGreaterThan(poder(c('12c'), m));
    expect(poder(c('12c'), m)).toBeGreaterThan(poder(c('5c'), m));
  });
});

describe('jerarquía con cada muestra posible (las 40)', () => {
  for (const muestra of mazoCompleto()) {
    it(`muestra ${idCarta(muestra)}`, () => {
      const enJuego = mazoCompleto().filter(
        (x) => !(x.numero === muestra.numero && x.palo === muestra.palo),
      );
      const piezas = enJuego.filter((x) => categoria(x, muestra) === 'pieza');
      const matas = enJuego.filter((x) => categoria(x, muestra) === 'mata');
      const resto = enJuego.filter((x) => categoria(x, muestra) === 'resto');

      // Siempre hay 5 piezas en juego (el 12 reemplaza a la pieza que salió de muestra).
      expect(piezas).toHaveLength(5);
      expect(piezas.every((x) => x.palo === muestra.palo)).toBe(true);
      // Las piezas tienen poderes distintos y en el orden 2, 4, 5, 11, 10.
      const poderes = piezas.map((x) => poder(x, muestra)).sort((a, b) => b - a);
      expect(new Set(poderes).size).toBe(5);
      expect(poderes).toEqual([100, 99, 98, 97, 96]);

      // Matas en juego: las 4 salvo la que haya salido de muestra.
      const esMataMuestra =
        (muestra.numero === 1 && (muestra.palo === 'espada' || muestra.palo === 'basto')) ||
        (muestra.numero === 7 && (muestra.palo === 'espada' || muestra.palo === 'oro'));
      expect(matas).toHaveLength(esMataMuestra ? 3 : 4);

      const min = (xs: Carta[]) => Math.min(...xs.map((x) => poder(x, muestra)));
      const max = (xs: Carta[]) => Math.max(...xs.map((x) => poder(x, muestra)));
      expect(min(piezas)).toBeGreaterThan(max(matas));
      expect(min(matas)).toBeGreaterThan(max(resto));
      expect(piezas.length + matas.length + resto.length).toBe(39);
    });
  }

  it('jerarquiaSegunMuestra ordena las 40 de mayor a menor y marca la muestra', () => {
    const lista = jerarquiaSegunMuestra(c('5e'));
    expect(lista).toHaveLength(40);
    expect(idCarta(lista[0]!.carta)).toBe('2e');
    for (let i = 0; i < 39; i++)
      expect(lista[i]!.poder).toBeGreaterThanOrEqual(lista[i + 1]!.poder);
    expect(lista.filter((x) => x.esMuestra).map((x) => idCarta(x.carta))).toEqual(['5e']);
    // Con muestra 5 de espadas, el 12 de espadas es la tercera pieza.
    expect(idCarta(lista[2]!.carta)).toBe('12e');
  });

  it('todos los números del mazo tienen poder definido', () => {
    for (const n of NUMEROS) expect(poder(carta(n, 'copa'), c('3o'))).toBeGreaterThan(0);
  });
});
