import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';

/**
 * Generates a versioned Service Worker (sw.js) and version.json after each
 * production build so GitHub Pages works 100% offline AND automatically purges
 * outdated caches whenever a new deployment lands.
 */
function offlineCachePlugin(): Plugin {
  let resolvedConfig: ResolvedConfig;

  return {
    name: 'angara-offline-cache',
    apply: 'build',
    configResolved(config) {
      resolvedConfig = config;
    },
    closeBundle() {
      const outDir = path.resolve(resolvedConfig.root, resolvedConfig.build.outDir);
      if (!fs.existsSync(outDir)) return;

      const base = resolvedConfig.base.endsWith('/')
        ? resolvedConfig.base
        : `${resolvedConfig.base}/`;

      const collected: string[] = [];
      const hash = crypto.createHash('sha256');

      const walk = (dir: string) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
          a.name.localeCompare(b.name)
        );
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else {
            const rel = path.relative(outDir, full).split(path.sep).join('/');
            if (rel === 'sw.js' || rel === 'version.json' || rel === '.nojekyll') continue;
            hash.update(rel);
            hash.update(fs.readFileSync(full));
            // Keep install precache snappy on mobile by caching icon-1024 on demand
            if (rel !== 'icon-1024.png') {
              collected.push(rel);
            }
          }
        }
      };

      walk(outDir);
      const version = hash.digest('hex').slice(0, 12);
      const precacheUrls = Array.from(
        new Set([base, `${base}index.html`, ...collected.map((rel) => `${base}${rel}`)])
      );

      const swSource = `/* Angara Mesaisi Offline & Cache-Update Service Worker (${version}) */
const CACHE_PREFIX = 'angara-mesaisi-';
const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(version)};
const BASE_PATH = ${JSON.stringify(base)};
const INDEX_URL = ${JSON.stringify(`${base}index.html`)};
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            const req = new Request(url, { cache: 'reload' });
            const res = await fetch(req);
            if (res.ok) await cache.put(url, res);
          } catch {
            // Keep install resilient if a single optional asset cannot be fetched
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE_PATH)) return;

  // Always check network directly for version probe
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // Network-first for HTML navigations so fresh deployments never serve stale index.html
  const isGame = url.pathname === BASE_PATH || url.pathname === INDEX_URL;
  if (request.mode === 'navigate' || isGame) {
    // Other pages (privacy.html) keep their own entry and never replace the offline game
    const cacheKey = isGame ? INDEX_URL : url.pathname;
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = (await caches.match(cacheKey)) || (await caches.match(INDEX_URL)) || (await caches.match(BASE_PATH));
          return cached || Response.error();
        })
    );
    return;
  }

  // Cache-first for Vite content-hashed assets (JS, CSS, fonts, images, bundled OSM data)
  if (url.pathname.startsWith(BASE_PATH + 'assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Network-first for icons & web manifest so mobile devices pick up new app icons immediately
  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached =
          (await caches.match(request)) || (await caches.match(request, { ignoreSearch: true }));
        return cached || Response.error();
      })
  );
});
`;

      fs.writeFileSync(path.join(outDir, 'sw.js'), swSource, 'utf8');
      fs.writeFileSync(
        path.join(outDir, 'version.json'),
        JSON.stringify({ version, base, builtAt: new Date().toISOString() }, null, 2) + '\n',
        'utf8'
      );
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const isNative = mode === 'native' || process.env.VITE_NATIVE === '1';
  const base =
    command === 'build'
      ? isNative
        ? './'
        : process.env.VITE_BASE_PATH || '/Angara-Mesaisi/'
      : '/';

  return {
    base,
    // Skip PWA service worker generation inside native Capacitor Android/iOS bundles
    plugins: isNative ? [] : [offlineCachePlugin()],
    server: {
      port: 5173,
      host: true,
    },
    build: {
      target: ['es2020', 'safari15', 'chrome90'],
      sourcemap: false,
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: {
            three: ['three'],
          },
        },
      },
    },
  };
});
