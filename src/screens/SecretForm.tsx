import { useRef, useState } from 'react';
import { useApp } from '../state/AppState';
import { goBack, navigate } from '../state/router';
import { QUIET_LABELS, SECRET_CATEGORIES } from '../data/categories';
import { searchPlace, reverseLabel, type GeoResult } from '../data/geocode';
import { compressAll } from '../lib/photos';
import { DAY_SHORT } from '../lib/hours';
import type { LatLng, QuietLevel, ScheduleMode, SecretAccess, SecretCategory, SecretFeatures, SecretNook } from '../lib/types';
import { Empty, Icon, QuietMeter, TopBar } from '../components/ui';
import { LeafletMap } from '../components/LeafletMap';
import { FEATURES } from './SecretDetail';

const NO_FEATURES: SecretFeatures = { seats: false, tables: false, wifi: false, outlets: false, cover: false, accessible: false };

export function SecretForm({ editId }: { editId?: string }) {
  const app = useApp();
  const existing = editId ? app.secrets.find((s) => s.id === editId) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.photos ?? []);
  const [coords, setCoords] = useState<LatLng | null>(existing?.coords ?? null);
  const [address, setAddress] = useState(existing?.address ?? '');
  const [category, setCategory] = useState<SecretCategory>(existing?.category ?? 'lettura');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [access, setAccess] = useState<SecretAccess>(existing?.access ?? 'public');
  const [mode, setMode] = useState<ScheduleMode>(existing?.schedule.mode ?? 'unknown');
  const [days, setDays] = useState<boolean[]>(existing?.schedule.days ?? [true, true, true, true, true, true, true]);
  const [from, setFrom] = useState(existing?.schedule.from ?? '09:00');
  const [to, setTo] = useState(existing?.schedule.to ?? '19:00');
  const [limits, setLimits] = useState(existing?.limits ?? '');
  const [quiet, setQuiet] = useState<QuietLevel | null>(existing?.quiet ?? null);
  const [features, setFeatures] = useState<SecretFeatures>(existing?.features ?? NO_FEATURES);
  const [other, setOther] = useState(existing?.other ?? '');

  const [busyPhotos, setBusyPhotos] = useState(false);
  const [locBusy, setLocBusy] = useState(false);
  const [locErr, setLocErr] = useState<string | null>(null);
  const [results, setResults] = useState<GeoResult[] | null>(null);
  const [picker, setPicker] = useState(false);
  const [pickCenter, setPickCenter] = useState<LatLng | null>(null);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  if (editId && !existing) {
    return (
      <div className="screen"><TopBar onBack={() => goBack('/secret')} />
        {app.secretsReady && <Empty icon="sparkle" title="Secret Nook non trovato"><button type="button" className="btn primary" onClick={() => navigate('/secret')}>Vai a Secret Nook</button></Empty>}
      </div>
    );
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setBusyPhotos(true);
    const room = 6 - photos.length;
    const { ok, failed } = await compressAll(files, room);
    setPhotos((p) => [...p, ...ok].slice(0, 6));
    setBusyPhotos(false);
    if (failed) app.showToast(`${failed} foto non leggibili`);
    if (files.length > room) app.showToast('Massimo 6 foto');
  }

  async function fillAddress(c: LatLng) {
    if (address.trim()) return;
    const l = await reverseLabel(c);
    if (l) setAddress((a) => a || l);
  }

  function useGps() {
    if (!('geolocation' in navigator)) { setLocErr('Il browser non supporta la geolocalizzazione.'); return; }
    setLocBusy(true); setLocErr(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { const c = { lat: p.coords.latitude, lng: p.coords.longitude }; setCoords(c); setLocBusy(false); fillAddress(c); },
      () => { setLocBusy(false); setLocErr('Posizione non disponibile. Scegli il punto sulla mappa o cerca l’indirizzo.'); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function findAddress() {
    if (address.trim().length < 3) return;
    setLocBusy(true); setLocErr(null); setResults(null);
    try {
      const r = await searchPlace(address.trim());
      if (!r.length) setLocErr('Indirizzo non trovato. Prova a scriverlo diversamente o scegli il punto sulla mappa.');
      else if (r.length === 1) setCoords(r[0].coords);
      else setResults(r);
    } catch {
      setLocErr('Ricerca non riuscita. Controlla la connessione.');
    } finally {
      setLocBusy(false);
    }
  }

  const nameOk = name.trim().length >= 2;
  const canPublish = nameOk && !!coords && access !== 'private';

  async function publish() {
    setTried(true);
    if (!canPublish || saving) {
      document.querySelector('.field.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const s: SecretNook = {
      id: existing?.id ?? `sn-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(), category, photos, coords: coords!, address: address.trim(), description: description.trim(),
      access: access as 'public' | 'hours',
      schedule: { mode, days, from, to }, limits: limits.trim(), quiet, features, other: other.trim(),
      author: existing?.author ?? (app.profile.username || 'anonimo'),
      createdAt: existing?.createdAt ?? now, updatedAt: now,
    };
    const ok = await app.saveSecret(s);
    setSaving(false);
    if (!ok) { app.showToast('Spazio esaurito sul dispositivo: prova con meno foto'); return; }
    app.showToast(existing ? 'Secret Nook aggiornato' : 'Il tuo Secret Nook è stato aggiunto');
    navigate(`/secret/${s.id}`, { replace: true });
  }

  if (picker) {
    const start = pickCenter ?? coords ?? app.location.coords ?? { lat: 41.9028, lng: 12.4964 };
    return (
      <div className="screen mapscreen picker">
        <LeafletMap className="full" markers={[]} user={app.location.coords} center={start} zoom={17} onMoveEnd={setPickCenter} />
        <div className="crosshair" aria-hidden="true"><Icon name="pin" size={44} stroke={2} fill="#F97316" /></div>
        <div className="map-top"><button type="button" className="iconbtn float" onClick={() => setPicker(false)} aria-label="Annulla"><Icon name="close" /></button><p className="picker-hint">Sposta la mappa e metti il segnaposto sul punto esatto</p></div>
        <div className="map-card">
          <button type="button" className="btn primary wide" onClick={() => { const c = pickCenter ?? start; setCoords(c); setPicker(false); fillAddress(c); }}>
            <Icon name="pin" size={18} />Usa questo punto
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen form-screen">
      <TopBar title={existing ? 'Modifica Secret Nook' : 'Nuovo Secret Nook'} onBack={() => goBack('/secret')} />
      <div className="form">
        <p className="fine">Solo nome e posizione sono obbligatori: il resto puoi aggiungerlo quando vuoi.</p>

        <div className={'field' + (tried && !nameOk ? ' invalid' : '')}>
          <label htmlFor="sn-name"><span className="num">1</span>Nome del luogo *</label>
          <input id="sn-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Es. Il giardino nascosto di San Lorenzo" />
          {tried && !nameOk && <small className="err">Dai un nome al tuo angolo.</small>}
        </div>

        <div className="field">
          <label><span className="num">2</span>Fotografie</label>
          <div className="photos">
            {photos.map((p, i) => (
              <div key={i} className="ph">
                <img src={p} alt={`Foto ${i + 1}`} />
                {i === 0 ? <em>Copertina</em> : <button type="button" className="ph-cover" onClick={() => setPhotos((ps) => [ps[i], ...ps.filter((_, j) => j !== i)])}>Copertina</button>}
                <button type="button" className="ph-x" onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} aria-label={`Rimuovi foto ${i + 1}`}><Icon name="close" size={14} stroke={3} /></button>
              </div>
            ))}
            {photos.length < 6 && (
              <>
                <button type="button" className="ph add" onClick={() => gallery.current?.click()} disabled={busyPhotos}><Icon name="image" size={24} />{busyPhotos ? 'Carico…' : 'Galleria'}</button>
                <button type="button" className="ph add" onClick={() => camera.current?.click()} disabled={busyPhotos}><Icon name="camera" size={24} />Scatta</button>
              </>
            )}
          </div>
          <input ref={gallery} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
          <small className="hint">Fino a 6 foto. La prima è la copertina. Evita volti di persone e targhe.</small>
        </div>

        <div className={'field' + (tried && !coords ? ' invalid' : '')}>
          <label htmlFor="sn-addr"><span className="num">3</span>Posizione *</label>
          <div className="loc-btns">
            <button type="button" className="btn" onClick={useGps} disabled={locBusy}><Icon name="target" size={18} />Posizione attuale</button>
            <button type="button" className="btn" onClick={() => setPicker(true)}><Icon name="map" size={18} />Scegli sulla mappa</button>
          </div>
          <div className="searchbox">
            <Icon name="search" size={20} />
            <input id="sn-addr" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Indirizzo o zona (es. Via dei Volsci, Roma)" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); findAddress(); } }} />
            <button type="button" className="btn small" onClick={findAddress} disabled={locBusy || address.trim().length < 3}>Trova</button>
          </div>
          {results && (
            <ul className="results">
              {results.map((r) => (
                <li key={r.label}><button type="button" onClick={() => { setCoords(r.coords); setResults(null); }}><Icon name="pin" size={18} /><span><b>{r.short}</b><small>{r.label}</small></span></button></li>
              ))}
            </ul>
          )}
          {locErr && <small className="err">{locErr}</small>}
          {coords ? (
            <div className="loc-ok">
              <LeafletMap key={`${coords.lat},${coords.lng}`} className="mini" interactive={false} user={null} center={coords} zoom={16}
                markers={[{ id: 'x', coords, color: '#2B2622', tint: '#FDE047', icon: 'sparkle', title: name || 'Secret Nook', secret: true }]} />
              <small>Coordinate: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</small>
            </div>
          ) : tried && <small className="err">Indica dove si trova: GPS, mappa o indirizzo.</small>}
        </div>

        <div className="field">
          <label><span className="num">4</span>Categoria</label>
          <div className="opt-grid">
            {SECRET_CATEGORIES.map((c) => (
              <button key={c.id} type="button" className={'opt' + (category === c.id ? ' on' : '')} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
                <Icon name={c.icon} size={20} />{c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="sn-desc"><span className="num">5</span>Perché è speciale?</label>
          <textarea id="sn-desc" rows={4} maxLength={800} value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="Es. Un piccolo giardino poco frequentato, perfetto per leggere il pomeriggio. Ci sono alcune panchine e di solito regna il silenzio." />
        </div>

        <div className={'field' + (access === 'private' ? ' invalid' : '')}>
          <label><span className="num">6</span>Accesso e orari</label>
          <div className="radios" role="radiogroup" aria-label="Accesso">
            {([['public', 'Pubblico e liberamente accessibile'], ['hours', 'Accessibile solo in certi orari'], ['private', 'Privato o solo con autorizzazione']] as [SecretAccess, string][]).map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={access === v} className={'radio' + (access === v ? ' on' : '')} onClick={() => setAccess(v)}><i />{l}</button>
            ))}
          </div>
          {access === 'private' ? (
            <p className="note warn">I luoghi privati non si possono pubblicare: Secret Nook è solo per posti dove chiunque può entrare senza permesso. Grazie per il rispetto!</p>
          ) : (
            <>
              <div className="seg" role="radiogroup" aria-label="Orari">
                {([['always', 'Sempre'], ['hours', 'In certi orari'], ['unknown', 'Non disponibili']] as [ScheduleMode, string][]).map(([v, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={mode === v} className={mode === v ? 'on' : ''} onClick={() => setMode(v)}>{l}</button>
                ))}
              </div>
              {mode === 'hours' && (
                <div className="sched">
                  <div className="days">
                    {DAY_SHORT.map((d, i) => (
                      <button key={d} type="button" aria-pressed={days[i]} className={days[i] ? 'on' : ''} onClick={() => setDays((ds) => ds.map((v, j) => (j === i ? !v : v)))}>{d}</button>
                    ))}
                  </div>
                  <div className="times">
                    <label>Dalle <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
                    <label>Alle <input type="time" value={to} onChange={(e) => setTo(e.target.value)} /></label>
                  </div>
                </div>
              )}
              <input value={limits} onChange={(e) => setLimits(e.target.value)} maxLength={160} placeholder="Limitazioni (es. chiuso in agosto, solo consumando)" aria-label="Limitazioni di accesso" />
            </>
          )}
        </div>

        <div className="field">
          <label><span className="num">7</span>Silenziosità</label>
          <div className="vote-btns" role="radiogroup" aria-label="Silenziosità">
            {([1, 2, 3] as QuietLevel[]).map((l) => (
              <button key={l} type="button" role="radio" aria-checked={quiet === l} className={'vbtn' + (quiet === l ? ' on' : '')} onClick={() => setQuiet(quiet === l ? null : l)}>
                <QuietMeter level={l} label={false} />{QUIET_LABELS[l]}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label><span className="num">8</span>Altre informazioni</label>
          <div className="opt-grid">
            {FEATURES.map((f) => (
              <button key={f.k} type="button" className={'opt' + (features[f.k] ? ' on' : '')} aria-pressed={features[f.k]} onClick={() => setFeatures((x) => ({ ...x, [f.k]: !x[f.k] }))}>
                <Icon name={f.icon} size={20} />{f.label}
              </button>
            ))}
          </div>
          <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={200} placeholder="Altro (es. fontanella, ombra dopo le 16)" aria-label="Altre caratteristiche" />
        </div>

        <p className="fine rules">Pubblicando confermi che il luogo è accessibile al pubblico e che le foto non ritraggono persone riconoscibili.</p>
        <button type="button" className="btn primary wide big" onClick={publish} disabled={saving || access === 'private'}>
          <Icon name="sparkle" size={20} />{saving ? 'Salvo…' : existing ? 'Salva le modifiche' : 'Condividi il tuo Secret Nook'}
        </button>
      </div>
    </div>
  );
}
