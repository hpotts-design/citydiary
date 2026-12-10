import type { Memory, Place, Profile, Ranking } from '../types/citydiary';

export interface CityData {
  profiles: Profile[];
  places: Place[];
  rankings: Ranking[];
  memories: Memory[];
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
  const byId = new Map(data.places.filter((p) => p.kind === 'food').map((p) => [p.id, p]));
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
  const food = data.places.filter((p) => p.kind === 'food');
  const ranked = food
    .filter((p) => points.has(p.id))
    .sort((a, b) => points.get(b.id)! - points.get(a.id)! || a.name.localeCompare(b.name));
  const unranked = food.filter((p) => !points.has(p.id)).sort((a, b) => a.name.localeCompare(b.name));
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

// ---------------------------------------------------------------------------
// Memories and people
// ---------------------------------------------------------------------------

/** Memories on a place, newest first. */
export function memoriesFor(data: CityData, placeId: string): Memory[] {
  return data.memories
    .filter((m) => m.place_id === placeId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Places that only hold memories (kind 'place'), plus how many memories each has. */
export function memoryPlaces(data: CityData): Array<{ place: Place; count: number }> {
  return data.places
    .filter((p) => p.kind === 'place')
    .map((place) => ({ place, count: data.memories.filter((m) => m.place_id === place.id).length }));
}

/** Everyone who ranked a place or left a memory on it, for avatars. */
export function peopleFor(data: CityData, placeId: string): Array<{ id: string; name: string }> {
  const ids = new Set<string>();
  for (const r of data.rankings) if (r.place_id === placeId) ids.add(r.user_id);
  for (const m of data.memories) if (m.place_id === placeId) ids.add(m.user_id);
  const names = new Map(data.profiles.map((p) => [p.id, p.display_name]));
  return [...ids].map((id) => ({ id, name: names.get(id) ?? 'Someone' }));
}

// ---------------------------------------------------------------------------
// Compare mode
// ---------------------------------------------------------------------------

export interface TasteMatch {
  /** 0-100, or null when fewer than 2 shared spots. */
  percent: number | null;
  shared: number;
}

/**
 * Spearman rank correlation over the places both people ranked, mapped from
 * -1..1 to 0..100%. Each list is re-ranked within the shared places only.
 */
export function tasteMatch(data: CityData, a: string, b: string): TasteMatch {
  const listA = userList(data, a);
  const listB = userList(data, b);
  const inB = new Set(listB.map((e) => e.place.id));
  const sharedA = listA.filter((e) => inB.has(e.place.id)).map((e) => e.place.id);
  const sharedSet = new Set(sharedA);
  const sharedB = listB.filter((e) => sharedSet.has(e.place.id)).map((e) => e.place.id);
  const k = sharedA.length;
  if (k < 2) return { percent: null, shared: k };
  const rankB = new Map(sharedB.map((id, i) => [id, i]));
  const sumD2 = sharedA.reduce((sum, id, i) => sum + (i - rankB.get(id)!) ** 2, 0);
  const rho = 1 - (6 * sumD2) / (k * (k * k - 1));
  return { percent: Math.round(((rho + 1) / 2) * 100), shared: k };
}

export interface CompareEntry extends ListEntry {
  kind: 'consensus' | 'mine' | 'friend';
  baseRank: number | null;
  friendRank: number | null;
}

/**
 * Both lists merged for compare mode: consensus (both ranked it, at the base
 * person's rank), base only, and friend only (after the base list, in the
 * friend's order).
 */
export function compareList(data: CityData, base: string, friend: string): CompareEntry[] {
  const listA = userList(data, base);
  const listB = userList(data, friend);
  const rankB = new Map(listB.map((e) => [e.place.id, e.rank]));
  const inA = new Set(listA.map((e) => e.place.id));
  const mine: CompareEntry[] = listA.map((e) => ({
    ...e,
    kind: rankB.has(e.place.id) ? 'consensus' : 'mine',
    baseRank: e.rank,
    friendRank: rankB.get(e.place.id) ?? null,
  }));
  const friendOnly: CompareEntry[] = listB
    .filter((e) => !inA.has(e.place.id))
    .map((e, i) => ({ ...e, rank: listA.length + i + 1, kind: 'friend', baseRank: null, friendRank: e.rank }));
  return [...mine, ...friendOnly];
}
