import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Opciones del jugador, guardadas en el dispositivo. */
interface OpcionesState {
  musica: boolean;
  /** Ganancia de la música: 0 a 2 (200 %). */
  volumenMusica: number;
  voz: boolean;
  volumenVoz: number;
  /** Efectos (cartas, puntos). 0 a 1. */
  volumenEfectos: number;
  velocidadVoz: number;
  /** Nombre de la voz elegida; null = la mejor en español que haya. */
  nombreVoz: string | null;
  /** Muestra la opción "Modo de prueba" en el menú. */
  modoPrueba: boolean;
  cambiar: (parcial: Partial<Omit<OpcionesState, 'cambiar'>>) => void;
}

export const VOLUMEN_MUSICA_MAX = 2;
export const VELOCIDAD_VOZ_MAX = 4;

export const useOpciones = create<OpcionesState>()(
  persist(
    (set) => ({
      musica: true,
      volumenMusica: 0.5,
      voz: true,
      volumenVoz: 0.9,
      volumenEfectos: 0.7,
      velocidadVoz: 1.3,
      nombreVoz: null,
      modoPrueba: false,
      cambiar: (parcial) => set(parcial),
    }),
    { name: 'truco-uy:opciones' },
  ),
);
