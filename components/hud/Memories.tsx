'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { avatarColor, initials } from '../../lib/people';
import { sounds } from '../../lib/sound';
import { addMemory, deleteMemory, MAX_PHOTO_BYTES, PHOTO_TYPES, photoUrl } from '../../lib/supabase';
import type { Memory, Profile } from '../../types/citydiary';
import { CloseIcon, ImageIcon, TrashIcon } from './icons';

// Memories on a place: notes and photos people shared, newest first, and a
// form to add your own. Photos go to the public "memories" storage bucket.

interface MemoriesProps {
  placeId: string;
  memories: Memory[];
  profiles: Profile[];
  userId: string | null;
  onChanged: (message: string) => void;
  onRequestSignIn: () => void;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function Memories({ placeId, memories, profiles, userId, onChanged, onRequestSignIn }: MemoriesProps) {
  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.display_name ?? 'Someone';
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remove = async (memory: Memory) => {
    setError(null);
    try {
      await deleteMemory(memory);
      sounds.remove();
      onChanged('Memory deleted.');
    } catch (e) {
      setError(`Could not delete the memory: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setConfirming(null);
    }
  };

  return (
    <section className="section" aria-labelledby={`memories-${placeId}`}>
      <h3 id={`memories-${placeId}`} className="section-label">
        Memories
      </h3>

      {memories.length === 0 && <p className="muted">No memories here yet. Add a note or a photo to share with friends.</p>}

      <ul className="memories">
        {memories.map((m) => {
          const author = m.user_id === userId ? 'You' : nameOf(m.user_id);
          return (
            <li key={m.id} className="memory">
              {m.photo_path && (
                // Storage URLs are dynamic and user-uploaded; next/image would need remotePatterns per project.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="memory__photo"
                  src={photoUrl(m.photo_path)}
                  alt={m.body ? `Photo: ${m.body.slice(0, 100)}` : `Photo shared by ${author}`}
                  loading="lazy"
                />
              )}
              {m.body && <p className="memory__body">{m.body}</p>}
              <div className="memory__meta">
                <span className="avatar avatar--sm" style={{ background: avatarColor(m.user_id) }} aria-hidden="true">
                  {initials(nameOf(m.user_id))}
                </span>
                <span>
                  {author} · <time dateTime={m.created_at}>{dateFormat.format(new Date(m.created_at))}</time>
                </span>
                {m.user_id === userId &&
                  (confirming === m.id ? (
                    <span className="memory__confirm">
                      <button type="button" className="btn btn--danger btn--small" onClick={() => void remove(m)}>
                        Delete
                      </button>
                      <button type="button" className="btn btn--secondary btn--small" onClick={() => setConfirming(null)}>
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="icon-btn icon-btn--small memory__delete"
                      aria-label="Delete this memory"
                      onClick={() => setConfirming(m.id)}
                    >
                      <TrashIcon size={16} />
                    </button>
                  ))}
              </div>
            </li>
          );
        })}
      </ul>

      {error && (
        <p className="msg msg--error" role="alert">
          {error}
        </p>
      )}

      {userId ? (
        <MemoryForm placeId={placeId} userId={userId} onSaved={() => onChanged('Memory added.')} />
      ) : (
        <button type="button" className="btn btn--secondary" onClick={onRequestSignIn}>
          Sign in to add a memory
        </button>
      )}
    </section>
  );
}

interface MemoryFormProps {
  placeId: string | null;
  userId: string;
  onSaved: () => void;
  /** Lets a parent save the memory itself (e.g. after creating the place). */
  onSubmitDraft?: (draft: MemoryDraft) => Promise<void>;
  submitLabel?: string;
}

export interface MemoryDraft {
  body: string | null;
  photo: File | null;
}

/** Note and/or photo. Used on a place, and in the Add dialog for new places. */
export function MemoryForm({ placeId, userId, onSaved, onSubmitDraft, submitLabel = 'Add memory' }: MemoryFormProps) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const choose = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) {
      setError('Choose a JPEG, PNG, WebP or GIF photo.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError('That photo is over 5 MB. Choose a smaller one.');
      return;
    }
    setPhoto(file);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = body.trim() || null;
    if (!text && !photo) {
      setError('Write a note or add a photo.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (onSubmitDraft) await onSubmitDraft({ body: text, photo });
      else if (placeId) await addMemory(userId, placeId, text, photo);
      sounds.chime();
      setBody('');
      setPhoto(null);
      if (fileInput.current) fileInput.current.value = '';
      onSaved();
    } catch (e) {
      setError(`Could not save the memory: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="memory-form" onSubmit={submit} noValidate>
      <label className="field">
        <span className="field__label">Note</span>
        <textarea
          className="input"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What happened here? Who were you with?"
        />
      </label>

      {preview ? (
        <div className="photo-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Selected photo preview" />
          <button
            type="button"
            className="icon-btn icon-btn--small photo-preview__remove"
            aria-label="Remove photo"
            onClick={() => {
              setPhoto(null);
              if (fileInput.current) fileInput.current.value = '';
            }}
          >
            <CloseIcon size={16} />
          </button>
        </div>
      ) : null}

      {error && (
        <p className="msg msg--error" role="alert">
          {error}
        </p>
      )}

      <div className="memory-form__actions">
        <input
          ref={fileInput}
          id={`${id}-photo`}
          className="sr-only"
          type="file"
          accept={PHOTO_TYPES.join(',')}
          onChange={(e) => choose(e.target.files?.[0])}
        />
        <label htmlFor={`${id}-photo`} className="btn btn--secondary">
          <ImageIcon size={16} /> {photo ? 'Change photo' : 'Add photo'}
        </label>
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
