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
  s.speak(u);
}

export function callarVoz() {
  sintesis()?.cancel();
}

export const hayVoz = () => sintesis() !== null;
