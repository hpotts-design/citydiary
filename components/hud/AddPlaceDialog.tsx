'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Placement } from '../../hooks/usePairwiseRanker';
import { gridCellForName, normalizeSpotName } from '../../lib/gridHash';
import { isBuildableCell } from '../../lib/nycGeo';
import { sounds } from '../../lib/sound';
import {
  addMemory,
  addMemoryPlace,
  addSpot,
  saveRanking,
  saveScores,
  searchPlaces,
  updateNote,
  type SearchResult,
} from '../../lib/supabase';
import type { Place } from '../../types/citydiary';
import { cuisineStyle } from '../map/cuisine';
import { CloseIcon, ForkIcon, PinIcon } from './icons';
import { MemoryForm, type MemoryDraft } from './Memories';
import { PairwiseComparison, type RankedSpot, type SpotSummary } from './PairwiseComparison';
import { SignInOptions } from './SignIn';
import { useDialogFocus } from './useDialogFocus';

// Add a place, two ways:
//   * Restaurant to rank: find it (real places from Foursquare via the
//     place-search Edge Function, or one already on CityDiary), add a note,
//     then "Which did you prefer?" comparisons place it in your list.
//   * Place with a memory: find any place and leave a note or photo.
// Signed out, the dialog asks you to sign in first and then carries on.

type Kind = 'food' | 'place';
type Step = 'find' | 'details' | 'compare';

/** What was picked: a place already on CityDiary, or a new one. */
type Pick =
  | { existing: Place }
  | {
      existing?: undefined;
      name: string;
      cuisine: string | null;
      neighborhood: string | null;
      address: string | null;
      lat: number | null;
      lng: number | null;
      fsq_place_id: string | null;
    };

interface AddPlaceDialogProps {
  open: boolean;
  onClose: () => void;
  userId: string | null;
  userEmail: string | null;
  myList: readonly RankedSpot[];
  places: readonly Place[];
  onSaved: (placeId: string, message: string) => void;
}

