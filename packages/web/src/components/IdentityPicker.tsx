import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';

interface Props {
  onChoose: (memberId: string) => void;
}

/** Local mode stand-in for a login screen. */
export function IdentityPicker({ onChoose }: Props) {
  const queryClient = useQueryClient();
  const members = useQuery({ queryKey: ['members'], queryFn: api.members });
  const [name, setName] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());

  const add = useMutation({
    mutationFn: (displayName: string) => api.addMember(displayName, key),
    onSuccess: (member) => {
      setName('');
      setKey(crypto.randomUUID());
      void queryClient.invalidateQueries();
      onChoose(member.id);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) add.mutate(name.trim());
  };

  return (
    <section className="panel identity" aria-labelledby="identity-title">
      <h1 id="identity-title" className="hand">
        Qui es-tu ?
      </h1>
      <p className="muted">Version locale : pas de connexion, chacun choisit son nom.</p>
      {members.isPending && <p className="muted">Chargement…</p>}
      {members.isError && <p className="error">Impossible de joindre le serveur.</p>}
      {members.data && members.data.length > 0 && (
        <ul className="identity-list">
          {members.data.map((m) => (
            <li key={m.id}>
              <button type="button" className="chip" onClick={() => onChoose(m.id)}>
                {m.displayName}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="identity-add" onSubmit={submit}>
        <label htmlFor="new-member">Pas dans la liste ? Ajoute-toi</label>
        <div className="row">
          <input
            id="new-member"
            value={name}
            maxLength={40}
            placeholder="Ton prénom"
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="btn" disabled={!name.trim() || add.isPending}>
            Rejoindre l’équipe
          </button>
        </div>
        {add.isError && <p className="error">{add.error.message}</p>}
      </form>
    </section>
  );
}
