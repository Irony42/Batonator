import { readFile } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, openAs, seasonFor, test, THEMES } from './fixtures.ts';

test('joins the team from the identity picker', async ({ page, team }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Qui es-tu ?' })).toBeVisible();
  await expect(
    page.getByText('Version locale · aucune donnée ne quitte cette machine'),
  ).toBeVisible();
  await page.getByLabel('Pas dans la liste ? Ajoute-toi').fill(team.name('Alex'));
  await page.getByRole('button', { name: 'Rejoindre l’équipe' }).click();
  await expect(page.getByRole('heading', { name: 'Le tableau' })).toBeVisible();
  // The identity chip, not the row's « Mettre un bâton à … » button.
  await expect(page.getByRole('button', { name: team.name('Alex'), exact: true })).toBeVisible();
});

test('plants a bâton, sees it on the board, then undoes it', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await openAs(page, alex.id);

  await page.getByRole('button', { name: '+ Mettre un bâton' }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await dialog.getByRole('radio', { name: sam.displayName }).check();
  await dialog.getByLabel('La blague, mot pour mot').fill('Je peux vous joindre ?');
  await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();

  const samRow = page.locator('.board-row', { hasText: sam.displayName });
  await expect(page.getByRole('status')).toContainText(`Bâton mis à ${sam.displayName}`);
  await expect(samRow.getByRole('img', { name: '1 bâton' })).toBeVisible();
  await expect(page.getByText('« Je peux vous joindre ? »').first()).toBeVisible();

  await page.getByRole('button', { name: /Annuler \(\d+ s\)/ }).click();
  await expect(samRow.getByRole('img', { name: '0 bâtons' })).toBeVisible();
});

