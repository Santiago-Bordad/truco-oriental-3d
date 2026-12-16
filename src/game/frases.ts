/**
 * Frases de los cantos (public/frases.json, editable sin tocar código).
 * Solo llevan frase: truco, falta envido y flor. Si el JSON está mal formado,
 * se usan frases por defecto y se avisa en consola.
 */
export type CantoConFrase = 'truco' | 'falta_envido' | 'flor';
export type Frases = Record<CantoConFrase, string[][]>;

const POR_DEFECTO: Frases = {
  truco: [
    [
      'Cuando yo era chambón,',
      'a mí me asustaba el cuco,',
      'ahora te asusto yo,',
      'con falta envido y truco.',
    ],
  ],
  falta_envido: [
    [
      'Al pingo le falta pasto,',
      "al perro, voz pa'l ladrido,",
      'a usted le falta coraje',
      'y a mí, nomás, falta envido.',
    ],
  ],
  flor: [
    [
      'Un pintor pintó la luna,',
      'pintó la luna y el sol,',
      'pintó la noche estrellada',
      'y en cada estrella una flor.',
    ],
  ],
};

let frases: Frases = POR_DEFECTO;
let cargando: Promise<void> | null = null;

function esFrase(x: unknown): x is string[] {
  return Array.isArray(x) && x.length > 0 && x.every((v) => typeof v === 'string');
}

export function validarFrases(datos: unknown): Frases {
  const out = { ...POR_DEFECTO };
  if (typeof datos !== 'object' || datos === null) throw new Error('no es un objeto');
  for (const canto of Object.keys(POR_DEFECTO) as CantoConFrase[]) {
    const lista = (datos as Record<string, unknown>)[canto];
    if (Array.isArray(lista)) {
      const validas = lista.filter(esFrase);
      if (validas.length > 0) out[canto] = validas;
    }
  }
  return out;
}

export function cargarFrases(): Promise<void> {
  cargando ??= fetch(`${import.meta.env.BASE_URL}frases.json`)
    .then((r) => r.json())
    .then((datos) => {
      frases = validarFrases(datos);
    })
    .catch((e) => {
      console.warn('[Truco UY] frases.json no se pudo leer; uso frases por defecto.', e);
    });
  return cargando;
}

/** Una frase al azar para el canto, o null si ese canto no lleva frase. */
export function fraseAlAzar(canto: string, azar: () => number = Math.random): string[] | null {
  if (canto !== 'truco' && canto !== 'falta_envido' && canto !== 'flor') return null;
  const lista = frases[canto];
  return lista[Math.floor(azar() * lista.length)] ?? null;
}
