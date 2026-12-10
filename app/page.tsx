'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PaddingOptions } from 'maplibre-gl';
import { AddPlaceDialog } from '../components/hud/AddPlaceDialog';
import { FriendCompareBar } from '../components/hud/FriendCompareBar';
import { ListSheet, type ListRow } from '../components/hud/ListSheet';
import { MapControls } from '../components/hud/MapControls';
import type { RankedSpot } from '../components/hud/PairwiseComparison';
import { SpotSheet, type CompareRanks } from '../components/hud/SpotSheet';
import { TabBar } from '../components/hud/TabBar';
import { TopBar } from '../components/hud/TopBar';
import { TIER_LABELS, tierForRank, type MapSpot } from '../components/map/spots';
import { useCityData, useSession } from '../hooks/useCityData';
import {
  EVERYONE,
  compareList,
  listFor,
  memoryPlaces,
  peopleFor,
  tasteMatch,
  userList,
  type ViewKey,
} from '../lib/cityViews';
import { sounds } from '../lib/sound';
import { fetchTasteMatch } from '../lib/supabase';
import type { Place } from '../types/citydiary';

// The map runs in the browser only (WebGL).
const CityMap = dynamic(() => import('../components/map/CityMap'), {
  ssr: false,
  loading: () => <p className="map-loading">Loading New York…</p>,
});

const WIDE = '(min-width: 900px)';

