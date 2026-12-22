import { EVENT_TYPES, exportRows, utcDay, type DomainEvent } from '@batonator/domain';
import { toCsv } from '../csv.ts';
import type { Routes } from './context.ts';

const CSV_HEADERS = [
  'Date de la blague',
  'Bâton planté le',
  'Auteur',
  'Bâton de',
  // The context sets the joke up: it reads first, as on the joke page.
  'Contexte',
  'Blague',
  'Témoins',
  'Votes',
  'Moyenne',
  'Statut',
];

/** Getting the data out (CSV, NDJSON backup) and the one-time import into an empty board. */
export function exportRoutes({ api, service, whoAmI, isBackupService, fail }: Routes) {
  /** Spreadsheet of every bâton. Averages follow the viewer's visibility rule. */
  api.get('/export.csv', (c) => {
    const rows = exportRows(service.state, whoAmI(c)).map((r) => [
      r.jokeDate,
      r.givenAt,
      r.author,
      r.giver,
      r.context,
      r.quote,
      r.witnesses,
      r.votes,
      r.average === null ? null : Math.round(r.average * 100) / 100,
      r.status === 'active' ? 'actif' : 'annulé',
    ]);
    const csv = toCsv(CSV_HEADERS, rows);
    const day = utcDay(service.now());
    c.header('content-type', 'text/csv; charset=utf-8');
    c.header('content-disposition', `attachment; filename="batonator-${day}.csv"`);
    return c.body(csv);
  });

  /**
   * Full event log as NDJSON: the portable backup format. For the backup only: the log keeps the
   * text of secret jokes (#83) and the members' emails.
   */
  api.get('/export', (c) => {
    if (!isBackupService(c)) {
      return fail(c, 'FORBIDDEN', 'L’historique complet est réservé à la sauvegarde automatique.');
    }
    const lines = service.store.readAll().map((event) => JSON.stringify(event));
    c.header('content-type', 'application/x-ndjson; charset=utf-8');
    c.header('content-disposition', 'attachment; filename="batonator-events.ndjson"');
    return c.body(lines.length ? `${lines.join('\n')}\n` : '');
  });

  /**
   * One-time migration of a full log (NDJSON from /api/export or `npm run backup`) into an
   * empty board. Refused as soon as the board has any event, so it can never overwrite history.
   * For the backup service only, like the export: a restore opens a new, empty board, and no
   * member may fill it first.
   */
  api.post('/admin/import', async (c) => {
    if (!isBackupService(c)) {
      return fail(c, 'FORBIDDEN', 'L’import d’un historique est réservé au service de sauvegarde.');
    }
    const events = parseEventLines(await c.req.text());
    if (!events) return fail(c, 'VALIDATION', 'Format NDJSON invalide.');
    const result = service.importLog(events);
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json({ imported: result.value });
  });
}

/** NDJSON lines → events, with a light check of the envelope; replay checks the rest. */
function parseEventLines(text: string): DomainEvent[] | null {
  const events: DomainEvent[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      return null;
    }
    const event = value as Partial<DomainEvent>;
    if (
      typeof event?.eventId !== 'string' ||
      typeof event.occurredAt !== 'string' ||
      typeof event.actorId !== 'string' ||
      typeof event.data !== 'object' ||
      // Rating events are read by version (docs/adr/0009): an unversioned one would be guessed.
      !Number.isInteger(event.schemaVersion) ||
      (event.schemaVersion ?? 0) < 1 ||
      !(EVENT_TYPES as readonly string[]).includes(String(event.type))
    ) {
      return null;
    }
    events.push(event as DomainEvent);
  }
  return events;
}
