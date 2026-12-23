"use strict";
/* Keeps the app on the phone, so that it opens without internet. FILES is filled in when the app is
   built: every file with its fingerprint. A new version is only used when all of it has arrived. */
const APP = "10-8e71e2b6", FILES = {"app.js":["98b1e91844d6bb36182c1d0a"],"app.json":["1d47dc3a6afcb5da6e0103d5"],"ball.svg":["0835736887bf8328b5d6ca03"],"battle.js":["ac223282ae4fcf9dc74b7387"],"boot.js":["9c23269165b998a06ed5e67f"],"can.js":["4dc779f12f21fa624f169f87"],"engine.bin":["88b90303523883d236104c99"],"engine.js":["df7296711e8552e1e8eabe45"],"evolve.js":["a483ed8a876b9ee01c25c1e1"],"extras.js":["ee84a8fb3d6556bccdc26356"],"howto.js":["c26458128c1cf852c60a6dc6"],"icon.png":["c06732267f8adf4504a47065"],"index.html":["af79832173cb372f9710fd3b"],"lexend-LICENSE.txt":["cdfed8f91b0660b004befb74"],"lexend.woff2":["b7e7538f59bff1812841d762"],"more.js":["e0f2e5df6aa3bc787c6a028f"],"phone.js":["9724cc5911eb17b235104335"],"purify.js":["d03986302bccac262629fdea"],"shadow.js":["b74f2378720d6ce99c6e4c66"],"shots.js":["fe3c1ff5eca18417fa53682b"],"style.css":["2e9c1c0b2215ffd4fee7e705"],"tips.js":["b34875076bc94c8b97355ec0"],"touch.png":["e0a20ea305bc270af57e71f1"],"tour.js":["fb9431d2f805ff4001c67cbc"],"trainer.js":["cbd96f990684b53bdf5ac79a"],"value.js":["f79527ee97d7f998dd4c812a"]}, LATER = {"ocr/LICENSE.txt":["c6596eb7be8581c18be736c8"],"ocr/eng.traineddata.gz":["45b4cb346724ac1774f1c36f"],"ocr/tesseract-core-simd-lstm.wasm.js":["c58b46a4c796c0b8afccf775"],"ocr/tesseract.min.js":["000c27d9cd0def655f77b36c"],"ocr/worker.min.js":["576b7df7e3393e137e518493"]};
const HERE = "pogo-app-" + APP, PICS = "pogo-pictures", at = p => new URL(p, self.registration.scope).href;

async function good(b, sum) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  return [...h.subarray(0, 12)].map(x => x.toString(16).padStart(2, "0")).join("") === sum;
}
let stop = new AbortController();
async function fetchFile(p, sum) {
  for (const o of await caches.keys()) { // most files are the same as before
    if (!o.startsWith("pogo-app-")) continue;
    const r = await (await caches.open(o)).match(at(p)); if (r && r.headers.get("X-Sum") === sum) return r;
  }
  const r = await fetch(at(p) + "?" + sum, { cache: "no-store", signal: stop.signal }); if (!r.ok) throw new Error(p + ": " + r.status);
  const b = await r.arrayBuffer(); if (!await good(b, sum)) throw new Error(p + " is not the right one yet");
  return new Response(b, { headers: { "Content-Type": r.headers.get("Content-Type") || "application/octet-stream", "X-Sum": sum } });
}
async function tell(m) { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); }
async function getAll(list, say) {
  const c = await caches.open(HERE), todo = Object.entries(list), all = todo.length; let done = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    const s = stop.signal;
    while (todo.length) { if (s.aborted) throw new Error("stopped"); const [p, [sum]] = todo.shift(); if (!await c.match(at(p))) await c.put(at(p), await fetchFile(p, sum)); done++; if (say) tell({ part: done / all }); }
  }));
}
self.addEventListener("install", e => e.waitUntil(getAll(FILES, true)));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("pogo-app-") && k !== HERE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("message", e => {
  if (e.data === "now") self.skipWaiting();
  if (e.data === "stop") { stop.abort(); stop = new AbortController(); }
  if (e.data === "more") e.waitUntil(getAll(LATER).catch(x => console.warn(x)));
});

const SPRITES = { s: "", ss: "shiny/", b: "other/home/", bs: "other/home/shiny/" };
async function picture(path) {
  const c = await caches.open(PICS), had = await c.match(path); if (had) return had;
  const [, size, id] = /\/api\/art\/([a-z]+)\/(\d+)$/.exec(path) || []; if (!(size in SPRITES)) return new Response(null, { status: 404 });
  for (const base of ["https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/", "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/"]) {
    try { const r = await fetch(base + SPRITES[size] + id + ".png", { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal: stop.signal }); if (r.ok) {
      const own = new Response(await r.blob(), { headers: { "Content-Type": "image/png" } }); // as our own, or the page's rules refuse it
      await c.put(path, own.clone()); return own;
    } } catch { /* the other one, or none */ }
  }
  return new Response(null, { status: 404 }); // the page shows a coloured tile
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.startsWith("/api/art/")) return e.respondWith(picture(u.pathname));
  const scope = new URL(self.registration.scope).pathname; if (!u.pathname.startsWith(scope)) return;
  const p = u.pathname.slice(scope.length) || "index.html";
  if (e.request.mode === "navigate" || p in FILES || p in LATER) e.respondWith((async () => {
    const c = await caches.open(HERE), r = await c.match(at(e.request.mode === "navigate" ? "index.html" : p));
    return r || fetch(e.request);
  })());
});
