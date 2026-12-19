import { useMemo, useState } from 'react';
import { useApp } from '../state/AppState';
import { navigate } from '../state/router';
import { CATEGORIES, categoryOf, type IconName } from '../data/categories';
import { filterPlaces, useSorted, type QuickFilter } from '../state/derived';
import { Chips, Empty, Icon, Logo, Sheet, type ChipItem } from '../components/ui';
import { PlaceCard, SkeletonCards } from '../components/cards';
import { LocationPicker } from '../components/LocationPicker';
import { LeafletMap, type MapMarker } from '../components/LeafletMap';
import { useMedia } from '../lib/useMedia';

const QUICK: { id: QuickFilter; label: string; icon: IconName }[] = [
  { id: 'open', label: 'Aperti ora', icon: 'clock' },
  { id: 'wifi', label: 'Wi‑Fi', icon: 'wifi' },
  { id: 'outlets', label: 'Prese', icon: 'plug' },
  { id: 'quiet', label: 'Molto silenziosi', icon: 'quiet' },
  { id: 'outdoor', label: 'All’aperto', icon: 'sun' },
];

function fmtDate(iso: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  return iso.length <= 10
    ? d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
    : d.toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

export function Explore() {
  const app = useApp();
  const { location, places, settings, votes } = app;
  const wide = useMedia('(min-width: 960px)');
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [quick, setQuick] = useState<Set<QuickFilter>>(new Set());
  const [searchOpen, setSearchOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [sel, setSel] = useState<string | null>(null);

  const byCat = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of places.list) m[p.category] = (m[p.category] ?? 0) + 1;
    return m;
  }, [places.list]);

  const chips: ChipItem<string>[] = [
    { id: 'all', label: 'Tutti', icon: 'all', count: places.list.length },
    ...CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon: c.id as IconName, count: byCat[c.id] ?? 0, color: c.color })),
  ];

  const filtered = useMemo(
    () => filterPlaces(places.list, { category: cat, q, quick, votes, showClosed: settings.showClosed }),
    [places.list, cat, q, quick, votes, settings.showClosed],
  );
  const sorted = useSorted(filtered, location.coords, settings.sort, votes);

  const toggleQuick = (id: QuickFilter) => setQuick((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const open = (id: string) => navigate(`/luogo/${encodeURIComponent(id)}`);
  const onMap = (id: string) => navigate(`/mappa?focus=${encodeURIComponent(id)}`);

  const markers: MapMarker[] = useMemo(() => sorted.map(({ p }) => {
    const c = categoryOf(p.category);
    return { id: p.id, coords: p.coords, color: c.color, tint: c.tint, icon: p.category as IconName, title: p.name };
  }), [sorted]);

  const where = location.source === 'gps' ? (location.label ? `Vicino a ${location.label}` : 'Vicino a te')
    : location.source === 'manual' ? `Nei dintorni di ${location.label}` : 'Scegli dove cercare';

  const header = (
    <header className="hero">
      <div className="hero-top">
        <Logo size={44} />
        <div className="hero-actions">
          {location.coords && <button type="button" className={'iconbtn soft' + (searchOpen ? ' on' : '')} onClick={() => setSearchOpen((v) => !v)} aria-label="Cerca un luogo" aria-expanded={searchOpen}><Icon name="search" /></button>}
          <button type="button" className="iconbtn soft" onClick={() => navigate('/mappa')} aria-label="Apri la mappa"><Icon name="map" /></button>
        </div>
      </div>
      <p className="tagline">Trova il tuo prossimo angolo di tranquillità.</p>
      <button type="button" className="where" onClick={() => setLocOpen(true)}>
        <Icon name="pin" size={17} />
        <span>{location.status === 'locating' ? 'Sto cercando la tua posizione…' : where}</span>
        {location.source === 'gps' && <em className="gps">GPS</em>}
        <Icon name="chevron" size={15} />
      </button>
      {searchOpen && location.coords && (
        <div className="searchbox in-hero" role="search">
          <Icon name="search" size={20} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per nome o indirizzo" aria-label="Cerca per nome o indirizzo" enterKeyHint="search" />
          {q && <button type="button" className="iconbtn tiny" onClick={() => setQ('')} aria-label="Cancella ricerca"><Icon name="close" size={18} /></button>}
        </div>
      )}
    </header>
  );

  let body;
  if (!location.coords) {
    body = (
      <section className="welcome">
        <h2>Dove vuoi leggere o studiare?</h2>
        <p>Nook ti mostra librerie, biblioteche, aule studio, parchi e caffè intorno a te, con dati reali di OpenStreetMap.</p>
        <LocationPicker />
      </section>
    );
  } else if (places.status === 'loading' && !places.list.length) {
    body = <SkeletonCards />;
  } else if (places.status === 'error') {
    body = (
      <Empty icon="globe" title="Connessione non riuscita" text={places.error ?? ''}>
        <button type="button" className="btn primary" onClick={app.reloadPlaces}>Riprova</button>
      </Empty>
    );
  } else {
    body = (
      <>
        <div className="quick" aria-label="Filtri rapidi">
          {QUICK.map((f) => (
            <button key={f.id} type="button" className={'qchip' + (quick.has(f.id) ? ' on' : '')} aria-pressed={quick.has(f.id)} onClick={() => toggleQuick(f.id)}>
              <Icon name={f.icon} size={15} />{f.label}
            </button>
          ))}
        </div>
        <div className="list-head">
          <h2>{sorted.length === 1 ? '1 luogo' : `${sorted.length} luoghi`} <small>{places.origin === 'curated' ? `a ${places.area}` : `entro ${settings.radiusKm} km`}</small></h2>
          {places.status === 'loading' && <span className="loading-dot" aria-label="Aggiornamento in corso" />}
        </div>
        {places.origin === 'cache' && (
          <p className="stale" role="status">
            <Icon name="clock" size={16} />
            <span>Server di OpenStreetMap non raggiungibili: dati salvati il {fmtDate(places.savedAt)}.</span>
            <button type="button" onClick={app.reloadPlaces}>Riprova</button>
          </p>
        )}
        {places.origin === 'curated' && (
          <p className="stale" role="status">
            <Icon name="info" size={16} />
            <span>Server di OpenStreetMap non raggiungibili e nessun dato salvato per la tua zona: ecco una selezione curata di luoghi reali a {places.area} (dati del {fmtDate(places.savedAt)}).</span>
            <button type="button" onClick={app.reloadPlaces}>Riprova</button>
          </p>
        )}
        {sorted.length === 0 ? (
          <Empty icon="search" title="Nessun luogo con questi filtri"
            text={quick.has('quiet') ? 'I luoghi “molto silenziosi” sono quelli che hai votato con 3 barre. Vota la silenziosità dalla scheda di un luogo.' : 'Prova a togliere qualche filtro o ad allargare il raggio di ricerca nelle impostazioni.'}>
            <button type="button" className="btn" onClick={() => { setQuick(new Set()); setCat('all'); setQ(''); }}>Azzera i filtri</button>
          </Empty>
        ) : (
          <div className="list">
            {sorted.map(({ p, d }) => (
              <div key={p.id} onMouseEnter={wide ? () => setSel(p.id) : undefined}>
                <PlaceCard place={p} distanceKm={d} vote={votes[p.id] ?? null} fav={app.isFav(p.id)}
                  onToggleFav={() => app.toggleFavPlace(p)} onOpen={() => open(p.id)} onMap={() => onMap(p.id)} />
              </div>
            ))}
          </div>
        )}
        <p className="source">Dati: © OpenStreetMap contributors{places.endpoint ? ` (server ${places.endpoint})` : ''}. Valutazioni e foto non sono disponibili da questa fonte; la silenziosità è il tuo voto personale.</p>
      </>
    );
  }

  return (
    <div className={'screen explore' + (wide && location.coords ? ' split' : '')}>
      <div className="explore-main">
        {header}
        {location.coords && <Chips ariaLabel="Categorie" items={chips} value={cat} onChange={setCat} />}
        {body}
      </div>
      {wide && location.coords && (
        <aside className="explore-map">
          <LeafletMap markers={markers} user={location.coords} selectedId={sel} onSelect={(id) => id && open(id)}
            center={location.coords} centerKey={`${location.coords.lat},${location.coords.lng}`} zoom={14} />
        </aside>
      )}
      <Sheet open={locOpen} onClose={() => setLocOpen(false)} title="Dove cerco?">
        <LocationPicker onDone={() => setLocOpen(false)} />
      </Sheet>
    </div>
  );
}
