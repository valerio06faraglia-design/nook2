import type { CategoryId, LatLng, Place } from '../lib/types';
import { parseOpeningHours } from '../lib/hours';

/**
 * Luoghi reali da OpenStreetMap tramite Overpass API: gratuita, senza chiave.
 * Condizioni d'uso: poche richieste (teniamo una cache di 30 minuti) e
 * attribuzione "© OpenStreetMap contributors" visibile (pagina Info e mappa).
 * OSM non fornisce valutazioni, recensioni, foto né silenziosità: l'app non le
 * inventa. Il silenzio arriva dal voto dell'utente.
 */
import curated from './curated-roma.json';

/**
 * Server Overpass pubblici e senza chiave, dalla lista ufficiale:
 * https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances
 * Ordine: prima quelli che dichiarano di poter essere usati da qualsiasi
 * progetto; per ultimo il server principale, la cui policy sconsiglia l'uso da
 * parte delle app (lo usiamo solo come riserva).
 */
export const ENDPOINTS = [
  { name: 'private.coffee', url: 'https://overpass.private.coffee/api/interpreter' },
  { name: 'dresel.systems (Europa)', url: 'https://ovp.dresel.systems/api/interpreter' },
  { name: 'VK Maps', url: 'https://maps.vk.com/osm/tools/overpass/api/interpreter' },
  { name: 'overpass-api.de', url: 'https://overpass-api.de/api/interpreter' },
];
const TIMEOUT_MS = 15_000;
const FRESH_MS = 30 * 60 * 1000;          // sotto i 30 minuti non richiediamo di nuovo
const MAX_ZONES = 6;                       // zone tenute in archivio
const STORE_KEY = 'nook:osm-zones';
const LAST_OK_KEY = 'nook:osm-last-endpoint';

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function categoryFrom(t: Record<string, string>): CategoryId | null {
  if (t.shop === 'books') return 'librerie';
  if (t.amenity === 'library') return 'biblioteche';
  if (t.amenity === 'coworking_space' || t.office === 'coworking' || t.amenity === 'studying' || /\b(aula|sala) studio\b/i.test(t.name ?? '')) return 'aule';
  if (t.leisure === 'park' || t.leisure === 'garden') return 'parchi';
  if (t.amenity === 'cafe') return 'caffe';
  return null;
}

const yesNo = (v?: string): boolean | null => {
  if (v === undefined) return null;
  if (['yes', 'wlan', 'wifi', 'free', 'designated', 'limited', 'customers'].includes(v)) return true;
  if (v === 'no') return false;
  return null;
};

export function toPlace(el: OsmElement): Place | null {
  const t = el.tags ?? {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  const category = categoryFrom(t);
  if (!t.name || lat === undefined || lng === undefined || !category) return null;
  if (t.access === 'private' || t.access === 'no') return null;
  const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
  const city = t['addr:city'] ?? t['addr:place'];
  return {
    id: `osm-${el.type}-${el.id}`,
    name: t.name,
    category,
    address: [street, city].filter(Boolean).join(', ') || null,
    coords: { lat, lng },
    schedule: parseOpeningHours(t.opening_hours),
    hoursText: t.opening_hours ?? null,
    services: {
      wifi: yesNo(t.internet_access),
      outlets: yesNo(t.power_supply ?? t['socket:schuko']),
      toilets: yesNo(t.toilets),
      accessible: yesNo(t.wheelchair),
      outdoor: yesNo(t.outdoor_seating) ?? (category === 'parchi' ? true : null),
    },
    website: t.website ?? t['contact:website'] ?? null,
    phone: t.phone ?? t['contact:phone'] ?? null,
    description: t.description ?? null,
    source: 'osm',
  };
}

/**
 * Usiamo un riquadro (bbox) e non un cerchio "around": per i server è molto più
 * leggero (a Roma, 3 km: ~8 s invece di oltre 30 s). Il cerchio lo applichiamo
 * dopo, nel browser. Ogni gruppo ha il suo limite, così i tanti bar non
 * "coprono" biblioteche e librerie.
 * Il nome "aula/sala studio" si cerca solo tra gli `amenity`: cercarlo su tutti
 * gli oggetti con un nome mandava i server in timeout.
 */
function buildQuery(c: LatLng, radiusM: number): string {
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos((c.lat * Math.PI) / 180));
  const b = `(${(c.lat - dLat).toFixed(5)},${(c.lng - dLng).toFixed(5)},${(c.lat + dLat).toFixed(5)},${(c.lng + dLng).toFixed(5)})`;
  return `[out:json][timeout:25];` +
    `nwr["shop"="books"]["name"]${b}->.books;` +
    `(nwr["amenity"="library"]["name"]${b};nwr["amenity"="coworking_space"]["name"]${b};nwr["amenity"="studying"]["name"]${b};` +
    `nwr["office"="coworking"]["name"]${b};nwr["amenity"]["name"~"(aula|sala) studio",i]${b};)->.study;` +
    `nwr["leisure"~"^(park|garden)$"]["name"]${b}->.green;` +
    `nwr["amenity"="cafe"]["name"]${b}->.cafes;` +
    `.books out center tags 80;.study out center tags 120;.green out center tags 80;.cafes out center tags 120;`;
}