export default function Home() {
  // Realtime: someone else changed a ranking or memory. Skip the ping for our own saves.
  const lastLocalChange = useRef(0);
  const onRemote = useCallback(() => {
    if (Date.now() - lastLocalChange.current > 1500) sounds.ping();
  }, []);
  const { data, error, live, reload } = useCityData(onRemote);
  const { session, userId, ready } = useSession();

  const [wide, setWide] = useState(true);
  const [view, setView] = useState<ViewKey>(EVERYONE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);
  const [compareOn, setCompareOn] = useState(false);
  const [base, setBase] = useState<string | null>(null);
  const [friend, setFriend] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuReason, setMenuReason] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [homeSignal, setHomeSignal] = useState(0);
  const [northSignal, setNorthSignal] = useState(0);
  const [vh, setVh] = useState(800);
  const compassRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const query = window.matchMedia(WIDE);
    setWide(query.matches);
    setListOpen(query.matches);
    const onChange = (e: MediaQueryListEvent) => setWide(e.matches);
    const onResize = () => setVh(window.innerHeight);
    onResize();
    query.addEventListener('change', onChange);
    window.addEventListener('resize', onResize);
    return () => {
      query.removeEventListener('change', onChange);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Your own list when you sign in; everyone's when you sign out.
  const lastUser = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!ready || userId === lastUser.current) return;
    lastUser.current = userId;
    setView(userId ?? EVERYONE);
  }, [ready, userId]);

  // Compare defaults: you (or the first person) and someone else.
  useEffect(() => {
    if (!data || data.profiles.length < 2) return;
    const ids = data.profiles.map((p) => p.id);
    const b = base && ids.includes(base) ? base : userId && ids.includes(userId) ? userId : ids[0];
    const f = friend && ids.includes(friend) && friend !== b ? friend : ids.find((id) => id !== b)!;
    if (b !== base) setBase(b);
    if (f !== friend) setFriend(f);
  }, [data, userId, base, friend]);

  const nameOf = useCallback(
    (id: string) => (id === userId ? 'You' : data?.profiles.find((p) => p.id === id)?.display_name ?? 'Someone'),
    [data, userId],
  );

  // ---------------------------------------------------- what to show
  const view$ = useMemo(() => {
    const result = {
      rows: [] as ListRow[],
      spots: [] as MapSpot[],
      memoryRows: [] as Array<{ place: Place; count: number }>,
      title: '',
      emptyText: '',
    };
    if (!data) return result;
    const memCount = (id: string) => data.memories.filter((m) => m.place_id === id).length;

    if (compareOn && base && friend) {
      const entries = compareList(data, base, friend);
      const label = (b: number | null, f: number | null) =>
        [b !== null ? `${nameOf(base)}: #${b}` : null, f !== null ? `${nameOf(friend)}: #${f}` : null].filter(Boolean).join(' | ');
      const variant = (k: string): MapSpot['variant'] => (k === 'consensus' ? 'consensus' : k === 'friend' ? 'blueprint' : 'normal');
      result.rows = entries.map((e) => ({ place: e.place, rank: e.rank, detail: label(e.baseRank, e.friendRank), variant: variant(e.kind) }));
      result.spots = entries.map((e) => ({
        place: e.place,
        rank: e.kind === 'friend' ? e.friendRank : e.baseRank,
        variant: variant(e.kind),
        compareLabel: e.kind === 'consensus' ? label(e.baseRank, e.friendRank) : undefined,
        people: peopleFor(data, e.place.id),
        memoryCount: memCount(e.place.id),
      }));
      result.title = `${nameOf(base)} and ${nameOf(friend)}`;
      result.emptyText = 'Neither of them has ranked a restaurant yet.';
      return result;
    }

    const entries = listFor(data, view);
    const mems = memoryPlaces(data).filter(
      ({ place }) => view === EVERYONE || data.memories.some((m) => m.place_id === place.id && m.user_id === view),
    );
    result.rows = entries.map((e) => ({ place: e.place, rank: e.rank, detail: TIER_LABELS[tierForRank(e.rank)], variant: 'normal' }));
    result.spots = [
      ...entries.map((e) => ({
        place: e.place,
        rank: e.rank,
        variant: 'normal' as const,
        people: peopleFor(data, e.place.id),
        memoryCount: memCount(e.place.id),
      })),
      ...mems.map(({ place, count }) => ({ place, rank: null, variant: 'normal' as const, people: peopleFor(data, place.id), memoryCount: count })),
    ];
    result.memoryRows = mems;
    result.title = view === EVERYONE ? 'Everyone' : view === userId ? 'Your places' : `${nameOf(view)}’s places`;
    result.emptyText =
      view === userId ? 'You haven’t ranked a restaurant yet. Press Add to rank your first one.' : 'No restaurants ranked yet.';
    return result;
  }, [data, view, compareOn, base, friend, userId, nameOf]);
  const { rows, spots, memoryRows, title, emptyText } = view$;

  const myList = useMemo<RankedSpot[]>(
    () => (data && userId ? userList(data, userId).map((e) => ({ place: e.place, score: e.score! })) : []),
    [data, userId],
  );

  // Taste match from the taste-match Edge Function; computed here until it answers (or if it can't).
  const localMatch = useMemo(() => (data && base && friend ? tasteMatch(data, base, friend) : null), [data, base, friend]);
  const [remoteMatch, setRemoteMatch] = useState<{ key: string; percent: number | null; shared: number } | null>(null);
  useEffect(() => {
    if (!compareOn || !base || !friend || !data) return;
    let stale = false;
    void fetchTasteMatch(base, friend).then((r) => {
      if (!stale && r) setRemoteMatch({ key: `${base}:${friend}`, ...r });
    });
    return () => {
      stale = true;
    };
  }, [compareOn, base, friend, data]);
  const match = remoteMatch && remoteMatch.key === `${base}:${friend}` ? remoteMatch : localMatch;

  // The selection must be something on the map.
  const selectedSpot = spots.find((s) => s.place.id === selectedId) ?? null;
  useEffect(() => {
    if (data && selectedId && !selectedSpot) setSelectedId(null);
  }, [data, selectedId, selectedSpot]);

  const select = useCallback(
    (id: string | null) => {
      if (id) sounds.select();
      setSelectedId(id);
      if (id && !wide) setListOpen(false);
    },
    [wide],
  );

  const context = useMemo(() => {
    if (!selectedSpot || selectedSpot.rank === null || compareOn) return null;
    const list = view === EVERYONE ? 'everyone’s rankings' : view === userId ? 'your list' : `${nameOf(view)}’s list`;
    return `#${selectedSpot.rank} in ${list}`;
  }, [selectedSpot, compareOn, view, userId, nameOf]);

  const compareRanks = useMemo<CompareRanks | null>(() => {
    if (!compareOn || !selectedSpot || !data || !base || !friend) return null;
    const e = compareList(data, base, friend).find((x) => x.place.id === selectedSpot.place.id);
    if (!e) return null;
    return { base: { name: nameOf(base), rank: e.baseRank }, friend: { name: nameOf(friend), rank: e.friendRank } };
  }, [compareOn, selectedSpot, data, base, friend, nameOf]);

  // ---------------------------------------------------- actions
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const onChanged = useCallback(
    (message: string) => {
      lastLocalChange.current = Date.now();
      setToast(message);
      void reload();
    },
    [reload],
  );

  const onSaved = useCallback(
    async (placeId: string, message: string) => {
      lastLocalChange.current = Date.now();
      setAddOpen(false);
      if (userId && !compareOn) setView(userId);
      await reload();
      setSelectedId(placeId);
      if (!wide) setListOpen(false);
      setToast(message);
    },
    [compareOn, reload, userId, wide],
  );

  const requestSignIn = useCallback(() => {
    setMenuReason('Sign in to rank places and add memories.');
    setMenuOpen(true);
  }, []);

  const openAdd = useCallback(() => {
    setMenuOpen(false);
    setAddOpen(true);
  }, []);

  // Keyboard: Esc closes the details and shows all places; N adds a place.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (addOpen || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const typing = !!target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);
      if (e.key === 'Escape') {
        setSelectedId(null);
        if (!wide) setListOpen(false);
        setHomeSignal((n) => n + 1);
      } else if ((e.key === 'n' || e.key === 'N') && !typing) {
        e.preventDefault();
        sounds.click();
        openAdd();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addOpen, openAdd, wide]);

  // Room the panels take, so the map centers places in the open area.
  const hasSelection = selectedSpot !== null;
  const padding = useMemo<PaddingOptions>(
    () =>
      wide
        ? { top: 84, bottom: 96, left: listOpen ? 392 : 16, right: hasSelection ? 432 : 16 }
        : { top: 128, bottom: listOpen || hasSelection ? Math.round(vh * 0.55) : 104, left: 0, right: 0 },
    [wide, listOpen, hasSelection, vh],
  );

  return (
    <main className="app">
      <div className="map-area">
        <h2 className="sr-only">Map of New York</h2>
        <p className="sr-only">
          {spots.length} places on the map. The list and details panels show the same places for keyboard and screen reader use.
        </p>
        {data && (
          <CityMap
            spots={spots}
            selectedId={selectedId}
            onSelect={select}
            padding={padding}
            homeSignal={homeSignal}
            northSignal={northSignal}
            compassRef={compassRef}
          />
        )}
        {!data && !error && <p className="map-loading">Loading your city…</p>}
      </div>

      <TopBar
        profiles={data?.profiles ?? []}
        userId={userId}
        userName={data?.profiles.find((p) => p.id === userId)?.display_name ?? null}
        userEmail={session?.user.email ?? null}
        sessionReady={ready}
        view={view}
        onViewChange={(v) => {
          setView(v);
          setSelectedId(null);
        }}
        showChips={!compareOn}
        menuOpen={menuOpen}
        onMenuOpenChange={(open) => {
          setMenuOpen(open);
          if (!open) setMenuReason(null);
        }}
        menuReason={menuReason}
      />

      {error && (
        <div className="glass banner" role="alert" data-map-obstacle>
          <p>Could not load places: {error}</p>
          <button type="button" className="btn btn--secondary btn--small" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      )}

      {data && listOpen && (
        <ListSheet
          title={title}
          rows={rows}
          memoryPlaces={memoryRows}
          selectedId={selectedId}
          onSelect={select}
          onClose={() => setListOpen(false)}
          live={live}
          emptyText={emptyText}
          header={
            compareOn && base && friend ? (
              <FriendCompareBar
                profiles={data.profiles}
                userId={userId}
                base={base}
                friend={friend}
                onBaseChange={setBase}
                onFriendChange={setFriend}
                percent={match?.percent ?? null}
                shared={match?.shared ?? 0}
                loading={!match}
              />
            ) : undefined
          }
        />
      )}

      {data && selectedSpot && (
        <SpotSheet
          place={selectedSpot.place}
          context={context}
          compare={compareRanks}
          data={data}
          userId={userId}
          myList={myList}
          onClose={() => setSelectedId(null)}
          onChanged={onChanged}
          onRequestSignIn={requestSignIn}
        />
      )}

      <MapControls compassRef={compassRef} onNorth={() => setNorthSignal((n) => n + 1)} onRecenter={() => setHomeSignal((n) => n + 1)} />

      <TabBar
        listOpen={listOpen}
        onToggleList={() => {
          setListOpen((open) => !open);
          if (!wide) setSelectedId(null);
        }}
        compareOn={compareOn}
        onToggleCompare={() => {
          setCompareOn((on) => !on);
          setSelectedId(null);
          setListOpen(true);
        }}
        onAdd={openAdd}
      />

      {data && (
        <AddPlaceDialog
          open={addOpen}
          onClose={() => setAddOpen(false)}
          userId={userId}
          userEmail={session?.user.email ?? null}
          myList={myList}
          places={data.places}
          onSaved={onSaved}
        />
      )}

      <div className={`toast${toast ? ' is-visible' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </main>
  );
}