test('gives a bâton straight from a teammate’s row, then shows it on the board', async ({
  page,
  team,
}) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await openAs(page, alex.id, `/#/membre/${sam.id}`);
  await page.getByRole('button', { name: `Mettre un bâton à ${sam.displayName}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await expect(dialog.getByRole('radio', { name: sam.displayName })).toBeChecked();
  await dialog.getByLabel('La blague, mot pour mot').fill('depuis son profil');
  await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();

  // Back on the board, where the new bâton is, the receiving row lit up.
  await expect(page).toHaveURL(/#\/$/);
  const samRow = page.locator('.board-row', { hasText: sam.displayName });
  await expect(samRow).toHaveClass(/is-new/);
  await expect(samRow.getByRole('img', { name: '1 bâton' })).toBeVisible();

  await samRow.getByRole('button', { name: `Mettre un bâton à ${sam.displayName}` }).click();
  await expect(dialog.getByRole('radio', { name: sam.displayName })).toBeChecked();
});

test('gives a star for a blunder, shows why on the member page, then undoes it (#56)', async ({
  page,
  team,
}) => {
  const alex = await team.join('Alex');
  const olivier = await team.join('Olivier');
  await openAs(page, alex.id, `/#/membre/${olivier.id}`);

  await page.getByRole('button', { name: `Donner une étoile à ${olivier.displayName}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Donner une étoile' });
  await expect(dialog.getByRole('radio', { name: olivier.displayName })).toBeChecked();
  await dialog.getByLabel('Pourquoi ?').fill('Le cluster de test a tourné tout le week-end');
  await dialog.getByRole('button', { name: 'Donner l’étoile' }).click();

  await expect(page.getByRole('status')).toContainText(`Étoile donnée à ${olivier.displayName}`);
  const stars = page.getByRole('region', { name: 'Ses étoiles' });
  await expect(stars).toContainText('Le cluster de test a tourné tout le week-end');
  await expect(stars).toContainText(`étoile de ${alex.displayName}`);
  // A star is not a bâton.
  await expect(page.getByRole('img', { name: '0 bâtons' })).toBeVisible();

  await page.goto('/#/');
  const row = page.locator('.board-row', { hasText: olivier.displayName });
  await expect(row.getByText('1 étoile')).toBeAttached();
  await expect(page.getByRole('region', { name: 'Dernières étoiles' })).toContainText(
    'Le cluster de test a tourné tout le week-end',
  );

  await page.getByRole('button', { name: /Annuler \(\d+ s\)/ }).click();
  await expect(row.getByText('1 étoile')).not.toBeAttached();
});

test('keeps the line breaks of a joke and of a star reason (#66)', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await openAs(page, alex.id, `/#/membre/${sam.id}`);

  await page.getByRole('button', { name: `Mettre un bâton à ${sam.displayName}` }).click();
  const give = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await give
    .getByLabel('La blague, mot pour mot')
    .fill(`— Toc toc, ${sam.displayName}.\n— Qui est là ?`);
  await give.getByRole('button', { name: 'Mettre le bâton' }).click();
  // innerText follows the CSS: the line break only survives if it is shown.
  const lines = (text: string) => text.split('\n').map((l) => l.trim());
  const recent = page.locator('.feed-quote').filter({ hasText: sam.displayName });
  expect(lines(await recent.innerText())).toEqual([
    `« — Toc toc, ${sam.displayName}.`,
    '— Qui est là ? »',
  ]);

  await recent.click();
  expect(lines(await page.locator('#joke-quote').innerText())).toEqual([
    `« — Toc toc, ${sam.displayName}.`,
    '— Qui est là ? »',
  ]);

  await page.goto(`/#/membre/${sam.id}`);
  await page.getByRole('button', { name: `Donner une étoile à ${sam.displayName}` }).click();
  const star = page.getByRole('dialog', { name: 'Donner une étoile' });
  await star.getByLabel('Pourquoi ?').fill('Mis en prod un vendredi.\nSans prévenir.');
  await star.getByRole('button', { name: 'Donner l’étoile' }).click();
  const reason = page.getByRole('region', { name: 'Ses étoiles' }).locator('.star-reason');
  expect(lines(await reason.innerText())).toEqual(['Mis en prod un vendredi.', 'Sans prévenir.']);
});

test('gives one bâton to every author of a joke told together (#96)', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const lou = await team.join('Lou');
  await openAs(page, alex.id, `/#/membre/${sam.id}`);
  await page.getByRole('button', { name: `Mettre un bâton à ${sam.displayName}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await dialog.getByText('La blague s’est faite à plusieurs ?').click();
  await dialog.getByRole('checkbox', { name: lou.displayName }).check();
  await dialog.getByLabel('La blague, mot pour mot').fill('Un problème de batt-riz, à deux voix');
  await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();

  await expect(page.getByRole('status')).toContainText(
    `Bâton mis à ${sam.displayName} et ${lou.displayName}`,
  );
  for (const author of [sam, lou]) {
    const row = page.locator('.board-row', { hasText: author.displayName });
    await expect(row.getByRole('img', { name: '1 bâton' })).toBeVisible();
  }

  // The co-author reads it as their own joke: no vote on it.
  const other = await page.context().newPage();
  const joke = page.locator('.feed li').filter({ hasText: 'à deux voix' }).getByRole('link');
  const href = await joke.first().getAttribute('href');
  await openAs(other, lou.id, `/${href}`);
  await expect(
    other.getByRole('heading', { name: `Blague de ${sam.displayName} et ${lou.displayName}` }),
  ).toBeAttached();
  await expect(other.locator('p.muted').first()).toContainText(
    `Blague de ${sam.displayName} et ${lou.displayName}`,
  );
  await expect(other.getByText('On ne note pas sa propre blague. Plaide plutôt.')).toBeVisible();
});

test('shows the server message when a rule is broken', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await team.give(alex.id, sam.id, 'première');
  await team.give(alex.id, sam.id, 'deuxième');
  await openAs(page, alex.id);

  await page.getByRole('button', { name: '+ Mettre un bâton' }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await dialog.getByRole('radio', { name: sam.displayName }).check();
  await dialog.getByLabel('La blague, mot pour mot').fill('troisième de trop');
  await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();
  await expect(dialog.getByRole('alert')).toContainText('déjà mis 2 bâtons à cette personne');
});

test('shows the context before the joke, on its page and in the recent bâtons', async ({
  page,
  team,
}) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await openAs(page, alex.id, `/#/membre/${sam.id}`);
  await page.getByRole('button', { name: `Mettre un bâton à ${sam.displayName}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  const context = `À propos de mettre le PC dans du riz ${team.name('')}`.trim();
  await dialog.getByLabel('Le contexte (facultatif)').fill(context);
  await dialog
    .getByLabel('La blague, mot pour mot')
    .fill('Oh oui, sûrement un problème de batt-riz');
  await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();

  const item = page.locator('.feed li').filter({ hasText: context });
  // Both measured in the same frame: the board scrolls smoothly to the new row meanwhile.
  const [lineTop, quoteTop] = await item.evaluate((li) =>
    ['.feed-context', '.feed-quote'].map((s) => li.querySelector(s)!.getBoundingClientRect().top),
  );
  expect(lineTop).toBeLessThan(quoteTop!);

  await item.getByRole('link').first().click();
  const setup = page.locator('.joke-setup');
  await expect(setup).toContainText(`Le contexte${context}`);
  const [setupBottom, postitTop] = await page.evaluate(() => [
    document.querySelector('.joke-setup')!.getBoundingClientRect().bottom,
    document.querySelector('#joke-quote')!.getBoundingClientRect().top,
  ]);
  expect(setupBottom).toBeLessThanOrEqual(postitTop!);
  await expect(page.getByText(/^Contexte : /)).toHaveCount(0);
});

test('lets the author fix the joke the same day, not a witness', async ({ page: first, team }) => {
  let page = first;
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const lou = await team.join('Lou');
  const baton = await team.give(alex.id, sam.id, `Une blage ${team.name('')}`.trim());

  await openAs(page, lou.id, `/#/blague/${baton.id}`);
  await expect(page.locator('#joke-quote')).toContainText('Une blage');
  await expect(page.getByRole('button', { name: /Modifier la blague/ })).toHaveCount(0);

  // The author, in a fresh page: the same URL would not reload the first one.
  page = await page.context().newPage();
  await openAs(page, sam.id, `/#/blague/${baton.id}`);
  await page.getByRole('button', { name: /Modifier la blague · encore 2[34] h/ }).click();
  const form = page.getByRole('form', { name: 'Modifier la blague' });
  await form.getByLabel('La blague, mot pour mot').fill('Une blague corrigée');
  await form.getByLabel('Le contexte (facultatif)').fill('En daily');
  await form.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(page.locator('#joke-quote')).toHaveText('« Une blague corrigée »');
  await expect(page.locator('.joke-setup')).toContainText('En daily');
  await expect(page.getByText(/modifiée/)).toBeVisible();
});

test('rates a joke, then sees the average and the two Top 10s', async ({ page, team }) => {
  const [alex, sam, a, b, c, rater] = await Promise.all(
    ['Alex', 'Sam', 'Camille', 'Noé', 'Lou', 'Jo'].map((n) => team.join(n)),
  );
  const quote = `Une blague notée ${team.name('')}`.trim();
  const baton = await team.give(alex!.id, sam!.id, quote);
  for (const voter of [a!, b!, c!]) await team.rate(voter.id, baton.id, 1);

  await openAs(page, rater!.id, `/#/blague/${baton.id}`);
  await expect(page.getByText('La moyenne s’affiche après ton vote')).toBeVisible();
  await page.getByRole('button', { name: /^2 sur 5/ }).click();
  await expect(page.getByRole('button', { name: /^2 sur 5/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('status')).toContainText('Ta note : 2/5 · Pourrie');
  await expect(page.getByText('4 votes')).toBeVisible();

  // Low marks: the joke is in the Top 10 of the worst ones.
  await page.getByRole('link', { name: 'Top 10' }).click();
  await expect(
    page.getByRole('heading', { name: 'Top 10 des blagues les plus pourries' }),
  ).toBeVisible();
  await expect(page.getByText(`« ${quote} »`)).toBeVisible();

  await page.getByRole('link', { name: /Les meilleures/ }).click();
  await expect(page).toHaveURL(/#\/top\/meilleures$/);
  await expect(page.getByRole('heading', { name: 'Top 10 des meilleures blagues' })).toBeVisible();
});

test('lets the one who gave the bâton rate the joke too (#67)', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const voter = await team.join('Lou');
  const baton = await team.give(alex.id, sam.id, `Signalée par Alex ${team.name('')}`.trim());
  await team.rate(voter.id, baton.id, 5);

  await openAs(page, alex.id, `/#/blague/${baton.id}`);
  await expect(page.getByText('La moyenne s’affiche après ton vote')).toBeVisible();
  await page.getByRole('button', { name: /^3 sur 5/ }).click();
  await expect(page.getByRole('status')).toContainText('Ta note : 3/5 · Bof');
  await expect(page.getByText('2 votes')).toBeVisible();
});

test('rates the recent jokes waiting for my vote right from the list', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const lou = await team.join('Lou');
  const quote = team.name('à noter depuis le tableau');
  await team.give(alex.id, sam.id, quote);
  await openAs(page, lou.id);

  // Other tests share the database: aim at this joke's own scale.
  const panel = page.getByRole('region', { name: 'Derniers bâtons' });
  const joke = panel.getByText(`« ${quote} »`);
  await expect(joke).toBeVisible();
  const scale = panel.getByRole('group', { name: `Noter « ${quote} »` });
  await scale.getByRole('button', { name: '5 sur 5 : Drôle, en vrai' }).click();
  // Rated: the joke stays in the list, its scale goes.
  await expect(scale).toBeHidden();
  await expect(joke).toBeVisible();
});

test('explains each rating value before voting', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const lou = await team.join('Lou');
  const baton = await team.give(alex.id, sam.id, 'blague à expliquer');
  await openAs(page, lou.id, `/#/blague/${baton.id}`);

  const scale = page.getByRole('group', { name: 'Elle vaut combien, cette blague ?' });
  for (const label of ['Nulle à pleurer', 'Pourrie', 'Bof', 'Pas mal', 'Drôle, en vrai']) {
    await expect(scale.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('status')).toContainText('1 pour la plus nulle, 5 pour la meilleure');
  await scale.getByRole('button', { name: /^5 sur 5/ }).focus();
  await expect(page.getByRole('status')).toContainText('5/5 · Drôle, en vrai');
});

test('lists the jokes a member told, from the board', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const lou = await team.join('Lou');
  const rated = await team.give(alex.id, sam.id, 'première de Sam');
  await team.give(lou.id, sam.id, 'deuxième de Sam');
  await team.give(sam.id, alex.id, 'celle d’Alex');
  await team.rate(lou.id, rated.id, 2);

  await openAs(page, lou.id);
  await page
    .getByRole('region', { name: 'Le classement' })
    .getByRole('link', { name: sam.displayName, exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: `Les blagues de ${sam.displayName}` }),
  ).toBeVisible();
  const jokes = page.getByRole('listitem').filter({ hasText: 'Racontée le' });
  await expect(jokes).toHaveCount(2);
  await expect(jokes.first()).toContainText('deuxième de Sam');
  await expect(page.getByText('celle d’Alex')).toHaveCount(0);
  await expect(jokes.filter({ hasText: 'première de Sam' })).toContainText('Ta note 2/5 · Pourrie');

  await jokes.filter({ hasText: 'première de Sam' }).getByRole('link').click();
  await expect(page.getByText('« première de Sam »')).toBeVisible();
});

test('refuses to let the author rate their own joke', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const baton = await team.give(alex.id, sam.id, 'auto-promotion');
  await openAs(page, sam.id, `/#/blague/${baton.id}`);
  await expect(page.getByText('On ne note pas sa propre blague. Plaide plutôt.')).toBeVisible();
  await expect(page.getByRole('button', { name: /sur 5/ })).toHaveCount(0);
});

test('classifies a joke secret défense: only those in the secret read it (#83)', async ({
  page,
  team,
}) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const noe = await team.join('Noé');
  await openAs(page, alex.id);

  await page.getByRole('button', { name: '+ Mettre un bâton' }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await dialog.getByRole('radio', { name: sam.displayName }).check();
  await dialog.getByLabel('La blague, mot pour mot').fill('Une blague trop borderline');
  await dialog.getByRole('checkbox', { name: /Secret défense/ }).check();
  await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();
  await expect(page.getByRole('status')).toContainText(`Bâton mis à ${sam.displayName}`);
  const samRow = page.locator('.board-row', { hasText: sam.displayName });
  await expect(samRow.getByRole('img', { name: '1 bâton' })).toBeVisible();

  // Noé is not in the secret: the label instead of the joke, no vote, and axe stays happy.
  const batons = await page.request.get('/api/batons?limit=100', {
    headers: { 'x-member-id': noe.id },
  });
  const secret = (
    (await batons.json()) as { id: string; secret: boolean; target: { id: string } }[]
  ).find((b) => b.secret && b.target.id === sam.id)!;
  // Each page opens as its own member (openAs sets the identity on every load of that page).
  const asNoe = await page.context().newPage();
  await openAs(asNoe, noe.id, `/#/blague/${secret.id}`);
  await expect(asNoe.getByText('Blague classée secret défense 🤐')).toBeVisible();
  await expect(asNoe.getByText('Une blague trop borderline')).toHaveCount(0);
  await expect(asNoe.getByText('Blague classée secret défense : on ne la note pas.')).toBeVisible();
  await expect(asNoe.getByRole('button', { name: /sur 5/ })).toHaveCount(0);
  const results = await new AxeBuilder({ page: asNoe }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  // Sam, the author, reads it and lifts the secret: Noé can read it now.
  const asSam = await page.context().newPage();
  await openAs(asSam, sam.id, `/#/blague/${secret.id}`);
  await expect(asSam.getByText('« Une blague trop borderline »')).toBeVisible();
  await asSam.getByRole('button', { name: 'Lever le secret défense' }).click();
  await expect(asSam.getByRole('button', { name: 'Classer secret défense 🤐' })).toBeVisible();
  await asNoe.reload();
  await expect(asNoe.getByText('« Une blague trop borderline »')).toBeVisible();
});

test('has no detectable accessibility violations on the main screens', async ({ page, team }) => {
  // axe analyses every screen, the calendar alone has 371 cells: 30 s is tight on a busy runner.
  test.setTimeout(60_000);
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const baton = await team.give(alex.id, sam.id, 'blague accessible');
  await openAs(page, alex.id);
  for (const path of [
    '/#/',
    '/#/top',
    '/#/stats',
    '/#/rewind',
    `/#/rewind/${new Date().toISOString().slice(0, 7)}`,
    `/#/blague/${baton.id}`,
    `/#/membre/${sam.id}`,
    // My own page: « Changer ma photo » (#72).
    `/#/membre/${alex.id}`,
  ]) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    // A hash change is no page load: the screen may still be on its way.
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  }
});

test('keeps enough contrast in dark mode (chalkboard)', async ({ page, team }) => {
  // axe analyses every screen, the calendar alone has 371 cells: 30 s is tight on a busy runner.
  test.setTimeout(60_000);
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  const baton = await team.give(alex.id, sam.id, 'blague dans le noir');
  await page.emulateMedia({ colorScheme: 'dark' });
  await openAs(page, alex.id);
  for (const path of ['/#/', '/#/top', '/#/stats', `/#/blague/${baton.id}`]) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  }
});

test('switches between light and dark and remembers the choice', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await page.emulateMedia({ colorScheme: 'dark' });
  await openAs(page, alex.id);
  const toggle = page.getByRole('button', { name: 'Mode sombre' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');

  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#14171c');

  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#eef1f4');
  await page.reload();
  // The stored choice wins over the system preference, from the first paint.
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('shows the Shortways logo with its theme', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await openAs(page, alex.id);
  await page
    .getByRole('group', { name: 'Thème', exact: true })
    .getByRole('button', { name: 'Shortways' })
    .click();
  await expect(page.getByRole('img', { name: 'Shortways' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'shortways');
});

// index.html applies the stored theme before the app loads: never Pull moche out of December.
test('dresses the page in Pull moche in December only, from the first paint', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('batonator.style', 'pullmoche'));
  // The page as index.html leaves it, before the app's own scripts run.
  await page.route('**/assets/*.js', (route) => route.abort());
  const year = new Date().getFullYear();
  await page.clock.setFixedTime(new Date(year, 0, 15, 12));
  await page.goto('/');
  expect(await page.locator('html').getAttribute('data-style')).toBeNull();
  await page.clock.setFixedTime(new Date(year, 11, 15, 12));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-style', 'pullmoche');
});

// Every theme, light and dark, on the screens with the most colour: contrast must hold.
test('puts the member title under the back link in every theme (#80)', async ({ page, team }) => {
  const alex = await team.join('Alex');
  await seasonFor(page, 'Pull moche');
  await openAs(page, alex.id, `/#/membre/${alex.id}`);
  const back = page.getByRole('link', { name: '← Tableau' });
  const title = page.getByRole('heading', { level: 1, name: /Tes blagues/ });
  const picker = page.getByRole('group', { name: 'Thème', exact: true });
  await expect(picker.getByRole('button')).toHaveText(THEMES);
  for (const theme of THEMES) {
    await picker.getByRole('button', { name: theme }).click();
    // Read together: a theme may still be moving its page in.
    const gap = await title.evaluate(
      (heading, link) => heading.getBoundingClientRect().top - link!.getBoundingClientRect().bottom,
      await back.elementHandle(),
    );
    expect(gap, `${theme}: the title starts below the back link`).toBeGreaterThanOrEqual(-1);
  }
});

for (const theme of THEMES) {
  test(`keeps the ${theme} theme readable in light and dark`, async ({ page, team }) => {
    test.setTimeout(90_000);
    const alex = await team.join('Alex');
    const sam = await team.join('Sam');
    const baton = await team.give(alex.id, sam.id, `blague du thème ${theme}`);
    await seasonFor(page, theme);
    await openAs(page, alex.id);
    await page
      .getByRole('group', { name: 'Thème', exact: true })
      .getByRole('button', { name: theme })
      .click();
    // Openings and entrances move and fade: the settled page is what is read.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const path of [
        '/#/',
        '/#/top',
        '/#/stats',
        `/#/blague/${baton.id}`,
        `/#/membre/${alex.id}`,
      ]) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
        expect(results.violations.map((v) => `${scheme} ${path} ${v.nodes[0]?.target}`)).toEqual(
          [],
        );
      }
    }
  });
}

// A big team makes the give form taller than the screen: it must scroll to its button in every theme.
for (const theme of THEMES) {
  test(`keeps the give form usable with a big team in the ${theme} theme`, async ({
    page,
    team,
  }) => {
    const alex = await team.join('Alex');
    for (let i = 0; i < 25; i += 1) await team.join(`Collègue ${i}`);
    await seasonFor(page, theme);
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 520 });
    await openAs(page, alex.id);
    await page
      .getByRole('group', { name: 'Thème', exact: true })
      .getByRole('button', { name: theme })
      .click();
    // Long names in a long ranking must not push the page wider than the screen.
    const width = page.viewportSize()!.width;
    expect(await page.evaluate(() => window.innerWidth)).toBe(width);
    await page.getByRole('button', { name: '+ Mettre un bâton' }).click();
    const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
    await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();
    await expect(dialog.getByText('Choisis qui a fait la blague.')).toBeVisible();
  });
}

