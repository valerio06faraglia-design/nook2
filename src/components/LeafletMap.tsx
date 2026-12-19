import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { LatLng } from '../lib/types';
import { ICONS, type IconName } from '../data/categories';

/**
 * Mappa interattiva con Leaflet + mappe OpenStreetMap: gratuite e senza chiave.
 * Le "tessere" della mappa sono scaricate da tile.openstreetmap.org, che
 * richiede l'attribuzione (in basso a destra) e un uso moderato.
 */
export interface MapMarker {
  id: string; coords: LatLng; color: string; tint: string; icon: IconName; title: string; secret?: boolean;
}

interface Props {
  markers: MapMarker[];
  user: LatLng | null;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Cambia questo valore per ricentrare la mappa su `center`. */
  centerKey?: string | number;
  center?: LatLng | null;
  zoom?: number;
  /** Se vero, all'avvio inquadra tutti gli indicatori. */
  fit?: boolean;
  onMoveEnd?: (c: LatLng) => void;
  className?: string;
  interactive?: boolean;
}

const svg = (icon: IconName, color: string) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[icon]}"/></svg>`;

function pinIcon(m: MapMarker, selected: boolean) {
  const bg = m.secret ? '#2B2622' : '#fff';
  const ink = m.secret ? '#FDE047' : m.color;
  return L.divIcon({
    className: 'pin-wrap',
    html: `<div class="pin${selected ? ' sel' : ''}${m.secret ? ' secret' : ''}" style="--pc:${m.color};--pb:${bg}">${svg(m.icon, ink)}</div>`,
    iconSize: [40, 48],
    iconAnchor: [20, 46],
  });
}

const userIcon = L.divIcon({ className: 'pin-wrap', html: '<div class="me"><i></i></div>', iconSize: [26, 26], iconAnchor: [13, 13] });

export function LeafletMap({ markers, user, selectedId = null, onSelect, centerKey, center, zoom = 15, fit = false, onMoveEnd, className, interactive = true }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const me = useRef<L.Marker | null>(null);
  const cbs = useRef({ onSelect, onMoveEnd });
  cbs.current = { onSelect, onMoveEnd };

  // Crea la mappa una sola volta
  useEffect(() => {
    if (!box.current || map.current) return;
    const start = center ?? user ?? markers[0]?.coords ?? { lat: 41.9028, lng: 12.4964 };
    const m = L.map(box.current, {
      center: [start.lat, start.lng], zoom, zoomControl: false, attributionControl: true,
      dragging: interactive, scrollWheelZoom: interactive, touchZoom: interactive, doubleClickZoom: interactive, keyboard: interactive,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(m);
    m.attributionControl.setPrefix(false);
    if (interactive) L.control.zoom({ position: 'bottomright' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on('click', () => cbs.current.onSelect?.(null));
    m.on('moveend', () => { const c = m.getCenter(); cbs.current.onMoveEnd?.({ lat: c.lat, lng: c.lng }); });
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    if (fit && markers.length) {
      const pts = markers.map((x) => [x.coords.lat, x.coords.lng] as [number, number]);
      if (user) pts.push([user.lat, user.lng]);
      m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16 });
    }
    return () => { ro.disconnect(); m.remove(); map.current = null; me.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Indicatori dei luoghi
  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    for (const mk of markers) {
      const sel = mk.id === selectedId;
      L.marker([mk.coords.lat, mk.coords.lng], { icon: pinIcon(mk, sel), title: mk.title, keyboard: true, zIndexOffset: sel ? 1000 : mk.secret ? 100 : 0, riseOnHover: true })
        .on('click', (e) => { L.DomEvent.stopPropagation(e); cbs.current.onSelect?.(mk.id); })
        .addTo(g);
    }
  }, [markers, selectedId]);

  // Posizione dell'utente
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!user) { me.current?.remove(); me.current = null; return; }
    if (me.current) me.current.setLatLng([user.lat, user.lng]);
    else me.current = L.marker([user.lat, user.lng], { icon: userIcon, interactive: false, keyboard: false, zIndexOffset: 2000 }).addTo(m);
  }, [user]);

  // Ricentra su richiesta
  useEffect(() => {
    if (centerKey === undefined || !center || !map.current) return;
    map.current.flyTo([center.lat, center.lng], Math.max(map.current.getZoom(), zoom), { duration: 0.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerKey]);

  return <div ref={box} className={'leaflet-box ' + (className ?? '')} role="application" aria-label="Mappa dei luoghi" />;
}