export function AddPlaceDialog({ open, onClose, userId, userEmail, myList, places, onSaved }: AddPlaceDialogProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<Kind>('food');
  const [step, setStep] = useState<Step>('find');
  const [pick, setPick] = useState<Pick | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reset = useCallback(() => {
    setStep('find');
    setPick(null);
    setNote('');
    setError(null);
  }, []);

  const close = useCallback(() => {
    if (saving) return;
    reset();
    onClose();
  }, [onClose, reset, saving]);

  useDialogFocus(open, dialog, close);

  const candidate = useMemo<SpotSummary | null>(() => {
    if (!pick) return null;
    const p = pick.existing ?? pick;
    return { name: p.name, cuisine: p.cuisine, neighborhood: p.neighborhood };
  }, [pick]);

  const choose = (p: Pick) => {
    setError(null);
    if (kind === 'food' && p.existing && myList.some((s) => s.place.id === p.existing!.id)) {
      setError(`${p.existing.name} is already in your list. Open it on the map to re-rank it.`);
      return;
    }
    sounds.click();
    setPick(p);
    setStep('details');
  };

  // ---- saving
  const createPlace = async (p: Exclude<Pick, { existing: Place }>, placeKind: Kind, score?: number, noteText?: string | null) => {
    const cell = p.lat === null ? gridCellForName(p.name, places, isBuildableCell) : null;
    if (placeKind === 'food') {
      return (await addSpot(userId!, { ...p, note: noteText ?? null }, cell, score!)).placeId;
    }
    return (await addMemoryPlace(userId!, p, cell)).placeId;
  };

  const onRanked = useCallback(
    async (result: Placement, sorted: RankedSpot[]) => {
      if (!pick || !userId) return;
      setSaving(true);
      try {
        const noteText = note.trim() || null;
        let placeId: string;
        if (pick.existing) {
          placeId = pick.existing.id;
          await saveRanking(userId, placeId, result.score);
          if (noteText) await updateNote(userId, placeId, noteText);
        } else {
          placeId = await createPlace(pick, 'food', result.score, noteText);
        }
        if (result.rebalanced) {
          const order = sorted.map((s) => s.place.id);
          order.splice(result.position, 0, placeId);
          await saveScores(userId, order.map((id, i) => ({ placeId: id, score: result.rebalanced![i] })));
        }
        sounds.chime();
        const name = pick.existing ? pick.existing.name : pick.name;
        setSaving(false);
        reset();
        onSaved(placeId, `${name} is #${result.position + 1} in your list.`);
      } catch (e) {
        setSaving(false);
        setStep('details');
        setError(`Could not save: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
    // createPlace only reads props captured here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [note, onSaved, pick, places, reset, userId],
  );

  const saveMemory = async (draft: MemoryDraft) => {
    if (!pick || !userId) return;
    const placeId = pick.existing ? pick.existing.id : await createPlace(pick, 'place');
    await addMemory(userId, placeId, draft.body, draft.photo);
    const name = pick.existing ? pick.existing.name : pick.name;
    reset();
    onSaved(placeId, `Memory added to ${name}.`);
  };

  if (!open) return null;

  const title = !userId ? 'Sign in to add places' : kind === 'food' ? 'Rank a restaurant' : 'Add a memory';
  const picked = pick ? pick.existing ?? pick : null;

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={dialog} className="dialog" role="dialog" aria-modal="true" aria-labelledby="add-title">
        <header className="dialog__header">
          <h2 id="add-title" className="dialog__title">
            {title}
          </h2>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close" disabled={saving}>
            <CloseIcon />
          </button>
        </header>

        {!userId ? (
          <div className="dialog__body">
            <p className="muted">Your rankings and memories are saved to your account and shared with friends.</p>
            <SignInOptions currentEmail={userEmail} autoFocus />
          </div>
        ) : (
          <div className="dialog__body">
            {step === 'find' && (
              <>
                <div className="segmented" role="radiogroup" aria-label="What are you adding?">
                  {(
                    [
                      ['food', 'Restaurant to rank', <ForkIcon key="f" size={16} />],
                      ['place', 'Place with a memory', <PinIcon key="p" size={16} />],
                    ] as const
                  ).map(([value, label, icon]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={kind === value}
                      className={`segmented__item${kind === value ? ' is-selected' : ''}`}
                      onClick={() => {
                        sounds.click();
                        setKind(value);
                        setError(null);
                      }}
                    >
                      {icon}
                      {label}
                    </button>
                  ))}
                </div>
                <PlaceSearch kind={kind} places={places} onPick={choose} />
              </>
            )}

            {step !== 'find' && picked && (
              <div className="picked">
                <span className="picked__icon" aria-hidden="true">
                  {kind === 'food' ? (
                    <span className="dot dot--lg" style={{ background: cuisineStyle(picked.cuisine).base }} />
                  ) : (
                    <PinIcon size={18} />
                  )}
                </span>
                <span className="picked__text">
                  <strong>{picked.name}</strong>
                  <span className="muted small">
                    {[kind === 'food' ? picked.cuisine : null, picked.neighborhood, picked.address].filter(Boolean).join(' · ') ||
                      'New York'}
                  </span>
                </span>
                {step === 'details' && (
                  <button type="button" className="btn btn--secondary btn--small" onClick={reset}>
                    Change
                  </button>
                )}
              </div>
            )}

            {step === 'details' && kind === 'food' && (
              <form
                className="form"
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  setStep('compare');
                }}
              >
                <label className="field">
                  <span className="field__label">Note (optional)</span>
                  <textarea
                    className="input"
                    rows={3}
                    maxLength={2000}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="What did you order? Would you go back?"
                    autoFocus
                  />
                </label>
                {!pick?.existing && pick && !pick.fsq_place_id && (
                  <div className="field-row">
                    <label className="field">
                      <span className="field__label">Cuisine</span>
                      <input
                        className="input"
                        list="cuisine-options"
                        maxLength={60}
                        value={pick.cuisine ?? ''}
                        onChange={(e) => setPick({ ...pick, cuisine: e.target.value || null })}
                        placeholder="Pizza"
                      />
                      <datalist id="cuisine-options">
                        {uniqueSorted(places.map((p) => p.cuisine)).map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </label>
                    <label className="field">
                      <span className="field__label">Neighborhood</span>
                      <input
                        className="input"
                        maxLength={60}
                        value={pick.neighborhood ?? ''}
                        onChange={(e) => setPick({ ...pick, neighborhood: e.target.value || null })}
                        placeholder="East Village"
                      />
                    </label>
                  </div>
                )}
                <div className="actions actions--end">
                  <button type="submit" className="btn btn--primary">
                    {myList.length === 0 ? 'Save to my list' : 'Next: compare'}
                  </button>
                </div>
              </form>
            )}

            {step === 'details' && kind === 'place' && userId && (
              <MemoryForm placeId={null} userId={userId} onSaved={() => {}} onSubmitDraft={saveMemory} submitLabel="Save memory" />
            )}

            {step === 'compare' && candidate && (
              <PairwiseComparison
                ranked={myList}
                candidate={candidate}
                onComplete={onRanked}
                onBack={() => setStep('details')}
                backLabel="Back"
                saving={saving}
              />
            )}

            {error && (
              <p className="msg msg--error" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function PlaceSearch({ kind, places, onPick }: { kind: Kind; places: readonly Place[]; onPick: (p: Pick) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'unavailable' | 'error'>('idle');
  const q = query.trim();

  useEffect(() => {
    if (q.length < 2) {
      setResults([]);
      setState('idle');
      return;
    }
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      setState('loading');
      try {
        const found = await searchPlaces(q, kind, abort.signal);
        if (!abort.signal.aborted) {
          setResults(found);
          setState('done');
        }
      } catch {
        if (!abort.signal.aborted) {
          setResults([]);
          setState('unavailable');
        }
      }
    }, 300);
    return () => {
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [q, kind]);

  const key = normalizeSpotName(q);
  const onMap = useMemo(
    () =>
      key.length < 2
        ? []
        : places.filter((p) => (kind === 'place' || p.kind === 'food') && normalizeSpotName(p.name).includes(key)).slice(0, 4),
    [key, kind, places],
  );
  const known = new Set(places.map((p) => p.fsq_place_id).filter(Boolean));
  const fresh = results.filter((r) => !known.has(r.fsq_place_id));

  return (
    <div className="search">
      <label className="field">
        <span className="field__label">{kind === 'food' ? 'Restaurant name' : 'Place name'}</span>
        <input
          className="input input--search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={kind === 'food' ? "For example, Joe's Pizza" : 'For example, Brooklyn Bridge Park'}
          autoComplete="off"
          aria-describedby="search-status"
          autoFocus
        />
      </label>

      <p id="search-status" className="muted small" aria-live="polite">
        {state === 'loading'
          ? 'Searching New York…'
          : state === 'unavailable'
            ? 'Search isn’t connected yet, so you can add it by name below.'
            : state === 'done' && fresh.length === 0 && onMap.length === 0
              ? 'No matches in New York. You can add it by name below.'
              : ''}
      </p>

      {(onMap.length > 0 || fresh.length > 0 || q.length >= 2) && (
        <ul className="results" aria-label="Matching places">
          {onMap.map((p) => (
            <li key={p.id}>
              <button type="button" className="result" onClick={() => onPick({ existing: p })}>
                <span className="result__name">{p.name}</span>
                <span className="result__meta">
                  {[p.cuisine, p.neighborhood].filter(Boolean).join(' · ') || 'New York'} · already on CityDiary
                </span>
              </button>
            </li>
          ))}
          {fresh.map((r) => (
            <li key={r.fsq_place_id}>
              <button
                type="button"
                className="result"
                onClick={() =>
                  onPick({
                    name: r.name,
                    cuisine: kind === 'food' ? r.category : null,
                    neighborhood: r.neighborhood,
                    address: r.address,
                    lat: r.lat,
                    lng: r.lng,
                    fsq_place_id: r.fsq_place_id,
                  })
                }
              >
                <span className="result__name">{r.name}</span>
                <span className="result__meta">{[r.category, r.address, r.neighborhood].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
          {q.length >= 2 && (
            <li>
              <button
                type="button"
                className="result result--manual"
                onClick={() =>
                  onPick({ name: q, cuisine: null, neighborhood: null, address: null, lat: null, lng: null, fsq_place_id: null })
                }
              >
                <span className="result__name">Add “{q}” by name</span>
                <span className="result__meta">No exact address: it gets its own spot on the map</span>
              </button>
            </li>
          )}
        </ul>
      )}
      {state === 'done' && fresh.length > 0 && <p className="muted small attribution">Places data from Foursquare</p>}
    </div>
  );
}

function uniqueSorted(values: ReadonlyArray<string | null>): string[] {
  return [...new Set(values.filter((v): v is string => !!v && !!v.trim()))].sort((a, b) => a.localeCompare(b));
}
