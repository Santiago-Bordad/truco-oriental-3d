import { describe, expect, it } from 'vitest';
import { cartas, parseCarta } from './cartas';
import { aplicar, crearPartida, iniciarRondaConCartas, pendiente } from './motor';
import { envido, flor, jugar, mazo, noQuiero, quiero, rondaCon, tira, truco } from './testUtils';
import type { Accion } from './tipos';
import type { ReglasConfig } from './config';
import { vistaJugador } from './vista';

// Muestra 3 de oros.
const FLOR_18 = '7c 6c 5c'; // flor sin piezas: 7 + 6 + 5
const FLOR_42 = '4o 7b 6b'; // 1 pieza y dos bastos: 29 + 7 + 6
const SIN_FLOR = '5b 4b 3e'; // envido 29

describe('flor obligatoria', () => {
  it('se canta sola al repartir, vale 3 y anula el envido', () => {
    const { partida, eventos } = rondaCon({ manos: [FLOR_18, SIN_FLOR], muestra: '3o' });
    expect(eventos).toContainEqual({ tipo: 'canto', jugador: 0, canto: 'flor' });
    expect(partida.puntos).toEqual([3, 0]);
    expect(partida.ronda!.envido.estado).toBe('anulado');
    expect(aplicar(partida, envido(0)).ok).toBe(false);
  });

  it('también anula el envido si la flor la tiene el rival', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6e', FLOR_42], muestra: '3o' });
    expect(partida.puntos).toEqual([0, 3]);
    expect(aplicar(partida, envido(0)).ok).toBe(false);
    expect(aplicar(partida, tira(0, '1e')).ok).toBe(true); // el juego sigue
  });

  it('3 puntos por cada flor, aunque sean del mismo equipo', () => {
    const { partida } = rondaCon({
      modo: '2v2',
      manos: [FLOR_18, '1e 3c 12b', '7b 6b 5b', '3b 12c 1o'],
      muestra: '3o',
    });
    expect(partida.puntos).toEqual([6, 0]);
  });

  it('sin flor en la configuración, se juega el envido normal', () => {
    const { partida } = rondaCon({
      manos: [FLOR_18, SIN_FLOR],
      muestra: '3o',
      config: { conFlor: false },
    });
    expect(partida.puntos).toEqual([0, 0]);
    const r = jugar(partida, envido(0), quiero(1));
    expect(r.partida.puntos).toEqual([2, 0]); // 33 contra 29
  });
});