// A tile scaled or tilted as it comes in throws the buttons of a long ranking far from their place:
// the click that was aimed at one is lost.
test('keeps the buttons in place while the tiles come in, in every theme', async ({
  page,
  team,
}) => {
  test.setTimeout(60_000);
  const alex = await team.join('Alex');
  for (let i = 0; i < 40; i += 1) await team.join(`Collègue ${i}`);
  await seasonFor(page, 'Pull moche');
  await openAs(page, alex.id);
  const picker = page.getByRole('group', { name: 'Thème', exact: true });
  await expect(picker.getByRole('button')).toHaveText(THEMES);
  for (const theme of THEMES) {
    await picker.getByRole('button', { name: theme }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-opening');
    const moved = await page.locator('.content button').evaluateAll((buttons) => {
      // Shown again, the page comes in again: whatever the time it took to get here.
      document.body.style.display = 'none';
      document.body.getBoundingClientRect();
      document.body.style.display = '';
      const entrances = document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations === 1);
      const places = () => buttons.map((button) => button.getBoundingClientRect());
      for (const animation of entrances) {
        animation.pause();
        animation.currentTime = 0;
      }
      const from = places();
      for (const animation of entrances) animation.finish();
      const to = places();
      return Math.max(...from.map((at, i) => Math.hypot(at.x - to[i]!.x, at.y - to[i]!.y)));
    });
    // Half a button: the click still lands on it.
    expect.soft(moved, theme).toBeLessThan(22);
  }
});

