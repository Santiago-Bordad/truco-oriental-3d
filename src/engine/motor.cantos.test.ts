import { describe, expect, it } from 'vitest';
import { aplicar, pendiente } from './motor';
import { envido, jugar, mazo, noQuiero, quiero, rondaCon, tira, truco } from './testUtils';

// Mano A: si se juega 1e/5e, 4c/3c, 7b/6b gana el equipo 1.
const manoA = () => rondaCon({ manos: ['1e 4c 6b', '3c 7b 5e'], muestra: '3o' }).partida;
const jugarA = [
  tira(0, '1e'),
  tira(1, '5e'),
  tira(0, '4c'),
  tira(1, '3c'),
  tira(1, '7b'),
  tira(0, '6b'),
];

describe('truco: gritos alternados', () => {
  it('Truco → Retruco → Vale cuatro, siempre el equipo contrario', () => {
    let p = manoA();
    p = jugar(p, truco(0)).partida;
    expect(aplicar(p, truco(0)).ok).toBe(false); // el que dijo truco no dice retruco
    const r1 = jugar(p, truco(1));
    expect(r1.eventos).toContainEqual({ tipo: 'canto', jugador: 1, canto: 'retruco' });
    expect(aplicar(r1.partida, truco(1)).ok).toBe(false);
    const r2 = jugar(r1.partida, truco(0));
    expect(r2.eventos).toContainEqual({ tipo: 'canto', jugador: 0, canto: 'vale_cuatro' });
    expect(aplicar(r2.partida, truco(1)).ok).toBe(false); // no hay más que vale cuatro
    const fin = jugar(r2.partida, quiero(1)).partida;
    expect(fin.ronda!.truco.nivel).toBe(3);
    expect(aplicar(fin, truco(0)).ok).toBe(false);
  });

  it('después de un quiero, la palabra la tiene el que quiso', () => {
    const p = jugar(manoA(), truco(0), quiero(1)).partida;
    expect(p.ronda!.truco.palabra).toBe(1);
    expect(aplicar(p, truco(0)).ok).toBe(false);
    const q = jugar(p, tira(0, '1e')).partida;
    expect(aplicar(q, truco(1)).ok).toBe(true); // retruco en su turno
  });

  it('solo grita el que tiene el turno', () => {
    expect(aplicar(manoA(), truco(1)).ok).toBe(false);
  });

  it('con un grito pendiente no se juega carta y contesta solo el rival', () => {
    const p = jugar(manoA(), truco(0)).partida;
    expect(aplicar(p, tira(0, '1e')).ok).toBe(false);
    expect(aplicar(p, quiero(0)).ok).toBe(false);
    expect(pendiente(p.ronda!)).toEqual({ tipo: 'truco', equipo: 1 });
  });
});

describe('truco: tabla de puntajes', () => {
  it('Truco no querido: 1', () => {
    const r = jugar(manoA(), truco(0), noQuiero(1));
    expect(r.partida.puntos).toEqual([1, 0]);
    expect(r.partida.ronda!.terminada).toBe(true);
  });
  it('Retruco no querido: 2', () => {
    expect(jugar(manoA(), truco(0), truco(1), noQuiero(0)).partida.puntos).toEqual([0, 2]);
  });
  it('Vale cuatro no querido: 3', () => {
    expect(jugar(manoA(), truco(0), truco(1), truco(0), noQuiero(1)).partida.puntos).toEqual([
      3, 0,
    ]);
  });
  it('Truco querido: 2', () => {
    expect(jugar(manoA(), truco(0), quiero(1), ...jugarA).partida.puntos).toEqual([0, 2]);
  });
  it('Retruco querido: 3', () => {
    expect(jugar(manoA(), truco(0), truco(1), quiero(0), ...jugarA).partida.puntos).toEqual([0, 3]);
  });
  it('Vale cuatro querido: 4', () => {
    const r = jugar(manoA(), truco(0), truco(1), truco(0), quiero(1), ...jugarA);
    expect(r.partida.puntos).toEqual([0, 4]);
  });
});

describe('me voy al mazo', () => {
  it('sin gritos el rival se lleva 1', () => {
    expect(jugar(manoA(), mazo(0)).partida.puntos).toEqual([0, 1]);
  });
  it('con el truco querido se lleva 2', () => {
    expect(jugar(manoA(), truco(0), quiero(1), mazo(0)).partida.puntos).toEqual([0, 2]);
  });
  it('irse con un truco pendiente equivale a no quererlo', () => {
    expect(jugar(manoA(), truco(0), mazo(1)).partida.puntos).toEqual([1, 0]);
  });
  it('solo en tu turno o cuando te toca contestar el truco', () => {
    expect(aplicar(manoA(), mazo(1)).ok).toBe(false);
    expect(aplicar(jugar(manoA(), envido(0)).partida, mazo(1)).ok).toBe(false);
  });
});

