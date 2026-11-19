import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ACHIEVEMENT_RULES, type MemberAchievements } from '@batonator/domain';
import { api } from '../../api';
import { FormFooter, useModal } from '../GiveForm';
import { BadgeArt } from './BadgeArt';

interface Props {
  data: MemberAchievements;
  memberId: string;
  onClose: () => void;
}

/** Pin up to three badges and pick the title worn under one's name. */
export function ShowcaseEditor({ data, memberId, onClose }: Props) {
  const dialog = useModal();
  const queryClient = useQueryClient();
  const unlocked = data.achievements.filter((a) => a.tier > 0);
  const [pinned, setPinned] = useState<string[]>(data.showcase);
  const [title, setTitle] = useState(data.title?.id ?? '');
  const max = ACHIEVEMENT_RULES.showcaseMax;
  // One key per opened form: a double click or a network retry records one choice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const save = useMutation({
    mutationFn: () => api.setShowcase(memberId, { pinned, title: title || null }, idempotencyKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['achievements'] });
      void queryClient.invalidateQueries({ queryKey: ['team-achievements'] });
      onClose();
    },
  });

  const toggle = (id: string) =>
    setPinned((current) =>
      current.includes(id) ? current.filter((p) => p !== id) : [...current, id].slice(0, max),
    );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="showcase-edit-title" onClose={onClose}>
      <form className="give showcase-edit" onSubmit={submit}>
        <h2 id="showcase-edit-title" className="hand">
          Ma vitrine
        </h2>
        <fieldset>
          <legend>
            Les badges à montrer en premier ({pinned.length}/{max})
          </legend>
          <ul className="showcase-choices">
            {unlocked.map((a) => {
              const checked = pinned.includes(a.id);
              return (
                <li key={a.id}>
                  <label className={checked ? 'is-on' : undefined}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && pinned.length >= max}
                      onChange={() => toggle(a.id)}
                    />
                    <BadgeArt badge={a} size="s" />
                    <span>{a.name}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
        <label htmlFor="showcase-title">Le titre sous ton nom</label>
        <select id="showcase-title" value={title} onChange={(e) => setTitle(e.target.value)}>
          <option value="">Aucun titre</option>
          {unlocked.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title} (badge {a.name})
            </option>
          ))}
        </select>
        <FormFooter
          error={save.error}
          pending={save.isPending}
          submitLabel="Enregistrer ma vitrine"
          onClose={onClose}
        />
      </form>
    </dialog>
  );
}
