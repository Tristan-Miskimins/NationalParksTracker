import { FOREST_BY_ID, isForestId } from './forests';
import { PARK_BY_ID, type Place } from './parks';

/** Look up a park or a forest by id. */
export const placeById = (id: string): Place | undefined => (isForestId(id) ? FOREST_BY_ID[id] : PARK_BY_ID[id]);

/** Base route for a place's page. */
export const placePath = (id: string) => `/${isForestId(id) ? 'forest' : 'park'}/${id}`;
