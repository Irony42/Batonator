// Smoke test on the real Workers runtime (wrangler dev, local, no Cloudflare account):
// Durable Object + SQLite schema (triggers included), identity, persistence across a restart,
// profile photos stored as BLOBs.
// Usage: npm run build && npm run smoke -w @batonator/worker
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const EMAIL = 'smoke@example.com';
const worker = join(import.meta.dirname, '..');
const wrangler = join(worker, '..', '..', 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const state = mkdtempSync(join(tmpdir(), 'batonator-worker-'));

function start(): ChildProcess {
  return spawn(
    process.execPath,
    [
      wrangler,
      'dev',
      '--port',
      String(PORT),
      '--ip',
      '127.0.0.1',
      '--persist-to',
      state,
      '--var',
      `DEV_ACCOUNT_EMAIL:${EMAIL}`,
    ],
    { cwd: worker, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, stdio: 'ignore' },
  );
}

async function stop(child: ChildProcess) {
  if (child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill();
  await exited;
}

async function ready() {
  for (let i = 0; i < 120; i += 1) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('wrangler dev did not start');
}

async function call(method: string, path: string, body?: unknown, headers = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return {
    status: res.status,
    text,
    json: text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : null,
  };
}

function check(label: string, condition: boolean, detail?: unknown) {
  if (!condition) throw new Error(`${label} failed: ${JSON.stringify(detail)}`);
  console.log(`  ✓ ${label}`);
}

let child = start();
try {
  await ready();
  const home = await call('GET', '/');
  check(
    'web app served',
    home.status === 200 && home.text.includes('<div id="root">'),
    home.status,
  );

  const me = await call('GET', '/api/me');
  check(
    'signed in, not linked yet',
    me.json?.mode === 'account' && me.json.member === null,
    me.json,
  );

  const joined = await call('POST', '/api/me/join', { displayName: 'Fumée' });
  check('joins the team', joined.status === 201, joined.json);
  const memberId = joined.json.member.id as string;

  const forged = await call('GET', '/api/me', undefined, {
    'x-batonator-account': JSON.stringify({ accountId: 'intrus', email: 'intrus@example.com' }),
  });
  check('forged identity header ignored', forged.json?.email === EMAIL, forged.json);

  const given = await call('POST', '/api/batons', { targetId: memberId, quote: 'blague de fumée' });
  check('plants a bâton', given.status === 201, given.json);

  const photo = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3, 255]);
  const uploaded = await fetch(`${BASE}/api/members/${memberId}/avatar`, {
    method: 'POST',
    headers: { 'content-type': 'image/jpeg' },
    body: photo,
  });
  check('uploads a profile photo', uploaded.status === 200, uploaded.status);

  await stop(child);
  child = start();
  await ready();

  const board = await call('GET', '/api/board');
  const row = board.json?.find((r: { member: { id: string } }) => r.member.id === memberId);
  check('the count survives a restart', row?.received === 1, board.json);
  const health = await call('GET', '/api/health');
  check('every event is still there', health.json?.events === 4, health.json);
  const served = await fetch(`${BASE}/api/members/${memberId}/avatar`);
  const bytes = new Uint8Array(await served.arrayBuffer());
  check(
    'the photo survives a restart, byte for byte',
    served.status === 200 && bytes.join() === photo.join(),
    { status: served.status, bytes: bytes.join() },
  );
  console.log('Worker smoke test passed.');
} finally {
  await stop(child);
  rmSync(state, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
