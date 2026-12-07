const page = document.documentElement;
const openApp = document.getElementById('open-app');
const install = document.getElementById('install-app');
if (!/^(he|iw)(-|$)/i.test(navigator.language)) {
  page.lang = 'en';
  page.dir = 'ltr';
  document.getElementById('share-title').textContent = 'Shared from EasyVOD';
  document.getElementById('share-intro').textContent =
    'Open the shared item in the app. You can also install EasyVOD and open this link again.';
  openApp.textContent = 'Open in EasyVOD';
  install.textContent = 'Install EasyVOD';
  install.href = '../en/#install';
}

const token = location.hash.slice(1);
if (/^[A-Za-z0-9_-]{1,1800}$/.test(token) && /Android/i.test(navigator.userAgent)) {
  openApp.href = /Chrome|Chromium/i.test(navigator.userAgent)
    ? 'intent://open/' + token + '#Intent;scheme=easyvod;package=il.idanplus;S.browser_fallback_url=' +
      encodeURIComponent(install.href) + ';end'
    : 'easyvod://open/' + token;
  openApp.hidden = false;
}
