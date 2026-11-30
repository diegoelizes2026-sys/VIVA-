/* PWA: registra o modo app (offline) e cuida do botão "Instalar app" no Android, iPhone e computador. */
(function () {
  'use strict';
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || isLocal)) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* sem modo offline */ }));
  }

  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) document.documentElement.classList.add('is-app');
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /android/i.test(ua);
  const appName = document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content || 'o app';
  let deferred = null;

  const buttons = () => document.querySelectorAll('[data-install]');
  const show = (on) => buttons().forEach((b) => { b.hidden = !on; });

  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; show(true); });
  addEventListener('appinstalled', () => { deferred = null; show(false); });
  // iPhone/iPad e Android sem o aviso automático: mostra o botão com o passo a passo
  if (!standalone && (ios || android)) show(true);

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-install]');
    if (!b) return;
    e.preventDefault();
    if (deferred) {
      deferred.prompt();
      try { await deferred.userChoice; } catch (err) { /* cancelado */ }
      deferred = null; show(false);
      return;
    }
    guide();
  });

  function guide() {
    if (!document.getElementById('pwaStyle')) {
      const st = document.createElement('style'); st.id = 'pwaStyle';
      st.textContent = `.pwa-sheet{position:fixed;inset:0;z-index:200;display:flex;align-items:flex-end;justify-content:center;background:rgba(30,22,17,.5);backdrop-filter:blur(4px);animation:pwaFade .25s}
.pwa-sheet__box{width:min(460px,100%);background:#FBF8F3;color:#34261C;border-radius:22px 22px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom,0px));box-shadow:0 -20px 50px -20px rgba(0,0,0,.4);font-family:Manrope,system-ui,sans-serif;animation:pwaUp .35s cubic-bezier(.2,.7,.2,1)}
.pwa-sheet__head{display:flex;gap:12px;align-items:center;margin-bottom:14px}.pwa-sheet__head img{width:54px;height:54px;border-radius:14px}
.pwa-sheet__head b{display:block;font-size:18px}.pwa-sheet__head small{color:#857565;font-size:13px}
.pwa-sheet ol{margin:0 0 16px;padding-left:22px;display:grid;gap:10px;font-size:15px;line-height:1.45}.pwa-sheet ol b{color:#6A4A30}
.pwa-sheet .ico{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:7px;background:#fff;border:1px solid #E8DCCB;vertical-align:middle;margin:0 2px}
.pwa-sheet button{width:100%;height:48px;border:0;border-radius:14px;background:#34261C;color:#fff;font:600 15px Manrope,system-ui,sans-serif}
@keyframes pwaFade{from{opacity:0}}@keyframes pwaUp{from{transform:translateY(40px);opacity:0}}`;
      document.head.appendChild(st);
    }
    const icon = document.querySelector('link[rel="apple-touch-icon"]')?.href || '';
    const share = '<span class="ico"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1C7CF2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m-4 4 4-4 4 4M5 11v9h14v-9"/></svg></span>';
    const dots = '<span class="ico"><svg width="16" height="16" viewBox="0 0 24 24" fill="#34261C"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></span>';
    const steps = ios
      ? `<li>Toque em <b>Compartilhar</b> ${share} na barra do navegador (no iPhone, embaixo; no iPad, em cima).</li>
         <li>Role e escolha <b>Adicionar à Tela de Início</b>.</li>
         <li>Toque em <b>Adicionar</b>. Pronto: o ícone aparece junto dos seus apps.</li>`
      : android
        ? `<li>Toque no menu ${dots} do navegador (canto de cima).</li>
           <li>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li>
           <li>Confirme. O ícone aparece junto dos seus apps.</li>`
        : `<li>Na barra de endereço, clique no ícone de <b>instalar</b> (um monitor com seta) ou abra o menu do navegador.</li>
           <li>Escolha <b>Instalar ${appName}</b>.</li>`;
    const el = document.createElement('div');
    el.className = 'pwa-sheet';
    el.innerHTML = `<div class="pwa-sheet__box" role="dialog" aria-modal="true" aria-label="Instalar ${appName}">
      <div class="pwa-sheet__head">${icon ? `<img src="${icon}" alt="">` : ''}<div><b>Instalar ${appName}</b><small>Abre em tela cheia, direto do seu celular.</small></div></div>
      <ol>${steps}</ol><button type="button">Entendi</button></div>`;
    const close = () => { el.parentNode && el.parentNode.removeChild(el); };
    el.addEventListener('click', (ev) => { if (ev.target === el || ev.target.closest('button')) close(); });
    document.body.appendChild(el);
    el.querySelector('button').focus();
  }
})();
