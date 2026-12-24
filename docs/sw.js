"use strict";
/* Keeps the app on the phone, so that it opens without internet. FILES is filled in when the app is
   built: every file with its fingerprint. A new version is only used when all of it has arrived. */
const APP = "11-3d0d4688", FILES = {"app.js":["bb97d5c2be9216142f577d27"],"app.json":["1d47dc3a6afcb5da6e0103d5"],"ball.svg":["0835736887bf8328b5d6ca03"],"battle.js":["930ee171c47d7cef56a67cb4"],"boot.js":["dd8137cafb0709ee24f2a8ac"],"can.js":["3fef7894808b541345ca5aa5"],"engine.bin":["2521183ed63406a2642b9e83"],"engine.js":["7318c85c0ccfdb5a306af630"],"evolve.js":["98313409eafb619b01e95e13"],"extras.js":["e8119885cbb7381b2d2c9e40"],"howto.js":["380c5b6e20f73d13a0026e93"],"icon.png":["c06732267f8adf4504a47065"],"index.html":["21b026f3c31d1ed970608af8"],"lexend-LICENSE.txt":["cdfed8f91b0660b004befb74"],"lexend.woff2":["b7e7538f59bff1812841d762"],"more.js":["57fd4f14303cc35513b833f9"],"phone.js":["522771c2c5605a38e84d125f"],"purify.js":["e8150bba8c9fbee9e5df3d2f"],"scans.js":["b7490538f46b740d9701d33a"],"shadow.js":["7720cd06966efcd99751b7f6"],"shots.js":["fe3c1ff5eca18417fa53682b"],"style.css":["f9b3938995c13736db3bf4d5"],"tips.js":["96975e039731e54671655896"],"touch.png":["e0a20ea305bc270af57e71f1"],"tour.js":["77c12bdf9acb6a25e9513ad7"],"trainer.js":["e9be7efef128fe18a5b14fe8"],"value.js":["c5a2dc9b2bd6802a0c012771"]}, LATER = {"ocr/LICENSE.txt":["c6596eb7be8581c18be736c8"],"ocr/eng.traineddata.gz":["45b4cb346724ac1774f1c36f"],"ocr/tesseract-core-simd-lstm.wasm.js":["c58b46a4c796c0b8afccf775"],"ocr/tesseract.min.js":["000c27d9cd0def655f77b36c"],"ocr/worker.min.js":["576b7df7e3393e137e518493"]};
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
// The big files that come later are taken over from the version before. Otherwise they would be fetched
// again for every version, and reading screenshots would need the internet until then.
async function takeOver() {
  const here = await caches.open(HERE);
  for (const k of await caches.keys()) {
    if (!k.startsWith("pogo-app-") || k === HERE) continue;
    const old = await caches.open(k);
    for (const [p, [sum]] of Object.entries(LATER)) { const r = await old.match(at(p)); if (r?.headers.get("X-Sum") === sum && !await here.match(at(p))) await here.put(at(p), r); }
  }
}
self.addEventListener("activate", e => e.waitUntil((async () => {
  await takeOver().catch(x => console.warn(x)); // no room, for example: then they come from the internet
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
