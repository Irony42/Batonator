import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, RULES, type JokeView } from '@batonator/domain';
import { api } from '../api';
import { todayUtc } from '../format';
import { useWords } from '../themes';
import { focusFirst, FormFooter, MemberChoice, TextAreaField, useModal } from './GiveForm';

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
  const dialog = useModal();
  // One key per opened form: a double click or a network retry plants one bâton only.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const today = todayUtc();
  const [targetId, setTargetId] = useState(initialTargetId);
  const [quote, setQuote] = useState('');
  const [context, setContext] = useState('');
  const [jokeDate, setJokeDate] = useState(today);
  const [witnesses, setWitnesses] = useState<string[]>([]);
  const [secret, setSecret] = useState(false);

  const give = useMutation({
    mutationFn: () =>
      api.give(memberId, { targetId, quote, context, jokeDate, witnesses, secret }, idempotencyKey),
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
      focusFirst(dialog.current, [
        !!errors.target && 'input[name="give-target"]',
        !!errors.quote && '#give-quote',
      ]);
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

        <MemberChoice
          name="give-target"
          legend="Qui a fait la blague ?"
          members={members.data}
          memberId={memberId}
          value={targetId}
          onChange={(id) => {
            setTargetId(id);
            setWitnesses((current) => current.filter((w) => w !== id));
          }}
          error={shown ? errors.target : null}
        />

        <TextAreaField
          id="give-quote"
          label="La blague, mot pour mot"
          value={quote}
          max={RULES.quoteMax}
          onChange={setQuote}
          error={shown ? errors.quote : null}
        />

        <label className="check secret-check">
          <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />
          <span>
            Secret défense 🤐
            <span className="muted small">
              {' '}
              Seuls l’auteur, toi et les témoins pourront la lire. Pas de note, pas de Top 10.
            </span>
          </span>
        </label>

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

        <FormFooter
          error={give.error}
          pending={give.isPending}
          submitLabel="Mettre le bâton"
          onClose={onClose}
        />
      </form>
    </dialog>
  );
}
