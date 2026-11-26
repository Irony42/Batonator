import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RULES, type TopEntry, type TopKind, type TopPeriod } from '@batonator/domain';
import { api } from '../api';
import { authorNames, formatScore, plural } from '../format';
import { href } from '../router';
import { ContextLine } from './JokeContext';

const PERIODS: { value: TopPeriod; label: string }[] = [
  { value: 'week', label: '7 jours' },
  { value: 'month', label: 'Ce mois' },
  { value: 'year', label: 'Cette année' },
  { value: 'all', label: 'Depuis le début' },
];

const KINDS: { value: TopKind; label: string; title: string; href: string }[] = [
  {
    value: 'worst',
    label: 'Les plus pourries 🤢',
    title: 'Top 10 des blagues les plus pourries',
    href: href.top,
  },
  {
    value: 'best',
    label: 'Les meilleures 🏆',
    title: 'Top 10 des meilleures blagues',
    href: href.topBest,
  },
];

/** The two rankings: worst jokes (lowest scores) and best jokes (highest scores). */
export function Top10({ kind }: { kind: TopKind }) {
  const [period, setPeriod] = useState<TopPeriod>('all');
  const top = useQuery({ queryKey: ['top', kind, period], queryFn: () => api.top(period, kind) });
  const current = KINDS.find((k) => k.value === kind) ?? KINDS[0]!;
  const podium = top.data?.slice(0, 3) ?? [];
  const rest = top.data?.slice(3) ?? [];

  return (
    <section className="panel" aria-labelledby="top-title">
      <h1 id="top-title" className="hand">
        {current.title}
      </h1>
      <nav className="tabs" aria-label="Classement">
        {KINDS.map((k) => (
          <a
            key={k.value}
            href={k.href}
            className={`tab top-kind${kind === k.value ? ' tab-on' : ''}`}
            aria-current={kind === k.value ? 'page' : undefined}
          >
            {k.label}
          </a>
        ))}
      </nav>
      <div className="tabs" role="tablist" aria-label="Période">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            type="button"
            role="tab"
            aria-selected={period === p.value}
            className={`tab${period === p.value ? ' tab-on' : ''}`}
            onClick={() => setPeriod(p.value)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {top.isPending && <p className="muted">Chargement…</p>}
      {top.data?.length === 0 && (
        <p className="muted">
          Aucune blague classée sur cette période. Il faut au moins {RULES.minVotesForRanking} votes
          pour entrer au classement.
        </p>
      )}
      {podium.length > 0 && (
        <ol className="podium" aria-label="Podium">
          {podium.map((entry) => (
            <li key={entry.id} className={`podium-step podium-${entry.rank}`}>
              <a href={href.joke(entry.id)} className="podium-note">
                <span className="podium-quote hand">« {entry.quote} »</span>
                <span className="podium-meta small">
                  {authorNames(entry)} · {plural(entry.votes, 'vote', 'votes')}
                </span>
                <Score entry={entry} />
              </a>
              <span className="podium-plinth hand" aria-hidden="true">
                {entry.rank}
              </span>
            </li>
          ))}
        </ol>
      )}
      {rest.length > 0 && (
        <ol className="top" start={4} aria-label="La suite du classement">
          {rest.map((entry) => (
            <li key={entry.id} className="top-entry">
              <span className="top-rank hand" aria-hidden="true">
                {entry.rank}
              </span>
              <a href={href.joke(entry.id)} className="top-body">
                <ContextLine context={entry.context} />
                <span className="top-quote">« {entry.quote} »</span>
                <span className="muted small">
                  {authorNames(entry)} · bâton de {entry.giver.displayName} ·{' '}
                  {plural(entry.votes, 'vote', 'votes')}
                </span>
              </a>
              <Score entry={entry} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The score, its name, and a five-notch gauge to tell 4.1 from 4.3 at a glance. */
function Score({ entry }: { entry: TopEntry }) {
  const filled = Math.min(5, Math.max(1, Math.round(entry.score)));
  return (
    <span className="top-score">
      <strong>{formatScore(entry.score)}</strong>
      <span className="rating-gauge" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= filled ? 'on' : undefined} />
        ))}
      </span>
      <span className="small">{entry.label}</span>
    </span>
  );
}
