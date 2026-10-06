import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { JokeView } from '@batonator/domain';
import { api } from '../api';
import { href } from '../router';

interface Props {
  memberId: string;
  baton: JokeView;
  onDone: () => void;
}

/** "Bâton planté. Annuler (54 s)": the 60-second window to take it back. */
export function UndoToast({ memberId, baton, onDone }: Props) {
  const queryClient = useQueryClient();
  const [deadline] = useState(() => Date.now() + baton.undoMsLeft);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(baton.undoMsLeft / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => {
      const left = Math.ceil((deadline - Date.now()) / 1000);
      setSecondsLeft(left);
      if (left <= 0) onDone();
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline, onDone]);

  const undo = useMutation({
    mutationFn: () => api.undo(memberId, baton.id),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      onDone();
    },
  });

  return (
    <div className="toast" role="status">
      <span>
        Bâton planté sur <strong>{baton.target.displayName}</strong>.{' '}
        <a href={href.joke(baton.id)} onClick={onDone}>
          Voir
        </a>
      </span>
      <button
        type="button"
        className="btn btn-small"
        disabled={undo.isPending || secondsLeft <= 0}
        onClick={() => undo.mutate()}
      >
        Annuler ({Math.max(0, secondsLeft)} s)
      </button>
      {undo.isError && <span className="error">{undo.error.message}</span>}
    </div>
  );
}