describe('flor contra flor', () => {
  const contra = () => rondaCon({ manos: [FLOR_18, FLOR_42], muestra: '3o' }).partida;

  it('queda pendiente la respuesta del segundo equipo; no se juega hasta resolver', () => {
    const p = contra();
    expect(pendiente(p.ronda!)).toEqual({ tipo: 'flor', equipo: 1 });
    expect(aplicar(p, tira(0, '7c')).ok).toBe(false);
    expect(aplicar(p, quiero(1)).ok).toBe(false);
    expect(aplicar(p, flor(0, 'la_mia_es_flor')).ok).toBe(false);
  });

  it('"la mía es flor": los 3 puntos para la flor más alta', () => {
    const r = jugar(contra(), flor(1, 'la_mia_es_flor'));
    expect(r.partida.puntos).toEqual([0, 3]);
    expect(r.eventos).toContainEqual({ tipo: 'tanto', jugador: 1, tipoTanto: 'flor', valor: 42 });
    expect(jugar(r.partida, tira(0, '7c')).partida.ronda!.turno).toBe(1); // sigue el juego
  });

  it('con flor envido querido: 5 para la flor más alta', () => {
    expect(jugar(contra(), flor(1, 'con_flor_envido'), quiero(0)).partida.puntos).toEqual([0, 5]);
  });

  it('con flor envido no querido: 4 para el que lo cantó', () => {
    expect(jugar(contra(), flor(1, 'con_flor_envido'), noQuiero(0)).partida.puntos).toEqual([0, 4]);
  });

  it('contra flor al resto no querida: 6 para el desafiante', () => {
    const r = jugar(contra(), flor(1, 'contra_flor_al_resto'), noQuiero(0));
    expect(r.partida.puntos).toEqual([0, 6]);
    expect(r.partida.fase).toBe('en_ronda');
  });

  it('contra flor al resto querida: la flor con más puntos gana el partido', () => {
    const r = jugar(
      contra(),
      flor(1, 'con_flor_envido'),
      flor(0, 'contra_flor_al_resto'),
      quiero(1),
    );
    expect(r.partida.fase).toBe('terminada');
    expect(r.partida.ganador).toBe(1);
    expect(r.partida.puntos[1]).toBe(30);
  });

  it('contra flor querida la gana la flor más alta aunque no sea del desafiante', () => {
    const p = rondaCon({ manos: ['2o 4o 1e', '7b 6b 5b'], muestra: '3o' }).partida; // 40 contra 18
    const r = jugar(p, flor(1, 'contra_flor_al_resto'), quiero(0));
    expect(r.partida.ganador).toBe(0);
  });

  it('a igual flor gana la más cercana a la mano', () => {
    const p = rondaCon({ manos: [FLOR_18, '7b 6b 5b'], muestra: '3o' }).partida;
    expect(jugar(p, flor(1, 'la_mia_es_flor')).partida.puntos).toEqual([3, 0]);
  });

  it('variante: flor sin piezas suma 20', () => {
    const manos = [FLOR_18, '4o 1b 12b']; // 18 contra 30 (o 38 contra 30 con la variante)
    expect(
      jugar(rondaCon({ manos, muestra: '3o' }).partida, flor(1, 'la_mia_es_flor')).partida.puntos,
    ).toEqual([0, 3]);
    const v = rondaCon({ manos, muestra: '3o', config: { florSinPiezaSuma20: true } }).partida;
    expect(jugar(v, flor(1, 'la_mia_es_flor')).partida.puntos).toEqual([3, 0]);
  });
});

