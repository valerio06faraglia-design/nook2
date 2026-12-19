import { useState } from 'react';
import { useApp } from '../state/AppState';
import { goBack, navigate } from '../state/router';
import { secretCategoryOf } from '../data/categories';
import { daysText } from '../lib/hours';
import { directionsUrl, distanceKm, formatDistance, formatWalk } from '../lib/geo';
import { shareOrCopy } from '../lib/share';
import type { SecretFeatures } from '../lib/types';
import type { IconName } from '../data/categories';
import { Empty, HeartButton, Icon, QuietMeter, TopBar } from '../components/ui';
import { SecretArt, secretStatus } from '../components/cards';

export const FEATURES: { k: keyof SecretFeatures; label: string; icon: IconName }[] = [
  { k: 'seats', label: 'Panchine o sedute', icon: 'bench' },
  { k: 'tables', label: 'Tavoli', icon: 'table' },
  { k: 'wifi', label: 'Wi‑Fi', icon: 'wifi' },
  { k: 'outlets', label: 'Prese elettriche', icon: 'plug' },
  { k: 'cover', label: 'Riparo da sole o pioggia', icon: 'umbrella' },
  { k: 'accessible', label: 'Accessibile', icon: 'access' },
];

export function SecretDetail({ id }: { id: string }) {
  const app = useApp();
  const s = app.secrets.find((x) => x.id === id);
  const [photo, setPhoto] = useState(0);
  const [confirm, setConfirm] = useState(false);

  if (!s) {
    return (
      <div className="screen secret-screen"><TopBar dark onBack={() => goBack('/secret')} />
        {app.secretsReady && (
          <Empty icon="sparkle" title="Secret Nook non trovato" text="Forse è stato eliminato, oppure è stato salvato su un altro dispositivo.">
            <button type="button" className="btn primary" onClick={() => navigate('/secret')}>Vai a Secret Nook</button>
          </Empty>
        )}
      </div>
    );
  }

  const cat = secretCategoryOf(s.category);
  const d = app.location.coords ? distanceKm(app.location.coords, s.coords) : null;
  const st = secretStatus(s);
  const feats = FEATURES.filter((f) => s.features[f.k]);
  const created = new Date(s.createdAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

  async function share() {
    const r = await shareOrCopy({
      title: `${s!.name} — Secret Nook`,
      text: `${s!.name}${s!.description ? ': ' + s!.description.slice(0, 140) : ''}\nPosizione: https://www.google.com/maps/search/?api=1&query=${s!.coords.lat},${s!.coords.lng}`,
    });
    if (r === 'copied') app.showToast('Dettagli copiati negli appunti');
    if (r === 'failed') app.showToast('Condivisione non disponibile');
  }

  async function remove() {
    await app.deleteSecret(s!.id);
    app.showToast('Secret Nook eliminato');
    navigate('/secret', { replace: true });
  }

  return (
    <div className="screen detail secret-screen">
      <div className="detail-hero">
        {s.photos.length > 1 ? (
          <div className="gallery" onScroll={(e) => { const el = e.currentTarget; setPhoto(Math.round(el.scrollLeft / el.clientWidth)); }}>
            {s.photos.map((p, i) => <img key={i} src={p} alt={`Foto ${i + 1} di ${s.name}`} />)}
          </div>
        ) : <SecretArt s={s} big />}
        {s.photos.length > 1 && <div className="dots">{s.photos.map((_, i) => <i key={i} className={i === photo ? 'on' : ''} />)}</div>}
        <TopBar dark onBack={() => goBack('/secret')} right={
          <>
            <button type="button" className="iconbtn float" onClick={share} aria-label="Condividi"><Icon name="share" /></button>
            <HeartButton dark on={app.isFav(s.id)} onToggle={() => app.toggleFavSecret(s.id)} label={s.name} />
          </>
        } />
      </div>
      <div className="detail-body">
        <div className="tags">
          <span className="secret-badge inline"><Icon name="sparkle" size={12} stroke={2.4} />SECRET</span>
          <span className="scat"><Icon name={cat.icon} size={15} />{cat.label}</span>
        </div>
        <h1 className="detail-title">{s.name}</h1>
        {s.address && <p className="addr"><Icon name="pin" size={16} />{s.address}</p>}
        <p className="byline">Condiviso da <b>@{s.author || 'tu'}</b> il {created}</p>

        <div className="facts">
          {d !== null && <div className="fact"><b>{formatDistance(d)}</b><small>{formatWalk(d)}</small></div>}
          <div className="fact"><span className={'hours ' + (st.known ? (st.open ? 'open' : 'closed') : 'unknown')}>{st.known && <i className="dot" />}{st.label}</span></div>
        </div>

        <div className="actions">
          <button type="button" className="btn" onClick={() => navigate(`/mappa?focus=${s.id}`)}><Icon name="map" size={18} />Vedi sulla mappa</button>
          <a className="btn primary" href={directionsUrl(s.coords)} target="_blank" rel="noopener"><Icon name="send" size={18} />Indicazioni</a>
        </div>

        {s.description && <section className="block"><h2>Perché è speciale</h2><p className="prewrap">{s.description}</p></section>}

        <section className="block">
          <h2>Accesso e orari</h2>
          <ul className="kv">
            <li><span>Accesso</span><b>{s.access === 'public' ? 'Pubblico e liberamente accessibile' : 'Accessibile solo in certi orari'}</b></li>
            <li><span>Orari</span><b>{s.schedule.mode === 'always' ? 'Sempre accessibile' : s.schedule.mode === 'unknown' ? 'Non disponibili' : `${daysText(s.schedule.days)}, ${s.schedule.from}–${s.schedule.to}`}</b></li>
            {s.limits && <li><span>Limitazioni</span><b>{s.limits}</b></li>}
          </ul>
        </section>

        <section className="block">
          <h2>Silenziosità</h2>
          <QuietMeter level={s.quiet} />
        </section>

        {(feats.length > 0 || s.other) && (
          <section className="block">
            <h2>Cosa c’è</h2>
            {feats.length > 0 && <ul className="services">{feats.map((f) => <li key={f.k} className="yes"><Icon name={f.icon} size={18} />{f.label}</li>)}</ul>}
            {s.other && <p className="prewrap">{s.other}</p>}
          </section>
        )}

        <section className="block">
          <h2>È il tuo Secret Nook</h2>
          <p className="fine">Lo vedi solo tu, su questo dispositivo. Se qualcosa è cambiato, aggiornalo; se il posto non è più accessibile, eliminalo.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => navigate(`/secret/${s.id}/modifica`)}><Icon name="edit" size={18} />Modifica</button>
            {confirm
              ? <button type="button" className="btn danger" onClick={remove}><Icon name="trash" size={18} />Conferma eliminazione</button>
              : <button type="button" className="btn ghost-danger" onClick={() => setConfirm(true)}><Icon name="trash" size={18} />Elimina</button>}
          </div>
        </section>
      </div>
    </div>
  );
}
