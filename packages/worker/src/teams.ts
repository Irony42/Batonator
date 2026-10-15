import { memberView, RULES, type State } from '@batonator/domain';

/** Pending notifications live in the Durable Object storage under this prefix, keyed by bâton. */
const PREFIX = 'teams:';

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
            {
              type: 'TextBlock',
              text: `${tellerName} s’est pris un bâton sur Batonator !`,
              weight: 'Bolder',
              size: 'Medium',
              wrap: true,
            },
            {
              type: 'TextBlock',
              text: 'Viens vite découvrir sa blague, et pense à la noter !',
              wrap: true,
            },
          ],
          actions: [{ type: 'Action.OpenUrl', title: 'Voir la blague', url: jokeUrl }],
        },
      },
    ],
  };
}

/**
 * Tells the team on Teams that someone got a bâton, once the undo window is over: an undone
 * bâton is never announced. The wait survives a restart of the Durable Object (storage + alarm).
 */
export class TeamsNotifier {
  private readonly options: TeamsOptions;

  constructor(options: TeamsOptions) {
    this.options = options;
  }

  /** Called right after a bâton is given. Replays of an old request are ignored. */
  async schedule(batonId: string): Promise<void> {
    const baton = this.options.state().batons.get(batonId);
    if (!baton) return;
    const due = Date.parse(baton.givenAt) + RULES.undoWindowMs;
    if (due <= this.options.now()) return;
    await this.options.storage.put(PREFIX + batonId, due);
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
      const baton = state().batons.get(key.slice(PREFIX.length));
      if (baton?.status !== 'active') continue;
      await this.post(memberView(state(), baton.targetId).displayName, baton.id);
    }
    if (next !== null) await storage.setAlarm(next);
  }

  /** One try: a missed message is better than a duplicate, and the bâton is safe either way. */
  private async post(tellerName: string, batonId: string): Promise<void> {
    const { webhookUrl, appUrl, fetch: send = fetch } = this.options;
    const jokeUrl = `${appUrl.replace(/\/$/, '')}/#/blague/${encodeURIComponent(batonId)}`;
    try {
      const res = await send(webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(teamsMessage(tellerName, jokeUrl)),
      });
      if (!res.ok) console.error(`Teams answered ${res.status}`);
    } catch (error) {
      console.error('Teams unreachable', error);
    }
  }
}
