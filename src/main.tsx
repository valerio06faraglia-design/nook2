import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/bagel-fat-one/latin.css';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/plus-jakarta-sans';
import 'leaflet/dist/leaflet.css';
import './styles.css';
import App from './App';
import { initInstall } from './lib/install';

initInstall();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Service worker solo nella versione pubblicata: rende l'app installabile e
// veloce da aprire, ma non salva mai in cache i dati dei luoghi.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
