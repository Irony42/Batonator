import { describe, expect, it, vi } from 'vitest';
import { RULES, type State } from '@batonator/domain';
import {
  announceNewYear,
  starMessage,
  TeamsNotifier,
  teamsMessage,
  type NotifyStorage,
} from './teams.ts';

const GIVEN_AT = Date.parse('2026-10-15T09:00:00.000Z');

function fakeStorage(): NotifyStorage & { data: Map<string, unknown>; alarm: number | null } {
  const data = new Map<string, unknown>();
  const storage = {
    data,
    alarm: null as number | null,
    put: async (key: string, value: number) => void data.set(key, value),
    delete: async (key: string) => data.delete(key),
    list: async ({ prefix }: { prefix: string }) =>
      new Map([...data].filter(([key]) => key.startsWith(prefix))),
    getAlarm: async () => storage.alarm,
    setAlarm: async (time: number) => void (storage.alarm = time),
  };
  return storage;
}

function setup(status: 'active' | 'undone' = 'active') {
  const state = {
    members: new Map([
      ['m-pierre', { id: 'm-pierre', displayName: 'Pierre' }],
      ['m-olivier', { id: 'm-olivier', displayName: 'Olivier' }],
    ]),
    stars: new Map([
      [
        's-1',
        {
          id: 's-1',
          targetId: 'm-olivier',
          giverId: 'm-pierre',
          reason: 'Cluster oublié tout le week-end',
          givenAt: new Date(GIVEN_AT).toISOString(),
          status,
        },
      ],
    ]),
    batons: new Map([
      [
        'b-1',
        {
          id: 'b-1',
          targetId: 'm-pierre',
          authors: ['m-pierre'],
          giverId: 'm-sam',
          quote: 'Le rHAMAS miettes !',
          givenAt: new Date(GIVEN_AT).toISOString(),
          status,
          hidden: false,
        },
      ],
    ]),
  } as unknown as State;
  let now = GIVEN_AT + 1_000;
  const storage = fakeStorage();
  const send = vi.fn(async () => new Response(null, { status: 202 }));
  const notifier = new TeamsNotifier({
    webhookUrl: 'https://teams.example/hook',
    appUrl: 'https://batonator.example/',
    storage,
    state: () => state,
    now: () => now,
    fetch: send as unknown as typeof fetch,
  });
  return { notifier, storage, send, state, later: (ms: number) => (now += ms) };
}

