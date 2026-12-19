import { useState } from 'react';
import { useApp } from '../state/AppState';
import { searchPlace, type GeoResult } from '../data/geocode';
import { Icon } from './ui';

/** GPS oppure città scritta a mano: usato nella prima apertura e nel pannello "Posizione". */
export function LocationPicker({ onDone }: { onDone?: () => void }) {
  const { location, requestGps, setManualLocation } = useApp();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<GeoResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setBusy(true); setErr(null);
    try {
      const r = await searchPlace(q.trim());
      setRes(r);
      if (!r.length) setErr('Nessun risultato. Prova con il nome di una città o di un quartiere.');
    } catch {
      setErr('Ricerca non riuscita. Controlla la connessione e riprova.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="locpick">
      <button type="button" className="btn primary wide" onClick={() => { requestGps(); onDone?.(); }} disabled={location.status === 'locating'}>
        <Icon name="target" size={20} />{location.status === 'locating' ? 'Sto cercando la tua posizione…' : 'Usa la mia posizione (GPS)'}
      </button>
      {location.error && <p className="note warn" role="alert">{location.error}</p>}
      <div className="or"><span>oppure</span></div>
      <form className="searchbox" onSubmit={search} role="search">
        <Icon name="search" size={20} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Scrivi una città o un quartiere" aria-label="Città o quartiere" enterKeyHint="search" />
        <button type="submit" className="btn small" disabled={busy || q.trim().length < 2}>{busy ? '…' : 'Cerca'}</button>
      </form>
      {err && <p className="note">{err}</p>}
      {res && res.length > 0 && (
        <ul className="results">
          {res.map((r) => (
            <li key={r.label}>
              <button type="button" onClick={() => { setManualLocation(r.coords, r.short); onDone?.(); }}>
                <Icon name="pin" size={18} /><span><b>{r.short}</b><small>{r.label}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="fine">La posizione serve solo a trovare i luoghi vicini: non la salviamo e non la inviamo a nessuno, tranne ai servizi di OpenStreetMap che cercano i luoghi e il nome della zona.</p>
    </div>
  );
}
