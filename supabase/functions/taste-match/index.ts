// Supabase Edge Function: taste-match
//
// How alike are two people's food rankings? Spearman rank correlation over
// the food spots both of them ranked (each list re-ranked within those shared
// spots), mapped from -1..1 to 0..100%. Fewer than 2 shared spots: percent is
// null. Also returns each person's rank (1 = best, in their full list) for
// every shared spot, which the app draws as Consensus Landmarks.
//
// Request:  POST { "a": "<profile uuid>", "b": "<profile uuid>" }  (or GET ?a=&b=)
// Response: { percent: number | null, shared: number,
//             consensus: [{ place_id, name, a_rank, b_rank }] }
//
// Rankings are public (RLS: public read), so this reads them with the
// project's public key and needs no sign-in; see verify_jwt in config.jsonc.

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  let a: string | null = null;
  let b: string | null = null;
  if (req.method === 'GET') {
    const url = new URL(req.url);
    a = url.searchParams.get('a');
    b = url.searchParams.get('b');
  } else if (req.method === 'POST') {
    try {
      ({ a = null, b = null } = await req.json());
    } catch {
      return json({ error: 'Send a JSON body like {"a": "<uuid>", "b": "<uuid>"}.' }, 400);
    }
  } else {
    return json({ error: 'Use GET or POST.' }, 405);
  }
  if (!a || !b || !UUID.test(a) || !UUID.test(b)) return json({ error: 'a and b must be profile ids (uuids).' }, 400);

  const key = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, key!, { auth: { persistSession: false } });

  const { data, error } = await supabase
    .from('rankings')
    .select('user_id, place_id, score, places!inner(name, kind)')
    .in('user_id', [a, b])
    .eq('places.kind', 'food');
  if (error) return json({ error: error.message }, 500);

  // Each person's list, best first (ties broken by place id, like the app).
  const listOf = (userId: string) =>
    data
      .filter((r) => r.user_id === userId)
      .sort((x, y) => y.score - x.score || x.place_id.localeCompare(y.place_id));
  const listA = listOf(a);
  const listB = listOf(b);
  const rankA = new Map(listA.map((r, i) => [r.place_id, i + 1]));
  const rankB = new Map(listB.map((r, i) => [r.place_id, i + 1]));

  const sharedA = listA.filter((r) => rankB.has(r.place_id)).map((r) => r.place_id);
  const sharedSet = new Set(sharedA);
  const sharedB = listB.filter((r) => sharedSet.has(r.place_id)).map((r) => r.place_id);
  const k = sharedA.length;

  let percent: number | null = null;
  if (k >= 2) {
    const posB = new Map(sharedB.map((id, i) => [id, i]));
    const sumD2 = sharedA.reduce((sum, id, i) => sum + (i - posB.get(id)!) ** 2, 0);
    const rho = 1 - (6 * sumD2) / (k * (k * k - 1));
    percent = Math.round(((rho + 1) / 2) * 100);
  }

  const names = new Map(data.map((r) => [r.place_id, (r.places as unknown as { name: string }).name]));
  const consensus = sharedA.map((id) => ({ place_id: id, name: names.get(id), a_rank: rankA.get(id), b_rank: rankB.get(id) }));

  return json({ percent, shared: k, consensus });
});
