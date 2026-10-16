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
export function teamsMessage(tellerName: string, jokeUrl: string) {
  return card(
    `${tellerName} s’est pris un bâton sur Batonator !`,
    'Viens vite découvrir sa blague, et pense à la noter !',
    { title: 'Voir la blague', url: jokeUrl },
  );
}

/** The card for a star: who made a blunder; the reason waits on their page (#56). */
export function starMessage(memberName: string, memberUrl: string) {
  return card(`${memberName} s’est pris une étoile !`, 'Viens voir pourquoi sur Batonator.', {
    title: 'Voir pourquoi',
    url: memberUrl,
  });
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
 * undone one is never announced. The wait survives a restart of the Durable Object (storage + alarm).
 */
export class TeamsNotifier {
  private readonly options: TeamsOptions;

  constructor(options: TeamsOptions) {
    this.options = options;
  }

  /** Called right after a bâton is given. Replays of an old request are ignored. */
  async schedule(batonId: string): Promise<void> {
    const baton = this.options.state().batons.get(batonId);
    if (baton) await this.wait(PREFIX + batonId, baton.givenAt);
  }

  /** Called right after a star is given (#56). */
  async scheduleStar(starId: string): Promise<void> {
    const star = this.options.state().stars.get(starId);
    if (star) await this.wait(PREFIX + STAR + starId, star.givenAt);
  }

  private async wait(key: string, givenAt: string): Promise<void> {
    const due = Date.parse(givenAt) + RULES.undoWindowMs;
    if (due <= this.options.now()) return;
    await this.options.storage.put(key, due);
    const alarm = await this.options.storage.getAlarm();
    if (alarm === null || due < alarm) await this.options.storage.setAlarm(due);
  }

  /** Alarm handler: posts what is due, then waits for the next one. */
  async sendDue(): Promise<void> {
    const { storage, state, now } = this.options;
    const pending = await storage.list({ prefix: PREFIX });
    let next: number | null = null;
    for (const [key, value] of pending) {
      const due = Number(value);
      if (due > now()) {
        next = next === null ? due : Math.min(next, due);
        continue;
      }
      await storage.delete(key);
      const id = key.slice(PREFIX.length);
      if (id.startsWith(STAR)) {
        const star = state().stars.get(id.slice(STAR.length));
        if (star?.status !== 'active') continue;
        const member = memberView(state(), star.targetId);
        await this.post(starMessage(member.displayName, this.link('membre', member.id)));
      } else {
        const baton = state().batons.get(id);
        if (baton?.status !== 'active') continue;
        const teller = memberView(state(), baton.targetId).displayName;
        await this.post(teamsMessage(teller, this.link('blague', baton.id)));
      }
    }
    if (next !== null) await storage.setAlarm(next);
  }

  private link(page: 'blague' | 'membre', id: string): string {
    return `${this.options.appUrl.replace(/\/$/, '')}/#/${page}/${encodeURIComponent(id)}`;
  }

  /** One try: a missed message is better than a duplicate, and the count is safe either way. */
  private async post(message: object): Promise<void> {
    const { webhookUrl, fetch: send = fetch } = this.options;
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
}
