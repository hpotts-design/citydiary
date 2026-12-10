'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { usePairwiseRanker, type Placement } from '../../hooks/usePairwiseRanker';
import type { Place } from '../../types/citydiary';
import { cuisineStyle } from '../map/cuisine';
import { sounds } from '../../lib/sound';
import { UndoIcon } from './icons';

export interface RankedSpot {
  place: Place;
  score: number;
}

export interface SpotSummary {
  name: string;
  cuisine: string | null;
  neighborhood: string | null;
}

interface PairwiseComparisonProps {
  /** The user's list without the candidate. Keep its identity stable (useMemo). */
  ranked: readonly RankedSpot[];
  /** Keep its identity stable (useMemo); a new object restarts the comparisons. */
  candidate: SpotSummary;
  /** Called once when the spot's place in the list is known. */
  onComplete: (result: Placement, sortedBestFirst: RankedSpot[]) => void;
  /** Shown on the first comparison instead of undo, e.g. back to the form. */
  onBack?: () => void;
  backLabel?: string;
  saving?: boolean;
}

export function PairwiseComparison({
  ranked,
  candidate,
  onComplete,
  onBack,
  backLabel = 'Back',
  saving = false,
}: PairwiseComparisonProps) {
  const ranker = usePairwiseRanker(ranked, candidate);
  const reported = useRef(false);

  useEffect(() => {
    if (ranker.done && ranker.result && !reported.current) {
      reported.current = true;
      onComplete(ranker.result, ranker.sorted);
    }
    if (!ranker.done) reported.current = false;
  }, [ranker.done, ranker.result, ranker.sorted, onComplete]);

  if (ranker.done || saving) {
    return (
      <div className="compare compare--saving" role="status">
        <p className="compare__saving">Saving {candidate.name} to your list…</p>
      </div>
    );
  }

  const opponent = ranker.opponent;
  if (!opponent) return null;
  const opponentRank = ranker.sorted.indexOf(opponent) + 1;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).tagName === 'TEXTAREA') return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      ranker.choose('candidate');
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      ranker.choose('existing');
    }
  };

  return (
    <div className="compare" onKeyDown={onKeyDown}>
      <div className="compare__progress">
        <span>
          Comparison {ranker.step} of up to {ranker.maxSteps}
        </span>
        <div
          className="progress"
          role="progressbar"
          aria-label="Comparisons answered"
          aria-valuemin={0}
          aria-valuemax={ranker.maxSteps}
          aria-valuenow={ranker.answered}
        >
          <div className="progress__fill" style={{ width: `${(ranker.answered / Math.max(1, ranker.maxSteps)) * 100}%` }} />
        </div>
      </div>

      <h3 className="compare__question" id="compare-question">
        Which did you prefer?
      </h3>

      <div className="versus" role="group" aria-labelledby="compare-question">
        <ChoiceCard
          spot={candidate}
          tag="New"
          onPick={() => ranker.choose('candidate')}
          autoFocus
          shortcut="Left arrow"
        />
        <span className="versus__vs" aria-hidden="true">
          vs
        </span>
        <ChoiceCard
          spot={opponent.place}
          tag={`#${opponentRank} in your list`}
          onPick={() => ranker.choose('existing')}
          shortcut="Right arrow"
        />
      </div>

      <div className="compare__footer">
        {ranker.canUndo ? (
          <button type="button" className="btn btn--secondary" onClick={ranker.undo}>
            <UndoIcon size={16} /> Undo last answer
          </button>
        ) : onBack ? (
          <button type="button" className="btn btn--secondary" onClick={onBack}>
            {backLabel}
          </button>
        ) : (
          <span />
        )}
        <span className="hint">Tip: left and right arrow keys pick a side.</span>
      </div>
    </div>
  );
}

function ChoiceCard({
  spot,
  tag,
  onPick,
  autoFocus,
  shortcut,
}: {
  spot: SpotSummary;
  tag: string;
  onPick: () => void;
  autoFocus?: boolean;
  shortcut: string;
}) {
  const style = cuisineStyle(spot.cuisine);
  const detail = [spot.cuisine, spot.neighborhood].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      className="choice"
      onClick={() => {
        sounds.choose();
        onPick();
      }}
      data-autofocus={autoFocus ? '' : undefined}
      aria-keyshortcuts={shortcut === 'Left arrow' ? 'ArrowLeft' : 'ArrowRight'}
    >
      <span className="choice__tag">{tag}</span>
      <span className="choice__swatch" style={{ background: style.base }} aria-hidden="true" />
      <span className="choice__name">{spot.name}</span>
      {detail && <span className="choice__detail">{detail}</span>}
      <span className="choice__cta">I preferred this</span>
    </button>
  );
}
