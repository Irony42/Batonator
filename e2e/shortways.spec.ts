// The Shortways theme: the network behind the page, and the cover it opens on.
import { expect, openAs, test } from './fixtures.ts';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('batonator.style', 'shortways'));
});

/** How many different colours a canvas holds: one or none when nothing was painted. */
const colours = (canvas: HTMLCanvasElement) => {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const seen = new Set<string>();
  for (let i = 0; i < data.length; i += 4 * 97) seen.add(data.slice(i, i + 4).join());
  return seen.size;
};

test('opens on the cover, then uncovers the page and its network', async ({ page, team }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const alex = await team.join('Alex');
  await openAs(page, alex.id);
  await expect(page.locator('html')).toHaveAttribute('data-opening', '');
  await expect(page.locator('.ways-cover img')).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-opening');
  await expect(page.locator('.ways-cover')).toHaveCount(0);

  await expect(page.getByRole('heading', { name: 'Le taux d’adoption' })).toBeVisible();
  expect(await page.locator('.ways').evaluate(colours)).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test('skips the cover on a key', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await openAs(page, alex.id);
  await expect(page.locator('html')).toHaveAttribute('data-opening', '');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-opening', { timeout: 500 });
});

test('keeps the network, without the cover, when less motion is asked', async ({ page, team }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const alex = await team.join('Alex');
  await openAs(page, alex.id);
  await expect(page.getByRole('heading', { name: 'Le taux d’adoption' })).toBeVisible();
  await expect(page.locator('.ways-cover')).toHaveCount(0);
  expect(await page.locator('.ways').evaluate(colours)).toBeGreaterThan(5);
});
