// Встановлення гри на пристрій (PWA). На сторінці claude.ai гра живе в рамці, там це вимкнено.
{
  const el = id => document.getElementById(id), btn = el('bInstall'), card = el('install');
  const framed = window.self !== window.top, installed = navigator.standalone === true || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let ask = null;
  if (!framed && 'serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!framed && !installed && ios) btn.hidden = false; // iPhone не має системного запиту, тож показуємо кроки
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; if (!framed && !installed) btn.hidden = false; });
  addEventListener('appinstalled', () => { ask = null; btn.hidden = true; });
  btn.addEventListener('click', async () => {
    if (!ask) { card.hidden = false; return; }
    const a = ask; ask = null; a.prompt(); const r = await a.userChoice.catch(() => null); if (r?.outcome === 'accepted') btn.hidden = true;
  });
  el('iOk').addEventListener('click', () => { card.hidden = true; });
}
