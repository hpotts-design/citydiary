'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddSpotModal } from '../components/hud/AddSpotModal';
import type { RankedSpot } from '../components/hud/PairwiseComparison';
import { RankingPanel } from '../components/hud/RankingPanel';
import { SpotDetailDrawer } from '../components/hud/SpotDetailDrawer';
import { TopNav } from '../components/hud/TopNav';
import { useCityData, useSession } from '../hooks/useCityData';
import { EVERYONE, listFor, userList, type ViewKey } from '../lib/cityViews';

// WebGL only runs in the browser, so the scene is loaded client-side.
const CityScene = dynamic(() => import('../components/city/CityScene'), {
  ssr: false,
  loading: () => <p className="scene__loading">Building the city…</p>,
});

/** Drawer (400px) minus ranking panel (320px), halved: keeps a focused building centered in the open space. */
const FOCUS_OFFSET_PX = 40;

export default function Home() {
  const { data, error, live, reload } = useCityData();
  const { session, userId, ready } = useSession();

  const [view, setView] = useState<ViewKey>(EVERYONE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [accountMenuRequest, setAccountMenuRequest] = useState(0);
  const [wide, setWide] = useState(true);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 900px)');
    setWide(query.matches);
    const onChange = (e: MediaQueryListEvent) => setWide(e.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Show your own list when you sign in; go back to everyone when you sign out.
  const lastUser = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || userId === lastUser.current) return;
    lastUser.current = userId;
    setView(userId ?? EVERYONE);
  }, [ready, userId]);

  const entries = useMemo(() => (data ? listFor(data, view) : []), [data, view]);
  const cityEntries = useMemo(() => entries.map(({ place, rank }) => ({ place, rank })), [entries]);
  const myList = useMemo<RankedSpot[]>(
    () => (data && userId ? userList(data, userId).map((e) => ({ place: e.place, score: e.score! })) : []),
    [data, userId],
  );

  const me = data?.profiles.find((p) => p.id === userId) ?? null;
  const viewProfile = data?.profiles.find((p) => p.id === view);
  const viewLabel = view === EVERYONE ? "everyone's lists" : view === userId ? 'your list' : `${viewProfile?.display_name ?? 'their'}'s list`;
  const selectedEntry = entries.find((e) => e.place.id === selectedId) ?? null;

  // Clear the selection if the spot leaves the current view.
  useEffect(() => {
    if (data && selectedId && !entries.some((e) => e.place.id === selectedId)) setSelectedId(null);
  }, [data, entries, selectedId]);

  const announce = useCallback((message: string) => {
    setStatus(message);
    void reload();
  }, [reload]);

  const onSaved = useCallback(
    async (placeId: string, name: string) => {
      setAddOpen(false);
      if (userId) setView(userId);
      await reload();
      setSelectedId(placeId);
      setStatus(`${name} was added to your list.`);
    },
    [reload, userId],
  );

  useEffect(() => {
    if (!status) return;
    const t = window.setTimeout(() => setStatus(''), 5000);
    return () => window.clearTimeout(t);
  }, [status]);

  return (
    <main className="app">
      <div
        className="scene"
        role="img"
        aria-label={`3D city of ${viewLabel}: ${entries.length} spots. Use the rankings list to explore them.`}
      >
        {data && <CityScene entries={cityEntries} selectedId={selectedId} onSelect={setSelectedId} focusOffset={{ x: selectedId && wide ? FOCUS_OFFSET_PX : 0, y: 0 }} />}
        {!data && !error && <p className="scene__loading">Loading spots…</p>}
      </div>

      <TopNav
        userName={me?.display_name ?? null}
        userEmail={session?.user.email ?? null}
        sessionReady={ready}
        onRankSpot={() => setAddOpen(true)}
        accountMenuRequest={accountMenuRequest}
      />

      {error && (
        <div className="glass banner" role="alert">
          <p>Could not load spots: {error}</p>
          <button type="button" className="btn btn--secondary" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      )}

      {data && (
        <>
          <RankingPanel
            view={view}
            onViewChange={(v) => {
              setView(v);
              setSelectedId(null);
            }}
            profiles={data.profiles}
            userId={userId}
            entries={entries}
            selectedId={selectedId}
            onSelect={setSelectedId}
            live={live}
          />

          <SpotDetailDrawer
            entry={selectedEntry}
            viewLabel={viewLabel}
            data={data}
            userId={userId}
            myList={myList}
            onClose={() => setSelectedId(null)}
            onChanged={announce}
            onRequestSignIn={() => setAccountMenuRequest((n) => n + 1)}
          />

          {userId && (
            <AddSpotModal
              open={addOpen}
              onClose={() => setAddOpen(false)}
              userId={userId}
              myList={myList}
              places={data.places}
              onSaved={onSaved}
            />
          )}
        </>
      )}

      <div className={`glass toast${status ? ' toast--visible' : ''}`} role="status" aria-live="polite">
        {status}
      </div>
    </main>
  );
}
