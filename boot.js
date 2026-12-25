(function () {
  'use strict';
  const DATA = 'steering-set-points';
  // app.js calls this on every save. localStorage is the only store.
  window.sspSave = (key, value) => {
    try { localStorage.setItem(key, value); return Promise.resolve(); } catch (e) { return Promise.resolve(); }
  };
  // Ask the browser not to evict the data when space is low.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  function download(file) {
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function backupCard() {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = '<h3>Backup</h3><p class="note">Your data lives only on this phone. Deleting the app deletes it, so save a copy to Files now and then.</p>' +
      '<div class="actions"><button type="button" class="btn sm" id="bk-out">Save a backup</button><label class="btn sec sm" for="bk-in">Restore from file</label><input id="bk-in" type="file" accept=".json,application/json" hidden><span class="toast" id="bk-toast" role="status"></span></div>';
    document.getElementById('view-setup').appendChild(card);
    const toast = card.querySelector('#bk-toast');
    card.querySelector('#bk-out').addEventListener('click', async () => {
      toast.textContent = '';
      const d = new Date(), name = 'set-points-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
      const file = new File([localStorage.getItem(DATA) || '{}'], name, { type: 'application/json' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return; }
        catch (e) { if (e && e.name === 'AbortError') { toast.textContent = 'Backup not saved.'; return; } }
      }
      try { download(file); toast.textContent = 'Backup downloaded.'; } catch (e) { toast.textContent = 'Backup not saved.'; }
    });
    card.querySelector('#bk-in').addEventListener('change', async (ev) => {
      const file = ev.target.files[0]; ev.target.value = '';
      if (!file) return;
      try {
        const d = JSON.parse(await file.text());
        if (!d || !d.config || !Array.isArray(d.log)) throw new Error('shape');
        localStorage.setItem(DATA, JSON.stringify(d));
        location.reload();
      } catch (e) { toast.textContent = 'That file is not a Set Points backup.'; }
    });
  }

  // Offline copy. Once the page has loaded, and each time the app is reopened, the service worker
  // checks for newer files in the background; they are used from the next launch.
  function offline() {
    if (!('serviceWorker' in navigator)) return;
    const check = () => navigator.serviceWorker.ready.then((r) => { r.update().catch(() => {}); r.active.postMessage('check'); }).catch(() => {});
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(check).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }

  const app = document.createElement('script');
  app.src = 'app.js';
  app.onload = () => { backupCard(); offline(); };
  document.body.appendChild(app);
})();
