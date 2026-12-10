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
