import { create } from 'zustand';

type Pantalla = 'inicio';

interface AppState {
  pantalla: Pantalla;
  online: boolean;
  setOnline: (online: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  pantalla: 'inicio',
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  setOnline: (online) => set({ online }),
}));
