// Keeps the gym app working with no internet. Bump VERSION when the app changes.
const VERSION = "h12-offline-2027-01-03-a";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./zxing.min.js",
  "./meal-planner.js", "./cuisines.js", "./cookbook.js", "./energy.js", "./native-health.js", "./cloud.js", "./health.js", "./recovery.js", "./plan.js", "./photos.js", "./trainer.js", "./recipes.json", "./ingredients.json", "./creators.json", "./sources.json"];
const COOKBOOK = "h12-cookbook"; // newest downloaded recipe database, kept across app updates
const DATA = /\/(recipes|ingredients|creators|sources)\.json$/;
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== COOKBOOK).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const fonts = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (url.origin !== location.origin && !fonts) return;
  // the page itself: try the network for updates, fall back to the saved copy offline
  if (req.mode === "navigate") {
    e.respondWith(fetch(req.url, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put("./index.html", c)); } return r; })
      .catch(() => caches.match("./index.html")));
    return;
  }
  // recipe files: newest from the network when online (up to 6 s), otherwise the saved copy
  if (url.origin === location.origin && DATA.test(url.pathname)) {
    const key = url.origin + url.pathname;
    const net = fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(key, c)); } return r; });
    const late = new Promise((ok, no) => setTimeout(() => no(new Error("slow")), 6000));
    e.respondWith(Promise.race([net, late]).then(r => r.ok ? r : Promise.reject()).catch(() => caches.match(key).then(hit => hit || net)));
    return;
  }
  // everything else (icons, fonts): saved copy first, refresh in the background
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req, url.origin === location.origin ? { cache: "no-cache" } : {}).then(r => { if (r && (r.ok || r.type === "opaque")) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