/** Errore "pulito" con il motivo, per il log. */
class OverpassError extends Error {}

/** Un server ha risposto davvero? Solo JSON valido, con `elements` e senza errori nel `remark`. */
function parseOverpass(text: string): OsmElement[] {
  let json: { elements?: unknown; remark?: string };
  try {
    json = JSON.parse(text);
  } catch {
    const msg = /runtime error[^<\n]*/i.exec(text)?.[0] ?? text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    throw new OverpassError(`risposta non JSON: ${msg}`);
  }
  if (json.remark && /error|timed out|out of memory/i.test(json.remark)) throw new OverpassError(`remark: ${json.remark}`);
  if (!Array.isArray(json.elements)) throw new OverpassError('JSON senza elementi');
  return json.elements as OsmElement[];
}

function orderedEndpoints() {
  let last: string | null = null;
  try { last = localStorage.getItem(LAST_OK_KEY); } catch { /* */ }
  return [...ENDPOINTS].sort((a, b) => Number(b.url === last) - Number(a.url === last));
}

export interface QueryResult { elements: OsmElement[]; endpoint: string; }

async function runQuery(query: string, signal?: AbortSignal): Promise<QueryResult> {
  const failures: string[] = [];
  for (const ep of orderedEndpoints()) {
    if (signal?.aborted) throw new DOMException('Annullato', 'AbortError');
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onAbort);
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    const t0 = performance.now();
    try {
      const res = await fetch(ep.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'data=' + encodeURIComponent(query),
        signal: ctrl.signal,
      });
      const text = await res.text();
      if (!res.ok) throw new OverpassError(`HTTP ${res.status}`);
      const elements = parseOverpass(text);
      const ms = Math.round(performance.now() - t0);
      console.info(`[Nook] Overpass: ha risposto ${ep.name} (${ep.url}) in ${ms} ms, ${elements.length} elementi`);
      try { localStorage.setItem(LAST_OK_KEY, ep.url); } catch { /* */ }
      return { elements, endpoint: ep.name };
    } catch (e) {
      if (signal?.aborted) throw new DOMException('Annullato', 'AbortError');
      const why = ctrl.signal.aborted ? `nessuna risposta in ${TIMEOUT_MS / 1000} s` : e instanceof OverpassError ? e.message : `rete: ${(e as Error).message}`;
      console.warn(`[Nook] Overpass: ${ep.name} non disponibile (${why}), provo il successivo`);
      failures.push(`${ep.name}: ${why}`);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }
  console.warn('[Nook] Overpass: tutti i server hanno fallito', failures);
  throw new Error('Nessun server OpenStreetMap disponibile');
}

// ---------- Archivio delle zone già caricate (localStorage) ----------
interface Zone { center: LatLng; radiusM: number; at: number; endpoint: string; places: Place[]; }

