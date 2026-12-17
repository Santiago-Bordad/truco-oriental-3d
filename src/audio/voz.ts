import { useOpciones } from '../store/useOpciones';

/**
 * Voz que lee los cantos y los versos (Web Speech API, la del sistema).
 * Busca primero una voz uruguaya, después argentina, después cualquier español.
 */

const PREFERENCIA = ['es-UY', 'es-AR', 'es-419', 'es-US', 'es-MX', 'es-ES'];

function sintesis(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
    ? window.speechSynthesis
    : null;
}

/** Voces en español disponibles, ordenadas de la más rioplatense a la menos. */
export function vocesEnEspanol(): SpeechSynthesisVoice[] {
  const s = sintesis();
  if (!s) return [];
  const rango = (v: SpeechSynthesisVoice) => {
    const lang = v.lang.replace('_', '-');
    const i = PREFERENCIA.findIndex((p) => lang.toLowerCase() === p.toLowerCase());
    return i === -1 ? PREFERENCIA.length : i;
  };
  return s
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('es'))
    .sort((a, b) => rango(a) - rango(b) || Number(b.localService) - Number(a.localService));
}

/** Llama a `fn` cuando el navegador termina de cargar la lista de voces. */
export function alCargarVoces(fn: () => void): () => void {
  const s = sintesis();
  if (!s) return () => {};
  s.addEventListener('voiceschanged', fn);
  return () => s.removeEventListener('voiceschanged', fn);
}

function vozElegida(): SpeechSynthesisVoice | null {
  const { nombreVoz } = useOpciones.getState();
  const voces = vocesEnEspanol();
  return voces.find((v) => v.name === nombreVoz) ?? voces[0] ?? null;
}

/** Lee un texto. Si `interrumpir`, corta lo que se estaba diciendo. */
export function decir(texto: string, interrumpir = false) {
  const s = sintesis();
  const { voz, volumenVoz, velocidadVoz } = useOpciones.getState();
  if (!s || !voz || volumenVoz <= 0 || !texto.trim()) return;
  if (interrumpir) s.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  const v = vozElegida();
  if (v) u.voice = v;
  u.lang = v?.lang ?? 'es-AR';
  u.volume = volumenVoz;
  u.rate = velocidadVoz;
  u.pitch = 0.95;
  // Cuánto debería tardar como máximo (por si el navegador no avisa que terminó).
  const limite = Date.now() + 2500 + (texto.length * 110) / Math.max(0.5, velocidadVoz);
  enCurso.set(u, limite);
  const fin = () => enCurso.delete(u);
  u.onend = fin;
  u.onerror = fin;
  s.speak(u);
}

/** Frases que mandamos a decir y todavía no terminaron (con su hora límite). */
const enCurso = new Map<SpeechSynthesisUtterance, number>();
let pausadaDesde: number | null = null;

/** true mientras la voz está hablando o tiene frases en cola. */
export function vozOcupada(): boolean {
  // No se usa speechSynthesis.speaking: en Chrome queda trabado en true después de pausar.
  const ahora = Date.now();
  for (const [u, limite] of enCurso) if (ahora > limite) enCurso.delete(u);
  return enCurso.size > 0;
}

export function pausarVoz(pausar: boolean) {
  const s = sintesis();
  if (!s || enCurso.size === 0) return;
  if (pausar) {
    pausadaDesde = Date.now();
    s.pause();
  } else {
    // El tiempo en pausa no cuenta para el límite de cada frase.
    const pausa = pausadaDesde ? Date.now() - pausadaDesde : 0;
    pausadaDesde = null;
    for (const [u, limite] of enCurso) enCurso.set(u, limite + pausa);
    s.resume();
  }
}

export function callarVoz() {
  enCurso.clear();
  pausadaDesde = null;
  sintesis()?.cancel();
}

export const hayVoz = () => sintesis() !== null;
