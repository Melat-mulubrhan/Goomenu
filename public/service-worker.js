 // public/service-worker.js
const CACHE_NAME = 'menunova-v2';
 // 30 seconds

// ===== INSTALL EVENT =====
self.addEventListener('install', function(event) {
  console.log('[Service Worker] Installing v2...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      console.log('[Service Worker] Caching assets...');

      // Only cache things that are guaranteed to exist and don't change per build
      const urlsToCache = [
        '/manifest.json',
      ];

      const optionalFiles = [
        '/icon-192.png',
        '/badge-72.png',
        '/favicon.ico',
        '/logo192.png',
        '/logo512.png'
      ];

      const cachePromises = urlsToCache.map(url =>
        cache.add(url).catch(err => {
          console.warn(`[Service Worker] Failed to cache ${url}:`, err);
          return Promise.resolve();
        })
      );

      optionalFiles.forEach(url => {
        cachePromises.push(
          cache.add(url).catch(() => {
            console.log(`[Service Worker] Optional file not found: ${url}`);
            return Promise.resolve();
          })
        );
      });

      return Promise.allSettled(cachePromises).then(results => {
        const succeeded = results.filter(r => r.status === 'fulfilled').length;
        const failed = results.filter(r => r.status === 'rejected').length;
        console.log(`[Service Worker] Cached ${succeeded} files, ${failed} failed`);
      });
    })
  );
  self.skipWaiting();
});

// ===== ACTIVATE EVENT =====
self.addEventListener('activate', function(event) {
  console.log('[Service Worker] Activating v2...');
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName !== CACHE_NAME) {
            console.log('[Service Worker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('[Service Worker] Claiming clients...');
      return self.clients.claim();
    })
  );
});

// ===== FETCH EVENT =====
self.addEventListener('fetch', function(event) {
  const req = event.request;

  // Only handle GET requests
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Ignore cross-origin (Supabase, Render backend, Google Fonts, etc.)
  if (url.origin !== self.location.origin) return;

  // Never cache HTML navigations — always fetch fresh
  const isHTML =
    req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html') ||
    url.pathname === '/' ||
    url.pathname.endsWith('/index.html');

  if (isHTML) {
    event.respondWith(
      fetch(req)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return response;
        })
        .catch(() =>
          caches.match(req).then(
            (cached) =>
              cached ||
              new Response(
                '<html><body><h1>Offline</h1></body></html>',
                { headers: { 'Content-Type': 'text/html' } }
              )
          )
        )
    );
    return;
  }

  // Hashed assets (Vite output: /assets/xyz-abc.js) — cache-first is fine
  const isAsset =
    url.pathname.startsWith('/assets/') ||
    /\.(js|css|woff2?|ttf|png|jpg|jpeg|svg|ico|webp|map)$/i.test(url.pathname);

  if (isAsset) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((response) => {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            return response;
          })
      )
    );
    return;
  }

  // Everything else: network first, fall back to cache
  event.respondWith(
    fetch(req)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        return response;
      })
      .catch(() => caches.match(req))
  );
});

// ===== PUSH NOTIFICATION =====
self.addEventListener('push', function(event) {
  console.log('[Service Worker] Push received:', event);

  let data = {
    title: '🔔 MenuNova Notification',
    body: 'You have a new notification',
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    vibrate: [200, 100, 200, 100, 200],
    requireInteraction: true,
    tag: 'menunova-notification',
    silent: false,
    data: {
      url: '/waiter/dashboard',
      timestamp: new Date().toISOString()
    }
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch (e) {
      data.body = event.data.text() || data.body;
    }
  }

  let actions = [
    { action: 'view', title: '👀 View' },
    { action: 'dismiss', title: '✖ Dismiss' }
  ];

  if (data.type === 'order' || data.title?.toUpperCase().includes('ORDER')) {
    actions = [
      { action: 'accept', title: '✅ Accept' },
      { action: 'view', title: '👀 View' },
      { action: 'dismiss', title: '✖ Dismiss' }
    ];
  }

  if (data.type === 'call' || data.title?.toUpperCase().includes('CALL')) {
    actions = [
      { action: 'accept', title: '✅ Accept Call' },
      { action: 'view', title: '👀 View' },
      { action: 'dismiss', title: '✖ Dismiss' }
    ];
  }

  const options = {
    body: data.body,
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/badge-72.png',
    vibrate: data.vibrate || [200, 100, 200],
    requireInteraction: data.requireInteraction !== false,
    tag: data.tag || `menunova-${Date.now()}`,
    silent: data.silent || false,
    data: {
      url: data.data?.url || '/waiter/dashboard',
      orderId: data.data?.orderId || null,
      table: data.data?.table || null,
      type: data.type || 'info',
      timestamp: data.data?.timestamp || new Date().toISOString()
    },
    actions: actions,
    timestamp: Date.now(),
    priority: 'high'
  };

  console.log('[Service Worker] Showing notification:', options);

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// ===== NOTIFICATION CLICK EVENT =====
self.addEventListener('notificationclick', function(event) {
  console.log('[Service Worker] Notification clicked:', event);

  const notification = event.notification;
  const action = event.action;

  notification.close();

  const url = notification.data?.url || '/waiter/dashboard';
  const orderId = notification.data?.orderId || null;
  const table = notification.data?.table || null;
  const type = notification.data?.type || 'info';

  if (action === 'accept') {
    console.log('[Service Worker] Accept action triggered for:', { orderId, table, type });

    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then(function(clientList) {
        clientList.forEach(function(client) {
          client.postMessage({
            type: 'ACCEPT_ORDER',
            orderId: orderId,
            table: table,
            notificationType: type
          });
        });
        return self.clients.openWindow(url);
      })
    );
    return;
  }

  if (action === 'view' || action === '') {
    console.log('[Service Worker] View action triggered');
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then(function(clientList) {
        for (const client of clientList) {
          if (client.url.includes('/waiter/') && 'focus' in client) {
            client.postMessage({
              type: 'VIEW_ORDER',
              orderId: orderId,
              table: table
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(url);
        }
      })
    );
    return;
  }

  if (action === 'dismiss') {
    console.log('[Service Worker] Notification dismissed');
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(function(clientList) {
      for (const client of clientList) {
        if (client.url.includes('/waiter/') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    })
  );
});

// ===== MESSAGE EVENT =====
self.addEventListener('message', function(event) {
  console.log('[Service Worker] Message received:', event.data);

  const data = event.data;

  if (data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (data?.type === 'REGISTER_SOUND') {
    console.log('[Service Worker] Sound registered');
  }

  if (data?.type === 'FORCE_UPDATE') {
    self.registration.update();
  }
});

// ===== PERIODIC SYNC =====
self.addEventListener('periodicsync', function(event) {
  console.log('[Service Worker] Periodic sync triggered');
  if (event.tag === 'check-orders') {
    event.waitUntil(
      console.log('[Service Worker] Checking for new orders...')
    );
  }
});

// ===== BACKGROUND FETCH =====
self.addEventListener('backgroundfetchsuccess', function() {
  console.log('[Service Worker] Background fetch succeeded');
});

// ===== NOTIFICATION CLOSE EVENT =====
self.addEventListener('notificationclose', function(event) {
  console.log('[Service Worker] Notification closed:', event.notification.tag);
});

// ===== PUSH SUBSCRIPTION CHANGE =====
self.addEventListener('pushsubscriptionchange', function() {
  console.log('[Service Worker] Push subscription changed');
});

console.log('[Service Worker] Service Worker v2 loaded successfully!');