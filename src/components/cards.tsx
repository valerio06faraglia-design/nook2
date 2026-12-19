import type { Place, QuietLevel, SecretNook } from '../lib/types';
import { categoryOf, secretCategoryOf, type IconName } from '../data/categories';
import { formatDistance } from '../lib/geo';
import { openStatus, simpleSchedule } from '../lib/hours';
import { HeartButton, Icon, QuietMeter } from './ui';

/** Illustrazione di categoria: OpenStreetMap non fornisce foto, quindi non ne mostriamo di finte. */
export function PlaceArt({ category, big = false }: { category: Place['category']; big?: boolean }) {
  const c = categoryOf(category);
  return (
    <div className={'art' + (big ? ' big' : '')} style={{ background: c.tint, color: c.color }} aria-hidden="true">
      <svg className="art-pattern" viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice">
        <circle cx="96" cy="14" r="26" fill="currentColor" opacity=".10" />
        <circle cx="18" cy="74" r="20" fill="currentColor" opacity=".08" />
        <path d="M0 58 Q30 44 60 56 T120 50 V80 H0Z" fill="currentColor" opacity=".10" />
      </svg>
      <Icon name={category as IconName} size={big ? 64 : 34} stroke={1.8} />
    </div>
  );
}

export function SecretArt({ s, big = false }: { s: SecretNook; big?: boolean }) {
  if (s.photos[0]) return <img className={'art photo' + (big ? ' big' : '')} src={s.photos[0]} alt={`Foto di ${s.name}`} loading="lazy" />;
  return (
    <div className={'art secret-art' + (big ? ' big' : '')} aria-hidden="true">
      <Icon name={secretCategoryOf(s.category).icon} size={big ? 64 : 34} stroke={1.8} />
    </div>
  );
}

export function OpenBadge({ place }: { place: Place }) {
  const st = openStatus(place.schedule);
  if (!st.known) return <span className="hours unknown"><Icon name="clock" size={15} />Orari non disponibili</span>;
  return (
    <span className={'hours ' + (st.open ? 'open' : 'closed')}>
      <i className="dot" />{st.label}{st.sub && <small> {st.sub}</small>}
    </span>
  );
}

export function PlaceCard({ place, distanceKm, vote, fav, onToggleFav, onOpen, onMap }: {
  place: Place; distanceKm: number | null; vote: QuietLevel | null; fav: boolean;
  onToggleFav: () => void; onOpen: () => void; onMap?: () => void;
}) {
  const c = categoryOf(place.category);
  return (
    <article className="card">
      <a className="card-link" href={`/luogo/${place.id}`} onClick={(e) => { e.preventDefault(); onOpen(); }} aria-label={`Apri ${place.name}`} />
      <div className="card-media">
        <PlaceArt category={place.category} />
        <span className="cat-tag" style={{ color: c.color }}>{c.short}</span>
      </div>
      <div className="card-body">
        <div className="card-top">
          <h3 className="card-title">{place.name}</h3>
          <HeartButton on={fav} onToggle={onToggleFav} label={place.name} />
        </div>
        <div className="card-meta">
          {distanceKm !== null && <span className="dist"><Icon name="pin" size={15} />{formatDistance(distanceKm)} da te</span>}
          <QuietMeter level={vote} />
        </div>
        <div className="card-foot">
          <OpenBadge place={place} />
          {onMap && (
            <button type="button" className="mini-btn" onClick={(e) => { e.stopPropagation(); onMap(); }} aria-label={`Mostra ${place.name} sulla mappa`}>
              <Icon name="map" size={16} />Mappa
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function secretStatus(s: SecretNook) {
  if (s.schedule.mode === 'always') return { known: true, open: true, label: 'Sempre accessibile', sub: '' };
  if (s.schedule.mode === 'unknown') return { known: false, open: false, label: 'Orari non disponibili', sub: '' };
  return openStatus(simpleSchedule(s.schedule.days, s.schedule.from, s.schedule.to));
}

export function shortZone(s: SecretNook) {
  if (!s.address) return null;
  const parts = s.address.split(',').map((x) => x.trim()).filter(Boolean);
  return parts.length > 1 ? parts.slice(-2).join(', ') : parts[0];
}

export function SecretCard({ s, distanceKm, fav, onToggleFav, onOpen, onMap }: {
  s: SecretNook; distanceKm: number | null; fav: boolean; onToggleFav: () => void; onOpen: () => void; onMap?: () => void;
}) {
  const cat = secretCategoryOf(s.category);
  const st = secretStatus(s);
  const zone = shortZone(s);
  return (
    <article className="card secret">
      <a className="card-link" href={`/secret/${s.id}`} onClick={(e) => { e.preventDefault(); onOpen(); }} aria-label={`Apri ${s.name}`} />
      <div className="card-media">
        <SecretArt s={s} />
        <span className="secret-badge"><Icon name="sparkle" size={12} stroke={2.4} />SECRET</span>
      </div>
      <div className="card-body">
        <div className="card-top">
          <h3 className="card-title">{s.name}</h3>
          <HeartButton on={fav} onToggle={onToggleFav} label={s.name} dark />
        </div>
        <div className="card-meta">
          <span className="scat"><Icon name={cat.icon} size={15} />{cat.label}</span>
          {zone && <span className="zone">{zone}</span>}
        </div>
        {s.description && <p className="card-desc">{s.description}</p>}
        <div className="card-meta">
          {distanceKm !== null && <span className="dist"><Icon name="pin" size={15} />{formatDistance(distanceKm)} da te</span>}
          <QuietMeter level={s.quiet} dark />
        </div>
        <div className="card-foot">
          <span className={'hours ' + (st.known ? (st.open ? 'open' : 'closed') : 'unknown')}>
            {st.known ? <i className="dot" /> : <Icon name="clock" size={15} />}{st.label}
          </span>
          <span className="author">@{s.author || 'tu'}</span>
          {onMap && (
            <button type="button" className="mini-btn dark" onClick={(e) => { e.stopPropagation(); onMap(); }} aria-label={`Mostra ${s.name} sulla mappa`}>
              <Icon name="map" size={16} />Mappa
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function SkeletonCards({ n = 4 }: { n?: number }) {
  return (
    <div className="list" aria-busy="true" aria-label="Caricamento dei luoghi">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="card skeleton"><div className="card-media"><div className="art" /></div><div className="card-body"><i /><i /><i /></div></div>
      ))}
    </div>
  );
}
