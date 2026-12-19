import type { CategoryId, QuietLevel, SecretCategory } from '../lib/types';

export const ICONS = {
  librerie: 'M3 5.5c3-1.2 6-1.2 9 1 3-2.2 6-2.2 9-1v13c-3-1.2-6-1.2-9 1-3-2.2-6-2.2-9-1z M12 6.5v13',
  aule: 'M2 9l10-5 10 5-10 5z M6 11v5c3.5 2.5 8.5 2.5 12 0v-5 M22 9v5',
  biblioteche: 'M3 9l9-5 9 5 M4 9h16 M6 9v9 M10 9v9 M14 9v9 M18 9v9 M3 20h18',
  parchi: 'M12 22v-7 M12 3a5 5 0 0 0-5 5 4 4 0 0 0-1 7.5h12A4 4 0 0 0 17 8a5 5 0 0 0-5-5z',
  caffe: 'M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M17 10h1.5a2.5 2.5 0 0 1 0 5H17 M8 3v3 M12 3v3',
  panorama: 'M2 19l6-9 4 5 3-4 7 8z M17 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  sparkle: 'M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  all: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
  wifi: 'M2.5 9a14 14 0 0 1 19 0 M5.5 12.5a9.5 9.5 0 0 1 13 0 M8.8 16a5 5 0 0 1 6.4 0 M12 19.5h.01',
  plug: 'M9 3v5 M15 3v5 M6 8h12v3a6 6 0 0 1-12 0z M12 17v4',
  table: 'M3 9h18 M6 9v10 M18 9v10 M3 9l2-4h14l2 4',
  bench: 'M3 10h18 M3 14h18 M5 10v9 M19 10v9 M6 6h12v4H6z',
  umbrella: 'M3 12a9 9 0 0 1 18 0z M12 12v6a2 2 0 0 0 4 0 M12 3v1',
  wc: 'M7 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M17 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M5 9h4v6H8v5H6v-5H5z M15 9h4l1.5 6h-2l-.5 5h-2l-.5-5h-2z M12 3v18',
  access: 'M12 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M5 8.5l7 1.5 7-1.5 M12 10v4l-3 7 M12 14l3 7',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  quiet: 'M3 14a9 9 0 0 1 18 0 M3 14v3a2 2 0 0 0 2 2h1v-6H3 M21 14v3a2 2 0 0 1-2 2h-1v-6h3',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M15.5 8.5l-2 5-5 2 2-5z',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z M12 7.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  heart: 'M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 20 9.5c0 6.1-8 11-8 11z',
  eye: 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z M9 12l2 2 4-4',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 11v6 M12 7.5h.01',
  database: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3z M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6 M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  map: 'M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z M9 4v13.5 M15 6.5V20',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M20 20l-4-4',
  close: 'M6 6l12 12 M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  target: 'M12 2v3 M12 19v3 M2 12h3 M19 12h3 M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  send: 'M3 11l18-8-8 18-2-8z',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7 M12 3v13 M7 8l5-5 5 5',
  edit: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4z M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  image: 'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15.5 8.5h.01',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-2.1 1.2L14.7 21h-4l-.3-2.4a7 7 0 0 1-2.1-1.2l-1.9.7-2-3.4 1.6-1.2a7 7 0 0 1 0-2.4L4.4 9.9l2-3.4 1.9.7a7 7 0 0 1 2.1-1.2L10.7 3h4l.3 2.4a7 7 0 0 1 2.1 1.2l1.9-.7 2 3.4-1.6 1.2a7 7 0 0 1 0 2.4z',
  download: 'M12 4v11 M7 10l5 5 5-5 M4 20h16',
  upload: 'M12 20V9 M7 14l5-5 5 5 M4 4h16',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  lock: 'M6 11V8a6 6 0 0 1 12 0v3 M5 11h14v10H5z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z',
  install: 'M7 3h10v18H7z M10 18h4 M12 7v6 M9.5 10.5L12 13l2.5-2.5',
} as const;
export type IconName = keyof typeof ICONS;

export interface Category { id: CategoryId; label: string; short: string; color: string; tint: string; }

export const CATEGORIES: Category[] = [
  { id: 'librerie', label: 'Librerie', short: 'Libreria', color: '#C2410C', tint: '#FFE4D1' },
  { id: 'aule', label: 'Aule studio', short: 'Aula studio', color: '#5B49BD', tint: '#ECE8FB' },
  { id: 'biblioteche', label: 'Biblioteche', short: 'Biblioteca', color: '#2A6390', tint: '#E0ECF6' },
  { id: 'parchi', label: 'Parchi e aree naturali', short: 'Parco', color: '#33713F', tint: '#E2F0E0' },
  { id: 'caffe', label: 'Bar e caffetterie', short: 'Caffetteria', color: '#7A4E33', tint: '#F3E7DC' },
];
export const categoryOf = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;

export const SECRET_CATEGORIES: { id: SecretCategory; label: string; icon: IconName }[] = [
  { id: 'lettura', label: 'Angolo di lettura', icon: 'librerie' },
  { id: 'verde', label: 'Spazio verde', icon: 'parchi' },
  { id: 'studio', label: 'Aula o spazio studio', icon: 'aule' },
  { id: 'caffe', label: 'Bar e caffetteria', icon: 'caffe' },
  { id: 'panorama', label: 'Luogo panoramico', icon: 'panorama' },
  { id: 'altro', label: 'Altro', icon: 'sparkle' },
];
export const secretCategoryOf = (id: SecretCategory) => SECRET_CATEGORIES.find((c) => c.id === id) ?? SECRET_CATEGORIES[5];

export const QUIET_LABELS: Record<0 | QuietLevel, string> = { 0: 'Non ancora votato', 1: 'Rumoroso', 2: 'Tranquillo', 3: 'Molto silenzioso' };
