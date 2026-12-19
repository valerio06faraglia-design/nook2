import { useSyncExternalStore } from 'react';

/** Gestisce il pulsante "Installa" del browser (Chrome/Edge/Android). Safari iOS non lo supporta. */
interface BIPEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>; }
let deferred: BIPEvent | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());

export function initInstall() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as BIPEvent; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; emit(); });
}

export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function useInstallPrompt() {
  const can = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => deferred !== null);
  return {
    canPrompt: can,
    async prompt() {
      if (!deferred) return false;
      await deferred.prompt();
      const r = await deferred.userChoice;
      deferred = null; emit();
      return r.outcome === 'accepted';
    },
  };
}
