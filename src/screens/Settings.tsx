import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState';
import { goBack, navigate } from '../state/router';
import { Icon, Row, Toggle, TopBar } from '../components/ui';
import { LocationPicker } from '../components/LocationPicker';
import { isIOS, isStandalone, useInstallPrompt } from '../lib/install';

export const APP_VERSION = '0.3.0';

export function Settings() {
  return (
    <div className="screen settings">
      <TopBar title="Impostazioni" onBack={() => goBack('/profilo')} />
      <div className="rows">
        <Row icon="user" title="Account" sub="Come vengono salvati i tuoi dati" onClick={() => navigate('/profilo/impostazioni/account')} />
        <Row icon="target" title="Posizione e GPS" sub="Permessi e città di ricerca" onClick={() => navigate('/profilo/impostazioni/posizione')} />
        <Row icon="eye" title="Visualizzazione" sub="Ordinamento, luoghi chiusi, raggio" onClick={() => navigate('/profilo/impostazioni/visualizzazione')} />
        <Row icon="shield" title="Privacy" sub="Cosa resta sul dispositivo e cosa no" onClick={() => navigate('/profilo/impostazioni/privacy')} />
        <Row icon="database" title="Gestione dei dati" sub="Esporta, importa, elimina" onClick={() => navigate('/profilo/impostazioni/dati')} />
        <Row icon="install" title="Installa l’app" sub="Icona nella schermata Home" onClick={() => navigate('/profilo/impostazioni/installa')} />
        <Row icon="info" title="Informazioni su Nook" sub={`Versione ${APP_VERSION}`} onClick={() => navigate('/profilo/impostazioni/info')} />
      </div>
      <p className="source">Le notifiche non sono ancora disponibili: le aggiungeremo quando Nook avrà un servizio online.</p>
    </div>
  );
}

export function SettingsSection({ section }: { section: string }) {
  const titles: Record<string, string> = {
    account: 'Account', posizione: 'Posizione e GPS', visualizzazione: 'Visualizzazione', privacy: 'Privacy',
    dati: 'Gestione dei dati', installa: 'Installa l’app', info: 'Informazioni su Nook',
  };
  const Body = { account: Account, posizione: Position, visualizzazione: Display, privacy: Privacy, dati: Data, installa: Install, info: Info }[section];
  return (
    <div className="screen settings">
      <TopBar title={titles[section] ?? 'Impostazioni'} onBack={() => goBack('/profilo/impostazioni')} />
      <div className="pad">{Body ? <Body /> : <p className="note">Sezione non trovata.</p>}</div>
    </div>
  );
}

function Account() {
  return (
    <div className="prose">
      <p>Nook per ora <b>non usa account</b>: non serve registrarsi e non chiediamo email o password.</p>
      <p>Profilo, preferiti, voti e Secret Nook sono salvati <b>in questo browser, su questo dispositivo</b>, e restano anche dopo averlo chiuso.</p>
      <p>Per spostarli su un altro telefono o computer usa <b>Gestione dei dati → Esporta</b> e poi <b>Importa</b> sull’altro dispositivo.</p>
      <p className="note">Attenzione: se cancelli i dati di navigazione del browser, anche i dati di Nook vengono cancellati. Esporta ogni tanto una copia.</p>
      <button type="button" className="btn" onClick={() => navigate('/profilo/impostazioni/dati')}><Icon name="database" size={18} />Gestione dei dati</button>
    </div>
  );
}

