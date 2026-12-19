import { useSyncExternalStore } from 'react';

/**
 * Router minimo basato sulla History API: indirizzi veri (/preferiti, /secret/…)
 * che funzionano anche ricaricando la pagina, grazie al redirect in netlify.toml.
 */
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  if (!window.history.state || typeof window.history.state.idx !== 'number') {
    window.history.replaceState({ idx: 0 }, '');
  }
  window.addEventListener('popstate', emit);
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const idx = (window.history.state?.idx ?? 0) + (opts.replace ? 0 : 1);
  if (opts.replace) window.history.replaceState({ idx }, '', to);
  else window.history.pushState({ idx }, '', to);
  emit();
  window.scrollTo(0, 0);
}

/** Torna indietro se c'è una pagina precedente dell'app, altrimenti va a `fallback`. */
export function goBack(fallback: string) {
  if ((window.history.state?.idx ?? 0) > 0) window.history.back();
  else navigate(fallback, { replace: true });
}

const snapshot = () => window.location.pathname + window.location.search;
const subscribe = (cb: () => void) => { listeners.add(cb); window.addEventListener('popstate', cb); return () => { listeners.delete(cb); window.removeEventListener('popstate', cb); }; };

export function useRoute() {
  const full = useSyncExternalStore(subscribe, snapshot);
  const [path, query = ''] = full.split('?');
  return { path: path.replace(/\/+$/, '') || '/', params: new URLSearchParams(query) };
}

/** Confronta un percorso con uno schema tipo "/secret/:id". */
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/'), b = path.split('/');
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) out[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return out;
}
