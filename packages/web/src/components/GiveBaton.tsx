import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, RULES, type JokeView } from '@batonator/domain';
import { api } from '../api';
import { todayUtc } from '../format';

interface Props {
  memberId: string;
  onClose: () => void;
  onGiven: (baton: JokeView) => void;
}

export function GiveBaton({ memberId, onClose, onGiven }: Props) {
  const queryClient = useQueryClient();
  const members = useQuery({ queryKey: ['members'], queryFn: api.members });
  const dialog = useRef<HTMLDialogElement>(null);
  // One key per opened form: a double click or a network retry plants one bâton only.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const today = todayUtc();
  const [targetId, setTargetId] = useState('');
  const [quote, setQuote] = useState('');
  const [context, setContext] = useState('');
  const [jokeDate, setJokeDate] = useState(today);
  const [witnesses, setWitnesses] = useState<string[]>([]);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
  }, []);

  const give = useMutation({
    mutationFn: () =>
      api.give(memberId, { targetId, quote, context, jokeDate, witnesses }, idempotencyKey),
    onSuccess: (baton) => {
      void queryClient.invalidateQueries();
      onGiven(baton);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    give.mutate();
  };

  const others = (members.data ?? []).filter((m) => m.id !== targetId);

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="give-title" onClose={onClose}>
      <form className="give" onSubmit={submit}>
        <h2 id="give-title" className="hand">
          Mettre un bâton
        </h2>

        <label htmlFor="give-target">Qui a fait la blague ?</label>
        <select
          id="give-target"
          required
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
        >
          <option value="">Choisir…</option>
          {members.data?.map((m) => (
            <option key={m.id} value={m.id}>
              {m.id === memberId ? `${m.displayName} (auto-dénonciation)` : m.displayName}
            </option>
          ))}
        </select>

        <label htmlFor="give-quote">La blague, mot pour mot</label>
        <textarea
          id="give-quote"
          required
          rows={3}
          minLength={RULES.quoteMin}
          maxLength={RULES.quoteMax}
          value={quote}
          onChange={(e) => setQuote(e.target.value)}
        />
        <p className="muted small counter">
          {quote.length} / {RULES.quoteMax}
        </p>

        <label htmlFor="give-context">Contexte (facultatif)</label>
        <input
          id="give-context"
          maxLength={RULES.contextMax}
          placeholder="En daily, pendant la revue de code…"
          value={context}
          onChange={(e) => setContext(e.target.value)}
        />

        <label htmlFor="give-date">Quand ?</label>
        <input
          id="give-date"
          type="date"
          required
          min={addDays(today, -RULES.backdateDays)}
          max={today}
          value={jokeDate}
          onChange={(e) => setJokeDate(e.target.value)}
        />

        {others.length > 0 && (
          <fieldset className="witnesses">
            <legend>Témoins (facultatif)</legend>
            {others.map((m) => (
              <label key={m.id} className="check">
                <input
                  type="checkbox"
                  checked={witnesses.includes(m.id)}
                  onChange={(e) =>
                    setWitnesses((current) =>
                      e.target.checked ? [...current, m.id] : current.filter((id) => id !== m.id),
                    )
                  }
                />
                {m.displayName}
              </label>
            ))}
          </fieldset>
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
            Planter le bâton
          </button>
        </div>
      </form>
    </dialog>
  );
}