function Position() {
  const { location, clearLocation } = useApp();
  const [perm, setPerm] = useState<string>('sconosciuto');
  useEffect(() => {
    navigator.permissions?.query({ name: 'geolocation' as PermissionName }).then((p) => {
      setPerm(p.state);
      p.onchange = () => setPerm(p.state);
    }).catch(() => {});
  }, []);
  const permText: Record<string, string> = { granted: 'Consentito', denied: 'Negato', prompt: 'Da chiedere', sconosciuto: 'Non rilevabile su questo browser' };
  return (
    <div className="prose">
      <ul className="kv">
        <li><span>Permesso GPS</span><b>{permText[perm] ?? perm}</b></li>
        <li><span>Ricerca attuale</span><b>{location.source === 'gps' ? `GPS${location.label ? ' · ' + location.label : ''}` : location.source === 'manual' ? `Città scelta: ${location.label}` : 'Nessuna'}</b></li>
      </ul>
      {perm === 'denied' && <p className="note warn">Hai negato il GPS. Per riattivarlo: tocca l’icona a sinistra dell’indirizzo del sito (o “aA” su Safari) → Posizione → Consenti, poi ricarica la pagina.</p>}
      <LocationPicker />
      {location.source && <button type="button" className="btn ghost-danger" onClick={clearLocation}>Dimentica la posizione</button>}
      <p className="fine">Nook usa la posizione solo mentre la stai usando, mai in background. La posizione GPS non viene salvata; la città scelta a mano sì, per ritrovarla la prossima volta.</p>
    </div>
  );
}

function Display() {
  const { settings, updateSettings } = useApp();
  return (
    <div className="prose">
      <div className="setting">
        <span><b>Ordina i luoghi per</b></span>
        <div className="seg">
          <button type="button" className={settings.sort === 'distance' ? 'on' : ''} onClick={() => updateSettings({ sort: 'distance' })}>Distanza</button>
          <button type="button" className={settings.sort === 'quiet' ? 'on' : ''} onClick={() => updateSettings({ sort: 'quiet' })}>Silenzio (tuoi voti)</button>
        </div>
      </div>
      <div className="setting">
        <span><b>Raggio di ricerca</b><small>Più è grande, più lento è il caricamento.</small></span>
        <div className="seg">
          {[1.5, 3, 5].map((r) => <button key={r} type="button" className={settings.radiusKm === r ? 'on' : ''} onClick={() => updateSettings({ radiusKm: r })}>{String(r).replace('.', ',')} km</button>)}
        </div>
      </div>
      <div className="setting row-set">
        <span><b>Mostra i luoghi chiusi</b><small>Quelli con orari noti che ora sono chiusi.</small></span>
        <Toggle on={settings.showClosed} onChange={(v) => updateSettings({ showClosed: v })} label="Mostra i luoghi chiusi" />
      </div>
    </div>
  );
}

function Privacy() {
  return (
    <div className="prose">
      <h3>Cosa resta sul tuo dispositivo</h3>
      <p>Profilo, foto del profilo, preferiti, voti di silenzio, Secret Nook con le loro foto, impostazioni e l’eventuale città scelta. Non arrivano a nessun server di Nook: Nook non ne ha uno.</p>
      <h3>Cosa esce dal dispositivo</h3>
      <ul>
        <li><b>OpenStreetMap (Overpass)</b>: la zona intorno a te, per trovare i luoghi vicini.</li>
        <li><b>OpenStreetMap (Nominatim)</b>: le città o gli indirizzi che cerchi, e la posizione per mostrarti il nome della zona.</li>
        <li><b>Mappe OpenStreetMap</b>: le porzioni di mappa che guardi.</li>
        <li><b>Netlify</b>, che ospita il sito, riceve le normali richieste di qualsiasi sito web.</li>
      </ul>
      <p>Se tocchi “Indicazioni” si apre Google Maps, con le sue regole sulla privacy.</p>
      <p>Nook non usa cookie di profilazione né statistiche di utilizzo.</p>
    </div>
  );
}

