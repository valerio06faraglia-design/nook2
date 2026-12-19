import { Icon, Logo } from './ui';
import type { IconName } from '../data/categories';
import { navigate, useRoute } from '../state/router';
import { useApp } from '../state/AppState';

const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Esplora', icon: 'compass' },
  { path: '/secret', label: 'Secret Nook', icon: 'sparkle' },
  { path: '/preferiti', label: 'Preferiti', icon: 'heart' },
  { path: '/profilo', label: 'Profilo', icon: 'user' },
];

export function activeTab(path: string): string {
  if (path.startsWith('/secret')) return '/secret';
  if (path.startsWith('/preferiti')) return '/preferiti';
  if (path.startsWith('/profilo')) return '/profilo';
  return '/';
}

/** Barra in basso su smartphone, colonna laterale su computer (stesso componente, CSS diverso). */
export function Nav() {
  const { path } = useRoute();
  const { favs } = useApp();
  const cur = activeTab(path);
  return (
    <nav className="nav" aria-label="Sezioni principali">
      <div className="nav-logo"><Logo size={34} /></div>
      {TABS.map((t) => (
        <a key={t.path} href={t.path} className={'nav-item' + (cur === t.path ? ' on' : '')} aria-current={cur === t.path ? 'page' : undefined}
          onClick={(e) => { e.preventDefault(); if (path !== t.path) navigate(t.path); }}>
          <span className="nav-ico">
            <Icon name={t.icon} size={23} fill={cur === t.path && t.icon !== 'compass' && t.icon !== 'user' ? 'currentColor' : undefined} />
            {t.path === '/preferiti' && favs.length > 0 && <em className="nav-badge">{favs.length > 99 ? '99+' : favs.length}</em>}
          </span>
          <span className="nav-label">{t.label}</span>
        </a>
      ))}
      <a className="nav-item nav-map" href="/mappa" onClick={(e) => { e.preventDefault(); navigate('/mappa'); }}>
        <span className="nav-ico"><Icon name="map" size={23} /></span>
        <span className="nav-label">Mappa</span>
      </a>
    </nav>
  );
}
