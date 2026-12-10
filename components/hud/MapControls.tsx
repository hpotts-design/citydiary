'use client';

import type { RefObject } from 'react';
import { sounds } from '../../lib/sound';
import { LocateIcon } from './icons';

// Round glass buttons over the map: a compass that turns with the map (press
// it to face north) and recenter (back to the overview, same as Esc).

interface MapControlsProps {
  compassRef: RefObject<HTMLSpanElement | null>;
  onNorth: () => void;
  onRecenter: () => void;
}

export function MapControls({ compassRef, onNorth, onRecenter }: MapControlsProps) {
  return (
    <div className="map-controls" data-map-obstacle>
      <button
        type="button"
        className="glass round-btn"
        aria-label="Face north"
        title="Face north"
        onClick={() => {
          sounds.click();
          onNorth();
        }}
      >
        <span ref={compassRef} className="compass" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24">
            <path d="M12 2.5l3.2 9.5h-6.4z" fill="#DC2626" />
            <path d="M12 21.5L8.8 12h6.4z" fill="#94A3B8" />
          </svg>
          <span className="compass__n">N</span>
        </span>
      </button>
      <button
        type="button"
        className="glass round-btn"
        aria-label="Show all places (Esc)"
        title="Show all places (Esc)"
        onClick={() => {
          sounds.click();
          onRecenter();
        }}
      >
        <LocateIcon />
      </button>
    </div>
  );
}
