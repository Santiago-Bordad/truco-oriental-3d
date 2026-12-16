import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/playfair-display/latin-900-italic.css';
import '@fontsource/cinzel/latin-600.css';
import App from './App';
import './index.css';

// Service worker: cachea el juego para poder abrirlo sin internet.
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
