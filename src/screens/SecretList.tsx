import { useMemo, useState } from 'react';
import { useApp } from '../state/AppState';
import { navigate } from '../state/router';
import { SECRET_CATEGORIES } from '../data/categories';
import { distanceKm } from '../lib/geo';
import { Chips, Icon, type ChipItem } from '../components/ui';
import { SecretCard } from '../components/cards';

export function SecretList() {
  const app = useApp();
  const { secrets, location } = app;
  const [cat, setCat] = useState('all');

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const s of secrets) m[s.category] = (m[s.category] ?? 0) + 1;
    return m;
  }, [secrets]);
  const chips: ChipItem<string>[] = [
    { id: 'all', label: 'Tutti', icon: 'all', count: secrets.length },
    ...SECRET_CATEGORIES.filter((c) => counts[c.id]).map((c) => ({ id: c.id, label: c.label, icon: c.icon, count: counts[c.id] })),
  ];
  const list = useMemo(() => {
    const l = secrets.filter((s) => cat === 'all' || s.category === cat).map((s) => ({ s, d: location.coords ? distanceKm(location.coords, s.coords) : null }));
    if (location.coords) l.sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
    return l;
  }, [secrets, cat, location.coords]);

  return (
    <div className="screen secret-screen">
      <header className="secret-hero">
        <svg className="secret-stars" viewBox="0 0 300 120" aria-hidden="true">
          {[[20, 20, 2], [70, 60, 1.4], [130, 18, 1.8], [190, 70, 1.2], [250, 28, 2.2], [280, 90, 1.4], [40, 100, 1.2], [160, 104, 1.6]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
        </svg>
        <p className="kicker"><Icon name="sparkle" size={14} stroke={2.4} />community</p>
        <h1 className="secret-title">SECRET NOOK</h1>
        <p className="secret-sub">I posti migliori non sono sempre quelli che conoscono tutti.</p>
        <button type="button" className="secret-cta" onClick={() => navigate('/secret/nuovo')}>
          <span><b>Conosci un angolo?</b><small>Condividi un posto nascosto dove leggere o studiare.</small></span>
          <span className="plus" aria-hidden="true"><Icon name="plus" size={30} stroke={2.8} /></span>
          <span className="sr-only">Aggiungi un Secret Nook</span>
        </button>
      </header>

      <div className="secret-content">
        <p className="note local">
          <Icon name="lock" size={16} />
          <span>Per ora i Secret Nook restano <b>solo su questo dispositivo</b>: non li vede nessun altro. Per condividerli con la community servirà un database online.</span>
        </p>
        {secrets.length > 0 && <Chips dark ariaLabel="Tipi di Secret Nook" items={chips} value={cat} onChange={setCat} />}
        {!app.secretsReady ? null : secrets.length === 0 ? (
          <div className="empty dark">
            <div className="empty-ico"><Icon name="sparkle" size={34} /></div>
            <h3>Nessun Secret Nook, per ora</h3>
            <p>Un cortile silenzioso, una panchina all’ombra, un bar dove nessuno ti disturba: aggiungi il primo angolo che conosci.</p>
            <button type="button" className="btn yellow" onClick={() => navigate('/secret/nuovo')}><Icon name="plus" size={18} />Aggiungi un angolo</button>
          </div>
        ) : (
          <div className="list">
            {list.map(({ s, d }) => (
              <SecretCard key={s.id} s={s} distanceKm={d} fav={app.isFav(s.id)} onToggleFav={() => app.toggleFavSecret(s.id)}
                onOpen={() => navigate(`/secret/${s.id}`)} onMap={() => navigate(`/mappa?focus=${s.id}`)} />
            ))}
          </div>
        )}
        <p className="source dark">Condividi solo luoghi pubblici o aperti al pubblico. Niente case private, proprietà altrui o posti dove non si può entrare.</p>
      </div>
    </div>
  );
}
