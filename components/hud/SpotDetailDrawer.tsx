'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Placement } from '../../hooks/usePairwiseRanker';
import { notesFor, type CityData, type ListEntry } from '../../lib/cityViews';
import { removeSpot, saveRanking, saveScores, updateNote } from '../../lib/supabase';
import { cuisineStyle } from '../city/cuisine';
import { TIER_LABELS, tierForRank } from '../city/RestaurantBuilding';
import { CloseIcon } from './icons';
import { PairwiseComparison, type RankedSpot, type SpotSummary } from './PairwiseComparison';
import { useDialogFocus } from './useDialogFocus';

// Slide-over panel for the selected building. Opening it is what makes the
// CameraRig focus on that building (the page passes the selection to both).
// Read notes, edit your own note, re-rank the spot (pairwise again), add it
// to your list, or remove it. A spot you added that nobody else has ranked is
// deleted outright; otherwise "remove" only takes it out of your list.

interface SpotDetailDrawerProps {
  entry: ListEntry | null;
  /** e.g. "Alex's list" or "everyone's lists". */
  viewLabel: string;
  data: CityData;
  userId: string | null;
  myList: readonly RankedSpot[];
  onClose: () => void;
  onChanged: (message: string) => void;
  onRequestSignIn: () => void;
}

type Mode = 'view' | 'rank' | 'confirm-remove';

