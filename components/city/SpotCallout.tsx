'use client';

import { Html } from '@react-three/drei';
import type { CSSProperties, RefObject } from 'react';

// Dark glass callout that floats over a spot: avatars of the people who
// ranked it or left memories, the name, a short line of detail, and for
// flagships a glowing rank chip. Rendered with drei <Html> into the fixed
// label layer. It stays mounted and is shown or hidden with a class, because
// mounting drei Html on hover races React.

export interface Person {
  id: string;
  name: string;
}

const AVATAR_COLORS = ['#2563EB', '#DB2777', '#7C3AED', '#0F766E', '#C2410C', '#4D7C0F', '#0369A1', '#9333EA'];

export function avatarColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

interface SpotCalloutProps {
  labelLayer: RefObject<HTMLDivElement>;
  /** Height above the group origin. */
  y: number;
  name: string;
  meta: string;
  people: readonly Person[];
  rank?: number;
  /** Glow color for the rank chip (flagships). */
  neon?: string;
  /** Compare mode line, e.g. "You: #1 | Sam: #3". */
  compare?: string;
  visible: boolean;
  selected?: boolean;
}

const NO_POINTER: CSSProperties = { pointerEvents: 'none' };

export function SpotCallout({ labelLayer, y, name, meta, people, rank, neon, compare, visible, selected }: SpotCalloutProps) {
  const shown = people.slice(0, 3);
  const more = people.length - shown.length;
  return (
    <Html center portal={labelLayer} position={[0, y, 0]} zIndexRange={selected ? [40, 30] : [29, 10]} style={NO_POINTER}>
      <div
        className={`callout${visible ? ' is-visible' : ''}${selected ? ' is-selected' : ''}`}
        aria-hidden="true"
      >
        <div className="callout__pill">
          {rank !== undefined && (
            <span className={`callout__rank${neon ? ' is-glowing' : ''}`} style={neon ? ({ ['--neon' as string]: neon } as CSSProperties) : undefined}>
              #{rank}
            </span>
          )}
          {shown.length > 0 && (
            <span className="callout__avatars">
              {shown.map((p) => (
                <span key={p.id} className="avatar" style={{ background: avatarColor(p.id) }}>
                  {initials(p.name)}
                </span>
              ))}
              {more > 0 && <span className="avatar avatar--more">+{more}</span>}
            </span>
          )}
          <span className="callout__text">
            <strong>{name}</strong>
            <span>{meta}</span>
            {compare && <span className="callout__compare">{compare}</span>}
          </span>
        </div>
        <span className="callout__stem" />
      </div>
    </Html>
  );
}
