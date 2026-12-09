import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.mjs';

const base = 'https://easyvod-links.test';
const landing = 'https://nirz8.github.io/EasyVOD-updates/';
const token = Buffer.from(JSON.stringify({
  v: '1', p: 'kan-vod', i: 'episode:123:456', k: 'VIDEO', t: 'פרק 1'
})).toString('base64url');

function env(allow = true) {
  const rows = new Map();
  return {
    CREATE_LIMIT: { limit: async () => ({ success: allow }) },
    SHARE_LINKS: {
      prepare: sql => ({
        bind: (code, source) => ({
          run: async () => {
            assert.match(sql, /^INSERT OR IGNORE/);
            if (rows.has(code)) return { meta: { changes: 0 } };
            rows.set(code, source);
            return { meta: { changes: 1 } };
          },
          first: async () => {
            assert.match(sql, /^SELECT/);
            return rows.get(code) ?? null;
          }
        })
      })
    }
  };
}

function create(environment, value) {
  return worker.fetch(new Request(base + '/api/share', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: value })
  }), environment);
}

test('create and resolve a stable short code', async () => {
  const environment = env();
  const response = await create(environment, token);
  assert.equal(response.status, 200);
  const code = await response.text();
  assert.match(code, /^[A-Za-z0-9_-]{12}$/);
  assert.equal(await (await create(environment, token)).text(), code);
  assert.equal(await (await worker.fetch(new Request(base + '/api/share/' + code), environment)).text(), token);
  assert.equal((await worker.fetch(new Request(base + '/api/share/AAAAAAAAAAAA'), environment)).status, 404);
  assert.equal((await worker.fetch(new Request(base + '/s/' + code), environment)).headers.get('location'), landing);
});

test('limits creation and retains legacy browser links', async () => {
  assert.equal((await create(env(), 'A'.repeat(2000))).status, 400);
  assert.equal((await create(env(), 'invalid')).status, 400);
  assert.equal((await create(env(false), token)).status, 429);
  assert.equal((await worker.fetch(new Request(base + '/open/' + token))).headers.get('location'), landing);
  assert.equal((await worker.fetch(new Request(base + '/open#' + token))).headers.get('location'), landing + '#');
  assert.equal((await worker.fetch(new Request(base + '/.well-known/assetlinks.json'))).status, 200);
});