describe('envido', () => {
  // Asiento 0: 7 y 6 de copas = 33. Asiento 1: 5 y 4 de bastos = 29.
  const manoE = (repartidor?: number) =>
    rondaCon({ manos: ['7c 6c 1e', '5b 4b 3e'], muestra: '3o', repartidor }).partida;

  it('querido: 2 puntos para el tanto más alto, y se muestran los tantos', () => {
    const r = jugar(manoE(), envido(0), quiero(1));
    expect(r.partida.puntos).toEqual([2, 0]);
    expect(r.eventos).toContainEqual({ tipo: 'tanto', jugador: 0, tipoTanto: 'envido', valor: 33 });
    expect(r.eventos).toContainEqual({ tipo: 'tanto', jugador: 1, tipoTanto: 'envido', valor: 29 });
    expect(r.partida.ronda!.envido.estado).toBe('resuelto');
    expect(aplicar(r.partida, envido(0)).ok).toBe(false); // no se canta dos veces
  });
  it('no querido: 1 punto para el que cantó', () => {
    expect(jugar(manoE(), envido(0), noQuiero(1)).partida.puntos).toEqual([1, 0]);
  });
  it('Envido-Envido querido = 4', () => {
    expect(jugar(manoE(), envido(0), envido(1), quiero(0)).partida.puntos).toEqual([4, 0]);
  });
  it('Envido → Real envido no querido = 2', () => {
    expect(jugar(manoE(), envido(0), envido(1, 'real_envido'), noQuiero(0)).partida.puntos).toEqual(
      [0, 2],
    );
  });
  it('Envido → Envido → Falta envido no querido = 4', () => {
    const r = jugar(manoE(), envido(0), envido(1), envido(0, 'falta_envido'), noQuiero(1));
    expect(r.partida.puntos).toEqual([4, 0]);
  });
  it('el reviro lo canta el rival, no el mismo equipo', () => {
    expect(aplicar(jugar(manoE(), envido(0)).partida, envido(0)).ok).toBe(false);
  });
  it('a igual tanto gana el más cercano a la mano', () => {
    const manos = ['7c 6c 1e', '7b 6b 2e']; // 33 y 33
    expect(
      jugar(rondaCon({ manos, muestra: '3o' }).partida, envido(0), quiero(1)).partida.puntos,
    ).toEqual([2, 0]);
    const b = rondaCon({ manos, muestra: '3o', repartidor: 0 }).partida; // mano: asiento 1
    expect(jugar(b, envido(1), quiero(0)).partida.puntos).toEqual([0, 2]);
  });
  it('se canta antes de jugar la primera carta propia', () => {
    const p = jugar(manoE(), tira(0, '1e')).partida;
    expect(aplicar(p, envido(0)).ok).toBe(false);
    expect(aplicar(p, envido(1)).ok).toBe(true); // el rival todavía no jugó
  });
  it('después de la primera mano ya no se canta', () => {
    const p = jugar(manoE(), tira(0, '1e'), tira(1, '3e')).partida;
    expect(aplicar(p, envido(0)).ok).toBe(false);
    expect(aplicar(p, envido(1)).ok).toBe(false);
  });
  it('el envido está primero: al truco se le puede contestar con envido', () => {
    let r = jugar(manoE(), truco(0), envido(1));
    expect(pendiente(r.partida.ronda!)).toEqual({ tipo: 'envido', equipo: 0 });
    r = jugar(r.partida, quiero(0));
    expect(r.partida.puntos).toEqual([2, 0]);
    expect(pendiente(r.partida.ronda!)).toEqual({ tipo: 'truco', equipo: 1 });
    r = jugar(r.partida, quiero(1));
    expect(r.partida.ronda!.truco.nivel).toBe(1);
  });
  it('solo al primer truco; y con el truco ya querido no hay envido', () => {
    expect(aplicar(jugar(manoE(), truco(0), truco(1)).partida, envido(0)).ok).toBe(false);
    expect(aplicar(jugar(manoE(), truco(0), quiero(1)).partida, envido(0)).ok).toBe(false);
  });
  it('falta envido querida: lo que le falta al que va ganando; puede terminar el partido', () => {
    const p = rondaCon({
      manos: ['7c 6c 1e', '5b 4b 3e'],
      muestra: '3o',
      puntos: [20, 10],
    }).partida;
    const r = jugar(p, envido(0, 'falta_envido'), quiero(1));
    expect(r.partida.puntos).toEqual([30, 10]);
    expect(r.partida.fase).toBe('terminada');
    expect(r.partida.ganador).toBe(0);
    expect(aplicar(r.partida, { tipo: 'repartir' }).ok).toBe(false);

    const q = rondaCon({
      manos: ['5b 4b 3e', '7c 6c 1e'],
      muestra: '3o',
      puntos: [20, 10],
    }).partida;
    expect(jugar(q, envido(0, 'falta_envido'), quiero(1)).partida.puntos).toEqual([20, 20]);
  });
});
