import { describe, expect, it } from 'vitest';
import { idCarta } from './cartas';
import { aplicar, aplicarOError, crearPartida, ganadorDeRonda } from './motor';
import { jugar, rondaCon, tira } from './testUtils';
import type { Equipo } from './tipos';

describe('reparto', () => {
  const repartida = aplicarOError(crearPartida({ semilla: 123 }), { tipo: 'repartir' });

  it('3 cartas a cada uno y una muestra, todas distintas', () => {
    const r = repartida.ronda!;
    const ids = [...r.manos.flat(), r.muestra].map(idCarta);
    expect(r.manos.map((m) => m.length)).toEqual([3, 3]);
    expect(new Set(ids).size).toBe(7);
  });

  it('determinista: misma semilla, mismo reparto; otra semilla, otro reparto', () => {
    const otra = aplicarOError(crearPartida({ semilla: 123 }), { tipo: 'repartir' });
    const distinta = aplicarOError(crearPartida({ semilla: 999 }), { tipo: 'repartir' });
    expect(otra.ronda).toEqual(repartida.ronda);
    expect(distinta.ronda!.manos).not.toEqual(repartida.ronda!.manos);
  });

  it('empieza el jugador a la derecha de quien repartió', () => {
    expect(repartida.repartidor).toBe(0);
    expect(repartida.ronda!.participantes).toEqual([1, 0]);
    expect(repartida.ronda!.turno).toBe(1);
    const dos = aplicarOError(crearPartida({ config: { modo: '2v2' }, repartidor: 2 }), {
      tipo: 'repartir',
    });
    expect(dos.ronda!.participantes).toEqual([3, 0, 1, 2]);
  });

  it('no se puede repartir con una ronda en juego', () => {
    expect(aplicar(repartida, { tipo: 'repartir' }).ok).toBe(false);
  });

  it('aplicar es puro: no modifica el estado de entrada', () => {
    const antes = JSON.stringify(repartida);
    const r = repartida.ronda!;
    aplicar(repartida, tira(r.turno, idCarta(r.manos[r.turno]![0]!)));
    expect(JSON.stringify(repartida)).toBe(antes);
  });
});

describe('desarrollo de la ronda', () => {
  // Muestra 3 de oros: piezas de oros (2, 4, 5, 11, 10).
  const base = () => rondaCon({ manos: ['1e 4c 6b', '3c 7b 5e'], muestra: '3o' }).partida;

  it('solo juega el que tiene el turno, y solo cartas que tiene', () => {
    const p = base();
    expect(aplicar(p, tira(1, '3c')).ok).toBe(false);
    expect(aplicar(p, tira(0, '3c')).ok).toBe(false);
    expect(aplicar(p, tira(0, '1e')).ok).toBe(true);
  });

  it('la mano siguiente la empieza quien ganó la anterior; mejor de tres; 1 punto sin gritos', () => {
    let { partida } = jugar(base(), tira(0, '1e'), tira(1, '5e'));
    expect(partida.ronda!.bazas[0]!.resultado).toBe(0);
    expect(partida.ronda!.turno).toBe(0);
    ({ partida } = jugar(partida, tira(0, '4c'), tira(1, '3c')));
    expect(partida.ronda!.bazas[1]!.resultado).toBe(1);
    expect(partida.ronda!.turno).toBe(1);
    const fin = jugar(partida, tira(1, '7b'), tira(0, '6b'));
    expect(fin.partida.ronda!.ganador).toBe(1);
    expect(fin.partida.puntos).toEqual([0, 1]);
    expect(fin.eventos).toContainEqual({ tipo: 'ronda_terminada', ganador: 1 });
  });

  it('al final de la ronda se rota quién reparte', () => {
    const p = base();
    expect(p.repartidor).toBe(1);
    const fin = jugar(
      p,
      tira(0, '1e'),
      tira(1, '5e'),
      tira(0, '4c'),
      tira(1, '3c'),
      tira(1, '7b'),
      tira(0, '6b'),
    );
    expect(fin.partida.repartidor).toBe(0);
    expect(fin.partida.fase).toBe('esperando_reparto');
    const sig = aplicarOError(fin.partida, { tipo: 'repartir' });
    expect(sig.ronda!.participantes[0]).toBe(1);
  });

  it('en equipos cuenta la carta más alta de cada equipo', () => {
    const { partida } = rondaCon({
      modo: '2v2',
      manos: ['4c 6e 7c', '6c 5b 4e', '1e 6b 5c', '3b 7b 12e'],
      muestra: '3o',
    });
    const r = jugar(partida, tira(0, '4c'), tira(1, '6c'), tira(2, '1e'), tira(3, '3b'));
    const baza = r.partida.ronda!.bazas[0]!;
    expect(baza.resultado).toBe(0);
    expect(baza.ganadorJugador).toBe(2);
    expect(r.partida.ronda!.turno).toBe(2);
  });

  it('en equipos, si las cartas más altas de cada equipo empatan es parda y empieza la mano', () => {
    const { partida } = rondaCon({
      modo: '2v2',
      manos: ['3e 6b 7c', '3b 4e 6c', '4c 5e 7b', '5c 12b 1o'],
      muestra: '3o',
    });
    const r = jugar(partida, tira(0, '3e'), tira(1, '3b'), tira(2, '4c'), tira(3, '5c'));
    expect(r.partida.ronda!.bazas[0]!.resultado).toBe('parda');
    expect(r.partida.ronda!.turno).toBe(0);
  });
});

