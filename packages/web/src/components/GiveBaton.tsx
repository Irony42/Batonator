import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, RULES, type JokeView } from '@batonator/domain';
import { api } from '../api';
import { todayUtc } from '../format';
import { useWords } from '../themes';
import { Avatar } from './Avatar';

interface Props {
  memberId: string;
  onClose: () => void;
  onGiven: (baton: JokeView) => void;
  /** Author chosen in advance, when the form opens from a teammate's row or profile. */
  initialTargetId?: string;
}

export function GiveBaton({ memberId, onClose, onGiven, initialTargetId = '' }: Props) {
  const words = useWords();
  const queryClient = useQueryClient();
  const members = useQuery({ queryKey: ['members'], queryFn: api.members });
  const dialog = useRef<HTMLDialogElement>(null);
  // One key per opened form: a double click or a network retry plants one bâton only.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const today = todayUtc();
  const [targetId, setTargetId] = useState(initialTargetId);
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

  // The app's own messages, next to each field, instead of the browser's (in its own language).
  const [shown, setShown] = useState(false);
  const errors = {
    target: targetId ? null : 'Choisis qui a fait la blague.',
    quote:
      quote.trim().length >= RULES.quoteMin
        ? null
        : `Écris la blague : ${RULES.quoteMin} caractères au moins.`,
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShown(true);
    if (errors.target || errors.quote) {
      const first = errors.target
        ? dialog.current?.querySelector<HTMLInputElement>('input[name="give-target"]')
        : dialog.current?.querySelector<HTMLTextAreaElement>('#give-quote');
      first?.focus();
      return;
    }
    give.mutate();
  };

  const others = (members.data ?? []).filter((m) => m.id !== targetId);
  const fullWitnesses = witnesses.length >= RULES.maxWitnesses;

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="give-title" onClose={onClose}>
      <form className="give" onSubmit={submit} noValidate>
        <p className="give-kicker" aria-hidden="true">
          {words.giveKicker}
        </p>
        <h2 id="give-title" className="hand">
          Mettre un bâton
        </h2>

        <fieldset
          className="who"
          aria-describedby={shown && errors.target ? 'give-target-error' : undefined}
        >
          <legend>Qui a fait la blague ?</legend>
          <div className="who-list">
            {members.data?.map((m) => (
              <label key={m.id} className="who-option">
                <input
                  type="radio"
                  name="give-target"
                  value={m.id}
                  checked={targetId === m.id}
                  onChange={() => {
                    setTargetId(m.id);
                    setWitnesses((current) => current.filter((id) => id !== m.id));
                  }}
                />
                <Avatar member={m} size="s" />
                {m.id === memberId ? `${m.displayName} (auto-dénonciation)` : m.displayName}
              </label>
            ))}
          </div>
          {shown && errors.target && (
            <p id="give-target-error" className="field-error">
              {errors.target}
            </p>
          )}
        </fieldset>

        <label htmlFor="give-quote">La blague, mot pour mot</label>
        <textarea
          id="give-quote"
          rows={3}
          maxLength={RULES.quoteMax}
          value={quote}
          aria-invalid={shown && errors.quote ? true : undefined}
          aria-describedby={`give-quote-count${shown && errors.quote ? ' give-quote-error' : ''}`}
          onChange={(e) => setQuote(e.target.value)}
        />
        <p id="give-quote-count" className="muted small counter">
          {quote.length} / {RULES.quoteMax}
        </p>
        {shown && errors.quote && (
          <p id="give-quote-error" className="field-error">
            {errors.quote}
          </p>
        )}

        <details className="more">
          <summary>Plus de détails</summary>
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
            min={addDays(today, -RULES.backdateDays)}
            max={today}
            value={jokeDate}
            onChange={(e) => setJokeDate(e.target.value || today)}
          />

          {others.length > 0 && (
            <fieldset className="witnesses">
              <legend>Témoins (facultatif, {RULES.maxWitnesses} au maximum)</legend>
              {others.map((m) => {
                const checked = witnesses.includes(m.id);
                return (
                  <label key={m.id} className="check">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && fullWitnesses}
                      onChange={(e) =>
                        setWitnesses((current) =>
                          e.target.checked
                            ? [...current, m.id]
                            : current.filter((id) => id !== m.id),
                        )
                      }
                    />
                    {m.displayName}
                  </label>
                );
              })}
            </fieldset>
          )}
        </details>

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
            Mettre le bâton
          </button>
        </div>
      </form>
    </dialog>
  );
}
