import { useOpciones } from '../store/useOpciones';

/**
 * Música de fondo.
 * - Si existe `public/audio/musica/lista.json` (["pista1.mp3", ...]) con pistas de licencia
 *   libre, las reproduce en orden.
 * - Si no, genera una milonga con guitarra sintetizada (cuerda pulsada, Karplus-Strong):
 *   bajo en 3-3-2, rasguido y una melodía sencilla, en mi menor.
 * Arranca con el primer toque del usuario (los navegadores no dejan sonar antes).
 */

const TEMPO = 88; // negras por minuto
const SEMICORCHEA = 60 / TEMPO / 4;
const COMPASES = 16;

type Acorde = { bajo: number[]; notas: number[]; escala: number[] };
const ACORDES: Record<string, Acorde> = {
  Em: { bajo: [40, 47], notas: [52, 55, 59, 64], escala: [64, 67, 71, 76, 79] },
  E7: { bajo: [40, 47], notas: [50, 56, 59, 64], escala: [64, 68, 71, 74, 76] },
  Am: { bajo: [45, 52], notas: [57, 60, 64, 69], escala: [64, 69, 72, 76, 81] },
  B7: { bajo: [47, 42], notas: [51, 57, 59, 66], escala: [63, 66, 69, 71, 75] },
  C: { bajo: [48, 43], notas: [52, 55, 60, 64], escala: [64, 67, 72, 76, 79] },
};
const PROGRESION = [
  'Em',
  'Em',
  'B7',
  'B7',
  'B7',
  'B7',
  'Em',
  'Em',
  'E7',
  'E7',
  'Am',
  'Am',
  'Em',
  'C',
  'B7',
  'Em',
];

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let salida: GainNode | null = null;
let fuentePista: MediaElementAudioSourceNode | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let proximo = 0;
let paso = 0;
let pistas: string[] | null = null;
let audioPista: HTMLAudioElement | null = null;
let indicePista = 0;
let iniciado = false;
const cuerdas = new Map<number, AudioBuffer>();

function frecuencia(midi: number) {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Cuerda de guitarra pulsada (Karplus-Strong), calculada una vez por nota. */
function cuerda(midi: number): AudioBuffer {
  let b = cuerdas.get(midi);
  if (b) return b;
  const sr = ctx!.sampleRate;
  const dur = midi < 50 ? 2.6 : 1.8;
  b = ctx!.createBuffer(1, Math.floor(sr * dur), sr);
  const out = b.getChannelData(0);
  const n = Math.max(2, Math.round(sr / frecuencia(midi)));
  const linea = new Float32Array(n);
  let semilla = midi * 9301 + 49297;
  for (let i = 0; i < n; i++) {
    semilla = (semilla * 9301 + 49297) % 233280;
    linea[i] = (semilla / 233280) * 2 - 1;
  }
  // Ataque más suave: filtra un poco el ruido inicial (pulgar, no púa)
  for (let i = 1; i < n; i++) linea[i] = linea[i]! * 0.5 + linea[i - 1]! * 0.5;
  const amortiguacion = midi < 50 ? 0.4985 : 0.4975;
  for (let i = 0; i < out.length; i++) {
    const j = i % n;
    const siguiente = linea[(j + 1) % n]!;
    const v = linea[j]!;
    out[i] = v;
    linea[j] = (v + siguiente) * amortiguacion;
  }
  cuerdas.set(midi, b);
  return b;
}

function tocar(midi: number, cuando: number, volumen: number) {
  if (!ctx || !master) return;
  const src = ctx.createBufferSource();
  src.buffer = cuerda(midi);
  const g = ctx.createGain();
  g.gain.value = volumen;
  src.connect(g).connect(master);
  src.start(cuando);
}

/** Azar repetible por compás, así la melodía varía pero suena pensada. */
function azarDe(n: number) {
  let x = (n * 2654435761) >>> 0;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 1000) / 1000;
  };
}

