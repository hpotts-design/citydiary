'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Placement } from '../../hooks/usePairwiseRanker';
import { memoriesFor, notesFor, type CityData } from '../../lib/cityViews';
import { sounds } from '../../lib/sound';
import { removeSpot, saveRanking, saveScores, updateNote } from '../../lib/supabase';
import type { Place } from '../../types/citydiary';
import { cuisineStyle } from '../map/cuisine';
import { COMPARE_COLORS, TIER_LABELS, tierForRank } from '../map/spots';
import { CloseIcon } from './icons';
import { Memories } from './Memories';
import { PairwiseComparison, type RankedSpot, type SpotSummary } from './PairwiseComparison';
import { useDialogFocus } from './useDialogFocus';

// Details for the selected place (right side on wide screens, a bottom sheet
// on phones). The map flies to the place while this is open. Food spots:
// your rank, re-rank or add to your list, notes, remove. Every place:
// memories (notes and photos) from everyone.

export interface CompareRanks {
  base: { name: string; rank: number | null };
  friend: { name: string; rank: number | null };
}

interface SpotSheetProps {
  place: Place | null;
  /** e.g. "#2 in everyone's rankings". */
  context: string | null;
  compare: CompareRanks | null;
  data: CityData;
  userId: string | null;
  myList: readonly RankedSpot[];
  onClose: () => void;
  onChanged: (message: string) => void;
  onRequestSignIn: () => void;
}

type Mode = 'view' | 'rank' | 'confirm-remove';

