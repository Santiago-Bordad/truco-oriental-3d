import { describe, expect, it } from 'vitest';
import { crearConfig, puntosDeMalas, REGLAS_POR_DEFECTO, REGLAS_RANKED } from './config';

describe('configuración por defecto', () => {
  it('usa los valores del reglamento', () => {
    expect(REGLAS_POR_DEFECTO.puntosTotales).toBe(30);
    expect(REGLAS_POR_DEFECTO.conFlor).toBe(true);
    expect(REGLAS_POR_DEFECTO.tiempoPorTurno).toBe(25);
    expect(REGLAS_POR_DEFECTO.faltaEnvidoPorMalasBuenas).toBe(false);
    expect(REGLAS_POR_DEFECTO.limitarEcharPerros).toBe(false);
    expect(REGLAS_POR_DEFECTO.florSinPiezaSuma20).toBe(true);
  });

  it('ranked es 30 puntos, con flor y 25 segundos', () => {
    expect(REGLAS_RANKED).toMatchObject({ puntosTotales: 30, conFlor: true, tiempoPorTurno: 25 });
  });

  it('malas y buenas son la mitad del total', () => {
    expect(puntosDeMalas(30)).toBe(15);
    expect(puntosDeMalas(40)).toBe(20);
    expect(puntosDeMalas(15)).toBe(8);
  });

  it('valida el rango de puntos personalizado (6–60)', () => {
    expect(crearConfig({ puntosTotales: 6 }).puntosTotales).toBe(6);
    expect(crearConfig({ puntosTotales: 60 }).puntosTotales).toBe(60);
    expect(() => crearConfig({ puntosTotales: 5 })).toThrow(RangeError);
    expect(() => crearConfig({ puntosTotales: 61 })).toThrow(RangeError);
    expect(() => crearConfig({ puntosTotales: 30.5 })).toThrow(RangeError);
  });
});
