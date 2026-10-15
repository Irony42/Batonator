import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { WEEKDAYS_FR } from '@batonator/domain';
import { api } from '../api';
import { plural } from '../format';
import { BarChart } from './BarChart';
import { JokeCalendar } from './JokeCalendar';

/** Hours worth drawing: the working day (9 h – 18 h), widened to the earliest and latest joke. */
export function focusHours(byHour: number[]): number[] {
  const active = byHour.flatMap((count, h) => (count > 0 ? [h] : []));
  const from = Math.min(9, ...active);
  const to = Math.max(18, ...active);
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** When do bad jokes happen: by weekday and by hour, for the team or one member. */
export function StatsPage() {
  const [member, setMember] = useState('');
  const members = useQuery({ queryKey: ['members'], queryFn: api.members });
  const calendar = useQuery({
    queryKey: ['calendar', member],
    queryFn: () => api.calendar(member || null),
  });
  const stats = useQuery({
    queryKey: ['stats', member],
    queryFn: () => api.stats(member || null),
  });

  return (
    <section className="panel" aria-labelledby="stats-title">
      <h1 id="stats-title" className="hand">
        Quand tombent les blagues pourries ?
      </h1>
      <label htmlFor="stats-member">Pour</label>
      <select id="stats-member" value={member} onChange={(e) => setMember(e.target.value)}>
        <option value="">Toute l’équipe</option>
        {members.data?.map((m) => (
          <option key={m.id} value={m.id}>
            {m.displayName}
          </option>
        ))}
      </select>

      {stats.isPending && <p className="muted">Chargement…</p>}
      {stats.isError && <p className="error">{stats.error.message}</p>}
      {stats.data && (
        <>
          <p className="stats-summary">
            {stats.data.total === 0 ? (
              'Aucun bâton pour l’instant.'
            ) : (
              <>
                {plural(stats.data.total, 'bâton', 'bâtons')} · jour le plus pourri :{' '}
                <strong>{WEEKDAYS_FR[stats.data.busiestWeekday ?? 0]}</strong> · heure la plus
                pourrie : <strong>{stats.data.busiestHour} h</strong>
              </>
            )}
          </p>
          <h2>Calendrier des blagues</h2>
          {calendar.data && <JokeCalendar calendar={calendar.data} />}
          <h2>Jours et heures</h2>
          <div className="charts">
            <BarChart
              title="Par jour de la semaine (jour où la blague a été racontée)"
              bars={WEEKDAYS_FR.map((day, i) => ({
                label: day,
                short: day.slice(0, 3),
                value: stats.data.byWeekday[i] ?? 0,
              }))}
            />
            <BarChart
              title="Par heure (heure de Paris où le bâton a été mis)"
              bars={focusHours(stats.data.byHour).map((h) => ({
                label: `${h} h`,
                short: h % 3 === 0 ? `${h}h` : '',
                value: stats.data.byHour[h] ?? 0,
              }))}
            />
          </div>
        </>
      )}
    </section>
  );
}
