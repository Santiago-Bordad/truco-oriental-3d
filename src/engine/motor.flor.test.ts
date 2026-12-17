import { describe, expect, it } from 'vitest';
import { cartas, parseCarta } from './cartas';
import { aplicar, crearPartida, iniciarRondaConCartas, pendiente } from './motor';
import { envido, flor, jugar, mazo, noQuiero, quiero, rondaCon, tira, truco } from './testUtils';
import type { Accion } from './tipos';
import type { ReglasConfig } from './config';
import { accionesValidas, vistaJugador } from './vista';

// Muestra 3 de oros.
const FLOR_38 = '7c 6c 5c'; // flor sin piezas: 7 + 6 + 5 + 20
const FLOR_42 = '4o 7b 6b'; // 1 pieza y dos bastos: 29 + 7 + 6
const SIN_FLOR = '5b 4b 3e'; // envido 29

const cantos = (eventos: { tipo: string; canto?: string }[]) =>
  eventos.filter((e) => e.tipo === 'canto').map((e) => e.canto);

describe('la flor la canta cada uno (botón "Flor")', () => {
  it('no se canta sola: aparece como acción posible y el jugador decide', () => {
    const { partida, eventos } = rondaCon({ manos: [FLOR_38, SIN_FLOR], muestra: '3o' });
    expect(cantos(eventos)).toEqual([]);
    expect(accionesValidas(partida, 0)).toContainEqual(flor(0));
    expect(accionesValidas(partida, 1)).not.toContainEqual(flor(1));
  });

  it('cantada en tu turno anula el envido y se cobra al terminar la primera mano', () => {
    const { partida } = rondaCon({ manos: [FLOR_38, SIN_FLOR], muestra: '3o' });
    const r = jugar(partida, flor(0));
    expect(cantos(r.eventos)).toEqual(['flor']);
    expect(r.partida.ronda!.envido.estado).toBe('anulado');
    expect(aplicar(r.partida, envido(1)).ok).toBe(false);
    expect(aplicar(r.partida, flor(0)).ok).toBe(false); // no se canta dos veces
    expect(jugar(r.partida, tira(0, '7c'), tira(1, '3e')).partida.puntos).toEqual([3, 0]);
  });

  it('sin flor no se puede cantar, ni fuera de tu turno si no hay nada que contestar', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6e', FLOR_42], muestra: '3o' });
    expect(aplicar(partida, flor(0)).ok).toBe(false);
    expect(aplicar(partida, flor(1)).ok).toBe(false);
  });

  it('el rival no se entera antes de tiempo: se sabe recién cuando la canta', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6e', FLOR_42], muestra: '3o' });
    const r = jugar(partida, tira(0, '1e'));
    expect(vistaJugador(r.partida, 0).ronda!.flor.cantadas).toEqual([]);
    expect(vistaJugador(r.partida, 0).ronda!.flor).not.toHaveProperty('jugadores');
    expect(vistaJugador(r.partida, 0).ronda!.flor).not.toHaveProperty('negadas');
    const r2 = jugar(r.partida, flor(1));
    expect(vistaJugador(r2.partida, 0).ronda!.flor.cantadas).toEqual([1]);
    expect(jugar(r2.partida, tira(1, '7b')).partida.puntos).toEqual([0, 3]);
  });

  it('si tirás la primera carta sin cantarla, la perdés y el rival se cobra 3 al final', () => {
    const { partida } = rondaCon({ manos: [FLOR_38, SIN_FLOR], muestra: '3o' });
    const r = jugar(partida, tira(0, '7c'));
    expect(aplicar(r.partida, flor(0)).ok).toBe(false);
    const fin = jugar(r.partida, tira(1, '3e'), mazo(1));
    expect(fin.eventos).toContainEqual({ tipo: 'flor_negada', jugador: 0, valor: 38 });
    expect(fin.eventos).toContainEqual({
      tipo: 'puntos',
      equipo: 1,
      puntos: 3,
      motivo: 'flor_negada',
    });
    expect(fin.partida.puntos).toEqual([1, 3]); // 1 del mazo, 3 de la flor negada
  });

  it('con la opción apagada, la flor callada solo se pierde (sin castigo)', () => {
    const config: Partial<ReglasConfig> = { penalizarFlorNegada: false };
    const { partida } = rondaCon({ manos: [FLOR_38, SIN_FLOR], muestra: '3o', config });
    const fin = jugar(partida, tira(0, '7c'), tira(1, '3e'), mazo(1));
    expect(fin.eventos.some((e) => e.tipo === 'flor_negada')).toBe(true);
    expect(fin.partida.puntos).toEqual([1, 0]);
  });

  it('cantar envido teniendo flor: se juega el envido con tu tanto y la flor queda negada', () => {
    const { partida } = rondaCon({ manos: [FLOR_38, SIN_FLOR], muestra: '3o' });
    const r = jugar(partida, envido(0), quiero(1)); // 33 contra 29
    expect(r.eventos).toContainEqual({ tipo: 'tanto', jugador: 0, tipoTanto: 'envido', valor: 33 });
    expect(r.partida.puntos).toEqual([2, 0]);
    expect(aplicar(r.partida, flor(0)).ok).toBe(false);
    const fin = jugar(r.partida, tira(0, '7c'), tira(1, '3e'), mazo(1));
    expect(fin.partida.puntos).toEqual([3, 3]); // 2 envido + 1 mazo; 3 por la flor negada
  });

  it('al envido del rival se le contesta con flor: el envido no se juega', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6e', FLOR_42], muestra: '3o' });
    const r = jugar(partida, envido(0), flor(1));
    expect(cantos(r.eventos)).toEqual(['envido', 'flor']);
    expect(r.partida.ronda!.envido.estado).toBe('anulado');
    expect(pendiente(r.partida.ronda!)).toBeNull();
    expect(jugar(r.partida, tira(0, '1e'), tira(1, '7b')).partida.puntos).toEqual([0, 3]);
  });

  it('si contestás el envido sin cantar la flor, la callaste: el rival se la cobra al final', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6e', FLOR_42], muestra: '3o' });
    const r = jugar(partida, envido(0), noQuiero(1));
    expect(r.partida.puntos).toEqual([1, 0]);
    expect(aplicar(r.partida, flor(1)).ok).toBe(false);
    expect(jugar(r.partida, mazo(0)).partida.puntos).toEqual([4, 1]);
  });

  it('se puede cantar al contestar un truco de la primera mano, y después contestar el truco', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6e', FLOR_42], muestra: '3o' });
    const r = jugar(partida, truco(0), flor(1));
    expect(cantos(r.eventos)).toEqual(['truco', 'flor']);
    expect(pendiente(r.partida.ronda!)).toEqual({ tipo: 'truco', equipo: 1 });
    const r2 = jugar(r.partida, quiero(1), tira(0, '1e'), tira(1, '7b'));
    expect(r2.partida.puntos).toEqual([0, 3]);
  });

  it('si la ronda termina antes de que tuvieras ocasión de cantarla, no hay castigo', () => {
    const { partida } = rondaCon({ manos: ['1e 4c 6e', FLOR_42], muestra: '3o' });
    const r = jugar(partida, mazo(0));
    expect(r.eventos.some((e) => e.tipo === 'flor_negada')).toBe(false);
    expect(r.partida.puntos).toEqual([0, 1]);
  });

  it('si la ronda termina antes, la flor cantada se cobra igual', () => {
    const { partida } = rondaCon({ manos: [FLOR_38, SIN_FLOR], muestra: '3o' });
    expect(jugar(partida, flor(0), mazo(0)).partida.puntos).toEqual([3, 1]);
  });

  it('3 puntos por cada flor, aunque sean del mismo equipo', () => {
    const { partida } = rondaCon({
      modo: '2v2',
      manos: [FLOR_38, '1e 3c 12b', '7b 6b 5b', '3b 12c 1o'],
      muestra: '3o',
    });
    const r = jugar(
      partida,
      flor(0),
      tira(0, '7c'),
      tira(1, '1e'),
      flor(2),
      tira(2, '7b'),
      tira(3, '3b'),
    );
    expect(r.partida.puntos).toEqual([6, 0]);
  });
});

