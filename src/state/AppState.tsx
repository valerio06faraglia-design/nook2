import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LatLng, Place, Profile, QuietLevel, SecretNook, Settings } from '../lib/types';
import { idb, readJSON, removeKey, writeJSON } from '../lib/storage';
import { fetchNearby, type PlacesOrigin } from '../data/osm';
import { reverseLabel } from '../data/geocode';
import { localSecretRepo as repo } from '../data/secretRepo';

// ---------- Tipi dello stato ----------
export type LocSource = 'gps' | 'manual';
export interface LocationState {
  coords: LatLng | null;
  source: LocSource | null;
  label: string | null;
  status: 'idle' | 'locating' | 'ready' | 'denied' | 'error';
  error: string | null;
}
export interface PlacesState {
  status: 'idle' | 'loading' | 'ready' | 'error'; list: Place[]; error: string | null;
  /** live = appena scaricati; cache = salvati in passato; curated = selezione inclusa nell'app. */
  origin: PlacesOrigin | null; savedAt: string | null; endpoint: string | null; area: string | null;
}

/** Un unico sistema di preferiti per tutta l'app: luoghi pubblici e Secret Nook. */
export type Fav =
  | { kind: 'place'; id: string; at: string; place: Place }
  | { kind: 'secret'; id: string; at: string };

interface ManualLocation { coords: LatLng; label: string; }

const DEFAULT_PROFILE: Profile = { name: '', username: '', bio: '' };
const DEFAULT_SETTINGS: Settings = { sort: 'distance', showClosed: true, radiusKm: 3 };

export interface ExportFile {
  app: 'nook'; version: 1; exportedAt: string;
  profile: Profile; avatar: string | null; joinedAt: string; settings: Settings;
  favs: Fav[]; votes: Record<string, QuietLevel>; secrets: SecretNook[]; manualLocation: ManualLocation | null;
}

interface AppCtx {
  location: LocationState;
  requestGps: () => void;
  setManualLocation: (coords: LatLng, label: string) => void;
  clearLocation: () => void;

  places: PlacesState;
  reloadPlaces: () => void;
  findPlace: (id: string) => Place | undefined;
  rememberPlace: (p: Place) => void;

  favs: Fav[];
  isFav: (id: string) => boolean;
  toggleFavPlace: (p: Place) => void;
  toggleFavSecret: (id: string) => void;
  clearFavs: () => void;

  votes: Record<string, QuietLevel>;
  vote: (id: string, level: QuietLevel | null) => void;

  secrets: SecretNook[];
  secretsReady: boolean;
  saveSecret: (s: SecretNook) => Promise<boolean>;
  deleteSecret: (id: string) => Promise<void>;
  deleteAllSecrets: () => Promise<void>;

  profile: Profile;
  saveProfile: (p: Profile) => void;
  avatar: string | null;
  setAvatar: (dataUrl: string | null) => void;
  joinedAt: string;

  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;

  toast: string | null;
  showToast: (msg: string) => void;

  exportData: () => ExportFile;
  importData: (data: unknown) => Promise<boolean>;
  resetAll: () => Promise<void>;
}

const Ctx = createContext<AppCtx | null>(null);
export const useApp = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fuori da AppProvider');
  return c;
};

function geoErrorText(e: GeolocationPositionError): string {
  if (e.code === e.PERMISSION_DENIED) return 'Hai negato l’accesso alla posizione. Puoi riattivarlo dalle impostazioni del browser, oppure scegliere una città.';
  if (e.code === e.TIMEOUT) return 'Il GPS ci sta mettendo troppo. Riprova all’aperto o scegli una città.';
  return 'Non riesco a determinare la posizione. Riprova o scegli una città.';
}

