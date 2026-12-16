import { describe, expect, it } from 'vitest';
import { cartas, mazoCompleto, parseCarta, type Carta } from './cartas';
import { calcularEnvido, calcularFlor, tieneFlor, valorTanto } from './tanto';

const c = parseCarta;

describe('valor de las cartas para envido y flor', () => {
  const m = c('3o');
  it('piezas: 2 = 30, 4 = 29, 5 = 28, 11 = 27, 10 = 27', () => {
    expect(['2o', '4o', '5o', '11o', '10o'].map((x) => valorTanto(c(x), m))).toEqual([
      30, 29, 28, 27, 27,
    ]);
  });
  it('las negras (10, 11 y 12 que no son pieza) valen 0', () => {
    expect(['10e', '11b', '12c', '12o'].map((x) => valorTanto(c(x), m))).toEqual([0, 0, 0, 0]);
  });
  it('el resto vale su número', () => {
    expect(['1e', '2e', '3c', '4b', '5c', '6e', '7b'].map((x) => valorTanto(c(x), m))).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
  });
  it('regla del 12: con muestra 2 de oros, el 12 de oros vale 30', () => {
    expect(valorTanto(c('12o'), c('2o'))).toBe(30);
    expect(valorTanto(c('12o'), c('11o'))).toBe(27);
  });
});

describe('cálculo del envido', () => {
  it('con una pieza: 4 de la muestra + un 5 + un 3 = 34', () => {
    expect(calcularEnvido(cartas('4c 5o 3e'), c('1c'))).toBe(34);
  });
  it('sin pieza, 7 y 5 de basto = 32', () => {
    expect(calcularEnvido(cartas('7b 5b 1o'), c('3c'))).toBe(32);
  });
  it('sin pieza y 3 palos distintos: la más alta', () => {
    expect(calcularEnvido(cartas('7e 5o 3c'), c('1b'))).toBe(7);
  });
  it('tres negras de distinto palo = 0', () => {
    expect(calcularEnvido(cartas('10e 11o 12b'), c('3c'))).toBe(0);
  });
  it('dos negras del mismo palo = 20', () => {
    expect(calcularEnvido(cartas('10c 11c 4e'), c('3o'))).toBe(20);
  });
  it('máximo: 2 de la muestra + un 7 = 37', () => {
    expect(calcularEnvido(cartas('2o 7c 1e'), c('3o'))).toBe(37);
  });
  it('regla del 12: el 12 de la muestra cuenta como pieza', () => {
    expect(calcularEnvido(cartas('12o 7c 1e'), c('2o'))).toBe(37);
    expect(calcularEnvido(cartas('12o 7c 1e'), c('3o'))).toBe(7);
  });
  it('ninguna mano sin flor supera 37 (con cualquier muestra)', () => {
    const mazo = mazoCompleto();
    let max = 0;
    for (const muestra of [c('3o'), c('2e'), c('12b'), c('7c')]) {
      const enJuego = mazo.filter((x) => x.numero !== muestra.numero || x.palo !== muestra.palo);
      for (let i = 0; i < enJuego.length; i++)
        for (let j = i + 1; j < enJuego.length; j++)
          for (let k = j + 1; k < enJuego.length; k++) {
            const mano: Carta[] = [enJuego[i]!, enJuego[j]!, enJuego[k]!];
            if (!tieneFlor(mano, muestra)) max = Math.max(max, calcularEnvido(mano, muestra));
          }
    }
    expect(max).toBe(37);
  });
});

describe('flor', () => {
  const m = c('3o');
  it('3 cartas del mismo palo', () => {
    expect(tieneFlor(cartas('7c 6c 1c'), m)).toBe(true);
  });
  it('al menos 2 piezas', () => {
    expect(tieneFlor(cartas('2o 4o 1e'), m)).toBe(true);
  });
  it('1 pieza y las otras dos del mismo palo', () => {
    expect(tieneFlor(cartas('4o 7c 6c'), m)).toBe(true);
  });
  it('1 pieza y las otras dos de distinto palo: no hay flor', () => {
    expect(tieneFlor(cartas('4o 7c 6b'), m)).toBe(false);
  });
  it('sin pieza y dos palos: no hay flor', () => {
    expect(tieneFlor(cartas('7c 6c 6b'), m)).toBe(false);
  });
  it('regla del 12: el 12 heredado arma flor', () => {
    expect(tieneFlor(cartas('12o 2o 3c'), c('4o'))).toBe(true);
    // Con muestra 3 de oros el 12 de oros es común: 1 pieza (el 2) y dos palos distintos.
    expect(tieneFlor(cartas('12o 2o 3c'), c('3o'))).toBe(false);
  });

  it('2 y 5 de la muestra + un 10 de otro palo = 38', () => {
    expect(calcularFlor(cartas('2o 5o 10e'), m)).toBe(38);
  });
  it('máximo: 2, 4 y 5 de la muestra = 47', () => {
    expect(calcularFlor(cartas('2o 4o 5o'), m)).toBe(47);
  });
  it('ninguna flor supera 47', () => {
    const enJuego = mazoCompleto().filter((x) => !(x.numero === 3 && x.palo === 'oro'));
    let max = 0;
    for (let i = 0; i < enJuego.length; i++)
      for (let j = i + 1; j < enJuego.length; j++)
        for (let k = j + 1; k < enJuego.length; k++) {
          const f = calcularFlor([enJuego[i]!, enJuego[j]!, enJuego[k]!], m);
          if (f !== null) max = Math.max(max, f);
        }
    expect(max).toBe(47);
  });
  it('1 pieza y dos del mismo palo: se suman las tres', () => {
    expect(calcularFlor(cartas('4o 7c 6c'), m)).toBe(42);
  });
  it('el 12 heredado suma como pieza (último dígito si no es la más alta)', () => {
    // Muestra 4 de oros: 2 de oros (30) + 12 de oros como 4 (29 → 9) + 3 = 42
    expect(calcularFlor(cartas('12o 2o 3c'), c('4o'))).toBe(42);
  });
  it('flor sin piezas: 7, 6 y 5 de copas = 38 (suma + 20)', () => {
    expect(calcularFlor(cartas('7c 6c 5c'), m)).toBe(38);
    expect(calcularFlor(cartas('7c 6c 12c'), m)).toBe(33); // las negras valen 0
  });
  it('opción sin el +20: solo la suma', () => {
    expect(calcularFlor(cartas('7c 6c 5c'), m, { florSinPiezaSuma20: false })).toBe(18);
  });
  it('con piezas no se suma 20', () => {
    expect(calcularFlor(cartas('2o 5o 10e'), m)).toBe(38);
  });
  it('sin flor devuelve null', () => {
    expect(calcularFlor(cartas('7c 6b 1e'), m)).toBeNull();
  });
});
