// The New Year theme: all January, a welcome on the first visit, then the look chosen there.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, openAs, test } from './fixtures.ts';

test.use({ newYearSeen: false });

const JANUARY = new Date(2027, 0, 4, 9);

function welcome(page: Page) {
  return page.getByRole('dialog', { name: /Bonne année/ });
}

test('welcomes the New Year once, then keeps the look chosen there', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await page.clock.setFixedTime(JANUARY);
  await openAs(page, alex.id);

  await expect(welcome(page)).toBeVisible();
  // The countdown ends by itself (« Passer » would race it).
  await expect(welcome(page).getByRole('heading', { name: /2027/ })).toBeVisible();
  await page.getByRole('radio', { name: /Champagne/ }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('radio', { name: /Minuit doré/ }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const results = await new AxeBuilder({ page })
    .include('.ny')
    .withRules(['color-contrast'])
    .analyze();
  expect(results.violations.map((v) => `${v.nodes[0]?.target}`)).toEqual([]);

  await page.getByRole('button', { name: 'Entrer dans 2027' }).click();
  await expect(welcome(page)).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'nouvelan');

  await page.reload();
  await expect(page.getByText('Le roi du réveillon')).toBeVisible();
  await expect(welcome(page)).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'nouvelan');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(
    page
      .getByRole('group', { name: 'Thème', exact: true })
      .getByRole('button', { name: 'Nouvel an' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('gives the usual theme back when asked, and after January', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await page.addInitScript(() => localStorage.setItem('batonator.style', 'arcade'));
  await page.clock.setFixedTime(JANUARY);
  await openAs(page, alex.id);
  // Everyone wears the New Year until the welcome is answered.
  await expect(page.locator('html')).toHaveAttribute('data-style', 'nouvelan');
  await page.getByRole('button', { name: 'Garder mon thème habituel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'arcade');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'arcade');
  await expect(welcome(page)).toBeHidden();

  // Kept, then February: back to the theme from before.
  await page
    .getByRole('group', { name: 'Thème', exact: true })
    .getByRole('button', { name: 'Nouvel an' })
    .click();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'nouvelan');
  await page.clock.setFixedTime(new Date(2027, 1, 1, 9));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'arcade');
  await expect(
    page
      .getByRole('group', { name: 'Thème', exact: true })
      .getByRole('button', { name: 'Nouvel an' }),
  ).toHaveCount(0);
});

test('keeps the Nouvel an theme readable in light and dark', async ({ page, team }) => {
  test.setTimeout(90_000);
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const baton = await team.give(alex.id, sam.id, 'blague du réveillon');
  await page.addInitScript(() => {
    localStorage.setItem('batonator.style', 'nouvelan');
    localStorage.setItem('batonator.surprise.nouvelan', '2027');
  });
  await page.clock.setFixedTime(JANUARY);
  await openAs(page, alex.id);
  for (const scheme of ['light', 'dark'] as const) {
    // Still frames: contrast is measured on the settled page, not mid-animation.
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.evaluate(() => localStorage.removeItem('batonator.theme'));
    for (const path of [
      '/#/',
      '/#/top',
      '/#/stats',
      `/#/blague/${baton.id}`,
      `/#/membre/${alex.id}`,
    ]) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('html')).toHaveAttribute('data-style', 'nouvelan');
      const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(results.violations.map((v) => `${scheme} ${path} ${v.nodes[0]?.target}`)).toEqual([]);
    }
  }
});

test('previews the New Year before January with ?apercu=nouvel-an', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await page.clock.setFixedTime(new Date(2026, 11, 15, 9));
  await openAs(page, alex.id);
  await expect(page.locator('html')).not.toHaveAttribute('data-style', 'nouvelan');
  await expect(welcome(page)).toBeHidden();

  await page.goto('/?apercu=nouvel-an');
  await expect(welcome(page)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'nouvelan');
});
