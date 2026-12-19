import type { CategoryId, LatLng, Place } from '../lib/types';
import { parseOpeningHours } from '../lib/hours';

/**
 * Luoghi reali da OpenStreetMap tramite Overpass API: gratuita, senza chiave.
 * Condizioni d'uso: poche richieste (teniamo una cache di 30 minuti) e
 * attribuzione "© OpenStreetMap contributors" visibile (pagina Info e mappa).
 * OSM non fornisce valutazioni, recensioni, foto né silenziosità: l'app non le
 * inventa. Il silenzio arriva dal voto dell'utente.
 */
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const CACHE_MS = 30 * 60 * 1000;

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

function buildQuery(c: LatLng, radiusM: number): string {
  const a = `(around:${radiusM},${c.lat.toFixed(5)},${c.lng.toFixed(5)})`;
  return `[out:json][timeout:25];(` +
    `nwr["shop"="books"]["name"]${a};` +
    `nwr["amenity"="library"]["name"]${a};` +
    `nwr["amenity"="coworking_space"]["name"]${a};` +
    `nwr["office"="coworking"]["name"]${a};` +
    `nwr["name"~"(aula|sala) studio",i]${a};` +
    `nwr["leisure"~"^(park|garden)$"]["name"]${a};` +
    `nwr["amenity"="cafe"]["name"]${a};` +
    `);out center tags 300;`;
}

async function runQuery(query: string, signal?: AbortSignal): Promise<OsmElement[]> {
  let lastErr: unknown = null;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'data=' + encodeURIComponent(query),
        signal,
      });
      if (!res.ok) throw new Error(`Il servizio OpenStreetMap ha risposto ${res.status}`);
      const json = (await res.json()) as { elements?: OsmElement[] };
      return json.elements ?? [];
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Servizio luoghi non raggiungibile');
}

function cacheKey(c: LatLng, r: number) {
  return `nook:osm:${c.lat.toFixed(3)},${c.lng.toFixed(3)},${r}`;
}

export async function fetchNearby(center: LatLng, radiusKm: number, signal?: AbortSignal): Promise<Place[]> {
  const radiusM = Math.round(radiusKm * 1000);
  const key = cacheKey(center, radiusM);
  try {
    const hit = sessionStorage.getItem(key);
    if (hit) {
      const { at, places } = JSON.parse(hit) as { at: number; places: Place[] };
      if (Date.now() - at < CACHE_MS) return places;
    }
  } catch { /* cache non disponibile */ }
  const elements = await runQuery(buildQuery(center, radiusM), signal);
  const seen = new Set<string>();
  const places = elements.map(toPlace).filter((p): p is Place => {
    if (!p) return false;
    const k = p.name.toLowerCase() + '|' + p.category; // evita doppioni (es. nodo + edificio)
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), places })); } catch { /* cache piena */ }
  return places;
}

/** Recupera un singolo luogo dal suo id (es. dopo aver ricaricato la pagina del dettaglio). */
export async function fetchPlaceById(id: string): Promise<Place | null> {
  const m = /^osm-(node|way|relation)-(\d+)$/.exec(id);
  if (!m) return null;
  const els = await runQuery(`[out:json][timeout:15];${m[1]}(${m[2]});out center tags;`);
  return els.length ? toPlace(els[0]) : null;
}
