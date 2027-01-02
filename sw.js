const CACHE = "kiosco-v18";
const FB = "https://www.gstatic.com/firebasejs/13.5.1/firebase-";
const BASE = ["./", "estilos.css?v=18", "inicio.js?v=18", "app.js?v=18",
  FB + "app.js", FB + "auth.js", FB + "firestore.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE.map(u => new Request(u, {cache:"reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  const libreria = ["www.gstatic.com", "cdnjs.cloudflare.com"].includes(url.hostname);
  if (e.request.method !== "GET" || (url.origin !== location.origin && !libreria)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardado = await cache.match(e.request);
    if (libreria && guardado) return guardado;
    const red = fetch(e.request, libreria ? {} : {cache:"no-cache"}).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; });
    if (!guardado) return red;
    // Con señal débil no se espera más de 3 segundos
    return Promise.race([red, new Promise(ok => setTimeout(() => ok(guardado), 3000))]).catch(() => guardado);
  })());
});
