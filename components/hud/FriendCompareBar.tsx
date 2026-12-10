'use client';

import { useId } from 'react';
import type { Profile } from '../../types/citydiary';
import { COMPARE_COLORS } from '../map/spots';

// Compare mode header: pick two people, see how alike their food rankings
// are (Taste match, from the taste-match Edge Function: Spearman rank
// correlation over the places both ranked), and a key for what the map shows.

interface FriendCompareBarProps {
  profiles: Profile[];
  userId: string | null;
  base: string;
  friend: string;
  onBaseChange: (id: string) => void;
  onFriendChange: (id: string) => void;
  percent: number | null;
  shared: number;
  loading: boolean;
}

export function FriendCompareBar({
  profiles,
  userId,
  base,
  friend,
  onBaseChange,
  onFriendChange,
  percent,
  shared,
  loading,
}: FriendCompareBarProps) {
  const id = useId();
  const nameOf = (pid: string) => (pid === userId ? 'You' : profiles.find((p) => p.id === pid)?.display_name ?? 'Someone');
  const option = (p: Profile) => (
    <option key={p.id} value={p.id}>
      {p.id === userId ? `${p.display_name} (you)` : p.display_name}
    </option>
  );

  return (
    <section className="compare-bar" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="sr-only">
        Compare tastes
      </h2>
      <div className="compare-bar__people">
        <label className="select">
          <span className="sr-only">First person</span>
          <select className="input" value={base} onChange={(e) => onBaseChange(e.target.value)}>
            {profiles.filter((p) => p.id !== friend).map(option)}
          </select>
        </label>
        <span className="muted">and</span>
        <label className="select">
          <span className="sr-only">Second person</span>
          <select className="input" value={friend} onChange={(e) => onFriendChange(e.target.value)}>
            {profiles.filter((p) => p.id !== base).map(option)}
          </select>
        </label>
      </div>

      <div className="match" aria-live="polite">
        <p className="match__value">{loading ? '…' : percent === null ? '—' : `${percent}%`}</p>
        <div>
          <p className="match__label">Taste match</p>
          <p className="muted small">
            {shared < 2
              ? `Needs at least 2 places they both ranked (${shared} so far).`
              : `Based on ${shared} places they both ranked.`}
          </p>
        </div>
      </div>

      <ul className="key" aria-label="Map key">
        <li>
          <span className="key__swatch key__swatch--both" aria-hidden="true" />
          Both ranked: tower with a blue and pink beacon
        </li>
        <li>
          <span className="key__swatch" style={{ background: '#64748B' }} aria-hidden="true" />
          Only {nameOf(base)}: solid tower
        </li>
        <li>
          <span className="key__swatch key__swatch--ghost" style={{ borderColor: COMPARE_COLORS.friend }} aria-hidden="true" />
          Only {nameOf(friend)}: see-through tower
        </li>
      </ul>
    </section>
  );
}
