import { useQuery } from '@tanstack/react-query';
import { api } from '../../api';
import { currentStreak } from '../../bento';
import { useWords } from '../../themes';

export function Streak() {
  const words = useWords();
  const calendar = useQuery({ queryKey: ['calendar', ''], queryFn: () => api.calendar(null) });
  const days = calendar.data?.weeks.flat().filter((d) => d !== null) ?? [];
  const streak = currentStreak(days);
  const record = calendar.data?.longestStreak ?? 0;
  return (
    <section className="tile tile-streak" aria-labelledby="streak-title">
      <h2 id="streak-title" className="tile-title">
        {words.streakTitle}
      </h2>
      <p className="streak-value">
        <strong>{streak}</strong> {words.streakUnit(streak)}
      </p>
      <span className="streak-dots" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className={i < Math.min(streak, 7) ? 'on' : undefined} />
        ))}
      </span>
      <p className="tile-note">{words.streakRecord(Math.max(record, streak))}</p>
    </section>
  );
}
