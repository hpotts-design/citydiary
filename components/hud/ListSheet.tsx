'use client';

import type { ReactNode } from 'react';
import { sounds } from '../../lib/sound';
import type { Place } from '../../types/citydiary';
import { CUISINE_STYLES, cuisineCategory, cuisineStyle, type CuisineCategory } from '../map/cuisine';
import { CloseIcon, PinIcon } from './icons';

// The list beside the map (a bottom sheet on phones). It is also the
// keyboard and screen-reader way to explore everything the map shows.

export interface ListRow {
  place: Place;
  rank: number;
  /** Right-hand detail, e.g. "Storefront" or "You #1 · Sam #3". */
  detail: string;
  variant: 'normal' | 'consensus' | 'blueprint';
}

interface ListSheetProps {
  title: string;
  rows: ListRow[];
  memoryPlaces: Array<{ place: Place; count: number }>;
  selectedId: string | null;
  onSelect: (placeId: string) => void;
  onClose: () => void;
  live: boolean;
  /** Compare bar, shown above the list in compare mode. */
  header?: ReactNode;
  emptyText: string;
}

export function ListSheet({ title, rows, memoryPlaces, selectedId, onSelect, onClose, live, header, emptyText }: ListSheetProps) {
  const categories = [...new Set(rows.map((r) => cuisineCategory(r.place.cuisine)))] as CuisineCategory[];
  const pick = (id: string) => {
    sounds.select();
    onSelect(id);
  };

  return (
    <section className="glass glass--strong sheet sheet--list" aria-labelledby="list-title" data-map-obstacle>
      <header className="sheet__header">
        <h2 id="list-title" className="sheet__title">
          {title}
        </h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close list">
          <CloseIcon />
        </button>
      </header>

      <div className="sheet__body">
        {header}

        <h3 className="section-label">Food rankings</h3>
        {rows.length === 0 ? (
          <p className="muted empty">{emptyText}</p>
        ) : (
          <ol className="rows">
            {rows.map((row) => {
              const selected = row.place.id === selectedId;
              return (
                <li key={row.place.id}>
                  <button
                    type="button"
                    className={`row${selected ? ' is-selected' : ''}${row.variant === 'blueprint' ? ' row--friend' : ''}`}
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => pick(row.place.id)}
                  >
                    <span className={`rank-badge${row.rank <= 3 && row.variant !== 'blueprint' ? ' rank-badge--top' : ''}`}>
                      {row.variant === 'blueprint' ? '–' : row.rank}
                    </span>
                    <span className="row__text">
                      <span className="row__name">{row.place.name}</span>
                      <span className="row__meta">
                        <span className="dot" style={{ background: cuisineStyle(row.place.cuisine).base }} aria-hidden="true" />
                        {[row.place.cuisine, row.place.neighborhood].filter(Boolean).join(' · ') || 'Restaurant'}
                      </span>
                    </span>
                    <span className="row__detail">{row.detail}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {memoryPlaces.length > 0 && (
          <>
            <h3 className="section-label">Memories</h3>
            <ul className="rows">
              {memoryPlaces.map(({ place, count }) => {
                const selected = place.id === selectedId;
                return (
                  <li key={place.id}>
                    <button
                      type="button"
                      className={`row${selected ? ' is-selected' : ''}`}
                      aria-current={selected ? 'true' : undefined}
                      onClick={() => pick(place.id)}
                    >
                      <span className="rank-badge rank-badge--memory" aria-hidden="true">
                        <PinIcon size={16} />
                      </span>
                      <span className="row__text">
                        <span className="row__name">{place.name}</span>
                        <span className="row__meta">{place.neighborhood ?? 'New York'}</span>
                      </span>
                      <span className="row__detail">
                        {count} {count === 1 ? 'memory' : 'memories'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {categories.length > 0 && (
          <details className="color-key">
            <summary>Color key</summary>
            <ul>
              {categories.map((c) => (
                <li key={c}>
                  <span className="dot" style={{ background: CUISINE_STYLES[c].base }} aria-hidden="true" />
                  {CUISINE_STYLES[c].label}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <footer className="sheet__footer">
        <span className={`live-dot${live ? ' is-on' : ''}`} aria-hidden="true" />
        <span className="muted small">{live ? 'Live: changes from friends appear as they happen' : 'Connecting to live updates…'}</span>
      </footer>
    </section>
  );
}