function programarSemicorchea(s: number, cuando: number) {
  const compas = Math.floor(s / 8) % COMPASES;
  const pos = s % 8;
  const acorde = ACORDES[PROGRESION[compas]!]!;
  // Bajo en 3-3-2 (semicorcheas 0, 3 y 6)
  if (pos === 0) tocar(acorde.bajo[0]!, cuando, 0.55);
  if (pos === 3) tocar(acorde.bajo[1]!, cuando, 0.4);
  if (pos === 6) tocar(acorde.bajo[0]!, cuando, 0.45);
  // Rasguido suave en el 3 y el 6 (cuerdas apenas desfasadas)
  if (pos === 3 || pos === 6) {
    acorde.notas.forEach((m, i) => tocar(m, cuando + 0.012 * (i + 1), 0.13));
  }
  // Melodía: en los compases pares una frase, en los impares responde más quieta
  const azar = azarDe(Math.floor(s / 8) * 31 + pos);
  const activo = compas % 2 === 0 ? [0, 2, 4, 6] : [0, 4];
  if (activo.includes(pos) && azar() < 0.8) {
    const nota = acorde.escala[Math.floor(azar() * acorde.escala.length)]!;
    tocar(nota, cuando + 0.005, 0.22);
  }
}

function programador() {
  if (!ctx) return;
  while (proximo < ctx.currentTime + 0.3) {
    programarSemicorchea(paso, proximo);
    paso++;
    proximo += SEMICORCHEA * (paso % 2 === 0 ? 1.04 : 0.96); // un poco de vaivén
  }
}

function crearReverb(c: AudioContext): ConvolverNode {
  const largo = Math.floor(c.sampleRate * 1.6);
  const ir = c.createBuffer(2, largo, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / largo) ** 3;
  }
  const conv = c.createConvolver();
  conv.buffer = ir;
  return conv;
}

function volumen() {
  const { musica, volumenMusica } = useOpciones.getState();
  return musica ? volumenMusica : 0;
}

async function cargarLista(): Promise<string[]> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}audio/musica/lista.json`);
    if (!r.ok) return [];
    const lista: unknown = await r.json();
    return Array.isArray(lista) ? lista.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Contexto de audio con un limitador a la salida (la ganancia puede pasar el 100 %). */
function contexto(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    const limitador = ctx.createDynamicsCompressor();
    limitador.threshold.value = -3;
    limitador.knee.value = 0;
    limitador.ratio.value = 20;
    limitador.attack.value = 0.003;
    limitador.release.value = 0.15;
    limitador.connect(ctx.destination);
    salida = ctx.createGain();
    salida.gain.value = volumen();
    salida.connect(limitador);
    master = ctx.createGain();
    master.gain.value = 0.6;
    const reverb = crearReverb(ctx);
    const mojado = ctx.createGain();
    mojado.gain.value = 0.25;
    master.connect(salida);
    master.connect(reverb).connect(mojado).connect(salida);
  }
  void ctx.resume();
  return ctx;
}

function siguientePista() {
  if (!pistas || pistas.length === 0) return;
  const c = contexto();
  if (!audioPista) {
    audioPista = new Audio();
    audioPista.onended = siguientePista;
    // La pista pasa por la ganancia de Web Audio: así el volumen puede subir hasta 200 %.
    fuentePista = c.createMediaElementSource(audioPista);
    fuentePista.connect(salida!);
  }
  audioPista.src = `${import.meta.env.BASE_URL}audio/musica/${pistas[indicePista % pistas.length]}`;
  indicePista++;
  void audioPista.play().catch(() => {});
}

function arrancarSintesis() {
  contexto();
  if (!timer) {
    proximo = ctx!.currentTime + 0.1;
    timer = setInterval(programador, 80);
  }
}

function detenerSintesis() {
  clearInterval(timer);
  timer = undefined;
}

async function aplicar() {
  const v = volumen();
  if (pistas === null) pistas = await cargarLista();
  if (ctx && salida) salida.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
  if (pistas.length > 0) {
    if (v > 0) {
      if (!audioPista) siguientePista();
      else void audioPista.play().catch(() => {});
    } else audioPista?.pause();
    return;
  }
  if (v > 0) arrancarSintesis();
  else detenerSintesis();
}

/** Prepara la música: suena desde el primer toque y sigue los cambios de Opciones. */
export function iniciarMusica() {
  if (iniciado || typeof window === 'undefined') return;
  iniciado = true;
  const primerToque = () => {
    window.removeEventListener('pointerdown', primerToque);
    window.removeEventListener('keydown', primerToque);
    void aplicar();
    useOpciones.subscribe((s, antes) => {
      if (s.musica !== antes.musica || s.volumenMusica !== antes.volumenMusica) void aplicar();
    });
  };
  window.addEventListener('pointerdown', primerToque);
  window.addEventListener('keydown', primerToque);
}
