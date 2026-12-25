const C = 'gallery-v2';

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);

  if (
    req.method !== 'GET' ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.origin !== self.location.origin
  ) return;

  e.respondWith(
    fetch(req).then(async r => {
      if (r.ok && r.type === 'basic') {
        const c = await caches.open(C);
        await c.put(req, r.clone()).catch(() => {});
      }
      return r;
    }).catch(async () => {
      return await caches.match(req) ||
        new Response('Offline', { status: 503 });
    })
  );
});
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll([
        './',
        'index.html',
        'style.css',
        'app.js',
        'data.js',
        'config.js'
      ])
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then(async response => {
        if (response.ok && response.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        return cached || new Response('Offline', {
          status: 503
        });
      })
  );
});
