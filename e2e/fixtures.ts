import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';

export { expect };

/** Seeds data through the public API, like another teammate would. */
export class Team {
  private readonly request: APIRequestContext;
  private readonly suffix: string;

  constructor(request: APIRequestContext, suffix: string) {
    this.request = request;
    this.suffix = suffix;
  }

  name(base: string) {
    return `${base} ${this.suffix}`;
  }

  async join(base: string): Promise<{ id: string; displayName: string }> {
    const res = await this.request.post('/api/members', { data: { displayName: this.name(base) } });
    expect(res.status()).toBe(201);
    return res.json();
  }

  async give(giverId: string, targetId: string, quote: string): Promise<{ id: string }> {
    const res = await this.request.post('/api/batons', {
      headers: { 'x-member-id': giverId },
      data: { targetId, quote },
    });
    expect(res.status()).toBe(201);
    return res.json();
  }

  async rate(raterId: string, batonId: string, value: number) {
    const res = await this.request.put(`/api/batons/${batonId}/rating`, {
      headers: { 'x-member-id': raterId },
      data: { score: value },
    });
    expect(res.status()).toBe(200);
  }
}

/**
 * The themes on offer in December, as the picker shows them: a spec checks this list against the
 * page. The New Year one, January's own, has newyear.spec.ts.
 */
export const THEMES = [
  'Tableau',
  'Shortways',
  'Arcade néon',
  'Néo-brutal',
  'Album de stickers',
  'Saison',
  'Pull moche',
];

/** Pull moche is offered in December only: any other month, the page's calendar says mid-December. */
export async function seasonFor(page: Page, theme: string) {
  const now = new Date();
  if (theme !== 'Pull moche' || now.getMonth() === 11) return;
  await page.clock.setFixedTime(new Date(now.getFullYear(), 11, 15, 12));
}

/** Opens the app already identified as this member (local mode identity). */
export async function openAs(page: Page, memberId: string, path = '/') {
  await page.addInitScript((id) => localStorage.setItem('batonator.memberId', id), memberId);
  await page.goto(path);
}

/**
 * Marks the New Year's welcome as seen: in January it would cover every page (themes/index.ts).
 * Tests of the welcome itself opt out with `test.use({ newYearSeen: false })`.
 */
export async function skipNewYearWelcome(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem('batonator.surprise.nouvelan', String(new Date().getFullYear())),
  );
}

/**
 * Marks today's openings as seen (components/scenery): each would hold the page two seconds.
 * scenery.spec.ts, which tests them, opts out with `test.use({ openingsSeen: false })`.
 */
export async function skipOpenings(page: Page) {
  await page.addInitScript(() => {
    for (const theme of ['tableau', 'arcade', 'brutal', 'stickers', 'pullmoche']) {
      localStorage.setItem(`batonator.${theme}.ouverture`, new Date().toDateString());
    }
  });
}

export const test = base.extend<{ team: Team; newYearSeen: boolean; openingsSeen: boolean }>({
  newYearSeen: [true, { option: true }],
  openingsSeen: [true, { option: true }],
  page: async ({ page, newYearSeen, openingsSeen }, use) => {
    if (newYearSeen) await skipNewYearWelcome(page);
    if (openingsSeen) await skipOpenings(page);
    await use(page);
  },
  team: async ({ request }, use, testInfo) => {
    // Unique per project, test and retry: all runs share one database.
    const project = testInfo.project.name
      .split('-')
      .map((part) => part[0])
      .join(''); // chromium-mobile → cm
    const suffix = `${project}${testInfo.retry}${testInfo.testId.slice(-8)}`;
    await use(new Team(request, suffix));
  },
});
