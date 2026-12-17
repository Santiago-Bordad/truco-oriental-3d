import { describe, expect, it } from 'vitest';
import {
  aplicar,
  calcularEnvido,
  calcularFlor,
  crearConfig,
  crearPartida,
  idCarta,
  iniciarRondaConCartas,
  poder,
  valorFalta,
  type Partida,
} from '../engine';
import { cartasDe, ESCENARIOS_ARMADOS, validarEscenario, type Escenario } from './escenarios';

const esc = (nombre: string) => ESCENARIOS_ARMADOS.find((e) => e.nombre === nombre)!;

function arrancar(e: Escenario): Partida {
  const p = crearPartida({
    config: { puntosTotales: e.puntosTotales },
    repartidor: e.mano === 'yo' ? 1 : 0,
  });
  p.puntos = [...e.puntos];
  return iniciarRondaConCartas(p, [cartasDe(e.mias), cartasDe(e.bot)], cartasDe([e.muestra])[0]!)
    .partida;
}

describe('escenarios armados del modo de prueba', () => {
  it('todos son válidos', () => {
    for (const e of ESCENARIOS_ARMADOS) expect(validarEscenario(e), e.nombre).toBeNull();
  });

  it('detecta cartas repetidas y puntajes fuera de rango', () => {
    const e = esc('Triple parda');
    expect(validarEscenario({ ...e, bot: ['3c', '2c', '7b'] })).toMatch(/repetidas/);
    expect(validarEscenario({ ...e, puntos: [30, 0] })).toMatch(/puntaje/);
    expect(validarEscenario({ ...e, muestra: '8o' })).toMatch(/no existe/);
  });

  it('flor contra flor: los dos tienen flor (38 contra 31)', () => {
    const e = esc('Flor contra flor');
    const m = cartasDe([e.muestra])[0]!;
    expect(calcularFlor(cartasDe(e.mias), m)).toBe(38);
    expect(calcularFlor(cartasDe(e.bot), m)).toBe(31);
    expect(arrancar(e).ronda!.flor.jugadores.sort()).toEqual([0, 1]);
  });

  it('flor no cantada / envido con flor: vos con flor (38, envido 33), el bot sin flor', () => {
    const e = esc('Flor no cantada / envido con flor');
    const m = cartasDe([e.muestra])[0]!;
    expect(calcularFlor(cartasDe(e.mias), m)).toBe(38);
    expect(calcularEnvido(cartasDe(e.mias), m)).toBe(33);
    expect(calcularFlor(cartasDe(e.bot), m)).toBeNull();
    // Envido callando la flor: se juega con el tanto y al final el bot se cobra la flor.
    let p = arrancar(e);
    for (const a of [
      { tipo: 'cantar_envido', jugador: 0, canto: 'envido' },
      { tipo: 'responder', jugador: 1, respuesta: 'quiero' },
      { tipo: 'irse_al_mazo', jugador: 0 },
    ] as const) {
      const r = aplicar(p, a);
      if (!r.ok) throw new Error(r.error);
      p = r.partida;
    }
    expect(p.puntos).toEqual([2, 4]); // 2 del envido; 1 del mazo + 3 de la flor negada
  });

  it('regla del 12: el 12 de la muestra le gana al 1 de espada', () => {
    const e = esc('Regla del 12');
    const m = cartasDe([e.muestra])[0]!;
    const [doce] = cartasDe(['12o']);
    const [ancho] = cartasDe(['1e']);
    expect(poder(doce!, m)).toBeGreaterThan(poder(ancho!, m));
  });

  it('triple parda: gana la mano', () => {
    let p = arrancar(esc('Triple parda'));
    const orden: Record<number, string[]> = { 0: ['3c', '2b', '7c'], 1: ['3b', '2c', '7b'] };
    for (let i = 0; i < 6 && !p.ronda!.terminada; i++) {
      const j = p.ronda!.turno!;
      const r = aplicar(p, { tipo: 'jugar_carta', jugador: j, carta: orden[j]!.shift()! });
      if (!r.ok) throw new Error(r.error);
      p = r.partida;
    }
    expect(p.ronda!.bazas.map((b) => b.resultado)).toEqual(['parda', 'parda', 'parda']);
    expect(p.ronda!.ganador).toBe(0); // vos eras mano
  });

  it('falta envido en buenas: vale lo que le falta al que va ganando (5)', () => {
    const e = esc('Falta envido en buenas');
    expect(valorFalta(e.puntos, crearConfig({ puntosTotales: 30 }))).toBe(5);
    const m = cartasDe([e.muestra])[0]!;
    expect(calcularEnvido(cartasDe(e.mias), m)).toBe(33);
  });

  it('envido empatado: 33 los dos y el bot es mano', () => {
    const e = esc('Envido empatado (gana la mano)');
    const m = cartasDe([e.muestra])[0]!;
    expect(calcularEnvido(cartasDe(e.mias), m)).toBe(33);
    expect(calcularEnvido(cartasDe(e.bot), m)).toBe(33);
    expect(arrancar(e).ronda!.participantes[0]).toBe(1);
    expect(idCarta(m)).toBe('3o');
  });
});
