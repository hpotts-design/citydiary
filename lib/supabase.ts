import { createClient, type RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import type { Database, RankedPlace, Ranking } from '../types/crumbtrail';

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
 * Live ranking changes. Pass a userId to follow one person's list.
 * Returns a function that unsubscribes.
 */
export function subscribeToRankings(
  onChange: (payload: RealtimePostgresChangesPayload<Ranking>) => void,
  userId?: string,
): () => void {
  const channel = supabase
    .channel(`rankings:${userId ?? 'all'}:${Math.random().toString(36).slice(2)}`)
    .on<Ranking>(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'rankings', ...(userId ? { filter: `user_id=eq.${userId}` } : {}) },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

export interface NewSpot {
  name: string;
  cuisine: string | null;
  neighborhood: string | null;
  note: string | null;
}

/**
 * Add a place by name at the given grid cell and put it in the user's list
 * with the given score. If the ranking cannot be saved, the new place is
 * removed again so no orphan is left behind.
 */
export async function addSpot(
  userId: string,
  spot: NewSpot,
  cell: { grid_x: number; grid_z: number },
  score: number,
): Promise<{ placeId: string }> {
  const { data: place, error: placeError } = await supabase
    .from('places')
    .insert({
      created_by: userId,
      name: spot.name,
      cuisine: spot.cuisine,
      neighborhood: spot.neighborhood,
      grid_x: cell.grid_x,
      grid_z: cell.grid_z,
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
