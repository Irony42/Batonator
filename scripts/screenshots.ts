// Regenerates the README screenshots from the demo data (fictional team).
// Usage: npm run screenshots   (PLAYWRIGHT_CHANNEL=chrome to reuse an installed Chrome)
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';

const root = join(import.meta.dirname, '..');
const out = join(root, 'docs', 'screenshots');
const work = mkdtempSync(join(tmpdir(), 'batonator-shots-'));
const PORT = '4180';
const BASE = `http://127.0.0.1:${PORT}`;
const env = {
  ...process.env,
  DATABASE_PATH: join(work, 'demo.sqlite'),
  WEB_DIST: join(root, 'packages', 'web', 'dist'),
  PORT,
  HOST: '127.0.0.1',
};

function run(args: string[]) {
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`Failed: node ${args.join(' ')}`);
}

async function waitForServer() {
  for (let i = 0; i < 50; i += 1) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server did not start');
}

async function api<T>(path: string, memberId?: string): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: memberId ? { 'x-member-id': memberId } : {},
  });
  return (await res.json()) as T;
}

async function shot(page: Page, name: string, path: string, fullPage = false) {
  await page.goto(`${BASE}/${path}`);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(out, `${name}.png`), fullPage });
  console.log(`  docs/screenshots/${name}.png`);
}

