import type { Category } from '../data/constants';

export type WouldReturn = 'yes' | 'season' | 'maybe' | 'no' | '';

export interface Visit {
  id: string;
  parkId: string;
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
  ratings: Record<string, number>; // category id -> 0.5..5 (absent = skipped)
  review: string;
  wouldReturn: WouldReturn;
  companions: string[];
  season: string;
  weather: string[];
  wildlife: string[];
  coverPhotoId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PhotoMeta {
  id: string;
  parkId: string;
  visitId: string;
  thumb: string; // small data URL
  caption?: string;
  createdAt: number;
}

export interface Settings {
  displayName?: string;
  customCategories: Category[];
  customWildlife: string[];
  passExpiry?: string; // YYYY-MM (pass valid through end of this month)
  npsApiKey?: string;
}

export interface Wishlist {
  years: Record<string, string[]>; // "2027" -> parkIds in priority order
}

export const DEFAULT_SETTINGS: Settings = { customCategories: [], customWildlife: [] };
export const DEFAULT_WISHLIST: Wishlist = { years: {} };

export type CollectionName = 'visits' | 'photos' | 'forestVisits' | 'forestPhotos';
export type DocName = 'settings' | 'wishlist';
