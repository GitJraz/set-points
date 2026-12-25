// Serves the app from a saved copy so it opens offline, and refreshes that copy in the background.
// No version number to bump: publishing changed files is enough. If you add a file, list it here.
const CACHE = 'set-points';
const FILES = ['index.html', 'app.js', 'boot.js', 'fonts.css', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
const FONTS = [
  'barlow-condensed-latin-600-normal-WUDKPSWC.woff2',
  'barlow-condensed-latin-700-normal-5GARACM4.woff2',
  'barlow-latin-400-normal-NENW7MY5.woff2',
  'barlow-latin-500-normal-XG5KS5C2.woff2',
  'barlow-latin-600-normal-APFZWJSU.woff2',
  'jetbrains-mono-latin-500-normal-V4XIP5OW.woff2',
  'jetbrains-mono-latin-700-normal-SVC2HUP4.woff2',
];
const url = (f) => new URL(f, self.registration.scope).href;

// Fetch the whole set first, then store it, so the saved copy is never half old and half new.
// Stored as no-cache, or the browser would reuse its in-memory copy and miss an update.
async function save(files) {
  const got = await Promise.all(files.map(async (f) => {
    const res = await fetch(url(f), { cache: 'no-cache' });
    if (!res.ok || res.redirected) throw new Error(f);
    return [url(f), res];
  }));
  const bodies = await Promise.all(got.map(async ([u, res]) => [u, new Response(await res.blob(), { headers: { 'Content-Type': res.headers.get('Content-Type') || '', 'Cache-Control': 'no-cache' } })]));
  const cache = await caches.open(CACHE);
  await Promise.all(bodies.map(([u, res]) => cache.put(u, res)));
}

self.addEventListener('install', (e) => e.waitUntil(save([...FILES, ...FONTS]).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'check') e.waitUntil(save(FILES).catch(() => {})); });

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? url('index.html') : e.request.url;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit || fetch(e.request)));
});