export function SpotDetailDrawer({
  entry,
  viewLabel,
  data,
  userId,
  myList,
  onClose,
  onChanged,
  onRequestSignIn,
}: SpotDetailDrawerProps) {
  const panel = useRef<HTMLElement>(null);
  const open = entry !== null;
  const place = entry?.place ?? null;

  // Keep showing the last spot while the panel slides out.
  const [shown, setShown] = useState(entry);
  useEffect(() => {
    if (entry) setShown(entry);
  }, [entry]);

  const [mode, setMode] = useState<Mode>('view');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const mine = useMemo(
    () => (place && userId ? data.rankings.find((r) => r.place_id === place.id && r.user_id === userId) ?? null : null),
    [data.rankings, place, userId],
  );

  useEffect(() => {
    setMode('view');
    setError(null);
    setNoteDraft(mine?.note ?? '');
  }, [place?.id, mine?.note]);

  useDialogFocus(open, panel, onClose, false);

  const others = useMemo(() => (place ? myList.filter((s) => s.place.id !== place.id) : []), [myList, place]);
  const candidate = useMemo<SpotSummary | null>(
    () => (place ? { name: place.name, cuisine: place.cuisine, neighborhood: place.neighborhood } : null),
    [place],
  );

  const otherRankers = useMemo(
    () => (place ? data.rankings.filter((r) => r.place_id === place.id && r.user_id !== userId).length : 0),
    [data.rankings, place, userId],
  );
  const deletesPlace = !!place && place.created_by === userId && otherRankers === 0;

  const onRanked = useCallback(
    async (result: Placement, sorted: RankedSpot[]) => {
      if (!place || !userId) return;
      setBusy(true);
      try {
        await saveRanking(userId, place.id, result.score);
        if (result.rebalanced) {
          const order = sorted.map((s) => s.place.id);
          order.splice(result.position, 0, place.id);
          await saveScores(userId, order.map((id, i) => ({ placeId: id, score: result.rebalanced![i] })));
        }
        onChanged(`${place.name} is now #${result.position + 1} in your list.`);
        setMode('view');
      } catch (e) {
        setError(`Could not save the new rank: ${message(e)}`);
        setMode('view');
      } finally {
        setBusy(false);
      }
    },
    [onChanged, place, userId],
  );

  const onSaveNote = async () => {
    if (!place || !userId) return;
    setBusy(true);
    setError(null);
    try {
      await updateNote(userId, place.id, noteDraft.trim() || null);
      onChanged('Note saved.');
    } catch (e) {
      setError(`Could not save the note: ${message(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    if (!place || !userId) return;
    setBusy(true);
    setError(null);
    try {
      await removeSpot(userId, place.id, deletesPlace);
      onChanged(deletesPlace ? `${place.name} was deleted.` : `${place.name} was removed from your list.`);
      onClose();
    } catch (e) {
      setError(`Could not remove the spot: ${message(e)}`);
      setMode('view');
    } finally {
      setBusy(false);
    }
  };

  const current = entry ?? shown;
  const style = cuisineStyle(current?.place.cuisine);
  const notes = current ? notesFor(data, current.place.id).filter((n) => n.userId !== userId) : [];
  const tier = current ? tierForRank(current.rank) : null;

  return (
    <aside
      ref={panel}
      className={`glass drawer${open ? ' drawer--open' : ''}`}
      aria-labelledby="drawer-title"
      aria-hidden={!open}
      inert={!open}
    >
      {current && (
        <>
          <header className="drawer__header">
            <div>
              <p className="eyebrow">
                #{current.rank} in {viewLabel}
              </p>
              <h2 id="drawer-title">{current.place.name}</h2>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
              <CloseIcon />
            </button>
          </header>

          <div className="drawer__body">
            <ul className="chips" aria-label="About this spot">
              <li className="chip">
                <span className="swatch" style={{ background: style.base }} aria-hidden="true" />
                {current.place.cuisine ?? 'Cuisine not set'}
              </li>
              {current.place.neighborhood && <li className="chip">{current.place.neighborhood}</li>}
              {tier && <li className="chip">{TIER_LABELS[tier]}</li>}
            </ul>

            <dl className="facts">
              {current.place.address && (
                <>
                  <dt>Address</dt>
                  <dd>{current.place.address}</dd>
                </>
              )}
              <dt>Grid cell</dt>
              <dd>
                {current.place.grid_x}, {current.place.grid_z}
              </dd>
              {mine && (
                <>
                  <dt>In your list</dt>
                  <dd>#{myList.findIndex((s) => s.place.id === current.place.id) + 1}</dd>
                </>
              )}
            </dl>

            {mode === 'rank' && candidate ? (
              <section aria-label={mine ? 'Re-rank this spot' : 'Add this spot to your list'}>
                <PairwiseComparison
                  ranked={others}
                  candidate={candidate}
                  onComplete={onRanked}
                  onBack={() => setMode('view')}
                  backLabel="Cancel"
                  saving={busy}
                />
              </section>
            ) : (
              <>
                <section className="notes">
                  <h3>Notes</h3>
                  {notes.length === 0 && !mine && <p className="muted">No notes yet.</p>}
                  {notes.map((n) => (
                    <blockquote key={n.userId} className="note">
                      <p>{n.note}</p>
                      <cite>{n.author}</cite>
                    </blockquote>
                  ))}
                  {mine && (
                    <div className="field">
                      <label htmlFor="my-note">Your note</label>
                      <textarea
                        id="my-note"
                        rows={3}
                        maxLength={2000}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="What did you order? Would you go back?"
                      />
                      <div>
                        <button
                          type="button"
                          className="btn btn--secondary btn--small"
                          onClick={onSaveNote}
                          disabled={busy || noteDraft.trim() === (mine.note ?? '').trim()}
                        >
                          Save note
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}

                {mode === 'confirm-remove' ? (
                  <div className="confirm" role="group" aria-labelledby="confirm-title">
                    <p id="confirm-title">
                      <strong>
                        {deletesPlace ? `Delete ${current.place.name}?` : `Remove ${current.place.name} from your list?`}
                      </strong>
                    </p>
                    <p className="muted">
                      {deletesPlace
                        ? 'You added this spot and nobody else has ranked it, so it will be deleted from the map.'
                        : 'It stays on the map for others who ranked it.'}
                    </p>
                    <div className="drawer__actions">
                      <button type="button" className="btn btn--secondary" onClick={() => setMode('view')} data-autofocus>
                        Cancel
                      </button>
                      <button type="button" className="btn btn--danger" onClick={onRemove} disabled={busy}>
                        {deletesPlace ? 'Delete spot' : 'Remove'}
                      </button>
                    </div>
                  </div>
                ) : userId ? (
                  <div className="drawer__actions">
                    <button type="button" className="btn btn--primary" onClick={() => setMode('rank')} disabled={busy}>
                      {mine ? 'Re-rank' : 'Add to my list'}
                    </button>
                    {mine && (
                      <button
                        type="button"
                        className="btn btn--danger-outline"
                        onClick={() => setMode('confirm-remove')}
                        disabled={busy}
                      >
                        {deletesPlace ? 'Delete spot' : 'Remove from my list'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="drawer__actions">
                    <button type="button" className="btn btn--secondary" onClick={onRequestSignIn}>
                      Sign in to rank this spot
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </aside>
  );
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
