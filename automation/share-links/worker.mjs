const landing = 'https://nirz8.github.io/EasyVOD-updates/';
const contentPath = /^\/open\/[A-Za-z0-9_-]{1,1800}$/;
const shortPath = /^\/s\/[A-Za-z0-9_-]{12}$/;
const apiPath = /^\/api\/share\/([A-Za-z0-9_-]{12})$/;
const tokenFormat = /^[A-Za-z0-9_-]{1,1800}$/;
const kinds = new Set(['COLLECTION', 'SHOW', 'SEASON', 'VIDEO', 'AUDIO', 'LIVE_AUDIO']);
const association = [{
  relation: ['delegate_permission/common.handle_all_urls'],
  target: {
    namespace: 'android_app',
    package_name: 'il.idanplus',
    sha256_cert_fingerprints: [
      '38:A8:D8:9D:4A:07:2C:10:F7:D5:89:66:2F:FB:5C:D0:B3:3B:79:C4:BB:83:51:68:DA:10:DF:47:A0:61:44:A0'
    ]
  }
}];

async function readToken(request) {
  if (!request.body || request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return null;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(1820);
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > buffer.length) {
      await reader.cancel();
      return null;
    }
    buffer.set(value, size);
    size += value.length;
  }
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const { token } = JSON.parse(decoder.decode(buffer.subarray(0, size)));
    if (typeof token !== 'string' || !tokenFormat.test(token)) return null;
    const bytes = Uint8Array.from(atob(token.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    const item = JSON.parse(decoder.decode(bytes));
    return item?.v === '1' && typeof item.p === 'string' && /^[a-z0-9-]{1,32}$/.test(item.p) &&
      kinds.has(item.k) && typeof item.i === 'string' && item.i.length > 0 && item.i.length <= 750 &&
      typeof item.t === 'string' && item.t.length > 0 && item.t.length <= 160 ? token : null;
  } catch {
    return null;
  }
}

function tokenQuery(env, code) {
  return env.SHARE_LINKS.prepare('SELECT token FROM share_links WHERE code = ?').bind(code);
}

async function create(request, env) {
  const token = await readToken(request);
  if (!token) return new Response(null, { status: 400 });
  const { success } = await env.CREATE_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
  if (!success) return new Response(null, { status: 429 });
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  const code = btoa(String.fromCharCode(...digest.subarray(0, 9))).replaceAll('+', '-').replaceAll('/', '_');
  const result = await env.SHARE_LINKS.prepare('INSERT OR IGNORE INTO share_links (code, token) VALUES (?, ?)')
    .bind(code, token).run();
  // A duplicate share reuses the same code. A collision cannot overwrite an existing link.
  if (!result.meta.changes && await tokenQuery(env, code).first('token') !== token) {
    return new Response(null, { status: 409 });
  }
  return new Response(code, { headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/share' && request.method === 'POST') return create(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const lookup = apiPath.exec(path);
    if (lookup) {
      const token = await tokenQuery(env, lookup[1]).first('token');
      return token == null ? new Response(null, { status: 404 }) : new Response(request.method === 'HEAD' ? null : token, {
        headers: { 'Cache-Control': 'public, max-age=86400' }
      });
    }
    switch (path) {
      case '/.well-known/assetlinks.json':
        return new Response(request.method === 'HEAD' ? null : JSON.stringify(association), {
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' }
        });
      case '/open':
        // An empty fragment drops the content token from legacy share URLs.
        return new Response(null, {
          status: 302,
          headers: { Location: landing + '#', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' }
        });
      default:
        return contentPath.test(path) || shortPath.test(path)
          ? new Response(null, {
              status: 302,
              headers: { Location: landing, 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' }
            })
          : new Response(null, { status: 404 });
    }
  }
};
