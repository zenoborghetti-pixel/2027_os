// Guscio offline. I dati stanno nel browser (store.tsx), mai in questa cache.
// Una cache per versione: a ogni deploy i file vecchi vengono eliminati.
const CACHE = `pos-${new URL(self.location.href).searchParams.get("v") ?? "dev"}`;
const ROUTES = ["/", "/calendario", "/scuola", "/sviluppo", "/focus", "/abitudini", "/fitness", "/personale", "/analisi", "/idee", "/review", "/impostazioni", "/obiettivi", "/principi", "/piano", "/assistente"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const assets = new Set(["/manifest.webmanifest", "/icon-192.png"]);
    for (const route of ROUTES) {
      const res = await fetch(route);
      if (!res.ok) throw new Error(route);
      const html = await res.clone().text();
      for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) assets.add(m[0]);
      await cache.put(route, res);
    }
    await Promise.all([...assets].map((a) => cache.add(a).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const immutable = url.pathname.startsWith("/_next/static/");
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request, { ignoreVary: true });
    if (immutable && hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.ok) await cache.put(e.request, res.clone());
      return res;
    } catch {
      return hit ?? (e.request.mode === "navigate" ? (await cache.match(url.pathname)) ?? (await cache.match("/")) : Response.error());
    }
  })());
});
