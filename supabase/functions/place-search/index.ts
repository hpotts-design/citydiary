// Supabase Edge Function: place-search
//
// Searches real places in New York with the Foursquare Places API, so the
// app's "Add" form can offer actual restaurants (or any place, for memories).
// The Foursquare key stays here, as the FOURSQUARE_API_KEY secret:
//   npx supabase secrets set FOURSQUARE_API_KEY=... --project-ref <ref>
//
// Request:  POST { "query": "joe's pizza", "kind": "food" | "place" }
// Response: { results: [{ fsq_place_id, name, category, address,
//                          neighborhood, lat, lng }] }   (at most 8)
//
// Only signed-in users can search (checked below with Supabase Auth), so the
// Foursquare quota can't be used up by anyone who finds the URL.

import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Searches around Union Square; results must fall inside the area the
// database accepts for places (places_lat/lng checks in 001/002).
const NYC_CENTER = '40.7359,-73.9911';
const BOUNDS = { minLat: 40.49, maxLat: 40.92, minLng: -74.26, maxLng: -73.7 };
// Foursquare "Dining and Drinking" top-level category.
const DINING = '63be6904847c3692a84b9bb5';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

interface FsqPlace {
  fsq_place_id: string;
  name: string;
  latitude?: number;
  longitude?: number;
  categories?: Array<{ name?: string }>;
  location?: { address?: string; formatted_address?: string; locality?: string; neighborhood?: string[] };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const token = req.headers.get('Authorization')?.replace(/^Bearers+/i, '') ?? '';
  const auth = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!, {
    auth: { persistSession: false },
  });
  const { data: user } = token ? await auth.auth.getUser(token) : { data: { user: null } };
  if (!user.user) return json({ error: 'Sign in to search places.' }, 401);

  const key = Deno.env.get('FOURSQUARE_API_KEY');
  if (!key) return json({ error: 'FOURSQUARE_API_KEY is not set.' }, 503);

  let query = '';
  let kind = 'food';
  try {
    ({ query = '', kind = 'food' } = await req.json());
  } catch {
    return json({ error: 'Send a JSON body like {"query": "joe\'s pizza"}.' }, 400);
  }
  query = String(query).trim().slice(0, 80);
  if (query.length < 2) return json({ results: [] });

  const params = new URLSearchParams({ query, ll: NYC_CENTER, radius: '30000', limit: '12', sort: 'RELEVANCE' });
  if (kind === 'food') params.set('fsq_category_ids', DINING);

  const res = await fetch(`https://places-api.foursquare.com/places/search?${params}`, {
    headers: { Authorization: `Bearer ${key}`, 'X-Places-Api-Version': '2025-06-17', Accept: 'application/json' },
  });
  if (!res.ok) return json({ error: `Foursquare returned ${res.status}.` }, 502);
  const body = (await res.json()) as { results?: FsqPlace[] };

  const results = (body.results ?? [])
    .filter(
      (p) =>
        typeof p.latitude === 'number' &&
        typeof p.longitude === 'number' &&
        p.latitude >= BOUNDS.minLat &&
        p.latitude <= BOUNDS.maxLat &&
        p.longitude >= BOUNDS.minLng &&
        p.longitude <= BOUNDS.maxLng,
    )
    .slice(0, 8)
    .map((p) => ({
      fsq_place_id: p.fsq_place_id,
      name: p.name,
      category: p.categories?.[0]?.name ?? null,
      address: p.location?.address ?? p.location?.formatted_address ?? null,
      neighborhood: p.location?.neighborhood?.[0] ?? p.location?.locality ?? null,
      lat: p.latitude!,
      lng: p.longitude!,
    }));

  return json({ results });
});