describe('TeamsNotifier (#50)', () => {
  it('waits for the undo window, then posts who got a bâton, without the joke', async () => {
    const { notifier, storage, send, later } = setup();
    await notifier.schedule('b-1');
    expect(storage.alarm).toBe(GIVEN_AT + RULES.undoWindowMs);
    expect(send).not.toHaveBeenCalled();

    later(RULES.undoWindowMs);
    await notifier.sendDue();
    expect(send).toHaveBeenCalledOnce();
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://teams.example/hook');
    const body = String(init.body);
    expect(body).toContain('Pierre s’est pris un bâton sur Batonator !');
    expect(body).toContain('https://batonator.example/#/blague/b-1');
    expect(body).not.toContain('rHAMAS');
    expect(storage.data.size).toBe(0);
  });

  it('never announces an undone bâton', async () => {
    const { notifier, send, state, later } = setup();
    await notifier.schedule('b-1');
    (state.batons.get('b-1') as { status: string }).status = 'undone';
    later(RULES.undoWindowMs);
    await notifier.sendDue();
    expect(send).not.toHaveBeenCalled();
  });

  it('never announces a joke that is secret when the undo window ends (#83)', async () => {
    const { notifier, send, state, later } = setup();
    await notifier.schedule('b-1');
    (state.batons.get('b-1') as { hidden: boolean }).hidden = true;
    later(RULES.undoWindowMs);
    await notifier.sendDue();
    expect(send).not.toHaveBeenCalled();
  });

  it('ignores a replayed request for an old bâton', async () => {
    const { notifier, storage, later } = setup();
    later(RULES.undoWindowMs);
    await notifier.schedule('b-1');
    expect(storage.data.size).toBe(0);
  });

  it('keeps the bâtons not yet due for the next alarm', async () => {
    const { notifier, storage, send } = setup();
    await notifier.schedule('b-1');
    await notifier.sendDue();
    expect(send).not.toHaveBeenCalled();
    expect(storage.data.size).toBe(1);
    expect(storage.alarm).toBe(GIVEN_AT + RULES.undoWindowMs);
  });

  it('survives Teams being down: one try, no throw', async () => {
    const { notifier, send, later } = setup();
    send.mockRejectedValueOnce(new Error('offline'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await notifier.schedule('b-1');
    later(RULES.undoWindowMs);
    await expect(notifier.sendDue()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('builds an Adaptive Card with a button to the joke', () => {
    const card = teamsMessage('Lou', 'https://x/#/blague/b-2').attachments[0]!.content;
    expect(card.type).toBe('AdaptiveCard');
    expect(card.actions).toEqual([
      { type: 'Action.OpenUrl', title: 'Voir la blague', url: 'https://x/#/blague/b-2' },
    ]);
  });

  it('announces a star after the undo window, without the reason (#56)', async () => {
    const { notifier, send, later } = setup();
    await notifier.schedule('b-1');
    await notifier.scheduleStar('s-1');
    later(RULES.undoWindowMs);
    await notifier.sendDue();
    expect(send).toHaveBeenCalledTimes(2);
    const bodies = send.mock.calls.map((call) =>
      String((call as unknown as [string, RequestInit])[1].body),
    );
    const star = bodies.find((b) => b.includes('étoile'))!;
    expect(star).toContain('Olivier s’est pris une étoile !');
    expect(star).toContain('https://batonator.example/#/membre/m-olivier');
    expect(star).not.toContain('Cluster');
  });

  it('never announces an undone star', async () => {
    const { notifier, send, state, later } = setup();
    await notifier.scheduleStar('s-1');
    (state.stars.get('s-1') as { status: string }).status = 'undone';
    later(RULES.undoWindowMs);
    await notifier.sendDue();
    expect(send).not.toHaveBeenCalled();
  });

  it('builds the star card with a button to the member page', () => {
    const card = starMessage('Lou', 'https://x/#/membre/m-2').attachments[0]!.content;
    expect(card.actions).toEqual([
      { type: 'Action.OpenUrl', title: 'Voir pourquoi', url: 'https://x/#/membre/m-2' },
    ]);
  });

  it('names every author of a joke told together (#96)', () => {
    const body = JSON.stringify(teamsMessage(['Sam', 'Lou', 'Max'], 'https://x/#/blague/b-3'));
    expect(body).toContain('Sam, Lou et Max se sont pris un bâton sur Batonator !');
    expect(body).toContain('leur blague');
    expect(JSON.stringify(teamsMessage(['Sam'], 'https://x'))).toContain('Sam s’est pris un bâton');
  });
});

describe('announceNewYear', () => {
  const send = () => vi.fn(async () => new Response(null, { status: 202 }));

  it('wishes the team a happy new year and sends it to the January theme', async () => {
    const fetch = send();
    await announceNewYear({
      webhookUrl: 'https://teams.example/hook',
      appUrl: 'https://batonator.example/',
      at: Date.parse('2027-01-02T08:00:00.000Z'),
      fetch: fetch as unknown as typeof globalThis.fetch,
    });
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://teams.example/hook');
    const card = JSON.parse(String(init.body)).attachments[0].content;
    expect(card.body[0].text).toBe('🥂 Bonne année 2027, Shortways !');
    expect(card.body[1].text).toContain('un thème exclusif, rien que pour janvier');
    expect(card.actions).toEqual([
      { type: 'Action.OpenUrl', title: 'Découvrir le thème', url: 'https://batonator.example/' },
    ]);
  });

  it('takes the year from the day it runs', async () => {
    const fetch = send();
    await announceNewYear({
      webhookUrl: 'https://teams.example/hook',
      appUrl: 'https://batonator.example',
      at: Date.parse('2028-01-02T08:00:00.000Z'),
      fetch: fetch as unknown as typeof globalThis.fetch,
    });
    expect(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body)).toContain(
      'Bonne année 2028',
    );
  });

  it('survives Teams being down: one try, no throw', async () => {
    const fetch = send();
    fetch.mockRejectedValueOnce(new Error('offline'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(
      announceNewYear({
        webhookUrl: 'https://teams.example/hook',
        appUrl: 'https://batonator.example',
        at: Date.parse('2027-01-02T08:00:00.000Z'),
        fetch: fetch as unknown as typeof globalThis.fetch,
      }),
    ).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
