import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, openAs, test } from './fixtures.ts';

/** A generated picture (no real photo): a 480×320 PNG drawn by the browser itself. */
async function generatedPicture(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 320;
    const context = canvas.getContext('2d')!;
    const gradient = context.createLinearGradient(0, 0, 480, 320);
    gradient.addColorStop(0, '#2357c6');
    gradient.addColorStop(1, '#d23b3b');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 480, 320);
    context.fillStyle = '#fff1a6';
    context.beginPath();
    context.arc(240, 160, 90, 0, Math.PI * 2);
    context.fill();
    return canvas.toDataURL('image/png');
  });
  return Buffer.from(dataUrl.split(',')[1]!, 'base64');
}

/** True once the image really loaded (not the initials, not a broken image). */
const loaded = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);

test('changes my profile photo, shows it on the board, then removes it (#72)', async ({
  page,
  team,
}) => {
  const sam = await team.join('Sam');
  const outside: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    // blob: is the picked file, read locally; anything on the network must be the app.
    if (url.protocol.startsWith('http') && !['127.0.0.1', 'localhost'].includes(url.hostname)) {
      outside.push(url.hostname);
    }
  });
  await openAs(page, sam.id, `/#/membre/${sam.id}`);
  const picture = await generatedPicture(page);

  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Changer ma photo' }).click();
  await (await chooser).setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: picture });

  const dialog = page.getByRole('dialog', { name: 'Ma photo' });
  await expect(dialog.getByRole('img', { name: 'Aperçu de ta photo' })).toBeVisible();
  const axe = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  await dialog.getByLabel('Zoom').fill('1.5');
  await dialog.getByRole('button', { name: 'Enregistrer ma photo' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.locator('.member-title .avatar-photo img')).toBeVisible();
  expect(await loaded(page, '.member-title .avatar-photo img')).toBe(true);

  await page.goto('/#/');
  const myRow = page.locator('.board-row.is-me');
  await expect(myRow.locator('.avatar-photo img')).toBeVisible();
  expect(await loaded(page, '.board-row.is-me .avatar-photo img')).toBe(true);
  await expect(page.locator('.chip-me .avatar-photo img')).toBeVisible();
  expect(outside).toEqual([]);

  await page.goto(`/#/membre/${sam.id}`);
  await page.getByRole('button', { name: 'Retirer ma photo' }).click();
  await expect(page.getByRole('button', { name: 'Retirer ma photo' })).toBeHidden();
  await page.goto('/#/');
  await expect(myRow.locator('.avatar')).toHaveText(/^S/);
  await expect(myRow.locator('.avatar-photo')).toHaveCount(0);
});

test('offers to change the photo on my own page only (#72)', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await openAs(page, alex.id, `/#/membre/${sam.id}`);
  await expect(page.getByRole('heading', { name: /Les blagues de Sam/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Changer ma photo' })).toHaveCount(0);

  const forged = await page.request.post(`/api/members/${sam.id}/avatar`, {
    headers: { 'x-member-id': alex.id, 'content-type': 'image/png' },
    data: await generatedPicture(page),
  });
  expect(forged.status()).toBe(403);
});
