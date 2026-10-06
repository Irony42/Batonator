import { useQuery } from '@tanstack/react-query';
import type { RewindPeriodInfo } from '@batonator/domain';
import { api } from '../api';
import { href } from '../router';

/** Every month and year that has bâtons, newest first. */
export function RewindList() {
  const rewinds = useQuery({ queryKey: ['rewinds'], queryFn: api.rewinds });

  return (
    <section className="panel" aria-labelledby="rewinds-title">
      <h1 id="rewinds-title" className="hand">
        Rewind
      </h1>
      <p className="muted">Ton récap des blagues pourries, au mois ou à l’année.</p>
      {rewinds.isPending && <p className="muted">Chargement…</p>}
      {rewinds.data && rewinds.data.months.length === 0 && (
        <p className="muted">Pas encore de bâton, donc pas encore de Rewind.</p>
      )}
      {rewinds.data && rewinds.data.years.length > 0 && (
        <>
          <h2>À l’année</h2>
          <PeriodList periods={rewinds.data.years} />
          <h2>Au mois</h2>
          <PeriodList periods={rewinds.data.months} />
        </>
      )}
    </section>
  );
}

function PeriodList({ periods }: { periods: RewindPeriodInfo[] }) {
  return (
    <ul className="rewind-list">
      {periods.map((p) => (
        <li key={p.key}>
          <a href={href.rewind(p.key)} className="chip">
            {p.label}
            {!p.complete && <span className="muted"> · en cours</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}
