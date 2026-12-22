// The scenes behind the page and the openings of Tableau, Arcade néon, Néo-brutal, Album de stickers
// and Pull moche (components/scenery).
import { expect, openAs, seasonFor, test } from './fixtures.ts';

test.use({ openingsSeen: false });

/** How many different colours a canvas holds: one or none when nothing was painted. */
const colours = (canvas: HTMLCanvasElement) => {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const seen = new Set<string>();
  for (let i = 0; i < data.length; i += 4 * 97) seen.add(data.slice(i, i + 4).join());
  return seen.size;
};

for (const [style, ranking] of [
  ['tableau', 'Le classement'],
  ['arcade', 'Tableau des scores'],
  ['brutal', 'LE CLASSEMENT'],
  ['stickers', 'L’album de l’équipe'],
  ['pullmoche', 'La liste des pas sages'],
] as const) {
  test(`${style}: opens once a day, then leaves the page its scene`, async ({ page, team }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    if (style === 'pullmoche') await seasonFor(page, 'Pull moche');
    await page.addInitScript((id) => localStorage.setItem('batonator.style', id), style);
    const alex = await team.join('Alex');
    await openAs(page, alex.id);
    await expect(page.locator('html')).toHaveAttribute('data-opening', '');
    await expect.poll(() => page.locator('.scenery-cover').evaluate(colours)).toBeGreaterThan(1);
    await expect(page.locator('html')).not.toHaveAttribute('data-opening');
    await expect(page.locator('.scenery-cover')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: ranking })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: ranking })).toBeVisible();
    await expect(page.locator('.scenery-cover')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test(`${style}: a still scene and no opening when less motion is asked`, async ({
    page,
    team,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (style === 'pullmoche') await seasonFor(page, 'Pull moche');
    // Room for the margins, on a phone too.
    await page.setViewportSize({ width: 1500, height: 900 });
    await page.addInitScript((id) => localStorage.setItem('batonator.style', id), style);
    const alex = await team.join('Alex');
    await openAs(page, alex.id);
    await expect(page.getByRole('heading', { name: ranking })).toBeVisible();
    await expect(page.locator('.scenery-cover')).toHaveCount(0);
    await expect.poll(() => page.locator('.scenery').evaluate(colours)).toBeGreaterThan(5);
  });
}

test('a click brings the page in at once', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await openAs(page, alex.id);
  await expect(page.locator('html')).toHaveAttribute('data-opening', '');
  await page.mouse.click(200, 200);
  await expect(page.locator('html')).not.toHaveAttribute('data-opening', { timeout: 500 });
});

test('a dialog opens in view on a scrolled page', async ({ page, team }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  const alex = await team.join('Alex');
  await openAs(page, alex.id);
  await expect(page.locator('html')).not.toHaveAttribute('data-opening');
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
  await page.getByRole('button', { name: '+ Mettre un bâton', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await expect(dialog).toBeInViewport({ ratio: 0.9 });
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
});
