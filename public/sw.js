/* Apex offline shell. Bump CACHE_VERSION when the shell changes. */
const CACHE_VERSION = "apex-v8";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const CORE = [
  "/",
  "/programs",
  "/programs/view",
  "/exercises",
  "/analytics",
  "/history",
  "/history/view",
  "/nutrition",
  "/nutrition/foods",
  "/nutrition/trends",
  "/nutrition/coach",
  "/nutrition/science",
  "/overview",
  "/training/readiness",
  "/training/ai-split",
  "/training/focus",
  "/training/tools",
  "/workouts/new",
  "/workouts/edit",
  "/settings",
  "/session/live",
  "/offline",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-180.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        CORE.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => undefined),
        ),
      );
      self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(RUNTIME_CACHE);
  try {
    const response = await fetch(
      request,
      request.mode === "navigate" ? { cache: "no-store" } : undefined,
    );
    if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
    return response;
  } catch {
    // Query-param views (session/history/program) share a cached static shell.
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (fallbackUrl) {
      const shell = await caches.match(fallbackUrl);
      if (shell) return shell;
    }
    return new Response(
      `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#0B0B0C;color:#F5F6F8;font-family:system-ui;padding:2rem;line-height:1.5}a{color:#F5F6F8;font-weight:600}@media (prefers-color-scheme:light){body{background:#FFFFFF;color:#111111}a{color:#111111}}</style></head><body><h1>You are offline</h1><p>Open Apex once while online to cache this screen. Sets already logged are saved on your device.</p><a href="/">Try the dashboard</a></body></html>`,
      { headers: { "Content-Type": "text/html" } },
    );
  }
}

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING" || event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, "/offline"));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    /\.(?:css|js|png|jpg|jpeg|svg|webp|woff2?|ico)$/.test(url.pathname)
  ) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const response = await fetch(request);
        const cache = await caches.open(RUNTIME_CACHE);
        if (response.ok) cache.put(request, response.clone()).catch(() => {});
        return response;
      })(),
    );
    return;
  }

  event.respondWith(networkFirst(request));
});
