import type { LatLng } from '../lib/types';

/**
 * Ricerca di città e indirizzi con Nominatim (OpenStreetMap): gratuito, senza
 * chiave. Condizioni d'uso: al massimo 1 richiesta al secondo e niente
 * ricerche automatiche a ogni tasto. Per questo cerchiamo solo quando l'utente
 * preme "Cerca", e teniamo una piccola cache.
 */
const BASE = 'https://nominatim.openstreetmap.org';
let last = 0;
const cache = new Map<string, unknown>();

async function polite<T>(url: string): Promise<T> {
  if (cache.has(url)) return cache.get(url) as T;
  const wait = Math.max(0, last + 1100 - Date.now());
  if (wait) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const res = await fetch(url, { headers: { 'Accept-Language': 'it' } });
  if (!res.ok) throw new Error(`Ricerca non riuscita (${res.status})`);
  const json = (await res.json()) as T;
  cache.set(url, json);
  return json;
}

export interface GeoResult { label: string; short: string; coords: LatLng; }

export async function searchPlace(q: string): Promise<GeoResult[]> {
  const url = `${BASE}/search?format=jsonv2&limit=5&addressdetails=1&countrycodes=it&q=${encodeURIComponent(q)}`;
  const rows = await polite<Array<{ lat: string; lon: string; display_name: string; name?: string; address?: Record<string, string> }>>(url);
  return rows.map((r) => {
    const a = r.address ?? {};
    const short = r.name || a.city || a.town || a.village || a.suburb || r.display_name.split(',')[0];
    return { label: r.display_name, short, coords: { lat: +r.lat, lng: +r.lon } };
  });
}

/** Nome del comune o del quartiere di una posizione, per "Vicino a …". */
export async function reverseLabel(c: LatLng): Promise<string | null> {
  const url = `${BASE}/reverse?format=jsonv2&zoom=14&lat=${c.lat.toFixed(4)}&lon=${c.lng.toFixed(4)}`;
  try {
    const r = await polite<{ address?: Record<string, string> }>(url);
    const a = r.address ?? {};
    return a.suburb || a.city || a.town || a.village || a.municipality || null;
  } catch {
    return null;
  }
}