let server: ChildProcess | undefined;
try {
  mkdirSync(out, { recursive: true });
  spawnSync(process.execPath, ['--run', 'build'], { cwd: root, stdio: 'inherit' });
  run(['packages/api/src/cli/seed.ts']);
  server = spawn(process.execPath, ['packages/api/src/server.ts'], {
    cwd: root,
    env,
    stdio: 'ignore',
  });
  await waitForServer();

  const members = await api<{ id: string; displayName: string }[]>('/members');
  const sam = members.find((m) => m.displayName === 'Sam')!;
  const lou = members.find((m) => m.displayName === 'Lou')!;
  const samProfile = await api<{ jokes: { id: string; myRating: number | null }[] }>(
    `/members/${sam.id}`,
    lou.id,
  );
  const unrated = samProfile.jokes.find((j) => j.myRating === null) ?? samProfile.jokes[0]!;
  const rewinds = await api<{ months: { key: string; complete: boolean }[] }>('/rewinds');
  const lastMonth = rewinds.months.find((m) => m.complete) ?? rewinds.months[0]!;

  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  const desktop = await browser.newContext({
    viewport: { width: 1100, height: 760 },
    deviceScaleFactor: 1,
    locale: 'fr-FR',
    reducedMotion: 'reduce',
    colorScheme: 'light',
  });
  await desktop.addInitScript((id) => localStorage.setItem('batonator.memberId', id), sam.id);
  const page = await desktop.newPage();
  await shot(page, 'tableau', '#/');
  await shot(page, 'top10', '#/top');
  await shot(page, 'stats', '#/stats', true);
  await shot(page, 'profil', `#/membre/${sam.id}`);

  const rewindPage = await desktop.newPage();
  await rewindPage.goto(`${BASE}/#/rewind/${lastMonth.key}`);
  await rewindPage.waitForLoadState('networkidle');
  await rewindPage.getByRole('button', { name: 'Suivant' }).click();
  await rewindPage.getByRole('button', { name: 'Suivant' }).click();
  await rewindPage.evaluate(() => document.fonts.ready);
  await rewindPage.screenshot({ path: join(out, 'rewind.png') });
  console.log('  docs/screenshots/rewind.png');

  const asLou = await browser.newContext({
    viewport: { width: 1100, height: 900 },
    locale: 'fr-FR',
    reducedMotion: 'reduce',
    colorScheme: 'light',
  });
  await asLou.addInitScript((id) => localStorage.setItem('batonator.memberId', id), lou.id);
  await shot(await asLou.newPage(), 'notation', `#/blague/${unrated.id}`);

  const dark = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    reducedMotion: 'reduce',
    colorScheme: 'dark',
  });
  await dark.addInitScript((id) => localStorage.setItem('batonator.memberId', id), sam.id);
  await shot(await dark.newPage(), 'mobile-sombre', '#/');

  // One home page per theme, and a few screens in the most playful ones.
  const themed = async (
    style: string,
    scheme: 'light' | 'dark',
    size: { width: number; height: number },
    mobile = false,
  ) => {
    const context = await browser.newContext({
      viewport: size,
      deviceScaleFactor: mobile ? 2 : 1,
      isMobile: mobile,
      hasTouch: mobile,
      locale: 'fr-FR',
      reducedMotion: 'reduce',
      colorScheme: scheme,
    });
    await context.addInitScript(
      ([id, theme]) => {
        localStorage.setItem('batonator.memberId', id!);
        localStorage.setItem('batonator.style', theme!);
      },
      [sam.id, style],
    );
    const page = await context.newPage();
    // Pull moche is offered in December only.
    if (style === 'pullmoche' && new Date().getMonth() !== 11) {
      await page.clock.setFixedTime(new Date(new Date().getFullYear(), 11, 15, 12));
    }
    return page;
  };
  const desk = { width: 1100, height: 760 };
  const phone = { width: 390, height: 844 };
  for (const [style, scheme] of [
    ['tableau', 'light'],
    ['arcade', 'dark'],
    ['brutal', 'light'],
    ['stickers', 'light'],
    ['shortways', 'light'],
    ['pullmoche', 'light'],
  ] as const) {
    await shot(await themed(style, scheme, desk), `theme-${style}`, '#/');
  }
  for (const [season, scheme] of [
    ['printemps', 'light'],
    ['ete', 'dark'],
    ['automne', 'light'],
    ['hiver', 'dark'],
  ] as const) {
    const page = await themed('saison', scheme, { width: 1440, height: 900 });
    await page.goto(`${BASE}/?apercu=${season}#/`);
    await page.locator('.scene[data-ready]').waitFor({ state: 'attached' });
    await shot(page, `theme-saison-${season}`, `?apercu=${season}#/`);
  }
  await shot(await themed('arcade', 'dark', phone, true), 'mobile-arcade', '#/');
  await shot(await themed('stickers', 'dark', phone, true), 'mobile-stickers', '#/');

  const give = await themed('stickers', 'light', phone, true);
  await give.goto(`${BASE}/#/`);
  await give.waitForLoadState('networkidle');
  await give.getByRole('button', { name: `Mettre un bâton à ${lou.displayName}` }).click();
  await give
    .getByLabel('La blague, mot pour mot')
    .fill('Mon code a un bug ? Non, une fonctionnalité timide.');
  await give.evaluate(() => document.fonts.ready);
  await give.screenshot({ path: join(out, 'mettre-un-baton.png') });
  console.log('  docs/screenshots/mettre-un-baton.png');

  // « Paquet complet ! »: the board says this bâton is Lou's fifth (the server caps 3 a day).
  const moment = await themed('brutal', 'light', desk);
  await moment.route('**/api/board', async (route) => {
    const rows = (await (await route.fetch()).json()) as {
      member: { id: string };
      received: number;
    }[];
    await route.fulfill({
      json: rows.map((r) => (r.member.id === lou.id ? { ...r, received: 5 } : r)),
    });
  });
  await moment.goto(`${BASE}/#/`);
  await moment.waitForLoadState('networkidle');
  await moment.getByRole('button', { name: `Mettre un bâton à ${lou.displayName}` }).click();
  await moment.getByLabel('La blague, mot pour mot').fill('Le paquet de Lou est complet.');
  await moment.getByRole('dialog').getByRole('button', { name: 'Mettre le bâton' }).click();
  await moment.getByRole('dialog', { name: /paquet complet/i }).waitFor();
  await moment.evaluate(() => document.fonts.ready);
  await moment.screenshot({ path: join(out, 'paquet-complet.png') });
  console.log('  docs/screenshots/paquet-complet.png');

  await browser.close();
} finally {
  if (server && server.exitCode === null) {
    const exited = new Promise((resolve) => server!.once('exit', resolve));
    server.kill();
    await exited; // Windows keeps the SQLite file locked until the process is gone
  }
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
