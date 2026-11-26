import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { JokeView, StarView } from '@batonator/domain';
import { api } from '../api';
import { authorNames } from '../format';
import { href } from '../router';

/** What was just given: a bâton or a star (#56), both undoable for a minute. */
export type Given = { kind: 'baton'; item: JokeView } | { kind: 'star'; item: StarView };

interface Props {
  memberId: string;
  given: Given;
  onDone: () => void;
}

/** "Bâton mis à Sam. Annuler (54 s)": the 60-second window to take it back. */
export function UndoToast({ memberId, given, onDone }: Props) {
  const queryClient = useQueryClient();
  const { item } = given;
  const [deadline] = useState(() => Date.now() + item.undoMsLeft);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(item.undoMsLeft / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => {
      const left = Math.ceil((deadline - Date.now()) / 1000);
      setSecondsLeft(left);
      if (left <= 0) onDone();
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline, onDone]);

  const undo = useMutation({
    mutationFn: async () => {
      if (given.kind === 'baton') await api.undo(memberId, item.id);
      else await api.undoStar(memberId, item.id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries();
      onDone();
    },
  });

  return (
    <div className="toast" role="status">
      <span>
        {given.kind === 'baton' ? 'Bâton mis à' : 'Étoile donnée à'}{' '}
        <strong>{given.kind === 'baton' ? authorNames(item) : item.target.displayName}</strong>.{' '}
        <a
          href={given.kind === 'baton' ? href.joke(item.id) : href.member(item.target.id)}
          onClick={onDone}
        >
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
