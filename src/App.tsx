import { useEffect } from 'react';
import { AppProvider, useApp } from './state/AppState';
import { match, useRoute } from './state/router';
import { Nav } from './components/Nav';
import { Explore } from './screens/Explore';
import { MapScreen } from './screens/MapScreen';
import { PlaceDetail } from './screens/PlaceDetail';
import { SecretList } from './screens/SecretList';
import { SecretDetail } from './screens/SecretDetail';
import { SecretForm } from './screens/SecretForm';
import { Favorites } from './screens/Favorites';
import { Profile, ProfileEdit } from './screens/Profile';
import { Settings, SettingsSection } from './screens/Settings';
import { Empty } from './components/ui';
import { navigate } from './state/router';

function Screen() {
  const { path } = useRoute();
  let m;
  if (path === '/') return <Explore />;
  if (path === '/mappa') return <MapScreen />;
  if ((m = match('/luogo/:id', path))) return <PlaceDetail key={m.id} id={m.id} />;
  if (path === '/secret') return <SecretList />;
  if (path === '/secret/nuovo') return <SecretForm key="new" />;
  if ((m = match('/secret/:id/modifica', path))) return <SecretForm key={m.id} editId={m.id} />;
  if ((m = match('/secret/:id', path))) return <SecretDetail key={m.id} id={m.id} />;
  if (path === '/preferiti') return <Favorites />;
  if (path === '/profilo') return <Profile />;
  if (path === '/profilo/modifica') return <ProfileEdit />;
  if (path === '/profilo/impostazioni') return <Settings />;
  if ((m = match('/profilo/impostazioni/:section', path))) return <SettingsSection key={m.section} section={m.section} />;
  return (
    <div className="screen">
      <Empty icon="compass" title="Pagina non trovata" text="Questo indirizzo non esiste in Nook.">
        <button type="button" className="btn primary" onClick={() => navigate('/')}>Torna a Esplora</button>
      </Empty>
    </div>
  );
}

const TITLES: [RegExp, string][] = [
  [/^\/mappa/, 'Mappa'], [/^\/luogo/, 'Luogo'], [/^\/secret\/nuovo/, 'Nuovo Secret Nook'], [/^\/secret/, 'Secret Nook'],
  [/^\/preferiti/, 'Preferiti'], [/^\/profilo\/impostazioni/, 'Impostazioni'], [/^\/profilo/, 'Profilo'],
];

function Shell() {
  const { path } = useRoute();
  const { toast } = useApp();
  const fullMap = path === '/mappa';
  useEffect(() => {
    const t = TITLES.find(([r]) => r.test(path));
    document.title = t ? `${t[1]} · Nook` : 'Nook — trova il tuo angolo di tranquillità';
  }, [path]);
  return (
    <div className={'app' + (fullMap ? ' fullmap' : '') + (path.startsWith('/secret') ? ' is-secret' : '')}>
      <Nav />
      <main className="main" key={path}>
        <Screen />
      </main>
      <div className="toast-zone" aria-live="polite">{toast && <div className="toast">{toast}</div>}</div>
    </div>
  );
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>;
}
