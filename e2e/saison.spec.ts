// The Saison theme: one theme, a look for each season, by day and by night.
import { AxeBuilder } from '@axe-core/playwright';
import { expect, openAs, test } from './fixtures.ts';

const SEASONS = {
  printemps: 'Le potager',
  ete: 'Le château de sable',
  automne: 'La récolte',
  hiver: 'Le hors-piste',
};

for (const [season, ranking] of Object.entries(SEASONS)) {
  test(`keeps the Saison theme readable in ${season}, light and dark`, async ({ page, team }) => {
    test.setTimeout(90_000);
    const alex = await team.join('Alex');
    const sam = await team.join('Sam');
    const baton = await team.give(alex.id, sam.id, `blague de saison ${season}`);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openAs(page, alex.id, `/?apercu=${season}`);
    await expect(page.getByRole('heading', { name: ranking })).toBeVisible();
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const path of [
        '#/',
        '#/top',
        '#/stats',
        `#/blague/${baton.id}`,
        `#/membre/${alex.id}`,
        `#/rewind/${new Date().getUTCFullYear()}`,
      ]) {
        await page.goto(`/?apercu=${season}${path}`);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('html')).toHaveAttribute('data-season', season);
        const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
        expect(results.violations.map((v) => `${scheme} ${path} ${v.nodes[0]?.target}`)).toEqual(
          [],
        );
        // What grows on the tiles must not widen the page.
        const beyond = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(beyond).toBeLessThanOrEqual(0);
      }
    }
  });
}

test('paints the valley, then lets the page in', async ({ page, team }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const alex = await team.join('Alex');
  await openAs(page, alex.id, '/?apercu=automne');
  await expect(page.locator('html')).toHaveAttribute('data-opening', '');
  await expect(page.locator('.season-title')).toContainText('En septembre, on rentre.');
  await expect(page.locator('html')).not.toHaveAttribute('data-opening');
  await expect(page.locator('.scene')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await expect(page.locator('.season-title')).toHaveCount(0);

  // The trunk of the great tree, on the right: painted, not the bare background.
  const colours = await page.locator('.scene-near').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 997) seen.add(data[i]! * 256 + data[i + 1]!);
    return seen.size;
  });
  expect(colours).toBeGreaterThan(50);

  // Night falls on the same valley: no title, the page stays.
  await page.getByRole('button', { name: 'Mode sombre' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-opening');
  await expect(page.locator('.scene')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test('hurries the opening on a key', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await openAs(page, alex.id, '/?apercu=hiver');
  await expect(page.locator('html')).toHaveAttribute('data-opening', '');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-opening', { timeout: 500 });
});