describe('flor contra flor', () => {
  // La mano canta su flor; en su turno el rival canta la suya y se abre el contrapunto.
  const contra = (manos = [FLOR_38, FLOR_42], config = {}) =>
    jugar(
      rondaCon({ manos, muestra: '3o', config }).partida,
      flor(0),
      tira(0, manos[0]!.split(' ')[0]!),
      flor(1),
    ).partida;

  it('queda pendiente la respuesta del segundo equipo; no se juega hasta resolver', () => {
    const p = contra();
    expect(pendiente(p.ronda!)).toEqual({ tipo: 'flor', equipo: 1 });
    expect(aplicar(p, tira(1, '7b')).ok).toBe(false);
    expect(aplicar(p, quiero(1)).ok).toBe(false);
    expect(aplicar(p, flor(0, 'la_mia_es_flor')).ok).toBe(false);
  });

  it('"la mía es flor": los 3 puntos para la flor más alta, sin cobrar de nuevo', () => {
    const r = jugar(contra(), flor(1, 'la_mia_es_flor'));
    expect(r.partida.puntos).toEqual([0, 3]);
    expect(r.eventos).toContainEqual({ tipo: 'tanto', jugador: 1, tipoTanto: 'flor', valor: 42 });
    expect(jugar(r.partida, tira(1, '7b')).partida.puntos).toEqual([0, 3]);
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
    const p = contra(['2o 4o 1e', '7b 6b 5b']); // 40 contra 38
    expect(jugar(p, flor(1, 'contra_flor_al_resto'), quiero(0)).partida.ganador).toBe(0);
  });

  it('a igual flor gana la más cercana a la mano', () => {
    const p = contra([FLOR_38, '7b 6b 5b']); // 38 y 38
    expect(jugar(p, flor(1, 'la_mia_es_flor')).partida.puntos).toEqual([3, 0]);
  });

  it('flor sin piezas: +20 por defecto; la opción sin el +20 queda apagada', () => {
    const manos = [FLOR_38, '4o 1b 12b']; // 38 contra 30 (18 contra 30 sin el +20)
    expect(jugar(contra(manos), flor(1, 'la_mia_es_flor')).partida.puntos).toEqual([3, 0]);
    const sin20 = contra(manos, { florSinPiezaSuma20: false });
    expect(jugar(sin20, flor(1, 'la_mia_es_flor')).partida.puntos).toEqual([0, 3]);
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
    const quiere = jugar(conPerros([FLOR_38, FLOR_42]), responder(1, 'quiero', 'quiero'));
    expect(quiere.partida.ganador).toBe(1);
    expect(quiere.eventos).toContainEqual({
      tipo: 'respuesta',
      jugador: 1,
      respuesta: 'en_ley:quiero:quiero',
    });

    const pasa = jugar(conPerros([FLOR_38, FLOR_42]), responder(1, 'no_quiero', 'quiero'));
    expect(pasa.partida.puntos).toEqual([6, 0]);
    expect(pasa.partida.ronda!.truco.nivel).toBe(1);
  });

  it('si solo un equipo tiene flor, se cobra la flor', () => {
    const r = jugar(conPerros(['1e 4c 6e', FLOR_42]), responder(1, 'quiero', 'quiero'));
    expect(r.partida.puntos).toEqual([0, 3]);
  });

  it('mientras se contesta, la vista no revela quién tiene flor', () => {
    const p = conPerros([FLOR_38, FLOR_42]);
    expect(vistaJugador(p, 1).ronda!.flor.cantadas).toEqual([]);
    expect(vistaJugador(p, 1).ronda!.flor).not.toHaveProperty('jugadores');
  });
});
