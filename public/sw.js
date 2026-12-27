/* Service worker Trivida — cache de l'application pour un fonctionnement hors ligne complet. */
const VERSION = 'trivida-v10';
const CACHE = `${VERSION}-shell`;

const CORE_ROUTES = [
  '/',
  '/login',
  '/register',
  '/dashboard',
  '/ai',
  '/transactions',
  '/transactions/new',
  '/business',
  '/business/team',
  '/savings',
  '/debts',
  '/invoices',
  '/customers',
  '/reports',
  '/recurring',
  '/notes',
  '/simulators',
  '/budget',
  '/calculator',
  '/forecast',
  '/guide',
  '/sync',
  '/settings',
  '/settings/pin',
  '/about',
  '/privacy',
];

const STATIC_FILES = [
  '/manifest.webmanifest',
  '/trivida-logo.png',
  '/trivida-icon.png',
  '/favicon.png',
  '/favicon-32.png',
  '/icon-180.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/splash-1170x2532.png',
  '/splash-1536x2048.png',
];

// Uniquement des fichiers avec extension : évite les chemins de dossier (ex. /_next/static/chunks/app/)
// qui répondent par une redirection et bloqueraient l'installation.
const ASSET_RE = /\/_next\/static\/[A-Za-z0-9_./~-]+\.[A-Za-z0-9]+/g;

async function cacheUrl(cache, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { cache: 'no-cache', signal: controller.signal });
    if (res && res.ok) await cache.put(url, res.clone());
    return res;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function precache() {
  const cache = await caches.open(CACHE);
  const assets = new Set(STATIC_FILES);

  // 1. Pages principales + découverte des scripts, styles et polices référencés.
  await Promise.all(
    CORE_ROUTES.map(async (route) => {
      try {
        const res = await fetch(route, { cache: 'no-cache' });
        if (!res || !res.ok) return;
        const html = await res.clone().text();
        await cache.put(route, res);
        (html.match(ASSET_RE) || []).forEach((asset) => assets.add(asset));
      } catch (e) {
        /* une route manquante ne doit pas bloquer l'installation */
      }
    }),
  );

  // 2. Fichiers statiques et polices référencées dans les feuilles de style.
  await Promise.all(
    [...assets].map(async (asset) => {
      const res = await cacheUrl(cache, asset);
      if (asset.endsWith('.css') && res) {
        try {
          const css = await res.clone().text();
          (css.match(ASSET_RE) || []).forEach((extra) => assets.add(extra));
        } catch (e) {
          /* ignore */
        }
      }
    }),
  );
  const cssAssets = [...assets].filter((asset) => !STATIC_FILES.includes(asset));
  await Promise.all(cssAssets.map((asset) => cache.match(asset).then((hit) => (hit ? null : cacheUrl(cache, asset)))));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precache()
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

const isStaticAsset = (url) =>
  url.pathname.startsWith('/_next/static/') ||
  /\.(?:js|css|woff2?|ttf|otf|png|jpg|jpeg|svg|webp|ico)$/i.test(url.pathname);

async function networkFirst(request, url) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) await cache.put(request, response.clone());
    return response;
  } catch (e) {
    const exact = await cache.match(request);
    if (exact) return exact;
    const withoutRsc = await cache.match(url.pathname);
    if (withoutRsc) return withoutRsc;
    return null;
  }
}

async function handleNavigation(request, url) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) await cache.put(request, response.clone());
    return response;
  } catch (e) {
    const path = url.pathname === '/' ? '/' : url.pathname.replace(/\/$/, '');
    const cached = (await cache.match(url.pathname)) || (await cache.match(path)) || (await cache.match(path + '/'));
    if (cached) return cached;
    const shell = (await cache.match('/dashboard')) || (await cache.match('/')) || (await cache.match('/login'));
    if (shell) return shell;
    return new Response(
      '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Trivida — hors ligne</title><style>body{font-family:system-ui,sans-serif;background:#F8FAF9;color:#1A1C1E;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px}h1{color:#006B4D}</style></head><body><div><h1>Trivida</h1><p>Cette page n’est pas encore disponible hors ligne.</p><p>Reconnectez-vous une fois pour la mettre en cache.</p></div></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // l'API et les services externes ne sont pas mis en cache

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request, url));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        try {
          const response = await fetch(request);
          if (response && response.ok) await cache.put(request, response.clone());
          return response;
        } catch (e) {
          return new Response('', { status: 504 });
        }
      })(),
    );
    return;
  }

  // Requêtes RSC (navigation client Next.js) et autres fichiers : réseau puis cache.
  event.respondWith(
    (async () => {
      const response = await networkFirst(request, url);
      if (response) return response;
      const cache = await caches.open(CACHE);
      const fallback = (await cache.match(url.pathname)) || (await cache.match('/dashboard'));
      return fallback || new Response('', { status: 504 });
    })(),
  );
});
