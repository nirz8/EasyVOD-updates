const landing = 'https://nirz8.github.io/EasyVOD-updates/open/';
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

export default {
  fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    switch (new URL(request.url).pathname) {
      case '/.well-known/assetlinks.json':
        return new Response(request.method === 'HEAD' ? null : JSON.stringify(association), {
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' }
        });
      case '/open':
        // A redirect without a fragment preserves the shared item in the browser.
        return new Response(null, {
          status: 302,
          headers: { Location: landing, 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' }
        });
      default:
        return new Response(null, { status: 404 });
    }
  }
};
