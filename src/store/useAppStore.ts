import { create } from 'zustand';

export type Pantalla = 'inicio' | 'juego' | 'prueba';

interface AppState {
  pantalla: Pantalla;
  online: boolean;
  setOnline: (online: boolean) => void;
  irA: (pantalla: Pantalla) => void;
}

export const useAppStore = create<AppState>((set) => ({
  pantalla: 'inicio',
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  setOnline: (online) => set({ online }),
  irA: (pantalla) => set({ pantalla }),
}));