// The undo toast floats over everything, whatever the theme stacks in its tiles.
for (const theme of THEMES) {
  test(`keeps the undo toast on top in the ${theme} theme`, async ({ page, team }) => {
    // The undo lasts seconds after the real clock: no December calendar can stand in for it.
    test.skip(
      theme === 'Pull moche' && new Date().getMonth() !== 11,
      'Pull moche is offered in December only',
    );
    const alex = await team.join('Alex');
    const sam = await team.join('Sam');
    await openAs(page, alex.id);
    await page
      .getByRole('group', { name: 'Thème', exact: true })
      .getByRole('button', { name: theme })
      .click();
    await page.getByRole('button', { name: `Mettre un bâton à ${sam.displayName}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
    await dialog.getByLabel('La blague, mot pour mot').fill('par-dessus tout');
    await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();

    const undo = page.getByRole('button', { name: /Annuler \(\d+ s\)/ });
    await expect(undo).toBeVisible();
    // Put the bento tiles under the toast, as when the page is scrolled to the Rewind tile.
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelector('.tile-rewind')?.scrollIntoView({ block: 'end' });
    });
    // Every point of the toast must belong to the toast, not to a tile drawn over it.
    const covered = await page.getByRole('status').evaluate((toast) => {
      const box = toast.getBoundingClientRect();
      const points = [0.1, 0.5, 0.9].flatMap((x) => [0.3, 0.7].map((y) => [x, y]));
      return points.filter(([x, y]) => {
        const hit = document.elementFromPoint(box.left + box.width * x!, box.top + box.height * y!);
        return !hit || !toast.contains(hit);
      }).length;
    });
    expect(covered).toBe(0);
  });
}

test('celebrates a teammate’s fifth bâton', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await openAs(page, alex.id);
  // The server allows 3 bâtons received a day: make the board say this one is Sam's fifth.
  await page.route('**/api/board', async (route) => {
    const rows = (await (await route.fetch()).json()) as {
      member: { id: string };
      received: number;
    }[];
    await route.fulfill({
      json: rows.map((r) => (r.member.id === sam.id ? { ...r, received: 5 } : r)),
    });
  });
  await page.getByRole('button', { name: `Mettre un bâton à ${sam.displayName}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Mettre un bâton' });
  await dialog.getByLabel('La blague, mot pour mot').fill('le bâton du paquet');
  await dialog.getByRole('button', { name: 'Mettre le bâton' }).click();

  const moment = page.getByRole('dialog', { name: 'Paquet complet !' });
  await expect(moment).toContainText(`${sam.displayName} vient de recevoir son 5e bâton`);
  await moment.getByRole('button', { name: 'Bien joué (ou pas)' }).click();
  await expect(moment).toBeHidden();
});

test('gives every control a comfortable touch target', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await team.give(alex.id, sam.id, 'blague du doigt');
  // The badge toast grows as it comes in: its settled size is what a finger meets.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAs(page, alex.id);
  for (const path of ['/#/', '/#/top']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const small = await page
      .locator('button:visible, .nav a:visible')
      .evaluateAll((els) =>
        els
          .filter((el) => el.getBoundingClientRect().height < 44)
          .map(
            (el) =>
              `${el.textContent?.trim()} (${Math.round(el.getBoundingClientRect().height)}px)`,
          ),
      );
    expect(small).toEqual([]);
  }
});

test('keeps the header short and the main action at hand on a phone', async ({
  page,
  team,
}, testInfo) => {
  test.skip(!testInfo.project.name.includes('mobile'), 'phone layout only');
  const alex = await team.join('Alex');
  for (const name of ['Sam', 'Lou', 'Max', 'Noé', 'Eli', 'Jo', 'Camille']) await team.join(name);
  await openAs(page, alex.id);
  const header = await page.locator('header.topbar').boundingBox();
  expect(header!.height).toBeLessThan(140);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const give = page.getByRole('button', { name: '+ Mettre un bâton' });
  await expect(give).toBeInViewport();
});

test('loads every font from the app itself, nothing from a third party', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const outside: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!['127.0.0.1', 'localhost'].includes(url.hostname)) outside.push(url.hostname);
  });
  await openAs(page, alex.id);
  await page.evaluate(() => document.fonts.ready);
  expect(outside).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check('700 16px Caveat'))).toBe(true);
});

