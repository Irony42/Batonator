import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RULES, type StarView } from '@batonator/domain';
import { api } from '../api';
import { Avatar } from './Avatar';

interface Props {
  memberId: string;
  onClose: () => void;
  onGiven: (star: StarView) => void;
  /** Chosen in advance, when the form opens from a teammate's page. */
  initialTargetId?: string;
}

/** A star for a blunder (#56): who, and why. No vote. */
export function GiveStar({ memberId, onClose, onGiven, initialTargetId = '' }: Props) {
  const queryClient = useQueryClient();
  const members = useQuery({ queryKey: ['members'], queryFn: api.members });
  const dialog = useRef<HTMLDialogElement>(null);
  // One key per opened form: a double click or a network retry gives one star only.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [targetId, setTargetId] = useState(initialTargetId);
  const [reason, setReason] = useState('');
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
  }, []);

  const give = useMutation({
    mutationFn: () => api.giveStar(memberId, { targetId, reason }, idempotencyKey),
    onSuccess: (star) => {
      void queryClient.invalidateQueries();
      onGiven(star);
    },
  });

  const errors = {
    target: targetId ? null : 'Choisis qui a fait la boulette.',
    reason:
      reason.trim().length >= RULES.starReasonMin
        ? null
        : `Dis pourquoi : ${RULES.starReasonMin} caractères au moins.`,
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShown(true);
    if (errors.target || errors.reason) {
      const first = errors.target
        ? dialog.current?.querySelector<HTMLInputElement>('input[name="star-target"]')
        : dialog.current?.querySelector<HTMLTextAreaElement>('#star-reason');
      first?.focus();
      return;
    }
    give.mutate();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="star-title" onClose={onClose}>
      <form className="give" onSubmit={submit} noValidate>
        <p className="give-kicker" aria-hidden="true">
          Une boulette ? Une étoile.
        </p>
        <h2 id="star-title" className="hand">
          Donner une étoile
        </h2>

        <fieldset
          className="who"
          aria-describedby={shown && errors.target ? 'star-target-error' : undefined}
        >
          <legend>Qui a fait la boulette ?</legend>
          <div className="who-list">
            {members.data?.map((m) => (
              <label key={m.id} className="who-option">
                <input
                  type="radio"
                  name="star-target"
                  value={m.id}
                  checked={targetId === m.id}
                  onChange={() => setTargetId(m.id)}
                />
                <Avatar member={m} size="s" />
                {m.id === memberId ? `${m.displayName} (auto-dénonciation)` : m.displayName}
              </label>
            ))}
          </div>
          {shown && errors.target && (
            <p id="star-target-error" className="field-error">
              {errors.target}
            </p>
          )}
        </fieldset>

        <label htmlFor="star-reason">Pourquoi ?</label>
        <textarea
          id="star-reason"
          rows={3}
          maxLength={RULES.starReasonMax}
          placeholder="Un gros bug laissé en prod, un service oublié qui coûte cher…"
          value={reason}
          aria-invalid={shown && errors.reason ? true : undefined}
          aria-describedby={`star-reason-count${shown && errors.reason ? ' star-reason-error' : ''}`}
          onChange={(e) => setReason(e.target.value)}
        />
        <p id="star-reason-count" className="muted small counter">
          {reason.length} / {RULES.starReasonMax}
        </p>
        {shown && errors.reason && (
          <p id="star-reason-error" className="field-error">
            {errors.reason}
          </p>
        )}

        {give.isError && (
          <p className="error" role="alert">
            {give.error.message}
          </p>
        )}

        <div className="row end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-red" disabled={give.isPending}>
            Donner l’étoile
          </button>
        </div>
      </form>
    </dialog>
  );
}