export function AppProvider({ children }: { children: ReactNode }) {
  // ---------- Posizione ----------
  // La posizione GPS non viene salvata: si chiede di nuovo a ogni visita.
  // Viene salvata solo la città scelta a mano, se l'utente la sceglie.
  const [location, setLocation] = useState<LocationState>(() => {
    const m = readJSON<ManualLocation | null>('manualLocation', null);
    return m
      ? { coords: m.coords, source: 'manual', label: m.label, status: 'ready', error: null }
      : { coords: null, source: null, label: null, status: 'idle', error: null };
  });

  const requestGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocation((l) => ({ ...l, status: 'error', error: 'Questo browser non supporta la geolocalizzazione. Scegli una città.' }));
      return;
    }
    setLocation((l) => ({ ...l, status: 'locating', error: null }));
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        removeKey('manualLocation');
        setLocation({ coords, source: 'gps', label: null, status: 'ready', error: null });
        const label = await reverseLabel(coords);
        setLocation((l) => (l.coords === coords ? { ...l, label } : l));
      },
      (err) => setLocation((l) => ({ ...l, status: l.coords ? 'ready' : err.code === err.PERMISSION_DENIED ? 'denied' : 'error', error: geoErrorText(err) })),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, []);

  // Se l'utente ha già dato il permesso in passato, usiamo subito il GPS.
  useEffect(() => {
    if (location.source === 'manual') return;
    navigator.permissions?.query({ name: 'geolocation' as PermissionName })
      .then((p) => { if (p.state === 'granted') requestGps(); })
      .catch(() => { /* Permissions API non disponibile (es. vecchi Safari) */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setManualLocation = useCallback((coords: LatLng, label: string) => {
    writeJSON('manualLocation', { coords, label });
    setLocation({ coords, source: 'manual', label, status: 'ready', error: null });
  }, []);

  const clearLocation = useCallback(() => {
    removeKey('manualLocation');
    setLocation({ coords: null, source: null, label: null, status: 'idle', error: null });
  }, []);

  // ---------- Impostazioni ----------
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...readJSON<Partial<Settings>>('settings', {}) }));
  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => { const n = { ...s, ...patch }; writeJSON('settings', n); return n; });
  }, []);

  // ---------- Luoghi (OpenStreetMap) ----------
  const [places, setPlaces] = useState<PlacesState>({ status: 'idle', list: [], error: null, origin: null, savedAt: null, endpoint: null, area: null });
  const forceNext = useRef(false);
  const known = useRef(new Map<string, Place>());
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!location.coords) return;
    const ctrl = new AbortController();
    setPlaces((p) => ({ ...p, status: 'loading', error: null }));
    const force = forceNext.current;
    forceNext.current = false;
    fetchNearby(location.coords, settings.radiusKm, ctrl.signal, force)
      .then((r) => {
        r.places.forEach((p) => known.current.set(p.id, p));
        setPlaces({ status: 'ready', list: r.places, error: null, origin: r.origin, savedAt: r.savedAt, endpoint: r.endpoint, area: r.area ?? null });
      })
      .catch((e: Error) => {
        if (e.name === 'AbortError') return;
        setPlaces((p) => ({ ...p, status: 'error', error: 'Non riesco a caricare i luoghi da OpenStreetMap. Controlla la connessione e riprova.' }));
      });
    return () => ctrl.abort();
  }, [location.coords, settings.radiusKm, reloadTick]);

  const reloadPlaces = useCallback(() => {
    forceNext.current = true;
    setReloadTick((t) => t + 1);
  }, []);

  // ---------- Preferiti ----------
  const [favs, setFavs] = useState<Fav[]>(() => readJSON<Fav[]>('favs', []));
  const persistFavs = (f: Fav[]) => { writeJSON('favs', f); return f; };
  const favIds = useMemo(() => new Set(favs.map((f) => f.id)), [favs]);
  const isFav = useCallback((id: string) => favIds.has(id), [favIds]);

  const findPlace = useCallback((id: string) => {
    const k = known.current.get(id);
    if (k) return k;
    const f = favs.find((x) => x.id === id);
    return f && f.kind === 'place' ? f.place : undefined;
  }, [favs]);
  const rememberPlace = useCallback((p: Place) => { known.current.set(p.id, p); }, []);

  // Aggiorna le copie dei preferiti quando arrivano dati più recenti.
  useEffect(() => {
    if (places.status !== 'ready') return;
    setFavs((cur) => {
      let changed = false;
      const next = cur.map((f) => {
        if (f.kind !== 'place') return f;
        const fresh = known.current.get(f.id);
        if (fresh && JSON.stringify(fresh) !== JSON.stringify(f.place)) { changed = true; return { ...f, place: fresh }; }
        return f;
      });
      return changed ? persistFavs(next) : cur;
    });
  }, [places]);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const toggleFavPlace = useCallback((p: Place) => {
    const has = favIds.has(p.id);
    showToast(has ? 'Rimosso dai preferiti' : 'Salvato nei preferiti');
    setFavs((cur) => persistFavs(has ? cur.filter((f) => f.id !== p.id) : [{ kind: 'place', id: p.id, at: new Date().toISOString(), place: p }, ...cur.filter((f) => f.id !== p.id)]));
  }, [favIds, showToast]);

  const toggleFavSecret = useCallback((id: string) => {
    const has = favIds.has(id);
    showToast(has ? 'Rimosso dai preferiti' : 'Salvato nei preferiti');
    setFavs((cur) => persistFavs(has ? cur.filter((f) => f.id !== id) : [{ kind: 'secret', id, at: new Date().toISOString() }, ...cur.filter((f) => f.id !== id)]));
  }, [favIds, showToast]);

  const clearFavs = useCallback(() => setFavs(persistFavs([])), []);

  // ---------- Voti di silenzio (solo dell'utente, su questo dispositivo) ----------
  const [votes, setVotes] = useState<Record<string, QuietLevel>>(() => readJSON('votes', {}));
  const vote = useCallback((id: string, level: QuietLevel | null) => {
    setVotes((v) => {
      const n = { ...v };
      if (level) n[id] = level; else delete n[id];
      writeJSON('votes', n);
      return n;
    });
  }, []);

  // ---------- Secret Nook ----------
  const [secrets, setSecrets] = useState<SecretNook[]>([]);
  const [secretsReady, setSecretsReady] = useState(false);
  useEffect(() => {
    repo.list().then(setSecrets).catch(() => setSecrets([])).finally(() => setSecretsReady(true));
  }, []);

  const saveSecret = useCallback(async (s: SecretNook) => {
    try {
      await repo.save(s);
      setSecrets((cur) => [s, ...cur.filter((x) => x.id !== s.id)].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      return true;
    } catch {
      return false;
    }
  }, []);

  const deleteSecret = useCallback(async (id: string) => {
    await repo.remove(id);
    setSecrets((cur) => cur.filter((x) => x.id !== id));
    setFavs((cur) => persistFavs(cur.filter((f) => f.id !== id)));
  }, []);

  const deleteAllSecrets = useCallback(async () => {
    await repo.clear();
    setSecrets([]);
    setFavs((cur) => persistFavs(cur.filter((f) => f.kind !== 'secret')));
  }, []);

  // ---------- Profilo ----------
  const [profile, setProfile] = useState<Profile>(() => ({ ...DEFAULT_PROFILE, ...readJSON<Partial<Profile>>('profile', {}) }));
  const saveProfile = useCallback((p: Profile) => { writeJSON('profile', p); setProfile(p); }, []);
  const [joinedAt] = useState<string>(() => {
    const j = readJSON<string | null>('joinedAt', null);
    if (j) return j;
    const now = new Date().toISOString();
    writeJSON('joinedAt', now);
    return now;
  });
  const [avatar, setAvatarState] = useState<string | null>(null);
  useEffect(() => { idb.get<string>('kv', 'avatar').then((a) => setAvatarState(a ?? null)).catch(() => {}); }, []);
  const setAvatar = useCallback((dataUrl: string | null) => {
    setAvatarState(dataUrl);
    (dataUrl ? idb.put('kv', dataUrl, 'avatar') : idb.delete('kv', 'avatar')).catch(() => {});
  }, []);

  // ---------- Esporta / importa / azzera ----------
  const exportData = useCallback((): ExportFile => ({
    app: 'nook', version: 1, exportedAt: new Date().toISOString(),
    profile, avatar, joinedAt, settings, favs, votes, secrets,
    manualLocation: readJSON<ManualLocation | null>('manualLocation', null),
  }), [profile, avatar, joinedAt, settings, favs, votes, secrets]);

  const importData = useCallback(async (raw: unknown) => {
    const d = raw as Partial<ExportFile>;
    if (!d || d.app !== 'nook' || d.version !== 1 || !Array.isArray(d.favs) || !Array.isArray(d.secrets)) return false;
    try {
      await repo.clear();
      for (const s of d.secrets) await repo.save(s);
      setSecrets([...d.secrets].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setFavs(persistFavs(d.favs));
      const v = d.votes ?? {}; writeJSON('votes', v); setVotes(v);
      if (d.profile) saveProfile({ ...DEFAULT_PROFILE, ...d.profile });
      if (d.settings) { const s = { ...DEFAULT_SETTINGS, ...d.settings }; writeJSON('settings', s); setSettings(s); }
      if (d.joinedAt) writeJSON('joinedAt', d.joinedAt);
      setAvatar(d.avatar ?? null);
      if (d.manualLocation) setManualLocation(d.manualLocation.coords, d.manualLocation.label);
      return true;
    } catch {
      return false;
    }
  }, [saveProfile, setAvatar, setManualLocation]);

  const resetAll = useCallback(async () => {
    await repo.clear().catch(() => {});
    await idb.clear('kv').catch(() => {});
    try { Object.keys(localStorage).filter((k) => k.startsWith('nook:')).forEach((k) => localStorage.removeItem(k)); } catch { /* */ }
    try { Object.keys(sessionStorage).filter((k) => k.startsWith('nook:')).forEach((k) => sessionStorage.removeItem(k)); } catch { /* */ }
  }, []);

  const value: AppCtx = {
    location, requestGps, setManualLocation, clearLocation,
    places, reloadPlaces, findPlace, rememberPlace,
    favs, isFav, toggleFavPlace, toggleFavSecret, clearFavs,
    votes, vote,
    secrets, secretsReady, saveSecret, deleteSecret, deleteAllSecrets,
    profile, saveProfile, avatar, setAvatar, joinedAt,
    settings, updateSettings,
    toast, showToast,
    exportData, importData, resetAll,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