describe('pardas (todas las combinaciones)', () => {
  const casos: [(Equipo | 'parda')[], Equipo | null][] = [
    [[0], null],
    [[0, 0], 0],
    [[0, 1], null],
    [[0, 1, 0], 0],
    [[0, 1, 1], 1],
    [[0, 1, 'parda'], 0], // tercera parda: gana quien ganó la primera
    [[0, 'parda'], 0], // primera ganada y segunda parda: gana el de la primera
    [[1, 'parda'], 1],
    [[1, 0, 'parda'], 1],
    [['parda', 0], 0], // primera parda: gana quien gane la segunda
    [['parda', 1], 1],
    [['parda', 'parda'], null],
    [['parda', 'parda', 0], 0], // primera y segunda pardas: gana quien gane la tercera
    [['parda', 'parda', 1], 1],
  ];
  for (const [resultados, esperado] of casos) {
    it(`${JSON.stringify(resultados)} → ${esperado}`, () => {
      expect(ganadorDeRonda(resultados, 0)).toBe(esperado);
      expect(ganadorDeRonda(resultados, 1)).toBe(esperado);
    });
  }
  it('las tres pardas: gana el equipo del más cercano a la derecha de quien repartió', () => {
    expect(ganadorDeRonda(['parda', 'parda', 'parda'], 0)).toBe(0);
    expect(ganadorDeRonda(['parda', 'parda', 'parda'], 1)).toBe(1);
  });

  it('jugada: primera parda, gana quien gana la segunda', () => {
    const { partida } = rondaCon({ manos: ['3e 1e 4c', '3b 5c 6e'], muestra: '3o' });
    const r = jugar(partida, tira(0, '3e'), tira(1, '3b'), tira(0, '1e'), tira(1, '5c'));
    expect(r.partida.ronda!.ganador).toBe(0);
    expect(r.partida.ronda!.bazas).toHaveLength(2);
  });

  it('jugada: primera y segunda pardas, gana quien gana la tercera', () => {
    const { partida } = rondaCon({ manos: ['3e 7c 4b', '3b 7b 6e'], muestra: '3o' });
    const r = jugar(
      partida,
      tira(0, '3e'),
      tira(1, '3b'),
      tira(0, '7c'),
      tira(1, '7b'),
      tira(0, '4b'),
      tira(1, '6e'),
    );
    expect(r.partida.ronda!.ganador).toBe(1);
  });

  it('jugada: tres pardas, gana el equipo de la mano', () => {
    const manos = ['3e 7c 6b', '3b 7b 6e'];
    const a = rondaCon({ manos, muestra: '3o' }).partida; // mano: asiento 0
    const ra = jugar(
      a,
      tira(0, '3e'),
      tira(1, '3b'),
      tira(0, '7c'),
      tira(1, '7b'),
      tira(0, '6b'),
      tira(1, '6e'),
    );
    expect(ra.partida.ronda!.ganador).toBe(0);

    const b = rondaCon({ manos, muestra: '3o', repartidor: 0 }).partida; // mano: asiento 1
    const rb = jugar(
      b,
      tira(1, '3b'),
      tira(0, '3e'),
      tira(1, '7b'),
      tira(0, '7c'),
      tira(1, '6e'),
      tira(0, '6b'),
    );
    expect(rb.partida.ronda!.ganador).toBe(1);
  });

  it('jugada: primera ganada y segunda parda termina la ronda', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6b', '5e 4b 7c'], muestra: '3o' });
    const r = jugar(partida, tira(0, '1e'), tira(1, '5e'), tira(0, '4c'), tira(1, '4b'));
    expect(r.partida.ronda!.ganador).toBe(0);
    expect(r.partida.ronda!.bazas).toHaveLength(2);
    expect(r.partida.puntos).toEqual([1, 0]);
  });

  it('jugada: tercera parda, gana quien ganó la primera', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6b', '5e 3c 6c'], muestra: '3o' });
    const r = jugar(
      partida,
      tira(0, '1e'),
      tira(1, '5e'),
      tira(0, '4c'),
      tira(1, '3c'),
      tira(1, '6c'),
      tira(0, '6b'),
    );
    expect(r.partida.ronda!.bazas[2]!.resultado).toBe('parda');
    expect(r.partida.ronda!.ganador).toBe(0);
  });
});
