import { describe, expect, it } from 'vitest';
import { aplicar, aplicarOError, crearPartida, pendiente } from './motor';
import { jugar, mazo, noQuiero, quiero, rondaCon, tira, truco } from './testUtils';
import type { Partida } from './tipos';
import { accionesValidas, accionPorTiempo, vistaJugador } from './vista';

describe('fin del partido', () => {
  it('gana el primero que llega al total', () => {
    const p = rondaCon({ manos: ['1e 4c 6b', '3c 7b 5e'], muestra: '3o', puntos: [29, 0] }).partida;
    const r = jugar(p, truco(0), noQuiero(1));
    expect(r.partida.fase).toBe('terminada');
    expect(r.partida.ganador).toBe(0);
    expect(r.eventos).toContainEqual({ tipo: 'partida_terminada', ganador: 0 });
    expect(aplicar(r.partida, { tipo: 'repartir' }).ok).toBe(false);
  });

  it('el total se configura (ej.: a 15)', () => {
    const p = rondaCon({
      manos: ['1e 4c 6b', '3c 7b 5e'],
      muestra: '3o',
      puntos: [0, 14],
      config: { puntosTotales: 15 },
    }).partida;
    expect(jugar(p, mazo(0)).partida.ganador).toBe(1);
  });

  it('una partida completa con repartos al azar siempre termina y rota el repartidor', () => {
    let p: Partida = crearPartida({ semilla: 7, config: { modo: '2v2' } });
    let rondas = 0;
    while (p.fase !== 'terminada' && rondas < 200) {
      const repartidor = p.repartidor;
      p = aplicarOError(p, { tipo: 'repartir' });
      expect(p.ronda!.participantes[0]).toBe((repartidor + 1) % 4);
      // Todos juegan su carta más baja hasta que termina la ronda.
      while (p.fase === 'en_ronda') {
        const r = p.ronda!;
        const quien = r.participantes.find((j) => accionPorTiempo(p, j))!;
        p = aplicarOError(p, accionPorTiempo(p, quien)!);
      }
      rondas++;
    }
    expect(p.fase).toBe('terminada');
    expect(Math.max(...p.puntos)).toBeGreaterThanOrEqual(30);
  });
});

describe('pico a pico (3v3)', () => {
  const nueva = (puntos: [number, number] = [0, 0]) => ({
    ...crearPartida({ config: { modo: '3v3', picaPica: true }, repartidor: 5 }),
    puntos,
  });
  const repartirYMazo = (p: Partida) => {
    let q = aplicarOError(p, { tipo: 'repartir' });
    const participantes = q.ronda!.participantes;
    // Si el reparto trajo flor contra flor, se contesta primero.
    while (q.fase === 'en_ronda' && pendiente(q.ronda!)) {
      const j = participantes.find((x) => accionPorTiempo(q, x))!;
      q = aplicarOError(q, accionPorTiempo(q, j)!);
    }
    if (q.fase === 'en_ronda') q = aplicarOError(q, mazo(q.ronda!.turno));
    return { participantes, partida: q };
  };

  it('en malas se alternan rondas 3v3 y rondas 1v1 contra el de enfrente', () => {
    let p: Partida = nueva();
    let r = repartirYMazo(p);
    expect(r.participantes).toEqual([0, 1, 2, 3, 4, 5]);
    p = r.partida;
    expect(p.repartidor).toBe(0);

    // Pico a pico: tres duelos, cada uno contra el que tiene enfrente (asiento + 3).
    const duelos: number[][] = [];
    for (let i = 0; i < 3; i++) {
      r = repartirYMazo(p);
      duelos.push(r.participantes);
      p = r.partida;
    }
    expect(duelos).toEqual([
      [1, 4],
      [2, 5],
      [3, 0],
    ]);
    expect(p.repartidor).toBe(1); // se rota una vez al terminar el pico a pico

    r = repartirYMazo(p);
    expect(r.participantes).toHaveLength(6);
  });

  it('fuera de las malas se juega siempre 3v3', () => {
    let p: Partida = nueva([15, 0]);
    for (let i = 0; i < 3; i++) {
      const r = repartirYMazo(p);
      expect(r.participantes).toHaveLength(6);
      p = r.partida;
    }
  });

  it('en el pico a pico no se echan los perros', () => {
    const p = repartirYMazo(nueva()).partida;
    expect(aplicar(p, { tipo: 'echar_perros', jugador: 0 }).ok).toBe(false);
  });
});

describe('vista de cada jugador', () => {
  it('cada uno ve solo sus cartas y no ve la semilla', () => {
    const p = aplicarOError(crearPartida({ semilla: 42 }), { tipo: 'repartir' });
    const v = vistaJugador(p, 0);
    expect(v.ronda!.misCartas).toEqual(p.ronda!.manos[0]);
    expect(JSON.stringify(v)).not.toContain('"semilla"');
    const ajenas = p.ronda!.manos[1]!.map((c) => JSON.stringify(c));
    for (const a of ajenas) expect(JSON.stringify(v)).not.toContain(a);
    expect(v.ronda!.cartasRestantes).toEqual([3, 3]);
  });
});

describe('temporizador y acciones válidas', () => {
  const p = () => rondaCon({ manos: ['1e 4c 6b', '3c 7b 5e'], muestra: '3o' }).partida;

  it('al vencer el tiempo se juega la carta más baja', () => {
    expect(accionPorTiempo(p(), 0)).toEqual(tira(0, '4c'));
    expect(accionPorTiempo(p(), 1)).toBeNull();
  });

  it('si hay un canto pendiente, responde "no quiero"', () => {
    const q = jugar(p(), truco(0)).partida;
    expect(accionPorTiempo(q, 1)).toEqual(noQuiero(1));
    expect(accionPorTiempo(q, 0)).toBeNull();
  });

  it('acciones válidas de la mano al empezar', () => {
    const tipos = accionesValidas(p(), 0).map((a) => a.tipo);
    expect(tipos.filter((t) => t === 'jugar_carta')).toHaveLength(3);
    expect(tipos.filter((t) => t === 'cantar_envido')).toHaveLength(3);
    expect(tipos).toContain('cantar_truco');
    expect(tipos).toContain('irse_al_mazo');
    expect(tipos).not.toContain('responder');
    expect(accionesValidas(p(), 1)).toEqual([]);
  });

  it('acciones válidas del que tiene que contestar un truco', () => {
    const q = jugar(p(), truco(0)).partida;
    const acciones = accionesValidas(q, 1);
    expect(acciones).toContainEqual(quiero(1));
    expect(acciones).toContainEqual(noQuiero(1));
    expect(acciones).toContainEqual(truco(1));
    expect(acciones.map((a) => a.tipo)).toContain('cantar_envido');
    expect(acciones.map((a) => a.tipo)).not.toContain('jugar_carta');
  });
});
