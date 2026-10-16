import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RULES, type StarView } from '@batonator/domain';
import { api } from '../api';
import { focusFirst, FormFooter, MemberChoice, TextAreaField, useModal } from './GiveForm';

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
  const dialog = useModal();
  // One key per opened form: a double click or a network retry gives one star only.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [targetId, setTargetId] = useState(initialTargetId);
  const [reason, setReason] = useState('');
  const [shown, setShown] = useState(false);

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
      focusFirst(dialog.current, [
        !!errors.target && 'input[name="star-target"]',
        !!errors.reason && '#star-reason',
      ]);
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

        <MemberChoice
          name="star-target"
          legend="Qui a fait la boulette ?"
          members={members.data}
          memberId={memberId}
          value={targetId}
          onChange={setTargetId}
          error={shown ? errors.target : null}
        />

        <TextAreaField
          id="star-reason"
          label="Pourquoi ?"
          value={reason}
          max={RULES.starReasonMax}
          placeholder="Un gros bug laissé en prod, un service oublié qui coûte cher…"
          onChange={setReason}
          error={shown ? errors.reason : null}
        />

        <FormFooter
          error={give.error}
          pending={give.isPending}
          submitLabel="Donner l’étoile"
          onClose={onClose}
        />
      </form>
    </dialog>
  );
}
