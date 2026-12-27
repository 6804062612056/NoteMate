// Only inside the Android/iPad app (Capacitor). copy-web.mjs adds this file to www/index.html; the website never loads it.
// It gives the web app three things a WebView lacks: Google sign-in in the phone's browser, saving files, and the back button.
(() => {
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const BACK = 'io.github.notemate.app://login'; // add this address in Supabase: Authentication > URL Configuration > Redirect URLs
  let plug = null;
  const P = () => plug ||= import('./vendor/capacitor-core.js').then(({ registerPlugin }) => ({
    App: registerPlugin('App'), Browser: registerPlugin('Browser'), Filesystem: registerPlugin('Filesystem'), Share: registerPlugin('Share'),
  }));
  const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  window.NM_NATIVE = {
    back: BACK,
    // Google does not allow signing in inside an app's WebView, so the sign-in page opens in the phone's browser and comes back on BACK.
    open: async url => (await P()).Browser.open({ url }),
    // A WebView cannot download files: keep the file in the app's cache, then let the person choose where it goes (Drive, Files, LINE…).
    save: async (blob, filename) => {
      const { Filesystem, Share } = await P(), name = String(filename).replace(/[\\/:*?"<>|]/g, '_');
      const { uri } = await Filesystem.writeFile({ path: name, data: await base64(blob), directory: 'CACHE' });
      try { await Share.share({ title: name, files: [uri] }); } catch (e) { if (!/cancel/i.test(e?.message || '')) throw e; }
    },
  };
  P().then(({ App, Browser }) => {
    // Back from Google: reload the app with the one-time code, exactly as the website gets it.
    App.addListener('appUrlOpen', ({ url }) => {
      if (!url?.startsWith(BACK)) return; Browser.close().catch(() => {});
      const u = new URL(url.replace(BACK, 'https://x/')), q = u.search + u.hash; if (!q || sessionStorage.nm_back === q) return;
      sessionStorage.nm_back = q; location.replace(location.pathname + u.search + u.hash);
    });
    // Android back button: close a window, leave the notebook, or put the app away.
    App.addListener('backButton', () => {
      const d = [...document.querySelectorAll('dialog[open]')].at(-1);
      if (d) { const e = new Event('cancel', { cancelable: true }); d.dispatchEvent(e); if (!e.defaultPrevented) d.close(); return; } // same as Esc
      if (!document.querySelector('#claude')?.hidden) return document.querySelector('#shut')?.click();
      if (document.body.dataset.view === 'editor') return document.querySelector('#back')?.click();
      App.minimizeApp();
    });
  }).catch(e => console.warn('native', e));
})();
