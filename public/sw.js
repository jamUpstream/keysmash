const CACHE_NAME = "keysmash-shell-v2";
const SHELL_ROUTES = ["/", "/stats", "/settings", "/results", "/manifest.webmanifest", "/icon.svg", "/icons/keysmash-k-v2-192.png", "/icons/keysmash-k-v2-512.png"];

function isCacheable(response) {
  return response.ok && (response.type === "basic" || response.type === "default");
}

function assetUrls(text, baseUrl, contentType) {
  const matches = contentType.includes("text/css")
    ? [...text.matchAll(/url\((?:"|')?([^"')]+)(?:"|')?\)/g)].map((match) => match[1])
    : [...text.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
  return matches.flatMap((value) => {
    try {
      const url = new URL(value, baseUrl);
      return url.origin === self.location.origin && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/icon.svg") ? [url.href] : [];
    } catch {
      return [];
    }
  });
}

async function cacheWithDependencies(url, cache, visited) {
  const absoluteUrl = new URL(url, self.location.origin).href;
  if (visited.has(absoluteUrl)) return;
  visited.add(absoluteUrl);
  try {
    const response = await fetch(absoluteUrl, { cache: "reload" });
    if (!isCacheable(response)) return;
    await cache.put(absoluteUrl, response.clone());
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("text/css")) return;
    const dependencies = assetUrls(await response.text(), absoluteUrl, contentType);
    await Promise.all(dependencies.map((dependency) => cacheWithDependencies(dependency, cache, visited)));
  } catch {
    // One optional shell resource should not prevent the rest from installing.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const visited = new Set();
    await Promise.all(SHELL_ROUTES.map((route) => cacheWithDependencies(route, cache, visited)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("keysmash-shell-") && name !== CACHE_NAME).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (isCacheable(response)) await cache.put(request, response.clone());
    return response;
  } catch {
    const url = new URL(request.url);
    return (await cache.match(request)) || (await cache.match(new URL(url.pathname, self.location.origin).href)) || (await cache.match(new URL("/", self.location.origin).href)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (isCacheable(response)) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/icon.svg" || url.pathname === "/manifest.webmanifest") {
    event.respondWith(cacheFirst(request));
  }
});
