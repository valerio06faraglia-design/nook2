import { useMemo } from 'react';
import type { LatLng, Place, QuietLevel } from '../lib/types';
import { distanceKm } from '../lib/geo';
import { openStatus } from '../lib/hours';

export type QuickFilter = 'open' | 'wifi' | 'outlets' | 'quiet' | 'outdoor';

export function useDist(user: LatLng | null) {
  return (c: LatLng) => (user ? distanceKm(user, c) : null);
}

export function filterPlaces(list: Place[], opts: {
  category: string; q: string; quick: Set<QuickFilter>; votes: Record<string, QuietLevel>; showClosed: boolean;
}) {
  const q = opts.q.trim().toLowerCase();
  return list.filter((p) => {
    if (opts.category !== 'all' && p.category !== opts.category) return false;
    if (q && !(p.name.toLowerCase().includes(q) || (p.address ?? '').toLowerCase().includes(q))) return false;
    const st = openStatus(p.schedule);
    if (opts.quick.has('open') && !(st.known && st.open)) return false;
    if (!opts.showClosed && st.known && !st.open) return false;
    if (opts.quick.has('wifi') && p.services.wifi !== true) return false;
    if (opts.quick.has('outlets') && p.services.outlets !== true) return false;
    if (opts.quick.has('outdoor') && p.services.outdoor !== true) return false;
    if (opts.quick.has('quiet') && (opts.votes[p.id] ?? 0) < 3) return false;
    return true;
  });
}

export function useSorted(list: Place[], user: LatLng | null, sort: 'distance' | 'quiet', votes: Record<string, QuietLevel>) {
  return useMemo(() => {
    const withD = list.map((p) => ({ p, d: user ? distanceKm(user, p.coords) : null }));
    withD.sort((a, b) => {
      if (sort === 'quiet') {
        const v = (votes[b.p.id] ?? 0) - (votes[a.p.id] ?? 0);
        if (v) return v;
      }
      return (a.d ?? 0) - (b.d ?? 0);
    });
    return withD;
  }, [list, user, sort, votes]);
}
