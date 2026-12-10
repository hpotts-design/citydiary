'use client';

import { useState } from 'react';
import { EVERYONE, type ListEntry, type ViewKey } from '../../lib/cityViews';
import type { Profile } from '../../types/crumbtrail';
import { CUISINE_STYLES, cuisineCategory, cuisineStyle, type CuisineCategory } from '../city/cuisine';
import { TIER_LABELS, tierForRank } from '../city/RestaurantBuilding';
import { ChevronDownIcon } from './icons';

// The same ranking as the 3D city, as a list. It is the keyboard and
// screen-reader way to explore the city, and holds the view switcher and the
// cuisine color key.

interface RankingPanelProps {
  view: ViewKey;
  onViewChange: (view: ViewKey) => void;
  profiles: Profile[];
  userId: string | null;
  entries: ListEntry[];
  selectedId: string | null;
  onSelect: (placeId: string) => void;
  live: boolean;
}

export function RankingPanel({ view, onViewChange, profiles, userId, entries, selectedId, onSelect, live }: RankingPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const categories = [...new Set(entries.map((e) => cuisineCategory(e.place.cuisine)))] as CuisineCategory[];
  const views: Array<{ key: ViewKey; label: string }> = [
    { key: EVERYONE, label: 'Everyone' },
    ...profiles.map((p) => ({ key: p.id, label: p.id === userId ? `${p.display_name} (you)` : p.display_name })),
  ];

  return (
    <section className={`glass panel${collapsed ? ' panel--collapsed' : ''}`} aria-labelledby="panel-title">
      <header className="panel__header">
        <h2 id="panel-title">Rankings</h2>
        <button
          type="button"
          className="icon-btn panel__toggle"
          aria-expanded={!collapsed}
          aria-controls="panel-body"
          aria-label={collapsed ? 'Show rankings' : 'Hide rankings'}
          onClick={() => setCollapsed(!collapsed)}
        >
          <ChevronDownIcon />
        </button>
      </header>

      <div id="panel-body" className="panel__body" hidden={collapsed}>
        <div className="segmented" role="group" aria-label="Whose list to show">
          {views.map((v) => (
            <button
              key={v.key}
              type="button"
              className={`segmented__item${v.key === view ? ' is-selected' : ''}`}
              aria-pressed={v.key === view}
              onClick={() => onViewChange(v.key)}
            >
              {v.label}
            </button>
          ))}
        </div>

        {entries.length === 0 ? (
          <p className="muted empty">No spots in this list yet. Use Rank a spot to add one.</p>
        ) : (
          <ol className="ranking-list">
            {entries.map((entry) => {
              const style = cuisineStyle(entry.place.cuisine);
              const selected = entry.place.id === selectedId;
              return (
                <li key={entry.place.id}>
                  <button
                    type="button"
                    className={`ranking-item${selected ? ' is-selected' : ''}`}
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => onSelect(entry.place.id)}
                  >
                    <span className="ranking-item__rank">{entry.rank}</span>
                    <span className="ranking-item__text">
                      <span className="ranking-item__name">{entry.place.name}</span>
                      <span className="ranking-item__meta">
                        <span className="swatch" style={{ background: style.base }} aria-hidden="true" />
                        {entry.place.cuisine ?? 'Restaurant'}
                        {entry.place.neighborhood ? ` · ${entry.place.neighborhood}` : ''}
                      </span>
                    </span>
                    <span className="ranking-item__tier">{TIER_LABELS[tierForRank(entry.rank)]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        <footer className="panel__footer">
          <ul className="legend" aria-label="Cuisine colors">
            {categories.map((c) => (
              <li key={c}>
                <span className="swatch" style={{ background: CUISINE_STYLES[c].base }} aria-hidden="true" />
                {CUISINE_STYLES[c].label}
              </li>
            ))}
          </ul>
          <p className="live">
            <span className={`live__dot${live ? ' is-on' : ''}`} aria-hidden="true" />
            {live ? 'Live: changes appear as they happen' : 'Connecting to live updates'}
          </p>
        </footer>
      </div>
    </section>
  );
}
