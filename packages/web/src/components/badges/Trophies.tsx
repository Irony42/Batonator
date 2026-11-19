import { useState } from 'react';
import type { AchievementView, MemberAchievements } from '@batonator/domain';
import { BadgeArt } from './BadgeArt';
import { holdersLabel, isRare, levelLabel } from './rarity';
import { ShowcaseEditor } from './ShowcaseEditor';

type Filter = 'all' | 'unlocked' | 'next' | 'secret';

const FILTERS: { id: Filter; label: string; keep: (a: AchievementView) => boolean }[] = [
  { id: 'all', label: 'Tous', keep: () => true },
  { id: 'unlocked', label: 'Débloqués', keep: (a) => a.tier > 0 },
  { id: 'next', label: 'À venir', keep: (a) => a.tier === 0 && !a.secret },
  { id: 'secret', label: 'Secrets', keep: (a) => a.secret },
];

interface Props {
  data: MemberAchievements;
  isMe: boolean;
  memberId: string;
}

/** A member's showcase, then every badge: what they have, what is next, the secrets. */
export function Trophies({ data, isMe, memberId }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState(false);
  const byId = new Map(data.achievements.map((a) => [a.id, a]));
  const pinned = data.showcase.map((id) => byId.get(id)).filter((a) => a !== undefined);
  const shown = data.achievements.filter(FILTERS.find((f) => f.id === filter)!.keep);

  return (
    <section className="trophies" id="trophees" aria-labelledby="vitrine-title">
      <div className="trophies-head">
        <h2 id="vitrine-title">{isMe ? 'Ta vitrine' : 'Sa vitrine'}</h2>
        {isMe && data.unlocked > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => setEditing(true)}
          >
            Modifier ma vitrine
          </button>
        )}
      </div>
      {pinned.length === 0 ? (
        <p className="muted">Pas encore de badge. Ça ne va pas durer.</p>
      ) : (
        <ul className="showcase">
          {pinned.map((a) => (
            <li key={a.id}>
              <BadgeArt badge={a} size="l" />
              <strong>{a.name}</strong>
              {levelLabel(a) && <span className="small muted">{levelLabel(a)}</span>}
              <span className={isRare(a, data.team) ? 'rarity is-rare' : 'rarity'}>
                {isRare(a, data.team) ? 'Rare · ' : ''}
                {holdersLabel(a.holders, data.team)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="trophies-head">
        <h2 id="trophy-room-title">Salle des trophées</h2>
        <span className="muted small">
          {data.unlocked} sur {data.total}
        </span>
      </div>
      <div className="chips" role="group" aria-label="Filtrer les badges">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className="chip"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label} · {data.achievements.filter(f.keep).length}
          </button>
        ))}
      </div>
      <ul className="trophy-grid" aria-labelledby="trophy-room-title">
        {shown.map((a) => (
          <Trophy key={a.id} badge={a} team={data.team} />
        ))}
      </ul>

      {editing && (
        <ShowcaseEditor data={data} memberId={memberId} onClose={() => setEditing(false)} />
      )}
    </section>
  );
}

function Trophy({ badge, team }: { badge: AchievementView; team: number }) {
  const locked = badge.tier === 0;
  const level = levelLabel(badge);
  return (
    <li className={locked ? 'trophy is-locked' : 'trophy'}>
      <BadgeArt badge={badge} />
      <div className="trophy-text">
        <span className="trophy-family">{badge.familyLabel}</span>
        <h3 className="trophy-name">
          {badge.name ?? (
            <>
              <span aria-hidden="true">???</span>
              <span className="sr-only">Badge secret</span>
            </>
          )}
          {badge.secret && <span className="tag tag-secret">Secret</span>}
          {badge.season && <span className="tag">{badge.season}</span>}
        </h3>
        {badge.description ? (
          <p className="small">{badge.description}</p>
        ) : (
          badge.hint && <p className="small">Indice : {badge.hint}</p>
        )}
        {!locked && badge.flavor && <p className="trophy-flavor small">« {badge.flavor} »</p>}
        {badge.tiers.length > 0 && (
          <ol className="tier-steps" aria-label="Niveaux">
            {badge.tiers.map((t, i) => (
              <li key={t.name} className={i < badge.tier ? 'is-on' : undefined}>
                {t.name} · {t.goal}
              </li>
            ))}
          </ol>
        )}
        {badge.progress && (
          <progress
            className="trophy-progress"
            value={badge.progress.current}
            max={badge.progress.goal}
            aria-label={`Progression : ${badge.progress.current} sur ${badge.progress.goal}`}
          />
        )}
        <p className="trophy-meta small muted">
          {[
            level,
            badge.progress && `${badge.progress.current} / ${badge.progress.goal}`,
            holdersLabel(badge.holders, team),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
    </li>
  );
}
