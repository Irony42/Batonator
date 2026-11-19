import { AxeBuilder } from '@axe-core/playwright';
import { expect, openAs, test } from './fixtures.ts';

test('shows the badges one earned and lets one pin a showcase and a title', async ({
  page,
  team,
}) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await team.give(alex.id, sam.id, 'Toc toc. Qui est là ? Le cache.');
  await openAs(page, sam.id, `/#/membre/${sam.id}`);

  // The first visit since the badges says what one already had, in a toast that stays out of the way.
  await expect(
    page
      .getByRole('complementary', { name: 'Badges' })
      .filter({ hasText: 'Les badges sont arrivés' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ta vitrine' })).toBeVisible();
  const room = page.getByRole('list', { name: 'Salle des trophées' });
  await expect(room.getByRole('heading', { name: /Toc toc/ })).toBeVisible();
  await page.getByRole('button', { name: /^Secrets/ }).click();
  await expect(room.getByRole('heading', { name: /Le Bûcheron/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Modifier ma vitrine' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ma vitrine' });
  await dialog
    .getByLabel('Le titre sous ton nom')
    .selectOption({ label: 'Portier (badge Toc toc)' });
  await dialog.getByRole('button', { name: 'Enregistrer ma vitrine' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('« Portier »')).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('announces a new badge the moment it is earned', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await openAs(page, alex.id);
  await expect(page.getByRole('heading', { name: /classement/i })).toBeVisible();
  await page.waitForLoadState('networkidle');

  await team.give(alex.id, sam.id, 'Le premier d’une longue série');
  await page.reload();
  const toast = page
    .getByRole('complementary', { name: 'Badges' })
    .filter({ hasText: 'Nouveau badge !' });
  await expect(toast).toContainText('Greffier');
  await toast.getByRole('link', { name: 'Voir ma salle des trophées' }).click();
  await expect(page.getByRole('heading', { name: 'Ta vitrine' })).toBeVisible();
});