function Data() {
  const app = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [ask, setAsk] = useState<null | 'favs' | 'secrets' | 'all'>(null);

  function exportNow() {
    const blob = new Blob([JSON.stringify(app.exportData(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `nook-dati-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    app.showToast('File esportato');
  }
  async function importNow(f: File | undefined) {
    if (!f) return;
    try {
      const ok = await app.importData(JSON.parse(await f.text()));
      app.showToast(ok ? 'Dati importati' : 'Questo file non è un’esportazione di Nook');
    } catch {
      app.showToast('File non leggibile');
    }
  }
  async function run() {
    if (ask === 'favs') { app.clearFavs(); app.showToast('Preferiti svuotati'); }
    if (ask === 'secrets') { await app.deleteAllSecrets(); app.showToast('Secret Nook eliminati'); }
    if (ask === 'all') { await app.resetAll(); window.location.replace('/'); return; }
    setAsk(null);
  }
  const askText = { favs: `Svuotare ${app.favs.length} preferiti?`, secrets: `Eliminare ${app.secrets.length} Secret Nook e le loro foto?`, all: 'Cancellare tutti i dati di Nook su questo dispositivo?' };

  return (
    <div className="prose">
      <div className="rows">
        <Row icon="download" title="Esporta i miei dati" sub="Un file con profilo, preferiti, voti e Secret Nook" onClick={exportNow} />
        <Row icon="upload" title="Importa da un file" sub="Sostituisce i dati di questo dispositivo" onClick={() => file.current?.click()} />
        <Row icon="heart" title="Svuota i preferiti" sub={`${app.favs.length} salvati`} onClick={() => setAsk('favs')} danger />
        <Row icon="trash" title="Elimina i miei Secret Nook" sub={`${app.secrets.length} salvati`} onClick={() => setAsk('secrets')} danger />
        <Row icon="trash" title="Ripristina Nook" sub="Cancella tutto e ricomincia" onClick={() => setAsk('all')} danger />
      </div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { importNow(e.target.files?.[0]); e.target.value = ''; }} />
      {ask && (
        <div className="confirm" role="alertdialog" aria-label="Conferma">
          <p><b>{askText[ask]}</b><br />L’operazione non si può annullare.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setAsk(null)}>Annulla</button>
            <button type="button" className="btn danger" onClick={run}>Conferma</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Install() {
  const { canPrompt, prompt } = useInstallPrompt();
  const { showToast } = useApp();
  if (isStandalone()) return <div className="prose"><p className="note ok">Nook è già installata su questo dispositivo. 🎉</p></div>;
  return (
    <div className="prose">
      <p>Puoi aggiungere Nook alla schermata Home: avrà la sua icona e si aprirà a tutto schermo, come un’app. Non serve nessuno store.</p>
      {canPrompt && <button type="button" className="btn primary wide" onClick={async () => { if (await prompt()) showToast('Nook installata'); }}><Icon name="install" size={20} />Installa Nook</button>}
      {isIOS() ? (
        <>
          <h3>Su iPhone e iPad (Safari)</h3>
          <ol><li>Tocca il pulsante <b>Condividi</b> (il quadrato con la freccia in su).</li><li>Scorri e scegli <b>Aggiungi alla schermata Home</b>.</li><li>Tocca <b>Aggiungi</b>.</li></ol>
        </>
      ) : !canPrompt && (
        <>
          <h3>Su Android (Chrome)</h3>
          <ol><li>Tocca il menu <b>⋮</b> in alto a destra.</li><li>Scegli <b>Installa app</b> o <b>Aggiungi a schermata Home</b>.</li></ol>
          <h3>Su computer (Chrome o Edge)</h3>
          <p>Clicca l’icona di installazione a destra della barra degli indirizzi.</p>
        </>
      )}
      <p className="fine">Anche installata, Nook ha bisogno di Internet per cercare i luoghi e mostrare la mappa. Le notifiche non sono disponibili.</p>
    </div>
  );
}

function Info() {
  return (
    <div className="prose">
      <p><b>Nook</b> ti aiuta a trovare posti dove leggere, studiare e concentrarti. Versione {APP_VERSION}.</p>
      <h3>Da dove arrivano i dati</h3>
      <p>Luoghi, indirizzi e orari: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>, licenza ODbL. Sono dati reali inseriti da volontari: possono essere incompleti o non aggiornati. Se trovi un errore puoi correggerlo direttamente su OpenStreetMap.</p>
      <p>OpenStreetMap non fornisce valutazioni, recensioni né foto, quindi Nook non le mostra. La silenziosità è il voto che dai tu.</p>
      <h3>Servizi usati</h3>
      <p>Overpass API e Nominatim per la ricerca, tile.openstreetmap.org per le mappe, Leaflet per la mappa interattiva. Tutti gratuiti e senza chiavi.</p>
      <h3>Caratteri</h3>
      <p>Bagel Fat One, Bricolage Grotesque e Plus Jakarta Sans (SIL Open Font License).</p>
    </div>
  );
}
