import { useEffect, useRef } from 'react';
import { RULES, type MemberView } from '@batonator/domain';
import { Avatar } from './Avatar';

// What the "give a bâton" and "give a star" dialogs share.

/** A modal dialog that opens as soon as it is mounted. */
export function useModal() {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
  }, []);
  return dialog;
}

/** Moves the focus to the first field in error, in the order given. */
export function focusFirst(dialog: HTMLDialogElement | null, selectors: (string | false)[]) {
  const selector = selectors.find(Boolean);
  if (selector) dialog?.querySelector<HTMLElement>(selector)?.focus();
}

interface MemberChoiceProps {
  /** Radio group name; its error gets the id `<name>-error`. */
  name: string;
  legend: string;
  members: MemberView[] | undefined;
  /** Who is giving: their own name says "auto-dénonciation". */
  memberId: string;
  value: string;
  onChange: (id: string) => void;
  error: string | null;
}

/** The teammates as radio pills, with their avatar. */
export function MemberChoice({
  name,
  legend,
  members,
  memberId,
  value,
  onChange,
  error,
}: MemberChoiceProps) {
  return (
    <fieldset className="who" aria-describedby={error ? `${name}-error` : undefined}>
      <legend>{legend}</legend>
      <div className="who-list">
        {members?.map((m) => (
          <label key={m.id} className="who-option">
            <input
              type="radio"
              name={name}
              value={m.id}
              checked={value === m.id}
              onChange={() => onChange(m.id)}
            />
            <Avatar member={m} size="s" />
            {m.id === memberId ? `${m.displayName} (auto-dénonciation)` : m.displayName}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} className="field-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

interface TextAreaFieldProps {
  id: string;
  label: string;
  value: string;
  max: number;
  placeholder?: string;
  onChange: (value: string) => void;
  error: string | null;
}

/** A labelled textarea with its character counter and its own error message. */
export function TextAreaField({
  id,
  label,
  value,
  max,
  placeholder,
  onChange,
  error,
}: TextAreaFieldProps) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        rows={3}
        maxLength={max}
        placeholder={placeholder}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-count${error ? ` ${id}-error` : ''}`}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-count`} className="muted small counter">
        {value.length} / {max}
      </p>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </>
  );
}

interface FormFooterProps {
  error: Error | null;
  pending: boolean;
  submitLabel: string;
  cancelLabel?: string;
  onClose: () => void;
}

/** The server's message, then Annuler and the submit button. */
export function FormFooter({
  error,
  pending,
  submitLabel,
  cancelLabel = 'Annuler',
  onClose,
}: FormFooterProps) {
  return (
    <>
      {error && (
        <p className="error" role="alert">
          {error.message}
        </p>
      )}
      <div className="row end">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          {cancelLabel}
        </button>
        <button type="submit" className="btn btn-red" disabled={pending}>
          {submitLabel}
        </button>
      </div>
    </>
  );
}

/** What the joke was about: asked before the joke, so the joke reads with its setup. */
export function ContextField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <label htmlFor={id}>Le contexte (facultatif)</label>
      <input
        id={id}
        maxLength={RULES.contextMax}
        placeholder="À propos du PC mis dans le riz pour sa batterie…"
        value={value}
        aria-describedby={`${id}-help`}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-help`} className="muted small">
        De quoi on parlait ? Pour que la blague se comprenne.
      </p>
    </>
  );
}
