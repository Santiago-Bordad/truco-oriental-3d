import { describe, expect, it } from 'vitest';
import { aplicar, crearPartida, type Partida } from '../engine';
import { crearRng } from '../engine/rng';
import { decidirBasico } from './basico';

/** Juega una partida completa con bots en todos los asientos. */
function partidaEntreBots(semilla: number, modo: '1v1' | '2v2' | '3v3' = '1v1'): Partida {
  const azar = crearRng(semilla);
  let p = crearPartida({ semilla, config: { modo, picaPica: modo === '3v3' } });
  for (let pasos = 0; pasos < 5000 && p.fase !== 'terminada'; pasos++) {
    if (p.fase === 'esperando_reparto') {
      p = ok(aplicar(p, { tipo: 'repartir' }));
      continue;
    }
    let accion = null;
    for (let j = 0; j < p.jugadores && !accion; j++) accion = decidirBasico(p, j, azar);
    if (!accion) throw new Error('Nadie puede jugar: partida trabada');
    p = ok(aplicar(p, accion));
  }
  return p;
}

function ok(r: ReturnType<typeof aplicar>): Partida {
  if (!r.ok) throw new Error(`El bot hizo una jugada inválida: ${r.error}`);
  return r.partida;
}

describe('bot básico', { timeout: 60_000 }, () => {
  it('juega 50 partidas 1v1 completas sin trabarse ni hacer jugadas inválidas', () => {
    for (let s = 1; s <= 50; s++) {
      const p = partidaEntreBots(s);
      expect(p.fase).toBe('terminada');
    }
  });

  it('también en 2v2 y 3v3 con pico a pico', () => {
    for (let s = 1; s <= 10; s++) {
      expect(partidaEntreBots(s, '2v2').fase).toBe('terminada');
      expect(partidaEntreBots(s, '3v3').fase).toBe('terminada');
    }
  });
});
