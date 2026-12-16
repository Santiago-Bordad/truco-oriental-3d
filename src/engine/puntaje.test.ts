import { describe, expect, it } from 'vitest';
import { crearConfig } from './config';
import {
  esCantoEnvidoValido,
  puntosEnvido,
  puntosTrucoNoQuerido,
  puntosTrucoQuerido,
  valorFalta,
  type CantoEnvido,
} from './puntaje';

const config = crearConfig();
const P: [number, number] = [10, 4];

describe('tabla del envido', () => {
  const caso = (cadena: CantoEnvido[], querido: boolean, puntos = P, cfg = config) =>
    puntosEnvido(cadena, querido, puntos, cfg);

  it('Envido: no querido 1, querido 2', () => {
    expect(caso(['envido'], false)).toBe(1);
    expect(caso(['envido'], true)).toBe(2);
  });
  it('Real envido: no querido 1, querido 3', () => {
    expect(caso(['real_envido'], false)).toBe(1);
    expect(caso(['real_envido'], true)).toBe(3);
  });
  it('Falta envido: no querido 1, querido lo que le falta al que va ganando', () => {
    expect(caso(['falta_envido'], false)).toBe(1);
    expect(caso(['falta_envido'], true)).toBe(20); // va ganando con 10 de 30
  });
  it('Envido-Envido querido = 4 (se suman)', () => {
    expect(caso(['envido', 'envido'], true)).toBe(4);
  });
  it('Envido-Real envido querido = 5; Envido-Envido-Real envido = 7', () => {
    expect(caso(['envido', 'real_envido'], true)).toBe(5);
    expect(caso(['envido', 'envido', 'real_envido'], true)).toBe(7);
  });
  it('con falta envido en la cadena, querida vale la falta', () => {
    expect(caso(['envido', 'real_envido', 'falta_envido'], true)).toBe(20);
  });
  it('reviro no querido: lo acumulado hasta el canto anterior', () => {
    expect(caso(['envido', 'real_envido'], false)).toBe(2);
    expect(caso(['envido', 'envido', 'falta_envido'], false)).toBe(4);
    expect(caso(['envido', 'envido'], false)).toBe(2);
    expect(caso(['envido', 'real_envido', 'falta_envido'], false)).toBe(5);
  });
  it('con la opción apagada, el reviro no querido vale 1', () => {
    const cfg = crearConfig({ reviroNoQueridoAcumulaAnterior: false });
    expect(caso(['envido', 'envido', 'falta_envido'], false, P, cfg)).toBe(1);
  });
});

describe('valor de la falta envido', () => {
  it('lo que le falta al que va ganando para terminar el partido', () => {
    expect(valorFalta([20, 3], config)).toBe(10);
    expect(valorFalta([3, 27], config)).toBe(3);
    expect(valorFalta([0, 0], config)).toBe(30);
    expect(valorFalta([5, 5], crearConfig({ puntosTotales: 40 }))).toBe(35);
  });
  it('por defecto da igual estar en malas o en buenas', () => {
    expect(valorFalta([8, 0], config)).toBe(22);
  });
  it('variante según malas/buenas: en malas vale lo que falta para salir de las malas', () => {
    const cfg = crearConfig({ faltaEnvidoPorMalasBuenas: true });
    expect(valorFalta([8, 0], cfg)).toBe(7);
    expect(valorFalta([20, 0], cfg)).toBe(10);
  });
});

describe('reviros válidos', () => {
  it('se puede volver a cantar envido una vez', () => {
    expect(esCantoEnvidoValido(['envido'], 'envido')).toBe(true);
    expect(esCantoEnvidoValido(['envido', 'envido'], 'envido')).toBe(false);
  });
  it('real envido una sola vez, falta envido cierra', () => {
    expect(esCantoEnvidoValido(['envido'], 'real_envido')).toBe(true);
    expect(esCantoEnvidoValido(['real_envido'], 'real_envido')).toBe(false);
    expect(esCantoEnvidoValido(['real_envido'], 'envido')).toBe(false);
    expect(esCantoEnvidoValido(['real_envido'], 'falta_envido')).toBe(true);
    expect(esCantoEnvidoValido(['falta_envido'], 'falta_envido')).toBe(false);
  });
});

describe('tabla del truco', () => {
  it('Truco: no querido 1, querido 2', () => {
    expect(puntosTrucoNoQuerido(1)).toBe(1);
    expect(puntosTrucoQuerido(1)).toBe(2);
  });
  it('Retruco: no querido 2, querido 3', () => {
    expect(puntosTrucoNoQuerido(2)).toBe(2);
    expect(puntosTrucoQuerido(2)).toBe(3);
  });
  it('Vale cuatro: no querido 3, querido 4', () => {
    expect(puntosTrucoNoQuerido(3)).toBe(3);
    expect(puntosTrucoQuerido(3)).toBe(4);
  });
  it('Ronda sin gritos: 1 punto', () => {
    expect(puntosTrucoQuerido(0)).toBe(1);
  });
});
