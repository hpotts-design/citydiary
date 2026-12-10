'use client';

import { useCallback, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Placement } from '../../hooks/usePairwiseRanker';
import { gridCellForName, normalizeSpotName } from '../../lib/gridHash';
import { addSpot, saveRanking, saveScores, updateNote } from '../../lib/supabase';
import type { Place } from '../../types/crumbtrail';
import { CloseIcon } from './icons';
import { PairwiseComparison, type RankedSpot, type SpotSummary } from './PairwiseComparison';
import { useDialogFocus } from './useDialogFocus';

// "Rank a spot": a short form (name, cuisine, neighborhood, notes) that goes
// straight into "Which did you prefer?" comparisons against the user's list.
// When the comparisons finish, the spot is saved:
//   * a name nobody has used gets a new place in an open grid cell
//     (gridCellForName: deterministic hash of the name, next open cell if taken)
//   * a name that already exists (someone else's spot) reuses that place
// Then onSaved fires so the page can focus the new building.

interface AddSpotModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  /** The signed-in user's list, best first. Keep identity stable. */
  myList: readonly RankedSpot[];
  places: readonly Place[];
  onSaved: (placeId: string, name: string) => void;
}

type Step = 'details' | 'compare';

const EMPTY = { name: '', cuisine: '', neighborhood: '', note: '' };

export function AddSpotModal({ open, onClose, userId, myList, places, onSaved }: AddSpotModalProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>('details');
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const close = useCallback(() => {
    if (saving) return;
    setStep('details');
    setForm(EMPTY);
    setError(null);
    onClose();
  }, [onClose, saving]);

  useDialogFocus(open, dialog, close);

  const cuisines = useMemo(() => uniqueSorted(places.map((p) => p.cuisine)), [places]);
  const neighborhoods = useMemo(() => uniqueSorted(places.map((p) => p.neighborhood)), [places]);

  // Built once per "Next" so the comparisons don't restart on every render.
  const [candidate, setCandidate] = useState<SpotSummary | null>(null);

  const existingPlace = useMemo(() => {
    const key = normalizeSpotName(form.name);
    return key ? places.find((p) => normalizeSpotName(p.name) === key) ?? null : null;
  }, [form.name, places]);

  const onSubmitDetails = (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setError('Enter the name of the spot.');
      return;
    }
    if (existingPlace && myList.some((s) => s.place.id === existingPlace.id)) {
      setError(`${existingPlace.name} is already in your list. Open it on the map to re-rank it.`);
      return;
    }
    setError(null);
    setCandidate({
      name: existingPlace?.name ?? name,
      cuisine: existingPlace?.cuisine ?? (form.cuisine.trim() || null),
      neighborhood: existingPlace?.neighborhood ?? (form.neighborhood.trim() || null),
    });
    setStep('compare');
  };

  const onComplete = useCallback(
    async (result: Placement, sorted: RankedSpot[]) => {
      setSaving(true);
      try {
        const note = form.note.trim() || null;
        let placeId: string;
        if (existingPlace) {
          placeId = existingPlace.id;
          await saveRanking(userId, placeId, result.score);
          if (note) await updateNote(userId, placeId, note);
        } else {
          const cell = gridCellForName(form.name, places);
          ({ placeId } = await addSpot(
            userId,
            {
              name: form.name.trim(),
              cuisine: form.cuisine.trim() || null,
              neighborhood: form.neighborhood.trim() || null,
              note,
            },
            cell,
            result.score,
          ));
        }
        if (result.rebalanced) {
          const order = sorted.map((s) => s.place.id);
          order.splice(result.position, 0, placeId);
          await saveScores(
            userId,
            order.map((id, i) => ({ placeId: id, score: result.rebalanced![i] })),
          );
        }
        const savedName = existingPlace?.name ?? form.name.trim();
        setSaving(false);
        setStep('details');
        setForm(EMPTY);
        setCandidate(null);
        onSaved(placeId, savedName);
      } catch (e) {
        setSaving(false);
        setStep('details');
        setError(`Could not save the spot: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
    [existingPlace, form, onSaved, places, userId],
  );

  if (!open) return null;

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={dialog}
        className="glass modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-spot-title"
        aria-describedby="add-spot-desc"
      >
        <header className="modal__header">
          <div>
            <h2 id="add-spot-title">Rank a spot</h2>
            <p id="add-spot-desc" className="muted">
              {step === 'details'
                ? 'Tell us where you ate, then compare it with places you have ranked.'
                : `Placing ${candidate?.name ?? 'your spot'} in your list.`}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close" disabled={saving}>
            <CloseIcon />
          </button>
        </header>

        {step === 'details' && (
          <form className="form" onSubmit={onSubmitDetails} noValidate>
            <label className="field">
              <span>
                Name <span className="required">(required)</span>
              </span>
              <input
                data-autofocus
                value={form.name}
                maxLength={120}
                autoComplete="off"
                aria-invalid={error && !form.name.trim() ? true : undefined}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="For example, Joe's Pizza"
              />
            </label>
            {existingPlace && !myList.some((s) => s.place.id === existingPlace.id) && (
              <p className="notice">
                {existingPlace.name} is already on the map. You will rank that spot, and its cuisine and neighborhood are
                kept.
              </p>
            )}
            <div className="field-row">
              <label className="field">
                <span>Cuisine</span>
                <input
                  list="cuisine-options"
                  value={existingPlace?.cuisine ?? form.cuisine}
                  disabled={!!existingPlace}
                  maxLength={60}
                  onChange={(e) => setForm({ ...form, cuisine: e.target.value })}
                  placeholder="Pizza"
                />
                <datalist id="cuisine-options">
                  {cuisines.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label className="field">
                <span>Neighborhood</span>
                <input
                  list="neighborhood-options"
                  value={existingPlace?.neighborhood ?? form.neighborhood}
                  disabled={!!existingPlace}
                  maxLength={60}
                  onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                  placeholder="Greenwich Village"
                />
                <datalist id="neighborhood-options">
                  {neighborhoods.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </label>
            </div>
            <label className="field">
              <span>Notes</span>
              <textarea
                value={form.note}
                maxLength={2000}
                rows={3}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="What did you order? Would you go back?"
              />
            </label>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            <div className="modal__actions">
              <button type="button" className="btn btn--secondary" onClick={close}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary">
                {myList.length === 0 ? 'Save spot' : 'Next: compare'}
              </button>
            </div>
          </form>
        )}

        {step === 'compare' && candidate && (
          <PairwiseComparison
            ranked={myList}
            candidate={candidate}
            onComplete={onComplete}
            onBack={() => setStep('details')}
            backLabel="Back to details"
            saving={saving}
          />
        )}
      </div>
    </div>
  );
}

function uniqueSorted(values: ReadonlyArray<string | null>): string[] {
  return [...new Set(values.filter((v): v is string => !!v && !!v.trim()))].sort((a, b) => a.localeCompare(b));
}
