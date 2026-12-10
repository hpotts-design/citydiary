'use client';

import { useId, useState, type FormEvent } from 'react';
import { DEMO_USERS, sendMagicLink, signInAsDemo } from '../../lib/supabase';

// Sign-in choices, used in the account menu and inside the Add dialog:
// one-click demo accounts, or a passwordless link by email.

interface SignInOptionsProps {
  currentEmail: string | null;
  onSignedIn?: () => void;
  autoFocus?: boolean;
}

export function SignInOptions({ currentEmail, onSignedIn, autoFocus }: SignInOptionsProps) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'sent' | 'error'; text?: string }>({ kind: 'idle' });
  const [pending, setPending] = useState<string | null>(null);

  const demo = async (address: string) => {
    setStatus({ kind: 'busy' });
    setPending(address);
    try {
      await signInAsDemo(address);
      setStatus({ kind: 'idle' });
      onSignedIn?.();
    } catch (e) {
      setStatus({ kind: 'error', text: `Could not sign in: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setPending(null);
    }
  };

  const onMagicLink = async (event: FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setStatus({ kind: 'error', text: 'Enter a valid email address.' });
      return;
    }
    setStatus({ kind: 'busy' });
    try {
      await sendMagicLink(value);
      setStatus({ kind: 'sent', text: `Check ${value} for a sign-in link.` });
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <div className="signin">
      <p className="signin__label">Try a demo account</p>
      <div className="signin__demos">
        {DEMO_USERS.map((user, i) => {
          const current = currentEmail === user.email;
          return (
            <button
              key={user.email}
              type="button"
              className={`btn btn--secondary${current ? ' is-current' : ''}`}
              aria-pressed={current}
              autoFocus={autoFocus && i === 0}
              disabled={status.kind === 'busy'}
              onClick={() => void demo(user.email)}
            >
              {pending === user.email ? 'Signing in…' : user.name}
            </button>
          );
        })}
      </div>

      <form className="signin__email" onSubmit={onMagicLink} noValidate>
        <label className="signin__label" htmlFor={`${id}-email`}>
          Or get a sign-in link by email
        </label>
        <div className="signin__row">
          <input
            id={`${id}-email`}
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <button type="submit" className="btn btn--secondary" disabled={status.kind === 'busy'}>
            Send link
          </button>
        </div>
      </form>

      {status.kind === 'sent' && (
        <p className="msg msg--success" role="status">
          {status.text}
        </p>
      )}
      {status.kind === 'error' && (
        <p className="msg msg--error" role="alert">
          {status.text}
        </p>
      )}
    </div>
  );
}