function readZones(): Zone[] {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]') as Zone[]; } catch { return []; }
}
function writeZones(zones: Zone[]) {
  // Se lo spazio non basta, togliamo le zone più vecchie una alla volta.
  for (let z = zones.slice(0, MAX_ZONES); z.length; z = z.slice(0, -1)) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(z)); return; } catch { /* spazio pieno */ }
  }
}
const kmBetween = (a: LatLng, b: LatLng) => {
  const R = 6371, dLat = ((b.lat - a.lat) * Math.PI) / 180, dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
/** La zona salvata più vicina che copre ancora la posizione (entro metà del suo raggio). */
function nearestZone(center: LatLng, radiusM: number): Zone | null {
  let best: Zone | null = null, bestD = Infinity;
  for (const z of readZones()) {
    const d = kmBetween(center, z.center);
    if (d * 1000 <= Math.max(z.radiusM, radiusM) / 2 && d < bestD) { best = z; bestD = d; }
  }
  return best;
}

function toPlaces(elements: OsmElement[]): Place[] {
  const seen = new Set<string>();
  return elements.map(toPlace).filter((p): p is Place => {
    if (!p) return false;
    const k = p.name.toLowerCase() + '|' + p.category; // evita doppioni (es. nodo + edificio)
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------- API usata dall'app ----------
export type PlacesOrigin = 'live' | 'cache' | 'curated';
export interface NearbyResult {
  places: Place[];
  origin: PlacesOrigin;
  /** Quando sono stati scaricati i dati (ISO). */
  savedAt: string;
  endpoint: string | null;
  /** Solo per i luoghi curati: dove si trovano. */
  area?: string;
}

/** Selezione curata di luoghi reali di Roma (OpenStreetMap), inclusa nell'app. */
export const CURATED = { area: curated.area, snapshot: curated.snapshot, places: toPlaces(curated.elements as unknown as OsmElement[]) };

export async function fetchNearby(center: LatLng, radiusKm: number, signal?: AbortSignal, force = false): Promise<NearbyResult> {
  const radiusM = Math.round(radiusKm * 1000);
  const cached = nearestZone(center, radiusM);
  if (!force && cached && cached.radiusM >= radiusM && Date.now() - cached.at < FRESH_MS) {
    return { places: cached.places, origin: 'live', savedAt: new Date(cached.at).toISOString(), endpoint: cached.endpoint };
  }
  try {
    const { elements, endpoint } = await runQuery(buildQuery(center, radiusM), signal);
    // Dal riquadro teniamo solo ciò che sta davvero nel cerchio scelto.
    const places = toPlaces(elements).filter((p) => kmBetween(center, p.coords) * 1000 <= radiusM);
    const zone: Zone = { center, radiusM, at: Date.now(), endpoint, places };
    writeZones([zone, ...readZones().filter((z) => kmBetween(z.center, center) * 1000 > radiusM / 4)]);
    return { places, origin: 'live', savedAt: new Date(zone.at).toISOString(), endpoint };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    if (cached) {
      console.info(`[Nook] Overpass: uso i dati salvati il ${new Date(cached.at).toLocaleString('it-IT')}`);
      return { places: cached.places, origin: 'cache', savedAt: new Date(cached.at).toISOString(), endpoint: cached.endpoint };
    }
    console.info('[Nook] Overpass: nessun dato salvato per questa zona, mostro la selezione curata di Roma');
    return { places: CURATED.places, origin: 'curated', savedAt: CURATED.snapshot, endpoint: null, area: CURATED.area };
  }
}

/** Recupera un singolo luogo dal suo id (es. dopo aver ricaricato la pagina del dettaglio). */
export async function fetchPlaceById(id: string): Promise<Place | null> {
  const local = [...readZones().flatMap((z) => z.places), ...CURATED.places].find((p) => p.id === id);
  if (local) return local;
  const m = /^osm-(node|way|relation)-(\d+)$/.exec(id);
  if (!m) return null;
  const { elements } = await runQuery(`[out:json][timeout:15];${m[1]}(${m[2]});out center tags;`);
  return elements.length ? toPlace(elements[0]) : null;
}