test('downloads every bâton as a CSV file', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await team.give(alex.id, sam.id, 'blague exportée');
  await openAs(page, alex.id);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter en CSV' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^batonator-\d{4}-\d{2}-\d{2}\.csv$/);
  const content = (await readFile(await file.path())).toString('utf8');
  expect(content.split('\r\n')[0]).toContain('Date de la blague;Bâton planté le;Auteur');
  // The context column comes before the joke, as on the joke page (empty here).
  expect(content).toContain(`${sam.displayName};${alex.displayName};;blague exportée`);
});

test('shows when a member’s bad jokes happen', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await team.give(alex.id, sam.id, 'blague du jour');
  await openAs(page, alex.id);

  await page.getByRole('link', { name: 'Stats' }).click();
  await expect(
    page.getByRole('heading', { name: 'Quand tombent les blagues pourries ?' }),
  ).toBeVisible();
  await page.getByLabel('Pour', { exact: true }).selectOption({ label: sam.displayName });
  await expect(page.getByText('1 bâton · jour le plus pourri')).toBeVisible();
  const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(),
  );
  await expect(page.getByRole('listitem', { name: `${weekday} : 1 bâton` })).toBeVisible();
});

test('shows a member’s joke calendar for the past year', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await team.give(alex.id, sam.id, 'au calendrier');
  await openAs(page, alex.id, `/#/membre/${sam.id}`);

  await expect(
    page.getByRole('img', { name: /^1 bâton sur 1 jour en un an, plus longue série : 1 jour/ }),
  ).toBeVisible();
  const today = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date());
  await expect(page.locator(`[title="1 bâton le ${today}"]`)).toHaveClass(/level-4/);
});

