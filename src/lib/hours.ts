import type { Interval, WeekSchedule } from './types';

/**
 * Interpreta il tag OpenStreetMap "opening_hours" nei casi più comuni:
 *   "Mo-Fr 09:00-19:30; Sa 09:00-13:00", "24/7", "Mo-Sa 08:00-12:30,15:00-19:00",
 *   "Tu-Su 10:00-20:00; Mo off", "09:00-18:00".
 * Se il testo contiene regole che non sappiamo leggere con certezza (mesi,
 * festività, settimane alterne…) restituisce null: l'app mostra allora il
 * testo originale invece di indovinare se il luogo è aperto.
 */
export const DAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const DAY_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const OSM_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const toMin = (s: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  if (h > 24 || mi > 59) return null;
  return h * 60 + mi;
};

function parseDays(spec: string): number[] | null {
  const out = new Set<number>();
  for (const part of spec.split(',')) {
    const p = part.trim();
    const range = /^([A-Z][a-z])-([A-Z][a-z])$/.exec(p);
    if (range) {
      const a = OSM_DAYS.indexOf(range[1]), b = OSM_DAYS.indexOf(range[2]);
      if (a < 0 || b < 0) return null;
      for (let i = a; ; i = (i + 1) % 7) { out.add(i); if (i === b) break; }
      continue;
    }
    const d = OSM_DAYS.indexOf(p);
    if (d < 0) return null;
    out.add(d);
  }
  return [...out];
}

function parseTimes(spec: string): Interval[] | null {
  const out: Interval[] = [];
  for (const part of spec.split(',')) {
    const m = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/.exec(part.trim());
    if (!m) return null;
    const a = toMin(m[1]), b0 = toMin(m[2]);
    if (a === null || b0 === null) return null;
    const b = b0 <= a ? b0 + 1440 : b0;
    out.push([a, b]);
  }
  return out;
}

export function parseOpeningHours(raw: string | null | undefined): WeekSchedule | null {
  if (!raw) return null;
  const text = raw.trim();
  if (text === '24/7') return Array.from({ length: 7 }, () => [[0, 1440] as Interval]);
  const week: Interval[][] = Array.from({ length: 7 }, () => []);
  let any = false;
  for (const ruleRaw of text.split(';')) {
    const rule = ruleRaw.trim();
    if (!rule) continue;
    // Festività: le ignoriamo (non cambiano gli orari normali della settimana).
    if (/^(PH|SH)\b/.test(rule)) continue;
    const m = /^((?:[A-Z][a-z](?:-[A-Z][a-z])?)(?:,(?:[A-Z][a-z](?:-[A-Z][a-z])?))*)?\s*(.*)$/.exec(rule);
    if (!m) return null;
    const days = m[1] ? parseDays(m[1]) : [0, 1, 2, 3, 4, 5, 6];
    if (!days) return null;
    const rest = m[2].trim();
    if (rest === 'off' || rest === 'closed') { days.forEach((d) => { week[d] = []; }); any = true; continue; }
    if (rest === '00:00-24:00' || rest === '24/7') { days.forEach((d) => { week[d] = [[0, 1440]]; }); any = true; continue; }
    const times = parseTimes(rest);
    if (!times) return null;
    days.forEach((d) => { week[d] = times.slice(); });
    any = true;
  }
  return any ? week : null;
}

const fmt = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
};

export function formatDay(intervals: readonly Interval[]): string {
  if (!intervals.length) return 'Chiuso';
  if (intervals.length === 1 && intervals[0][0] === 0 && intervals[0][1] >= 1440) return 'Aperto 24 ore';
  return intervals.map(([a, b]) => `${fmt(a)} – ${fmt(b)}`).join(', ');
}

export const todayIndex = (d = new Date()) => (d.getDay() + 6) % 7;

export interface OpenStatus {
  known: boolean;
  open: boolean;
  label: string;   // "Aperto fino alle 19:30" | "Chiuso" | "Orari non disponibili"
  sub: string;     // "· apre domani alle 9:00"
}

export function openStatus(schedule: WeekSchedule | null, now = new Date()): OpenStatus {
  if (!schedule) return { known: false, open: false, label: 'Orari non disponibili', sub: '' };
  const d = todayIndex(now);
  const m = now.getHours() * 60 + now.getMinutes();
  // Aperture di ieri che proseguono dopo la mezzanotte
  for (const [a, b] of schedule[(d + 6) % 7]) if (b > 1440 && m < b - 1440 && a < 1440) return { known: true, open: true, label: `Aperto fino alle ${fmt(b)}`, sub: '' };
  for (const [a, b] of schedule[d]) {
    if (m >= a && m < b) return { known: true, open: true, label: b >= 1440 && a === 0 ? 'Aperto 24 ore' : `Aperto fino alle ${fmt(b)}`, sub: '' };
  }
  const later = schedule[d].find(([a]) => a > m);
  if (later) return { known: true, open: false, label: 'Chiuso', sub: `· apre alle ${fmt(later[0])}` };
  for (let i = 1; i <= 7; i++) {
    const day = schedule[(d + i) % 7];
    if (day.length) {
      const when = i === 1 ? 'domani' : DAYS[(d + i) % 7].toLowerCase();
      return { known: true, open: false, label: 'Chiuso', sub: `· apre ${when} alle ${fmt(day[0][0])}` };
    }
  }
  return { known: true, open: false, label: 'Chiuso', sub: '' };
}

/** Orari semplici dei Secret Nook: giorni scelti + una fascia "dalle–alle". */
export function simpleSchedule(days: boolean[], from: string, to: string): WeekSchedule | null {
  const a = toMin(from), b0 = toMin(to);
  if (a === null || b0 === null) return null;
  const b = b0 <= a ? b0 + 1440 : b0;
  return days.map((on) => (on ? [[a, b] as Interval] : []));
}

export function daysText(days: boolean[]): string {
  const on = days.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  if (on.length === 7) return 'Tutti i giorni';
  if (!on.length) return 'Nessun giorno indicato';
  if (on.join() === '0,1,2,3,4') return 'Lun–Ven';
  if (on.join() === '0,1,2,3,4,5') return 'Lun–Sab';
  return on.map((i) => DAY_SHORT[i]).join(', ');
}