describe('echar los perros', () => {
  const responder = (
    jugador: number,
    tanto: 'quiero' | 'no_quiero',
    trucoR: 'quiero' | 'no_quiero',
  ): Accion => ({
    tipo: 'responder_perros',
    jugador,
    tanto,
    truco: trucoR,
  });
  // Equipo 0 echó los perros. 0: 33 de envido; 1: 29.
  const conPerros = (
    manos = ['7c 6c 1e', SIN_FLOR],
    extra: { puntos?: [number, number]; config?: Partial<ReglasConfig> } = {},
  ) => rondaCon({ manos, muestra: '3o', perros: 0, ...extra }).partida;

  it('se echan antes de repartir la ronda siguiente (no antes de la primera)', () => {
    const inicial = crearPartida();
    expect(aplicar(inicial, { tipo: 'echar_perros', jugador: 0 }).ok).toBe(false);

    const tras = jugar(
      rondaCon({ manos: ['1e 4c 6b', '3c 7b 5e'], muestra: '3o' }).partida,
      mazo(0),
    ).partida;
    const echados = jugar(tras, { tipo: 'echar_perros', jugador: 0 });
    expect(echados.eventos).toContainEqual({
      tipo: 'canto',
      jugador: 0,
      canto: 'echar_los_perros',
    });
    expect(aplicar(echados.partida, { tipo: 'echar_perros', jugador: 1 }).ok).toBe(false);

    const { partida } = iniciarRondaConCartas(
      echados.partida,
      [cartas('7c 6c 1e'), cartas(SIN_FLOR)],
      parseCarta('3o'),
    );
    expect(pendiente(partida.ronda!)).toEqual({ tipo: 'perros', equipo: 1 });
  });

  it('opción para limitarlo: solo el equipo que va perdiendo', () => {
    const p = rondaCon({
      manos: ['1e 4c 6b', '3c 7b 5e'],
      muestra: '3o',
      config: { limitarEcharPerros: true },
    }).partida;
    const tras = jugar(p, mazo(0)).partida; // 0 a 1
    expect(aplicar(tras, { tipo: 'echar_perros', jugador: 1 }).ok).toBe(false);
    expect(aplicar(tras, { tipo: 'echar_perros', jugador: 0 }).ok).toBe(true);
  });

  it('mientras no contestan, no se juega nada más', () => {
    const p = conPerros();
    expect(aplicar(p, tira(0, '7c')).ok).toBe(false);
    expect(aplicar(p, truco(0)).ok).toBe(false);
    expect(aplicar(p, quiero(1)).ok).toBe(false);
    expect(aplicar(p, responder(0, 'quiero', 'quiero')).ok).toBe(false);
  });

  it('a punto: se pasa la falta y se quiere el truco', () => {
    const r = jugar(conPerros(), responder(1, 'no_quiero', 'quiero'));
    expect(r.partida.puntos).toEqual([1, 0]);
    expect(r.partida.ronda!.truco).toMatchObject({ nivel: 1, palabra: 1 });
    expect(r.partida.ronda!.envido.estado).toBe('resuelto');
    expect(r.eventos).toContainEqual({
      tipo: 'respuesta',
      jugador: 1,
      respuesta: 'a_punto:no_quiero:quiero',
    });
    expect(aplicar(r.partida, tira(0, '7c')).ok).toBe(true);
  });

  it('se quiere todo: la falta para el mejor envido y el truco querido', () => {
    const r = jugar(conPerros(undefined, { puntos: [10, 12] }), responder(1, 'quiero', 'quiero'));
    expect(r.partida.puntos).toEqual([28, 12]); // falta = 30 - 12 = 18
    expect(r.partida.ronda!.truco.nivel).toBe(1);
  });

  it('se pasa todo: falta no querida (1) y truco no querido (1)', () => {
    const r = jugar(conPerros(), responder(1, 'no_quiero', 'no_quiero'));
    expect(r.partida.puntos).toEqual([2, 0]);
    expect(r.partida.ronda!.terminada).toBe(true);
  });

  it('en ley (flor en los dos equipos): vale la contra flor al resto', () => {
    const quiere = jugar(conPerros([FLOR_18, FLOR_42]), responder(1, 'quiero', 'quiero'));
    expect(quiere.partida.ganador).toBe(1);
    expect(quiere.eventos).toContainEqual({
      tipo: 'respuesta',
      jugador: 1,
      respuesta: 'en_ley:quiero:quiero',
    });

    const pasa = jugar(conPerros([FLOR_18, FLOR_42]), responder(1, 'no_quiero', 'quiero'));
    expect(pasa.partida.puntos).toEqual([6, 0]);
    expect(pasa.partida.ronda!.truco.nivel).toBe(1);
  });

  it('si solo un equipo tiene flor, se cobra la flor', () => {
    const r = jugar(conPerros(['1e 4c 6e', FLOR_42]), responder(1, 'quiero', 'quiero'));
    expect(r.partida.puntos).toEqual([0, 3]);
  });

  it('sin flor en la configuración se echan solo la falta y el truco', () => {
    const p = conPerros([FLOR_18, FLOR_42], { config: { conFlor: false } });
    const r = jugar(p, responder(1, 'quiero', 'quiero'));
    // 4 de la muestra (29) + 7 = 36 contra 33: gana el equipo 1 la falta (30)
    expect(r.partida.ganador).toBe(1);
  });

  it('mientras se contesta, la vista no revela quién tiene flor', () => {
    const p = conPerros([FLOR_18, FLOR_42]);
    expect(vistaJugador(p, 1).ronda!.flor.jugadores).toEqual([]);
  });
});
