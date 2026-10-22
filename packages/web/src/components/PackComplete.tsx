import { useEffect, useRef } from 'react';
import type { MemberView } from '@batonator/domain';
import { useWords } from '../themes';
import { ordinal } from '../themes/words';
import { Avatar } from './Avatar';
import { Tally } from './Tally';

interface Props {
  member: MemberView;
  /** The count that completed a pack: 5, 10, 15… */
  count: number;
  onClose: () => void;
}

/** The fifth bâton crosses the pack: a short celebration, dressed by the theme. */
export function PackComplete({ member, count, onClose }: Props) {
  const words = useWords();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
  }, []);
  const pack = count / 5;

  return (
    <dialog ref={dialog} className="dialog moment" aria-labelledby="moment-title" onClose={onClose}>
      <div className="moment-confetti" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} style={{ '--i': i } as React.CSSProperties} />
        ))}
      </div>
      <div className="moment-body">
        <p className="moment-kicker">{pack > 1 ? `${ordinal(pack)} paquet` : 'Premier paquet'}</p>
        <h2 id="moment-title" className="moment-title">
          {words.packCompleteTitle}
        </h2>
        <div className="moment-tally">
          <Avatar member={member} />
          <Tally count={5} />
        </div>
        <p className="moment-line">{words.packCompleteLine(member.displayName, count)}</p>
        <button type="button" className="btn btn-red" onClick={onClose} autoFocus>
          {words.packCompleteClose}
        </button>
      </div>
    </dialog>
  );
}