test('plays the current month’s Rewind, slide by slide', async ({ page, team }) => {
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await team.give(alex.id, sam.id, 'blague du Rewind');
  await openAs(page, sam.id);

  const month = new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date());
  await page.getByRole('link', { name: 'Rewind', exact: true }).click();
  await page.getByRole('link', { name: new RegExp(`^${month}`) }).click();

  await expect(
    page.getByRole('heading', { name: `Ton mois de ${month} en blagues pourries` }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Suivant' }).click();
  await expect(page.getByRole('heading', { name: 'Tu as fait fort' })).toBeVisible();
  await expect(page.getByText(`bâton pour toi en ${month}`)).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('Ton archétype')).toBeVisible();
  while (await page.getByRole('button', { name: 'Suivant' }).isVisible()) {
    await page.getByRole('button', { name: 'Suivant' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Rendez-vous le mois prochain' })).toBeVisible();
  await page.getByRole('button', { name: 'Rejouer' }).click();
  await expect(page.getByText('Diapo 1 sur')).toBeVisible();
});

/** Width and height of a PNG file, from its IHDR chunk. */
function pngSize(bytes: Buffer) {
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test('opens a colleague’s Rewind from their link, then shares one’s own card', async ({
  page,
  team,
}) => {
  test.setTimeout(60_000);
  const alex = await team.join('Alex');
  const sam = await team.join('Sam');
  await team.give(alex.id, sam.id, 'blague à partager');
  await team.give(sam.id, alex.id, 'la réponse');
  const year = String(new Date().getUTCFullYear());

  // Sam's link, opened by Alex.
  await openAs(page, alex.id, `/#/rewind/${year}/${sam.id}`);
  await expect(
    page.getByRole('heading', {
      name: `L’année ${year} de ${sam.displayName} en blagues pourries`,
    }),
  ).toBeVisible();
  await expect(page.getByText(`Le Rewind de ${sam.displayName}`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Partager ma carte' })).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  let axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  await page.getByRole('link', { name: 'Voir mon Rewind' }).click();
  await expect(
    page.getByRole('heading', { name: `Ton année ${year} en blagues pourries` }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Copier le lien' }).click();
  // The clipboard may be refused in a test browser: then the link is shown to copy by hand.
  await expect(
    page.getByText('Lien copié').or(page.getByRole('textbox', { name: 'Copie ce lien :' })),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Partager ma carte' }).click();
  const preview = page.getByRole('img', { name: /^Aperçu de la carte/ });
  await expect(preview).toHaveAccessibleName(new RegExp(`d’${alex.displayName}`));
  await expect(preview).not.toHaveAccessibleName(new RegExp(sam.displayName));
  axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  for (const [format, height] of [
    ['Story (1080 × 1920)', 1920],
    ['Carré (1080 × 1080)', 1080],
  ] as const) {
    await page.getByRole('button', { name: format }).click();
    await expect(preview).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Télécharger l’image' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(
      new RegExp(`^batonator-rewind-${year}-(story|square)[.]png$`),
    );
    expect(pngSize(await readFile((await download.path())!))).toEqual({ width: 1080, height });
  }
});

// The card exists in every theme, with the reader's light or dark: readable at 375 px wide.
for (const theme of THEMES) {
  test(`draws the Rewind card in the ${theme} theme, light and dark`, async ({ page, team }) => {
    test.setTimeout(60_000);
    const alex = await team.join('Alex');
    const sam = await team.join('Sam');
    await team.give(sam.id, alex.id, `carte ${theme}`);
    await seasonFor(page, theme);
    // Openings fade out over the page: the settled one is what is read.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 375, height: 812 });
    await openAs(page, alex.id);
    await page
      .getByRole('group', { name: 'Thème', exact: true })
      .getByRole('button', { name: theme })
      .click();
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      // Through the home page: the Rewind (and its closed card) is mounted afresh.
      await page.goto('/#/');
      await expect(page.getByRole('button', { name: 'Partager ma carte' })).toHaveCount(0);
      await page.goto(`/#/rewind/${new Date().getUTCFullYear()}`);
      await page.getByRole('button', { name: 'Partager ma carte' }).click();
      // The current theme by default.
      await expect(
        page.getByRole('group', { name: 'Thème de la carte' }).getByRole('button', { name: theme }),
      ).toHaveAttribute('aria-pressed', 'true');
      const preview = page.getByRole('img', { name: /^Aperçu de la carte/ });
      await expect(preview).toBeVisible();
      expect(await preview.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1080);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        375,
      );
      const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(results.violations.map((v) => `${scheme} ${v.nodes[0]?.target}`)).toEqual([]);
    }
  });
}
