'use client';

import { useEffect, useId, useRef } from 'react';
import { EVERYONE, type ViewKey } from '../../lib/cityViews';
import { avatarColor, initials } from '../../lib/people';
import { setMuted, sounds, useMuted } from '../../lib/sound';
import { signOut } from '../../lib/supabase';
import type { Profile } from '../../types/citydiary';
import { ChevronDownIcon, UserIcon, VolumeIcon, VolumeOffIcon } from './icons';
import { SignInOptions } from './SignIn';

// Top of the screen, three separate glass pieces so the map shows between
// them: the brand, the "whose list" chips, and sound + account on the right.

interface TopBarProps {
  profiles: Profile[];
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  sessionReady: boolean;
  view: ViewKey;
  onViewChange: (view: ViewKey) => void;
  /** Chips are hidden in compare mode (the compare bar picks people). */
  showChips: boolean;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  /** Why the menu was opened for the user, e.g. "Sign in to add places." */
  menuReason: string | null;
}

export function TopBar(props: TopBarProps) {
  const { profiles, userId, view, onViewChange, showChips } = props;
  const muted = useMuted();
  // Everyone and You as chips; everyone else in one picker, so the bar
  // stays the same size however many friends there are.
  const views: Array<{ key: ViewKey; label: string }> = [
    { key: EVERYONE, label: 'Everyone' },
    ...(userId && profiles.some((p) => p.id === userId) ? [{ key: userId, label: 'You' }] : []),
  ];
  const friends = profiles.filter((p) => p.id !== userId);
  const friendSelected = friends.some((p) => p.id === view);

  return (
    <header className="topbar">
      <div className="glass brand" data-map-obstacle>
        <span className="brand__logo" aria-hidden="true">
          🏙️
        </span>
        <h1 className="brand__name">CityDiary</h1>
      </div>

      {showChips && (
        <nav className="glass chips" aria-label="Whose places to show" data-map-obstacle>
          {views.map((v) => (
            <button
              key={v.key}
              type="button"
              className={`chip${v.key === view ? ' is-selected' : ''}`}
              aria-pressed={v.key === view}
              onClick={() => {
                sounds.click();
                onViewChange(v.key);
              }}
            >
              {v.label}
            </button>
          ))}
          {friends.length > 0 && (
            <label className={`chip chip--select${friendSelected ? ' is-selected' : ''}`}>
              <span className="sr-only">Show a friend's places</span>
              <select
                value={friendSelected ? view : ''}
                onChange={(e) => {
                  if (!e.target.value) return;
                  sounds.click();
                  onViewChange(e.target.value);
                }}
              >
                <option value="" disabled>
                  Friends
                </option>
                {friends.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
              <ChevronDownIcon size={16} />
            </label>
          )}
        </nav>
      )}

      <div className="topbar__end">
        <button
          type="button"
          className="glass round-btn"
          data-map-obstacle
          aria-pressed={muted}
          aria-label={muted ? 'Turn sounds on' : 'Turn sounds off'}
          title={muted ? 'Sounds off' : 'Sounds on'}
          onClick={() => {
            setMuted(!muted);
            if (muted) sounds.click();
          }}
        >
          {muted ? <VolumeOffIcon /> : <VolumeIcon />}
        </button>
        <AccountMenu {...props} />
      </div>
    </header>
  );
}

function AccountMenu({ userId, userName, userEmail, sessionReady, menuOpen, onMenuOpenChange, menuReason }: TopBarProps) {
  const menuId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) onMenuOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onMenuOpenChange(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen, onMenuOpenChange]);

  const name = userName ?? userEmail;
  return (
    <div className="account" ref={wrapper}>
      <button
        ref={button}
        type="button"
        className="glass account__button"
        data-map-obstacle
        aria-expanded={menuOpen}
        aria-controls={menuId}
        onClick={() => onMenuOpenChange(!menuOpen)}
      >
        {name && userId ? (
          <span className="avatar avatar--md" style={{ background: avatarColor(userId) }} aria-hidden="true">
            {initials(name)}
          </span>
        ) : (
          <UserIcon size={18} />
        )}
        <span className="account__label">{!sessionReady ? 'Checking…' : name ?? 'Sign in'}</span>
        <ChevronDownIcon size={16} />
      </button>

      {menuOpen && (
        <div id={menuId} className="glass glass--strong popover" role="region" aria-label="Account" data-map-obstacle>
          {userEmail ? (
            <>
              <p className="popover__title">Signed in as {name}</p>
              <p className="muted small">{userEmail}</p>
              <hr className="divider" />
              <p className="signin__label">Switch account</p>
            </>
          ) : (
            <>
              <p className="popover__title">Sign in</p>
              {menuReason && <p className="muted small">{menuReason}</p>}
            </>
          )}
          <SignInOptions currentEmail={userEmail} onSignedIn={() => onMenuOpenChange(false)} autoFocus />
          {userEmail && (
            <div className="popover__footer">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={async () => {
                  await signOut();
                  onMenuOpenChange(false);
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
