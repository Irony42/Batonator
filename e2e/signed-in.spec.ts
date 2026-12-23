// The app as deployed behind Cloudflare Access: the Worker sets x-batonator-account; here the
// test sets it, against a server started with IDENTITY_MODE=trusted-header (loopback only).
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { seasonFor, skipNewYearWelcome, skipOpenings, THEMES } from './fixtures.ts';

const BASE = 'http://127.0.0.1:4174';

test.beforeEach(async ({ page }) => {
  await skipNewYearWelcome(page);
  await skipOpenings(page);
});

async function signIn(page: Page, testInfo: TestInfo, who: string) {
  const unique = `${testInfo.project.name}-${testInfo.retry}-${testInfo.testId.slice(-8)}`;
  const account = { accountId: `acc-${who}-${unique}`, email: `${who}-${unique}@shortways.com` };
  await page.setExtraHTTPHeaders({ 'x-batonator-account': JSON.stringify(account) });
  return { ...account, name: `${who} ${testInfo.testId.slice(-6)}` };
}

test('a newcomer signs in, picks a name once, then lands on the board', async ({
  page,
}, testInfo) => {
  const me = await signIn(page, testInfo, 'lou');
  await page.goto(`${BASE}/`);

  await expect(page.getByRole('heading', { name: 'Bienvenue !' })).toBeVisible();
  await expect(page.getByText(me.email)).toBeVisible();
  await page.getByLabel('Nouveau dans l’équipe ? Ton prénom').fill(me.name);
  await page.getByRole('button', { name: 'Rejoindre l’équipe' }).click();

  await expect(page.getByRole('heading', { name: 'Le tableau' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Se déconnecter' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Changer d’identité' })).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Le tableau' })).toBeVisible();
  await expect(page.getByText('Accès réservé à l’équipe')).toBeVisible();
});

// Behind Access, an expired session turns every /api call into a redirect to the login page
// (issue #82): say so and offer to sign in again, instead of an unreachable board.
test('an expired session says so and offers to sign in again', async ({ page }, testInfo) => {
  const me = await signIn(page, testInfo, 'exp');
  await page.goto(`${BASE}/`);
  await page.getByLabel('Nouveau dans l’équipe ? Ton prénom').fill(me.name);
  await page.getByRole('button', { name: 'Rejoindre l’équipe' }).click();
  await expect(page.getByRole('heading', { name: 'Le tableau' })).toBeVisible();

  // A real redirect from a server: WebKit refuses route.fulfill with a 302 status. The server
  // sits on another port, so it must also accept the app's cross-origin calls and their
  // preflight (the account header): WebKit fails them as « Load failed » otherwise.
  const access = createServer((req, res) => {
    const cors = {
      'access-control-allow-origin': BASE,
      'access-control-allow-headers': '*',
      'access-control-allow-methods': '*',
    };
    if (req.method === 'OPTIONS') res.writeHead(204, cors).end();
    else
      res
        .writeHead(302, {
          ...cors,
          location: 'https://team.cloudflareaccess.com/cdn-cgi/access/login',
        })
        .end();
  });
  await new Promise<void>((done) => access.listen(0, '127.0.0.1', done));
  const redirector = `http://127.0.0.1:${(access.address() as AddressInfo).port}/`;
  await page.route('**/api/**', (route) => route.continue({ url: redirector }));
  try {
    // The logout button checks the session first: expired, it signs in again instead of landing
    // on Access's « No Access cookie found ».
    await page.getByRole('link', { name: 'Se déconnecter' }).click();

    await expect(page.getByRole('heading', { name: 'Ta session a expiré' })).toBeVisible();
    expect(page.url()).not.toContain('/cdn-cgi/');
    await expect(page.getByText('Le tableau est injoignable.')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Se déconnecter' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Se reconnecter' })).toBeVisible();
  } finally {
    access.close();
  }
});

test('my name in the header opens my page, where I change my photo', async ({ page }, testInfo) => {
  const me = await signIn(page, testInfo, 'nom');
  await page.goto(`${BASE}/`);
  await page.getByLabel('Nouveau dans l’équipe ? Ton prénom').fill(me.name);
  await page.getByRole('button', { name: 'Rejoindre l’équipe' }).click();
  await expect(page.getByRole('heading', { name: 'Le tableau' })).toBeVisible();

  await page.locator('header.topbar').getByRole('link', { name: me.name }).click();
  await expect(page.getByRole('heading', { name: `Tes blagues, ${me.name}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Changer ma photo' })).toBeVisible();
});

test('the welcome screen has no detectable accessibility violations', async ({
  page,
}, testInfo) => {
  await signIn(page, testInfo, 'axe');
  await page.goto(`${BASE}/`);
  await expect(page.getByRole('heading', { name: 'Bienvenue !' })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

// Signed in, the header also holds « Se déconnecter »: it must stay on one line on a desktop,
// with every control whole (issues #47, #48).
for (const theme of THEMES) {
  test(`keeps the signed-in header whole in the ${theme} theme`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes('mobile'), 'desktop header');
    await seasonFor(page, theme);
    const me = await signIn(page, testInfo, 'head');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE}/`);
    await page.getByLabel('Nouveau dans l’équipe ? Ton prénom').fill(me.name);
    await page.getByRole('button', { name: 'Rejoindre l’équipe' }).click();
    await page
      .getByRole('group', { name: 'Thème', exact: true })
      .getByRole('button', { name: theme })
      .click();
    await expect(page.getByRole('link', { name: 'Se déconnecter' })).toBeVisible();

    const header = page.locator('header.topbar');
    expect((await header.boundingBox())!.height).toBeLessThan(110);
    const clipped = await header.locator('a, button').evaluateAll((els) => {
      const app = document.querySelector('.app')!.getBoundingClientRect();
      return els
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.left < app.left - 1 || r.right > app.right + 1))
        .map(({ el }) => el.textContent?.trim() || el.getAttribute('aria-label'));
    });
    expect(clipped).toEqual([]);
  });
}
