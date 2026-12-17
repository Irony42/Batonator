import { memberView, RULES, type State } from '@batonator/domain';

/**
 * Pending notifications live in the Durable Object storage under this prefix: `teams:<batonId>`
 * for a bâton, `teams:star:<starId>` for a star. Bâton ids are UUIDs, they never start with "star:".
 */
const PREFIX = 'teams:';
const STAR = 'star:';

/** The part of DurableObjectStorage the notifier uses (a fake in tests). */
export interface NotifyStorage {
  put(key: string, value: number): Promise<void>;
  delete(key: string): Promise<boolean>;
  list(options: { prefix: string }): Promise<Map<string, unknown>>;
  getAlarm(): Promise<number | null>;
  setAlarm(time: number): Promise<void>;
}

/** A bâton or a star waiting for its undo window to end. */
interface Announced {
  givenAt: string;
  status: 'active' | 'undone';
  /** A secret joke (#83) is never announced: the team would be sent to a joke it cannot read. */
  secret: boolean;
  message: () => object;
}

export interface TeamsOptions {
  /** URL of the Teams workflow "when a webhook request is received" (a secret). */
  webhookUrl: string;
  /** Public address of the app, for the button (e.g. https://batonator.shortways.workers.dev). */
  appUrl: string;
  storage: NotifyStorage;
  state: () => State;
  now: () => number;
  fetch?: typeof fetch;
}

/** The card posted in the channel: who got a bâton, never the joke itself (#50). */
export function teamsMessage(tellerNames: string | string[], jokeUrl: string) {
  const names = [tellerNames].flat();
  // A joke told together (#96): « Sam et Lou se sont pris un bâton ».
  const together = names.length > 1;
  return card(
    together
      ? `${joinNames(names)} se sont pris un bâton sur Batonator !`
      : `${names[0]} s’est pris un bâton sur Batonator !`,
    together
      ? 'Viens vite découvrir leur blague, et pense à la noter !'
      : 'Viens vite découvrir sa blague, et pense à la noter !',
    { title: 'Voir la blague', url: jokeUrl },
  );
}

/** « Sam », « Sam et Lou », « Sam, Lou et Max ». */
function joinNames(names: string[]): string {
  return names.length < 2
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;
}

/** The card for a star: who made a blunder; the reason waits on their page (#56). */
export function starMessage(memberName: string, memberUrl: string) {
  return card(`${memberName} s’est pris une étoile !`, 'Viens voir pourquoi sur Batonator.', {
    title: 'Voir pourquoi',
    url: memberUrl,
  });
}

/** The card of the yearly cron (wrangler.jsonc): the January theme is there to be seen. */
export function newYearMessage(year: number, appUrl: string) {
  return card(
    `🥂 Bonne année ${year}, Shortways !`,
    'Pour fêter la nouvelle année, Batonator a sorti sa tenue de soirée : un thème exclusif, rien que pour janvier. Venez y jeter un œil !',
    { title: 'Découvrir le thème', url: appUrl },
  );
}

/** Posts the New Year card, on 2 January (the cron in wrangler.jsonc). */
export async function announceNewYear(options: {
  webhookUrl: string;
  appUrl: string;
  /** When the cron ran (`controller.scheduledTime`): gives the year. */
  at: number;
  fetch?: typeof fetch;
}): Promise<void> {
  const year = new Date(options.at).getUTCFullYear();
  await postToTeams(options.webhookUrl, newYearMessage(year, options.appUrl), options.fetch);
}

/** One try: a missed message is better than a duplicate, and the count is safe either way. */
async function postToTeams(webhookUrl: string, message: object, send = fetch): Promise<void> {
  try {
    const res = await send(webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(message),
    });
    if (!res.ok) console.error(`Teams answered ${res.status}`);
  } catch (error) {
    console.error('Teams unreachable', error);
  }
}

function card(title: string, text: string, action: { title: string; url: string }) {
  return {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        contentUrl: null,
        content: {
          $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
          type: 'AdaptiveCard',
          version: '1.4',
          body: [
            { type: 'TextBlock', text: title, weight: 'Bolder', size: 'Medium', wrap: true },
            { type: 'TextBlock', text, wrap: true },
          ],
          actions: [{ type: 'Action.OpenUrl', ...action }],
        },
      },
    ],
  };
}

/**
 * Tells the team on Teams that someone got a bâton or a star, once the undo window is over: an
 * undone one is never announced, nor a joke that is secret by then (#83). The wait survives a restart of the Durable Object (storage + alarm).
 */
export class TeamsNotifier {
  private readonly options: TeamsOptions;

  constructor(options: TeamsOptions) {
    this.options = options;
  }

  /** Called right after a bâton is given. Replays of an old request are ignored. */
  async schedule(batonId: string): Promise<void> {
    await this.wait(batonId);
  }

  /** Called right after a star is given (#56). */
  async scheduleStar(starId: string): Promise<void> {
    await this.wait(STAR + starId);
  }

  /** `id` is what follows the prefix in the storage key: a bâton id, or `star:<starId>`. */
  private async wait(id: string): Promise<void> {
    const given = this.find(id);
    if (!given) return;
    const due = Date.parse(given.givenAt) + RULES.undoWindowMs;
    if (due <= this.options.now()) return;
    await this.options.storage.put(PREFIX + id, due);
    const alarm = await this.options.storage.getAlarm();
    if (alarm === null || due < alarm) await this.options.storage.setAlarm(due);
  }

  /** Alarm handler: posts what is due, then waits for the next one. */
  async sendDue(): Promise<void> {
    const { storage, now } = this.options;
    const pending = await storage.list({ prefix: PREFIX });
    let next: number | null = null;
    for (const [key, value] of pending) {
      const due = Number(value);
      if (due > now()) {
        next = next === null ? due : Math.min(next, due);
        continue;
      }
      await storage.delete(key);
      const given = this.find(key.slice(PREFIX.length));
      if (given?.status === 'active' && !given.secret) await this.post(given.message());
    }
    if (next !== null) await storage.setAlarm(next);
  }

  /** The only place that tells a bâton from a star. */
  private find(id: string): Announced | undefined {
    const state = this.options.state();
    if (id.startsWith(STAR)) {
      const star = state.stars.get(id.slice(STAR.length));
      if (!star) return undefined;
      const member = memberView(state, star.targetId);
      return {
        ...star,
        secret: false,
        message: () => starMessage(member.displayName, this.link('membre', member.id)),
      };
    }
    const baton = state.batons.get(id);
    if (!baton) return undefined;
    const tellers = baton.authors.map((id) => memberView(state, id).displayName);
    return {
      ...baton,
      secret: baton.hidden,
      message: () => teamsMessage(tellers, this.link('blague', baton.id)),
    };
  }

  private link(page: 'blague' | 'membre', id: string): string {
    return `${this.options.appUrl.replace(/\/$/, '')}/#/${page}/${encodeURIComponent(id)}`;
  }

  private async post(message: object): Promise<void> {
    await postToTeams(this.options.webhookUrl, message, this.options.fetch);
  }
}
