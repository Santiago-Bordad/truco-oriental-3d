import { useOpciones } from '../store/useOpciones';

/** Efectos de sonido sintetizados (sin archivos): carta sobre el paño, reparto y puntos. */

let ctx: AudioContext | null = null;
let ruido: AudioBuffer | null = null;

function contexto(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  void ctx.resume();
  if (!ruido) {
    ruido = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

function volumen() {
  return useOpciones.getState().volumenEfectos;
}

/** Golpe de ruido filtrado: suena como un naipe que cae sobre el paño. */
function golpe(cuando: number, fuerza: number, frecuencia: number, largo: number) {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = ruido;
  const filtro = c.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.frequency.value = frecuencia;
  filtro.Q.value = 0.9;
  const g = c.createGain();
  g.gain.setValueAtTime(0, cuando);
  g.gain.linearRampToValueAtTime(fuerza, cuando + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, cuando + largo);
  src.connect(filtro).connect(g).connect(c.destination);
  src.start(cuando);
  src.stop(cuando + largo + 0.02);
}

export function sonidoCarta() {
  const v = volumen();
  if (v <= 0 || !contexto()) return;
  golpe(ctx!.currentTime, 0.9 * v, 1800, 0.12);
}

export function sonidoReparto() {
  const v = volumen();
  if (v <= 0 || !contexto()) return;
  for (let i = 0; i < 6; i++) golpe(ctx!.currentTime + i * 0.11, 0.45 * v, 2400, 0.07);
}

export function sonidoPuntos() {
  const v = volumen();
  if (v <= 0 || !contexto()) return;
  const c = ctx!;
  // Dos porotos que caen: dos "toc" cortos de madera.
  for (const [t, f] of [
    [0, 900],
    [0.09, 1150],
  ] as const) {
    const o = c.createOscillator();
    o.frequency.value = f;
    const g = c.createGain();
    const cuando = c.currentTime + t;
    g.gain.setValueAtTime(0.25 * v, cuando);
    g.gain.exponentialRampToValueAtTime(0.0008, cuando + 0.08);
    o.connect(g).connect(c.destination);
    o.start(cuando);
    o.stop(cuando + 0.1);
  }
}
