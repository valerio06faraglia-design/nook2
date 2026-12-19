import { useMemo, useState } from 'react';
import { useApp } from '../state/AppState';
import { navigate } from '../state/router';
import { distanceKm } from '../lib/geo';
import type { CategoryId, Place, SecretNook } from '../lib/types';
import type { Fav } from '../state/AppState';

interface Item { fav: Fav; group: FavFilter; place?: Place; secret?: SecretNook; }
import { Chips, Empty, Icon, type ChipItem } from '../components/ui';
import { PlaceCard, SecretCard } from '../components/cards';

type FavFilter = 'all' | 'books' | 'study' | 'outdoor' | 'secret';
const GROUP: Record<CategoryId, FavFilter> = { librerie: 'books', biblioteche: 'books', aule: 'study', caffe: 'outdoor', parchi: 'outdoor' };

export function Favorites() {
  const app = useApp();
  const [f, setF] = useState<FavFilter>('all');
  const here = app.location.coords;

  // Un Secret Nook preferito ma eliminato non viene mostrato.
  const items = useMemo<Item[]>(() => app.favs.flatMap((fav): Item[] => {
    if (fav.kind === 'place') return [{ fav, group: GROUP[fav.place.category], place: fav.place }];
    const s = app.secrets.find((x) => x.id === fav.id);
    return s ? [{ fav, group: 'secret', secret: s }] : [];
  }), [app.favs, app.secrets]);

  const count = (g: FavFilter) => items.filter((i) => g === 'all' || i.group === g).length;
  const chips: ChipItem<FavFilter>[] = [
    { id: 'all', label: 'Tutti', icon: 'heart', count: count('all') },
    { id: 'books', label: 'Librerie e biblioteche', icon: 'librerie', count: count('books') },
    { id: 'study', label: 'Luoghi di studio', icon: 'aule', count: count('study') },
    { id: 'outdoor', label: 'Bar e parchi', icon: 'caffe', count: count('outdoor') },
    { id: 'secret', label: 'Secret Nook', icon: 'sparkle', count: count('secret') },
  ];
  const shown = items.filter((i) => f === 'all' || i.group === f);

  return (
    <div className="screen favs">
      <header className="page-head">
        <h1>I tuoi posti del cuore</h1>
        <p>Tutti i luoghi che hai scelto di tenere a portata di mano.</p>
      </header>
      {items.length === 0 ? (
        <Empty icon="heart" title="Non hai ancora trovato il tuo posto del cuore?" text="Esplora la città e lasciati sorprendere: tocca il cuore su un luogo per ritrovarlo qui.">
          <button type="button" className="btn primary" onClick={() => navigate('/')}><Icon name="compass" size={18} />Vai a Esplora</button>
        </Empty>
      ) : (
        <>
          <Chips ariaLabel="Filtra i preferiti" items={chips} value={f} onChange={setF} />
          {shown.length === 0 ? (
            <Empty icon="heart" title="Niente in questa categoria" text="Prova un altro filtro." />
          ) : (
            <div className="list">
              {shown.map(({ fav, place, secret }) => place ? (
                <PlaceCard key={fav.id} place={place} distanceKm={here ? distanceKm(here, place.coords) : null} vote={app.votes[place.id] ?? null}
                  fav onToggleFav={() => app.toggleFavPlace(place)} onOpen={() => { app.rememberPlace(place); navigate(`/luogo/${encodeURIComponent(place.id)}`); }}
                  onMap={() => { app.rememberPlace(place); navigate(`/mappa?focus=${encodeURIComponent(place.id)}`); }} />
              ) : (
                <SecretCard key={fav.id} s={secret!} distanceKm={here ? distanceKm(here, secret!.coords) : null} fav
                  onToggleFav={() => app.toggleFavSecret(secret!.id)} onOpen={() => navigate(`/secret/${secret!.id}`)} onMap={() => navigate(`/mappa?focus=${secret!.id}`)} />
              ))}
            </div>
          )}
          <p className="source">I preferiti sono salvati su questo dispositivo e restano anche chiudendo il browser.</p>
        </>
      )}
    </div>
  );
}
