import { createClient } from '@supabase/supabase-js';
import type { Database, Memory, RankedPlace, Ranking } from '../types/citydiary';

// NEXT_PUBLIC_ values are inlined into the browser bundle by Next.js.
// Only the publishable (anon) key belongs here; RLS protects the data.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env and fill them in.',
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);

/** One user's places, best first. */
export async function fetchRankedPlaces(userId: string): Promise<RankedPlace[]> {
  const { data, error } = await supabase
    .from('rankings')
    .select('id, score, place:places(*)')
    .eq('user_id', userId)
    .order('score', { ascending: false });
  if (error) throw error;
  return data.flatMap((row) => (row.place ? [{ ...row.place, rankingId: row.id, score: row.score }] : []));
}

/** Save (or move) one place in the signed-in user's list. */
export async function saveRanking(userId: string, placeId: string, score: number): Promise<Ranking> {
  const { data, error } = await supabase
    .from('rankings')
    .upsert({ user_id: userId, place_id: placeId, score }, { onConflict: 'user_id,place_id' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** Write many scores at once, e.g. after rebalanceScores() spreads a crowded list out again. */
export async function saveScores(userId: string, scores: ReadonlyArray<{ placeId: string; score: number }>): Promise<void> {
  if (scores.length === 0) return;
  const { error } = await supabase
    .from('rankings')
    .upsert(
      scores.map(({ placeId, score }) => ({ user_id: userId, place_id: placeId, score })),
      { onConflict: 'user_id,place_id' },
    );
  if (error) throw error;
}

/**
 * Live changes on a table (Supabase Realtime postgres_changes). onReady fires
 * once the channel is subscribed. Returns a function that unsubscribes.
 */
export function subscribeToTable(
  table: 'rankings' | 'memories',
  onChange: () => void,
  onReady?: () => void,
): () => void {
  const channel = supabase
    .channel(`${table}:${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onReady?.();
    });
  return () => {
    void supabase.removeChannel(channel);
  };
}

export interface NewSpot {
  name: string;
  cuisine: string | null;
  neighborhood: string | null;
  note: string | null;
  /** From restaurant search; when given, the grid cell is computed from lat/lng. */
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  fsq_place_id?: string | null;
}

/**
 * Add a place by name at the given grid cell and put it in the user's list
 * with the given score. If the ranking cannot be saved, the new place is
 * removed again so no orphan is left behind.
 */
export async function addSpot(
  userId: string,
  spot: NewSpot,
  cell: { grid_x: number; grid_z: number } | null,
  score: number,
): Promise<{ placeId: string }> {
  const { data: place, error: placeError } = await supabase
    .from('places')
    .insert({
      created_by: userId,
      name: spot.name,
      cuisine: spot.cuisine,
      neighborhood: spot.neighborhood,
      address: spot.address ?? null,
      lat: spot.lat ?? null,
      lng: spot.lng ?? null,
      fsq_place_id: spot.fsq_place_id ?? null,
      ...(cell ?? {}),
    })
    .select('id')
    .single();
  if (placeError) throw placeError;

  const { error: rankingError } = await supabase
    .from('rankings')
    .insert({ user_id: userId, place_id: place.id, score, note: spot.note });
  if (rankingError) {
    await supabase.from('places').delete().eq('id', place.id);
    throw rankingError;
  }
  return { placeId: place.id };
}

export async function updateNote(userId: string, placeId: string, note: string | null): Promise<void> {
  const { error } = await supabase.from('rankings').update({ note }).eq('user_id', userId).eq('place_id', placeId);
  if (error) throw error;
}

/**
 * Take a spot out of the user's list. When `deletePlace` is true (the user
 * added it and nobody else has ranked it) the place itself is deleted too.
 */
export async function removeSpot(userId: string, placeId: string, deletePlace: boolean): Promise<void> {
  const { error } = await supabase.from('rankings').delete().eq('user_id', userId).eq('place_id', placeId);
  if (error) throw error;
  if (deletePlace) {
    const { error: placeError } = await supabase.from('places').delete().eq('id', placeId).eq('created_by', userId);
    if (placeError) throw placeError;
  }
}

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------

/** Demo accounts from supabase/seed.sql. The password is public on purpose. */
export const DEMO_USERS = [
  { name: 'Alex', email: 'alex@demo.crumbtrail.test' },
  { name: 'Sam', email: 'sam@demo.crumbtrail.test' },
] as const;
const DEMO_PASSWORD = 'crumbtrail-demo';

export async function signInAsDemo(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password: DEMO_PASSWORD });
  if (error) throw error;
}

/** Passwordless sign-in: emails a magic link that returns to this page. */
export async function sendMagicLink(email: string, displayName?: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: typeof window === 'undefined' ? undefined : window.location.origin,
      data: displayName ? { display_name: displayName } : undefined,
    },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Memories (notes and photos on any place)
// ---------------------------------------------------------------------------

export const MEMORY_BUCKET = 'memories';
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;

export function photoUrl(path: string): string {
  return supabase.storage.from(MEMORY_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Add a place that holds memories (not a ranked food spot). */
export async function addMemoryPlace(
  userId: string,
  spot: { name: string; neighborhood: string | null; address?: string | null; lat?: number | null; lng?: number | null; fsq_place_id?: string | null },
  cell: { grid_x: number; grid_z: number } | null,
): Promise<{ placeId: string }> {
  const { data, error } = await supabase
    .from('places')
    .insert({
      created_by: userId,
      kind: 'place',
      name: spot.name,
      neighborhood: spot.neighborhood,
      address: spot.address ?? null,
      lat: spot.lat ?? null,
      lng: spot.lng ?? null,
      fsq_place_id: spot.fsq_place_id ?? null,
      ...(cell ?? {}),
    })
    .select('id')
    .single();
  if (error) throw error;
  return { placeId: data.id };
}

/** Save a memory: a note, a photo, or both. The photo is uploaded first. */
export async function addMemory(userId: string, placeId: string, body: string | null, photo: File | null): Promise<Memory> {
  let photoPath: string | null = null;
  if (photo) {
    if (!(PHOTO_TYPES as readonly string[]).includes(photo.type)) throw new Error('Photos must be JPEG, PNG, WebP or GIF.');
    if (photo.size > MAX_PHOTO_BYTES) throw new Error('Photos must be 5 MB or smaller.');
    const ext = photo.type.split('/')[1].replace('jpeg', 'jpg');
    photoPath = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(MEMORY_BUCKET).upload(photoPath, photo, { contentType: photo.type });
    if (error) throw error;
  }
  const { data, error } = await supabase
    .from('memories')
    .insert({ user_id: userId, place_id: placeId, body, photo_path: photoPath })
    .select()
    .single();
  if (error) {
    if (photoPath) await supabase.storage.from(MEMORY_BUCKET).remove([photoPath]);
    throw error;
  }
  return data;
}

export async function deleteMemory(memory: Memory): Promise<void> {
  const { error } = await supabase.from('memories').delete().eq('id', memory.id);
  if (error) throw error;
  if (memory.photo_path) await supabase.storage.from(MEMORY_BUCKET).remove([memory.photo_path]);
}

// ---------------------------------------------------------------------------
// Taste match (Supabase Edge Function supabase/functions/taste-match)
// ---------------------------------------------------------------------------

export interface TasteMatchResult {
  percent: number | null;
  shared: number;
}

/**
 * Asks the taste-match Edge Function how alike two people's rankings are.
 * Returns null if the function can't be reached (not deployed yet, offline),
 * so the caller can fall back to computing it in the browser.
 */
export async function fetchTasteMatch(a: string, b: string): Promise<TasteMatchResult | null> {
  try {
    const { data, error } = await supabase.functions.invoke<TasteMatchResult>('taste-match', { body: { a, b } });
    if (error || !data) return null;
    return { percent: data.percent, shared: data.shared };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Place search (Supabase Edge Function supabase/functions/place-search)
// ---------------------------------------------------------------------------

export interface SearchResult {
  fsq_place_id: string;
  name: string;
  category: string | null;
  address: string | null;
  neighborhood: string | null;
  lat: number;
  lng: number;
}

/**
 * Real places from Foursquare, via the place-search Edge Function (which
 * holds the API key). Throws 'unavailable' if the function isn't deployed or
 * has no key yet, so the form can fall back to adding a place by name.
 */
export async function searchPlaces(query: string, kind: 'food' | 'place', signal?: AbortSignal): Promise<SearchResult[]> {
  const { data, error } = await supabase.functions.invoke<{ results: SearchResult[] }>('place-search', {
    body: { query, kind },
    signal,
  } as Parameters<typeof supabase.functions.invoke>[1]);
  if (error || !data) throw new Error('unavailable');
  return data.results;
}
