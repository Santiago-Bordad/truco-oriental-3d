import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Opciones del jugador, guardadas en el dispositivo. */
interface OpcionesState {
  musica: boolean;
  volumenMusica: number;
  voz: boolean;
  volumenVoz: number;
  velocidadVoz: number;
  /** Nombre de la voz elegida; null = la mejor en español que haya. */
  nombreVoz: string | null;
  /** Muestra la opción "Modo de prueba" en el menú. */
  modoPrueba: boolean;
  cambiar: (parcial: Partial<Omit<OpcionesState, 'cambiar'>>) => void;
}

export const useOpciones = create<OpcionesState>()(
  persist(
    (set) => ({
      musica: true,
      volumenMusica: 0.5,
      voz: true,
      volumenVoz: 0.9,
      velocidadVoz: 1,
      nombreVoz: null,
      modoPrueba: false,
      cambiar: (parcial) => set(parcial),
    }),
    { name: 'truco-uy:opciones' },
  ),
);
