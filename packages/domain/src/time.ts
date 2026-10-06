import { RULES } from './rules.ts';

// The team lives in Paris: hours and local dates shown to people use this time zone.
// Quotas and joke dates stay on UTC days (rules.ts) so the log never depends on it.
const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: RULES.timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export interface LocalTime {
  /** YYYY-MM-DD in the team's time zone. */
  day: string;
  hour: number;
  minute: number;
}

export function localTime(iso: string): LocalTime {
  const parts = Object.fromEntries(
    PARTS.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

/** "2026-10-06 11:42" in the team's time zone. */
export function localDateTime(iso: string): string {
  const t = localTime(iso);
  return `${t.day} ${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
}

/** 0 = Monday … 6 = Sunday, for a YYYY-MM-DD day. */
export function weekdayOf(day: string): number {
  return (new Date(`${day}T12:00:00.000Z`).getUTCDay() + 6) % 7;
}
