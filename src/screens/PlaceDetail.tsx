import { useEffect, useState } from 'react';
import { useApp } from '../state/AppState';
import { goBack, navigate } from '../state/router';
import { categoryOf, QUIET_LABELS } from '../data/categories';
import { fetchPlaceById } from '../data/osm';
import { DAYS, formatDay, todayIndex } from '../lib/hours';
import { directionsUrl, distanceKm, formatDistance, formatWalk } from '../lib/geo';
import { shareOrCopy } from '../lib/share';
import type { Place, QuietLevel, Services } from '../lib/types';
import { Empty, HeartButton, Icon, QuietMeter, TopBar } from '../components/ui';
import { OpenBadge, PlaceArt } from '../components/cards';
import type { IconName } from '../data/categories';

const SERVICES: { k: keyof Services; label: string; icon: IconName }[] = [
  { k: 'wifi', label: 'Wi‑Fi', icon: 'wifi' },
  { k: 'outlets', label: 'Prese elettriche', icon: 'plug' },
  { k: 'toilets', label: 'Servizi igienici', icon: 'wc' },
  { k: 'accessible', label: 'Accessibile in sedia a rotelle', icon: 'access' },
  { k: 'outdoor', label: 'Posti all’aperto', icon: 'sun' },
];

export function PlaceDetail({ id }: { id: string }) {
  const app = useApp();
  const [place, setPlace] = useState<Place | undefined | null>(() => app.findPlace(id));
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (place) return;
    let live = true;
    fetchPlaceById(id).then((p) => { if (!live) return; if (p) app.rememberPlace(p); setPlace(p); }).catch(() => live && setErr(true));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (place === undefined && !err) {
    return <div className="screen"><TopBar onBack={() => goBack('/')} /><div className="pad"><p className="note">Carico il luogo…</p></div></div>;
  }
  if (!place) {
    return (
      <div className="screen"><TopBar onBack={() => goBack('/')} />
        <Empty icon="search" title="Luogo non trovato" text={err ? 'Non riesco a contattare OpenStreetMap. Riprova più tardi.' : 'Questo luogo non esiste più su OpenStreetMap.'}>
          <button type="button" className="btn primary" onClick={() => navigate('/')}>Torna a Esplora</button>
        </Empty>
      </div>
    );
  }

  const c = categoryOf(place.category);
  const d = app.location.coords ? distanceKm(app.location.coords, place.coords) : null;
  const myVote = app.votes[place.id] ?? null;
  const today = todayIndex();
  const known = SERVICES.filter((s) => place.services[s.k] !== null);
  const osmLink = `https://www.openstreetmap.org/${place.id.replace(/^osm-/, '').replace('-', '/')}`;

  async function share() {
    const r = await shareOrCopy({ title: place!.name, text: `${place!.name}${place!.address ? ' — ' + place!.address : ''}`, url: window.location.href });
    if (r === 'copied') app.showToast('Link copiato negli appunti');
    if (r === 'failed') app.showToast('Condivisione non disponibile');
  }

  return (
    <div className="screen detail">
      <div className="detail-hero">
        <PlaceArt category={place.category} big />
        <TopBar onBack={() => goBack('/')} right={
          <>
            <button type="button" className="iconbtn float" onClick={share} aria-label="Condividi"><Icon name="share" /></button>
            <HeartButton on={app.isFav(place.id)} onToggle={() => app.toggleFavPlace(place)} label={place.name} />
          </>
        } />
      </div>
      <div className="detail-body">
        <span className="cat-tag inline" style={{ color: c.color, background: c.tint }}>{c.short}</span>
        <h1 className="detail-title">{place.name}</h1>
        {place.address && <p className="addr"><Icon name="pin" size={16} />{place.address}</p>}
        <div className="facts">
          {d !== null && <div className="fact"><b>{formatDistance(d)}</b><small>{formatWalk(d)}</small></div>}
          <div className="fact"><OpenBadge place={place} /></div>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={() => navigate(`/mappa?focus=${encodeURIComponent(place.id)}`)}><Icon name="map" size={18} />Vedi sulla mappa</button>
          <a className="btn primary" href={directionsUrl(place.coords)} target="_blank" rel="noopener"><Icon name="send" size={18} />Indicazioni</a>
        </div>

        <section className="block">
          <h2>Silenziosità</h2>
          <div className="vote">
            <QuietMeter level={myVote} />
            <p className="fine">Non esistono dati affidabili sul rumore: questo è il <b>tuo</b> voto, salvato solo sul tuo dispositivo. Ti aiuta a ordinare e filtrare i luoghi.</p>
            <div className="vote-btns" role="radiogroup" aria-label="Il tuo voto di silenziosità">
              {([1, 2, 3] as QuietLevel[]).map((l) => (
                <button key={l} type="button" role="radio" aria-checked={myVote === l} className={'vbtn' + (myVote === l ? ' on' : '')}
                  onClick={() => app.vote(place.id, myVote === l ? null : l)}>
                  <QuietMeter level={l} label={false} />{QUIET_LABELS[l]}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="block">
          <h2>Orari</h2>
          {place.schedule ? (
            <ul className="week">
              {DAYS.map((day, i) => (
                <li key={day} className={i === today ? 'today' : ''}><span>{day}</span><span>{formatDay(place.schedule![i])}</span></li>
              ))}
            </ul>
          ) : (
            <p className="note">{place.hoursText ? <>Orari indicati su OpenStreetMap: <code>{place.hoursText}</code></> : 'Orari non disponibili. Ti consigliamo di verificarli prima di andare.'}</p>
          )}
        </section>

        {place.description && (
          <section className="block"><h2>Descrizione</h2><p>{place.description}</p></section>
        )}

        <section className="block">
          <h2>Servizi</h2>
          {known.length ? (
            <ul className="services">
              {known.map((s) => (
                <li key={s.k} className={place.services[s.k] ? 'yes' : 'no'}><Icon name={s.icon} size={18} />{s.label}<em>{place.services[s.k] ? 'Sì' : 'No'}</em></li>
              ))}
            </ul>
          ) : <p className="note">Nessuna informazione sui servizi.</p>}
        </section>

        {(place.website || place.phone) && (
          <section className="block contacts">
            <h2>Contatti</h2>
            {place.website && <a className="row" href={place.website} target="_blank" rel="noopener"><span className="row-ico"><Icon name="globe" size={20} /></span><span className="row-txt"><b>Sito web</b><small>{place.website.replace(/^https?:\/\//, '')}</small></span></a>}
            {place.phone && <a className="row" href={`tel:${place.phone.replace(/\s/g, '')}`}><span className="row-ico"><Icon name="phone" size={20} /></span><span className="row-txt"><b>Telefono</b><small>{place.phone}</small></span></a>}
          </section>
        )}

        <p className="source">Dati © OpenStreetMap contributors. Valutazioni, recensioni e foto non sono disponibili da questa fonte. <a href={osmLink} target="_blank" rel="noopener">Correggi su OpenStreetMap</a></p>
      </div>
    </div>
  );
}
