'use client';

import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CityData } from '../lib/cityViews';
import { subscribeToTable, supabase } from '../lib/supabase';

/**
 * Loads profiles, places, rankings and memories, and reloads when a ranking
 * or memory changes anywhere (Supabase Realtime postgres_changes), so edits
 * from another tab or person animate in without a refresh. onRemoteChange
 * fires for each such event (e.g. to play a sound).
 */
export function useCityData(onRemoteChange?: () => void) {
  const [data, setData] = useState<CityData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    const [profiles, places, rankings, memories] = await Promise.all([
      supabase.from('profiles').select('*').order('display_name'),
      supabase.from('places').select('*').order('name'),
      supabase.from('rankings').select('*'),
      supabase.from('memories').select('*').order('created_at', { ascending: false }),
    ]);
    if (request !== latest.current) return; // a newer reload started
    const failed = profiles.error ?? places.error ?? rankings.error ?? memories.error;
    if (failed) {
      setError(failed.message);
      return;
    }
    setError(null);
    setData({
      profiles: profiles.data ?? [],
      places: places.data ?? [],
      rankings: rankings.data ?? [],
      memories: memories.data ?? [],
    });
  }, []);

  const remote = useRef(onRemoteChange);
  useEffect(() => {
    remote.current = onRemoteChange;
  }, [onRemoteChange]);

  useEffect(() => {
    void reload();
    const onChange = () => {
      remote.current?.();
      void reload();
    };
    const unsubscribers = [
      subscribeToTable('rankings', onChange, () => setLive(true)),
      subscribeToTable('memories', onChange),
    ];
    return () => unsubscribers.forEach((off) => off());
  }, [reload]);

  return { data, error, live, reload };
}

/** The signed-in Supabase session, or null. `ready` is false until the first check finishes. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  return { session, userId: session?.user.id ?? null, ready };
}
