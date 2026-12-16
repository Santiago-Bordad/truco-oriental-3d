import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Calidad = 'baja' | 'media' | 'alta';

const ORDEN: Calidad[] = ['baja', 'media', 'alta'];

interface GraficosState {
  calidad: Calidad;
  /** Si el usuario eligió la calidad a mano, no la cambiamos solos. */
  elegidaPorUsuario: boolean;
  /** El navegador dibuja sin placa de video (render por software). */
  renderSoftware: boolean;
  elegirCalidad: (c: Calidad) => void;
  /** Baja un escalón de calidad automáticamente (si el usuario no eligió). */
  bajarAuto: () => void;
  fijarAuto: (c: Calidad) => void;
  setRenderSoftware: (v: boolean) => void;
}

export const useGraficos = create<GraficosState>()(
  persist(
    (set, get) => ({
      calidad: 'media',
      elegidaPorUsuario: false,
      renderSoftware: false,
      elegirCalidad: (calidad) => set({ calidad, elegidaPorUsuario: true }),
      bajarAuto: () => {
        const { calidad, elegidaPorUsuario } = get();
        const i = ORDEN.indexOf(calidad);
        if (!elegidaPorUsuario && i > 0) set({ calidad: ORDEN[i - 1]! });
      },
      fijarAuto: (calidad) => {
        if (!get().elegidaPorUsuario) set({ calidad });
      },
      setRenderSoftware: (renderSoftware) => set({ renderSoftware }),
    }),
    {
      name: 'truco-uy:graficos',
      partialize: (s) => ({ calidad: s.calidad, elegidaPorUsuario: s.elegidaPorUsuario }),
    },
  ),
);

/** Parámetros de render de cada nivel de calidad. */
export const PRESETS: Record<
  Calidad,
  {
    dpr: number | [number, number];
    sombras: boolean;
    mapa: number;
    particulas: number;
    /** false: escena quieta que solo se redibuja cuando hace falta (ahorra muchísimo). */
    animar: boolean;
  }
> = {
  baja: { dpr: 0.6, sombras: false, mapa: 512, particulas: 0, animar: false },
  media: { dpr: [1, 1.25], sombras: true, mapa: 1024, particulas: 12, animar: true },
  alta: { dpr: [1, 2], sombras: true, mapa: 2048, particulas: 18, animar: true },
};
