import type { Place, Profile, Ranking } from '../types/crumbtrail';

export interface CityData {
  profiles: Profile[];
  places: Place[];
  rankings: Ranking[];
}

/** One place in a ranked list. rank is 1-based; score is null for unranked places. */
export interface ListEntry {
  place: Place;
  rank: number;
  score: number | null;
}

/** 'everyone' or a profile id. */
export type ViewKey = string;
export const EVERYONE: ViewKey = 'everyone';

/** One user's list, best first. */
export function userList(data: CityData, userId: string): ListEntry[] {
  const byId = new Map(data.places.map((p) => [p.id, p]));
  return data.rankings
    .filter((r) => r.user_id === userId && byId.has(r.place_id))
    .sort((a, b) => b.score - a.score)
    .map((r, i) => ({ place: byId.get(r.place_id)!, rank: i + 1, score: r.score }));
}

/**
 * Everyone's lists combined. Each person's list gives a place
 * (length - index) / length points, so long and short lists count equally.
 * Places nobody has ranked go last, so they show up as food carts.
 */
export function everyoneList(data: CityData): ListEntry[] {
  const points = new Map<string, number>();
  for (const profile of data.profiles) {
    const list = userList(data, profile.id);
    list.forEach((entry, i) => {
      points.set(entry.place.id, (points.get(entry.place.id) ?? 0) + (list.length - i) / list.length);
    });
  }
  const ranked = data.places
    .filter((p) => points.has(p.id))
    .sort((a, b) => points.get(b.id)! - points.get(a.id)! || a.name.localeCompare(b.name));
  const unranked = data.places.filter((p) => !points.has(p.id)).sort((a, b) => a.name.localeCompare(b.name));
  return [...ranked, ...unranked].map((place, i) => ({ place, rank: i + 1, score: points.get(place.id) ?? null }));
}

export function listFor(data: CityData, view: ViewKey): ListEntry[] {
  return view === EVERYONE ? everyoneList(data) : userList(data, view);
}

/** Notes left on a place, with who wrote them. */
export function notesFor(data: CityData, placeId: string): Array<{ author: string; userId: string; note: string }> {
  const names = new Map(data.profiles.map((p) => [p.id, p.display_name]));
  return data.rankings
    .filter((r) => r.place_id === placeId && r.note && r.note.trim())
    .map((r) => ({ author: names.get(r.user_id) ?? 'Someone', userId: r.user_id, note: r.note!.trim() }));
}
