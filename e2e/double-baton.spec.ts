// The same joke given twice (#101): the give form says what the author just got, and a bâton given
// while the form was open is caught when it is sent.
import { AxeBuilder } from '@axe-core/playwright';
import { expect, openAs, test } from './fixtures.ts';

test('warns before a second bâton for the same joke, even one given while the form was open', async ({
  page,
  team,
}) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const lou = await team.join('Lou');
  await team.give(alex.id, sam.id, 'Le batt-riz');

  await openAs(page, lou.id);
  await page.getByRole('button', { name: '+ Mettre un bâton' }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await dialog.getByRole('radio', { name: sam.displayName }).check();
  const notice = dialog.getByRole('status');
  await expect(notice).toContainText(`${sam.displayName} s’est pris un bâton`);
  await expect(notice).toContainText(`(d’${alex.displayName})`);
  await expect(notice).toContainText('« Le batt-riz »');
  const results = await new AxeBuilder({ page }).include('.give-recent').analyze();
  expect(results.violations).toEqual([]);
  await dialog.getByRole('button', { name: 'C’est la même, j’annule' }).click();
  await expect(dialog).toBeHidden();

  // Alex gives Lou's teammate a bâton while Lou is still typing the same joke.
  const max = await team.join('Max');
  await page.reload();
  await page.getByRole('button', { name: '+ Mettre un bâton' }).click();
  await dialog.getByRole('radio', { name: max.displayName }).check();
  await expect(dialog.getByRole('status')).toHaveCount(0);
  await dialog.getByLabel('La blague, mot pour mot').fill('Le riz qui se bat');
  await team.give(alex.id, max.id, 'Le batt-riz, version Max');
  await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();
  await expect(dialog.getByRole('alert')).toContainText('C’est la même blague ?');
  await expect(dialog.getByRole('status')).toContainText('« Le batt-riz, version Max »');

  // Another joke after all: given on purpose.
  await dialog.getByRole('button', { name: 'C’est une autre blague : mettre le bâton' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status')).toContainText(`Bâton mis à ${max.displayName}`);
});
