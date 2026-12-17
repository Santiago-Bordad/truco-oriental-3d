import { describe, expect, it } from 'vitest';
import { aplicar, crearPartida, type Accion, type Partida } from '../engine';
import { crearRng } from '../engine/rng';
import { rondaCon } from '../engine/testUtils';
import { decidirBasico } from './basico';
import { decidirDificil } from './dificil';
import { decidirFacil } from './facil';
import { decidirFlor, OLVIDO_FLOR_FACIL, type Dificultad } from './index';
import { envido } from '../engine/testUtils';

const BOTS = { facil: decidirFacil, medio: decidirBasico, dificil: decidirDificil };

/**
 * Juega una partida completa con bots. Cada asiento usa la dificultad de su equipo.
 * Usa las funciones de cada bot directo (sin la red de seguridad), así una jugada
 * inválida hace fallar el test.
 */
function partidaEntreBots(
  semilla: number,
  dif: [Dificultad, Dificultad],
  modo: '1v1' | '2v2' | '3v3' = '1v1',
  puntosTotales = 30,
): Partida {
  const azar = crearRng(semilla * 7 + 3);
  let p = crearPartida({ semilla, config: { modo, picaPica: modo === '3v3', puntosTotales } });
  for (let pasos = 0; pasos < 6000 && p.fase !== 'terminada'; pasos++) {
    if (p.fase === 'esperando_reparto') {
      p = ok(aplicar(p, { tipo: 'repartir' }));
      continue;
    }
    let accion: Accion | null = null;
    for (let j = 0; j < p.jugadores && !accion; j++) {
      const d = dif[j % 2]!;
      accion = decidirFlor(p, j, d, azar) ?? BOTS[d](p, j, azar);
    }
    if (!accion) throw new Error('Nadie puede jugar: partida trabada');
    p = ok(aplicar(p, accion));
  }
  return p;
}

function ok(r: ReturnType<typeof aplicar>): Partida {
  if (!r.ok) throw new Error(`El bot hizo una jugada inválida: ${r.error}`);
  return r.partida;
}

describe('bots', { timeout: 180_000 }, () => {
  for (const dif of ['facil', 'medio', 'dificil'] as const) {
    it(`${dif}: 25 partidas 1v1 completas sin trabarse ni hacer jugadas inválidas`, () => {
      for (let s = 1; s <= 25; s++) {
        expect(partidaEntreBots(s, [dif, dif]).fase).toBe('terminada');
      }
    });
  }

  it('también en 2v2 y 3v3 con pico a pico, mezclando dificultades', () => {
    for (let s = 1; s <= 6; s++) {
      expect(partidaEntreBots(s, ['dificil', 'facil'], '2v2').fase).toBe('terminada');
      expect(partidaEntreBots(s, ['medio', 'dificil'], '3v3').fase).toBe('terminada');
    }
  });

  it('el Difícil le gana claramente al Fácil', () => {
    let gana = 0;
    const n = 40;
    for (let s = 1; s <= n; s++) {
      // Alterna asientos para que no influya quién reparte primero.
      const dificilEn = s % 2;
      const dif: [Dificultad, Dificultad] =
        dificilEn === 0 ? ['dificil', 'facil'] : ['facil', 'dificil'];
      if (partidaEntreBots(100 + s, dif, '1v1', 15).ganador === dificilEn) gana++;
    }
    expect(gana / n).toBeGreaterThan(0.65);
  });

  it('el Difícil a veces miente: canta truco con malas cartas', () => {
    // Mano malísima (4, 5 y 6 sin piezas ni matas), siendo mano.
    const { partida } = rondaCon({ manos: ['4c 5b 6e', '1e 7e 3o'], muestra: '10o' });
    let farol = 0;
    const n = 400;
    for (let s = 1; s <= n; s++) {
      if (decidirDificil(partida, 0, crearRng(s))?.tipo === 'cantar_truco') farol++;
    }
    expect(farol).toBeGreaterThan(0);
    expect(farol / n).toBeLessThan(0.3);
  });

  it('el Difícil quiere el truco si no quererlo le hace perder el partido', () => {
    // El rival (asiento 0) está a 29 de 30 y canta truco; el bot tiene malas cartas.
    const { partida } = rondaCon({
      manos: ['1e 7e 3o', '4c 5b 6e'],
      muestra: '10o',
      puntos: [29, 10],
    });
    const t = aplicar(partida, { tipo: 'cantar_truco', jugador: 0 });
    if (!t.ok) throw new Error(t.error);
    const resp = decidirDificil(t.partida, 1, crearRng(1));
    expect(resp).toMatchObject({ tipo: 'responder', respuesta: 'quiero' });
  });

  it('el Difícil no quiere el truco con malas cartas si no está en juego el partido', () => {
    const { partida } = rondaCon({ manos: ['1e 7e 3o', '4c 5b 6e'], muestra: '10o' });
    const t = aplicar(partida, { tipo: 'cantar_truco', jugador: 0 });
    if (!t.ok) throw new Error(t.error);
    let quiere = 0;
    for (let s = 1; s <= 50; s++) {
      const a = decidirDificil(t.partida, 1, crearRng(s));
      if (a?.tipo === 'responder' && a.respuesta === 'quiero') quiere++;
    }
    expect(quiere).toBeLessThan(10);
  });
});

describe('la flor del bot', () => {
  const FLOR = '7c 6c 5c'; // muestra 3 de oros
  const cantarFlor: Accion = { tipo: 'cantar_flor', jugador: 0, canto: 'flor' };

  it('Medio y Difícil cantan su flor en su turno', () => {
    for (const d of ['medio', 'dificil'] as const) {
      const { partida } = rondaCon({ manos: [FLOR, '5b 4b 3e'], muestra: '3o' });
      expect(decidirFlor(partida, 0, d, Math.random)).toEqual(cantarFlor);
    }
  });

  it('al envido del rival le contestan con la flor', () => {
    const { partida } = rondaCon({ manos: ['5b 4b 3e', FLOR], muestra: '3o' });
    const p = ok(aplicar(partida, envido(0)));
    expect(decidirFlor(p, 1, 'medio', Math.random)).toEqual({ ...cantarFlor, jugador: 1 });
  });

  it('sin flor no hacen nada especial', () => {
    const { partida } = rondaCon({ manos: ['5b 4b 3e', FLOR], muestra: '3o' });
    expect(decidirFlor(partida, 0, 'dificil', Math.random)).toBeNull();
  });

  it(`el Fácil a veces se olvida (alrededor del ${OLVIDO_FLOR_FACIL * 100} %)`, () => {
    const azar = crearRng(11);
    let olvidos = 0;
    const n = 300;
    for (let i = 0; i < n; i++) {
      const { partida } = rondaCon({ manos: [FLOR, '5b 4b 3e'], muestra: '3o' });
      const p = { ...partida, numeroRonda: i };
      if (decidirFlor(p, 0, 'facil', azar) === null) olvidos++;
    }
    expect(olvidos / n).toBeGreaterThan(0.18);
    expect(olvidos / n).toBeLessThan(0.42);
  });
});
