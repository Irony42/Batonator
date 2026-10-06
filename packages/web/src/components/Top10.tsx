import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RULES, type TopPeriod } from '@batonator/domain';
import { api } from '../api';
import { formatScore, plural } from '../format';
import { href } from '../router';

const PERIODS: { value: TopPeriod; label: string }[] = [
  { value: 'week', label: '7 jours' },
  { value: 'month', label: 'Ce mois' },
  { value: 'year', label: 'Cette année' },
  { value: 'all', label: 'Depuis le début' },
];

export function Top10() {
  const [period, setPeriod] = useState<TopPeriod>('all');
  const top = useQuery({ queryKey: ['top', period], queryFn: () => api.top(period) });

  return (
    <section className="panel" aria-labelledby="top-title">
      <h1 id="top-title" className="hand">
        Top 10 des blagues les plus pourries
      </h1>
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
      <ol className="top">
        {top.data?.map((entry) => (
          <li
            key={entry.id}
            className={`top-entry${entry.rank <= 3 ? ` podium podium-${entry.rank}` : ''}`}
          >
            <span className="top-rank hand">{entry.rank}</span>
            <a href={href.joke(entry.id)} className="top-body">
              <span className="top-quote">« {entry.quote} »</span>
              <span className="muted small">
                {entry.target.displayName} · bâton de {entry.giver.displayName} ·{' '}
                {plural(entry.votes, 'vote', 'votes')}
              </span>
            </a>
            <span className="top-score">
              <strong>{formatScore(entry.score)}</strong>
              <span className="small">{entry.label}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
