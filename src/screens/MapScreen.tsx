import { useMemo, useState } from 'react';
import { useApp } from '../state/AppState';
import { goBack, navigate, useRoute } from '../state/router';
import { CATEGORIES, categoryOf, secretCategoryOf, type IconName } from '../data/categories';
import { Chips, Icon, QuietMeter, HeartButton, type ChipItem } from '../components/ui';
import { LeafletMap, type MapMarker } from '../components/LeafletMap';
import { OpenBadge, secretStatus } from '../components/cards';
import { LocationPicker } from '../components/LocationPicker';
import { directionsUrl, distanceKm, formatDistance, formatWalk } from '../lib/geo';
import type { LatLng } from '../lib/types';

export function MapScreen() {
  const app = useApp();
  const { location, places, secrets, votes } = app;
  const { params } = useRoute();
  const focus = params.get('focus');
  const [cat, setCat] = useState<string>(() => (focus?.startsWith('sn-') ? 'secret' : 'all'));
  const [sel, setSel] = useState<string | null>(focus);
  const [centerKey, setCenterKey] = useState(0);
  const [centerOn, setCenterOn] = useState<LatLng | null>(null);

  const focusPlace = focus ? app.findPlace(focus) : undefined;
  const focusSecret = focus ? secrets.find((s) => s.id === focus) : undefined;
  const focusCoords = focusPlace?.coords ?? focusSecret?.coords ?? null;

  const placeList = useMemo(() => {
    const l = [...places.list];
    if (focusPlace && !l.some((p) => p.id === focusPlace.id)) l.push(focusPlace);
    return l;
  }, [places.list, focusPlace]);

  const markers: MapMarker[] = useMemo(() => {
    const out: MapMarker[] = [];
    if (cat !== 'secret') for (const p of placeList) {
      if (cat !== 'all' && p.category !== cat) continue;
      const c = categoryOf(p.category);
      out.push({ id: p.id, coords: p.coords, color: c.color, tint: c.tint, icon: p.category as IconName, title: p.name });
    }
    if (cat === 'all' || cat === 'secret') for (const s of secrets) {
      out.push({ id: s.id, coords: s.coords, color: '#2B2622', tint: '#FDE047', icon: secretCategoryOf(s.category).icon, title: s.name, secret: true });
    }
    return out;
  }, [placeList, secrets, cat]);

  const chips: ChipItem<string>[] = [
    { id: 'all', label: 'Tutti', icon: 'all' },
    ...CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon: c.id as IconName, color: c.color })),
    { id: 'secret', label: 'Secret Nook', icon: 'sparkle', color: '#2B2622' },
  ];

  const selPlace = sel ? placeList.find((p) => p.id === sel) : undefined;
  const selSecret = sel ? secrets.find((s) => s.id === sel) : undefined;
  const selCoords = selPlace?.coords ?? selSecret?.coords;
  const d = selCoords && location.coords ? distanceKm(location.coords, selCoords) : null;
  const start = focusCoords ?? location.coords;

  function recenter() {
    if (location.source === 'gps') app.requestGps();
    if (location.coords) { setCenterOn(location.coords); setCenterKey((k) => k + 1); }
  }

  if (!start) {
    return (
      <div className="screen">
        <div className="topbar"><button type="button" className="iconbtn" onClick={() => goBack('/')} aria-label="Indietro"><Icon name="back" /></button><h1 className="topbar-title">Mappa</h1><div /></div>
        <section className="welcome"><h2>Da dove partiamo?</h2><LocationPicker /></section>
      </div>
    );
  }

  return (
    <div className="screen mapscreen">
      <LeafletMap className="full" markers={markers} user={location.coords} selectedId={sel} onSelect={setSel}
        center={centerOn ?? start} centerKey={centerKey} zoom={focusCoords ? 17 : 15} />
      <div className="map-top">
        <button type="button" className="iconbtn float" onClick={() => goBack('/')} aria-label="Indietro"><Icon name="back" /></button>
        <Chips ariaLabel="Categorie sulla mappa" items={chips} value={cat} onChange={(v) => { setCat(v); setSel(null); }} />
      </div>
      {location.coords && (
        <button type="button" className="iconbtn float recenter" onClick={recenter} aria-label="Ricentra sulla mia posizione"><Icon name="target" /></button>
      )}
      {places.status === 'loading' && <div className="map-loading">Carico i luoghi…</div>}
      {(selPlace || selSecret) && (
        <div className={'map-card' + (selSecret ? ' secret' : '')} role="dialog" aria-label="Luogo selezionato">
          <button type="button" className="iconbtn tiny map-card-x" onClick={() => setSel(null)} aria-label="Chiudi scheda"><Icon name="close" size={18} /></button>
          {selPlace && (
            <>
              <span className="cat-tag inline" style={{ color: categoryOf(selPlace.category).color }}>{categoryOf(selPlace.category).short}</span>
              <h3>{selPlace.name}</h3>
              <div className="card-meta">
                {d !== null && <span className="dist"><Icon name="pin" size={15} />{formatDistance(d)} · {formatWalk(d)}</span>}
                <QuietMeter level={votes[selPlace.id] ?? null} />
              </div>
              <OpenBadge place={selPlace} />
            </>
          )}
          {selSecret && (
            <>
              <span className="secret-badge inline"><Icon name="sparkle" size={12} stroke={2.4} />SECRET</span>
              <h3>{selSecret.name}</h3>
              <div className="card-meta">
                {d !== null && <span className="dist"><Icon name="pin" size={15} />{formatDistance(d)} · {formatWalk(d)}</span>}
                <QuietMeter level={selSecret.quiet} dark />
              </div>
              <span className="hours unknown">{secretStatus(selSecret).label}</span>
            </>
          )}
          <div className="map-card-actions">
            <a className="btn primary" href={directionsUrl(selCoords!)} target="_blank" rel="noopener"><Icon name="send" size={18} />Indicazioni</a>
            <button type="button" className="btn" onClick={() => navigate(selPlace ? `/luogo/${encodeURIComponent(selPlace.id)}` : `/secret/${selSecret!.id}`)}>Dettagli</button>
            <HeartButton on={app.isFav(sel!)} label={(selPlace ?? selSecret)!.name}
              onToggle={() => (selPlace ? app.toggleFavPlace(selPlace) : app.toggleFavSecret(selSecret!.id))} />
          </div>
        </div>
      )}
    </div>
  );
}
