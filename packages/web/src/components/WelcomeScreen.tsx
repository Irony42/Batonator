import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type Me } from '../api';

type SignedIn = Extract<Me, { mode: 'account' }>;

/** First sign-in: claim your name on the board ("C'est moi") or join the team. */
export function WelcomeScreen({ me }: { me: SignedIn }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [key] = useState(() => crypto.randomUUID());
  const done = () => void queryClient.invalidateQueries();

  const claim = useMutation({ mutationFn: api.claim, onSuccess: done });
  const join = useMutation({
    mutationFn: (displayName: string) => api.joinAsMe(displayName, key),
    onSuccess: done,
  });
  const error = claim.error ?? join.error;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) join.mutate(name.trim());
  };

  return (
    <section className="panel identity" aria-labelledby="welcome-title">
      <h1 id="welcome-title" className="hand">
        Bienvenue !
      </h1>
      <p>
        Tu es connecté avec <strong>{me.email}</strong>. Première visite : dis-nous qui tu es, une
        fois pour toutes.
      </p>

      {me.claimable.length > 0 && (
        <>
          <h2>Tu es déjà sur le tableau ?</h2>
          <ul className="identity-list">
            {me.claimable.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  className="chip"
                  disabled={claim.isPending}
                  onClick={() => claim.mutate(m.id)}
                  aria-label={`C’est moi : ${m.displayName}`}
                >
                  {m.displayName}
                </button>
              </li>
            ))}
          </ul>
          <p className="muted small">Ce choix relie ton compte à ce nom définitivement.</p>
        </>
      )}

      <form className="identity-add" onSubmit={submit}>
        <label htmlFor="welcome-name">Nouveau dans l’équipe ? Ton prénom</label>
        <div className="row">
          <input
            id="welcome-name"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="btn" disabled={!name.trim() || join.isPending}>
            Rejoindre l’équipe
          </button>
        </div>
      </form>
      {error && (
        <p className="error" role="alert">
          {error.message}
        </p>
      )}
    </section>
  );
}
