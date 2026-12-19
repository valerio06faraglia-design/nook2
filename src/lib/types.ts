/**
 * Tipi dei dati di Nook. Ogni sorgente (oggi OpenStreetMap, domani altre)
 * viene convertita in questi tipi: le schermate non sanno da dove arrivano i dati.
 */
export type CategoryId = 'librerie' | 'aule' | 'biblioteche' | 'parchi' | 'caffe';

export interface LatLng { lat: number; lng: number; }

/** Intervallo di apertura in minuti dalla mezzanotte (fine > 1440 = dopo mezzanotte). */
export type Interval = readonly [start: number, end: number];
/** Sette giorni, da lunedì (0) a domenica (6). */
export type WeekSchedule = readonly (readonly Interval[])[];

export type QuietLevel = 1 | 2 | 3;

export interface Services {
  wifi: boolean | null;
  outlets: boolean | null;
  toilets: boolean | null;
  accessible: boolean | null;
  outdoor: boolean | null;
}

export interface Place {
  id: string;               // es. "osm-node-123456"
  name: string;
  category: CategoryId;
  address: string | null;
  coords: LatLng;
  /** Orari interpretati; null se OSM non li ha o sono in un formato che non leggiamo. */
  schedule: WeekSchedule | null;
  /** Testo originale degli orari (tag OSM opening_hours). */
  hoursText: string | null;
  services: Services;
  website: string | null;
  phone: string | null;
  description: string | null;
  source: 'osm';
}

export type SecretCategory = 'lettura' | 'verde' | 'studio' | 'caffe' | 'panorama' | 'altro';
export type SecretAccess = 'public' | 'hours' | 'private';
export type ScheduleMode = 'always' | 'hours' | 'unknown';

export interface SecretFeatures {
  seats: boolean; tables: boolean; wifi: boolean; outlets: boolean; cover: boolean; accessible: boolean;
}

export interface SecretNook {
  id: string;
  name: string;
  category: SecretCategory;
  /** Foto JPEG compresse (data URL); la prima è la copertina. */
  photos: string[];
  coords: LatLng;
  address: string;
  description: string;
  access: Exclude<SecretAccess, 'private'>;
  schedule: { mode: ScheduleMode; days: boolean[]; from: string; to: string };
  limits: string;
  quiet: QuietLevel | null;
  features: SecretFeatures;
  other: string;
  author: string;           // username al momento della pubblicazione
  createdAt: string;
  updatedAt: string;
}

export interface Profile { name: string; username: string; bio: string; }

export interface Settings {
  sort: 'distance' | 'quiet';
  showClosed: boolean;
  radiusKm: number;
}
