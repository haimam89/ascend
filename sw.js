// Ascend service worker: app shell works offline; AI model + libraries are cached after the first load.
// App files: always check the server first (bypassing the 10-minute browser cache), fall back to the copy saved offline.
const V = "ascend-v4";
const LIBS = "ascend-libs-v1"; // AI model + libraries: kept across app updates so they aren't downloaded again
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V)
    .then((c) => Promise.all(SHELL.map((u) => fetch(u, { cache: "no-cache" }).then((res) => res.ok && c.put(u, res)))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== LIBS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  const heavy = /(^|\.)jsdelivr\.net$|^storage\.googleapis\.com$|^fonts\.(googleapis|gstatic)\.com$/.test(u.host);
  if (heavy) {
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => {
      if (res.ok || res.type === "opaque") { const cp = res.clone(); caches.open(LIBS).then((c) => c.put(r, cp)); }
      return res;
    })));
  } else if (u.origin === location.origin) {
    e.respondWith(fetch(r.url, { cache: "no-cache", credentials: "same-origin" })
      .then((res) => { if (res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); } return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then((h) => h || caches.match("./index.html"))));
  }
});