export function SpotSheet({ place, context, compare, data, userId, myList, onClose, onChanged, onRequestSignIn }: SpotSheetProps) {
  const panel = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<Mode>('view');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const mine = useMemo(
    () => (place && userId ? data.rankings.find((r) => r.place_id === place.id && r.user_id === userId) ?? null : null),
    [data.rankings, place, userId],
  );
  const myRank = place ? myList.findIndex((s) => s.place.id === place.id) + 1 : 0;

  useEffect(() => {
    setMode('view');
    setError(null);
    setNoteDraft(mine?.note ?? '');
  }, [place?.id, mine?.note]);

  useDialogFocus(place !== null, panel, onClose, false);

  const others = useMemo(() => (place ? myList.filter((s) => s.place.id !== place.id) : []), [myList, place]);
  const candidate = useMemo<SpotSummary | null>(
    () => (place ? { name: place.name, cuisine: place.cuisine, neighborhood: place.neighborhood } : null),
    [place],
  );

  const memories = useMemo(() => (place ? memoriesFor(data, place.id) : []), [data, place]);
  const othersUse = useMemo(() => {
    if (!place) return 0;
    return (
      data.rankings.filter((r) => r.place_id === place.id && r.user_id !== userId).length +
      data.memories.filter((m) => m.place_id === place.id && m.user_id !== userId).length
    );
  }, [data, place, userId]);
  const deletesPlace = !!place && place.created_by === userId && othersUse === 0;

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
        sounds.chime();
        onChanged(`${place.name} is now #${result.position + 1} in your list.`);
      } catch (e) {
        setError(`Could not save the new rank: ${message(e)}`);
      } finally {
        setMode('view');
        setBusy(false);
      }
    },
    [onChanged, place, userId],
  );

  if (!place) return null;
  const isFood = place.kind === 'food';
  const style = cuisineStyle(place.cuisine);
  const notes = notesFor(data, place.id).filter((n) => n.userId !== userId);
  const meta = [isFood ? place.cuisine : null, place.neighborhood].filter(Boolean).join(' · ');

  const onSaveNote = async () => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      await updateNote(userId, place.id, noteDraft.trim() || null);
      sounds.chime();
      onChanged('Note saved.');
    } catch (e) {
      setError(`Could not save the note: ${message(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      await removeSpot(userId, place.id, deletesPlace);
      sounds.remove();
      onChanged(deletesPlace ? `${place.name} was deleted.` : `${place.name} was removed from your list.`);
      onClose();
    } catch (e) {
      setError(`Could not remove it: ${message(e)}`);
      setMode('view');
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside ref={panel} className="sheet sheet--detail" aria-labelledby="detail-title" data-map-obstacle>
      <header className="detail__header">
        <div className="detail__heading">
          <p className="eyebrow">{context ?? (isFood ? 'Restaurant' : 'Memory place')}</p>
          <h2 id="detail-title" className="detail__title">
            {place.name}
          </h2>
          {meta && (
            <p className="detail__meta">
              {isFood && <span className="dot" style={{ background: style.base }} aria-hidden="true" />}
              {meta}
            </p>
          )}
          {place.address && <p className="muted small">{place.address}</p>}
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
          <CloseIcon />
        </button>
      </header>

      <div className="sheet__body">
        {compare && isFood && (
          <div className="compare-ranks" role="group" aria-label="Both ranks">
            {[
              { ...compare.base, color: COMPARE_COLORS.you },
              { ...compare.friend, color: COMPARE_COLORS.friend },
            ].map((p) => (
              <div key={p.name} className="compare-ranks__item">
                <span className="dot dot--lg" style={{ background: p.color }} aria-hidden="true" />
                <span className="muted small">{p.name}</span>
                <strong>{p.rank ? `#${p.rank}` : 'Not ranked'}</strong>
              </div>
            ))}
          </div>
        )}

        {isFood && (
          <section className="section" aria-label="Your ranking">
            {mode === 'rank' && candidate ? (
              <PairwiseComparison
                ranked={others}
                candidate={candidate}
                onComplete={onRanked}
                onBack={() => setMode('view')}
                backLabel="Cancel"
                saving={busy}
              />
            ) : mode === 'confirm-remove' ? (
              <div className="confirm" role="group" aria-labelledby="confirm-title">
                <p id="confirm-title">
                  <strong>{deletesPlace ? `Delete ${place.name}?` : `Remove ${place.name} from your list?`}</strong>
                </p>
                <p className="muted small">
                  {deletesPlace
                    ? 'You added it and nobody else has ranked it or left a memory, so it leaves the map. Your memories here are deleted too.'
                    : 'It stays on the map for the others who ranked it.'}
                </p>
                <div className="actions">
                  <button type="button" className="btn btn--secondary" onClick={() => setMode('view')} autoFocus>
                    Cancel
                  </button>
                  <button type="button" className="btn btn--danger" onClick={onRemove} disabled={busy}>
                    {deletesPlace ? 'Delete' : 'Remove'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="my-rank">
                <div>
                  <p className="muted small">Your list</p>
                  <p className="my-rank__value">
                    {mine ? `#${myRank} · ${TIER_LABELS[tierForRank(myRank)]}` : 'Not in your list yet'}
                  </p>
                </div>
                <div className="actions">
                  {!userId ? (
                    <button type="button" className="btn btn--primary" onClick={onRequestSignIn}>
                      Sign in to rank
                    </button>
                  ) : mine ? (
                    <>
                      <button type="button" className="btn btn--secondary" onClick={() => setMode('rank')} disabled={busy}>
                        Re-rank
                      </button>
                      <button type="button" className="btn btn--danger-outline" onClick={() => setMode('confirm-remove')} disabled={busy}>
                        {deletesPlace ? 'Delete' : 'Remove'}
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn btn--primary" onClick={() => setMode('rank')} disabled={busy}>
                      Rank it
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {error && (
          <p className="msg msg--error" role="alert">
            {error}
          </p>
        )}

        {isFood && (notes.length > 0 || mine) && (
          <section className="section" aria-labelledby="notes-title">
            <h3 id="notes-title" className="section-label">
              Notes
            </h3>
            {notes.map((n) => (
              <blockquote key={n.userId} className="note">
                <p>{n.note}</p>
                <cite>{n.author}</cite>
              </blockquote>
            ))}
            {mine && (
              <div className="field">
                <label className="field__label" htmlFor="my-note">
                  Your note
                </label>
                <textarea
                  id="my-note"
                  className="input"
                  rows={2}
                  maxLength={2000}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="What did you order? Would you go back?"
                />
                {noteDraft.trim() !== (mine.note ?? '').trim() && (
                  <div className="actions">
                    <button type="button" className="btn btn--secondary btn--small" onClick={onSaveNote} disabled={busy}>
                      Save note
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        <Memories
          placeId={place.id}
          memories={memories}
          profiles={data.profiles}
          userId={userId}
          onChanged={onChanged}
          onRequestSignIn={onRequestSignIn}
        />
      </div>
    </aside>
  );
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
