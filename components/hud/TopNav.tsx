'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { DEMO_USERS, sendMagicLink, signInAsDemo, signOut } from '../../lib/supabase';
import { ChevronDownIcon, PlusIcon, UserIcon } from './icons';

// Floating header: brand, account switcher (demo accounts in one click, or a
// passwordless magic link by email), and the main "Rank a spot" action.

interface TopNavProps {
  userName: string | null;
  userEmail: string | null;
  sessionReady: boolean;
  onRankSpot: () => void;
  /** Lets other parts of the page open the account menu, e.g. "Sign in to rank". */
  accountMenuRequest: number;
}

export function TopNav({ userName, userEmail, sessionReady, onRankSpot, accountMenuRequest }: TopNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const signedIn = userEmail !== null;

  useEffect(() => {
    if (accountMenuRequest > 0) {
      setReason('Sign in to rank and edit spots.');
      setMenuOpen(true);
    }
  }, [accountMenuRequest]);

  const onCta = () => {
    if (signedIn) {
      onRankSpot();
    } else {
      setReason('Sign in to rank a spot.');
      setMenuOpen(true);
    }
  };

  return (
    <header className="glass topnav">
      <div className="topnav__brand">
        <span className="logo" aria-hidden="true">
          🏙️
        </span>
        <div>
          <p className="topnav__title">CityDiary</p>
          <p className="topnav__tagline">Your New York, one place at a time</p>
        </div>
      </div>

      <div className="topnav__actions">
        <AccountMenu
          open={menuOpen}
          setOpen={(next) => {
            setMenuOpen(next);
            if (!next) setReason(null);
          }}
          reason={reason}
          userName={userName}
          userEmail={userEmail}
          sessionReady={sessionReady}
        />
        <button type="button" className="btn btn--primary" onClick={onCta}>
          <PlusIcon size={16} /> Rank a spot
        </button>
      </div>
    </header>
  );
}

function AccountMenu({
  open,
  setOpen,
  reason,
  userName,
  userEmail,
  sessionReady,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  reason: string | null;
  userName: string | null;
  userEmail: string | null;
  sessionReady: boolean;
}) {
  const menuId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'sent' | 'error'; text?: string }>({ kind: 'idle' });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    wrapper.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  const run = async (task: () => Promise<void>, done?: string) => {
    setStatus({ kind: 'busy' });
    try {
      await task();
      if (done) setStatus({ kind: 'sent', text: done });
      else {
        setStatus({ kind: 'idle' });
        setOpen(false);
      }
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    }
  };

  const onMagicLink = (event: FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setStatus({ kind: 'error', text: 'Enter a valid email address.' });
      return;
    }
    void run(() => sendMagicLink(value), `Check ${value} for a sign-in link.`);
  };

  const label = !sessionReady ? 'Checking sign-in' : userName ?? userEmail ?? 'Sign in';

  return (
    <div className="account" ref={wrapper}>
      <button
        ref={button}
        type="button"
        className="btn btn--secondary"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
      >
        <UserIcon size={16} />
        <span>
          {userEmail && <span className="account__prefix">Signed in as </span>}
          {label}
        </span>
        <ChevronDownIcon size={16} />
      </button>

      {open && (
        <div id={menuId} className="glass popover" role="region" aria-label="Account">
          {reason && <p className="notice">{reason}</p>}

          <p className="popover__heading">Try a demo account</p>
          <div className="demo-users">
            {DEMO_USERS.map((demo, i) => {
              const current = userEmail === demo.email;
              return (
                <button
                  key={demo.email}
                  type="button"
                  className={`btn btn--secondary${current ? ' is-current' : ''}`}
                  aria-pressed={current}
                  data-autofocus={i === 0 ? '' : undefined}
                  disabled={status.kind === 'busy'}
                  onClick={() => void run(() => signInAsDemo(demo.email))}
                >
                  {demo.name}
                </button>
              );
            })}
          </div>

          <form className="magic" onSubmit={onMagicLink} noValidate>
            <label className="popover__heading" htmlFor={`${menuId}-email`}>
              Or get a sign-in link by email
            </label>
            <div className="magic__row">
              <input
                id={`${menuId}-email`}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <button type="submit" className="btn btn--secondary" disabled={status.kind === 'busy'}>
                Email me a link
              </button>
            </div>
          </form>

          {status.kind === 'sent' && (
            <p className="success" role="status">
              {status.text}
            </p>
          )}
          {status.kind === 'error' && (
            <p className="error" role="alert">
              {status.text}
            </p>
          )}

          {userEmail && (
            <div className="popover__footer">
              <button type="button" className="btn btn--secondary" onClick={() => void run(signOut)}>
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
