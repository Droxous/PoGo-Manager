"use strict";
/* Starts the app: makes sure everything is on the phone, starts the engine, and lets the pages talk to
   it as if it were the program on the computer. Loaded before all the others. */
const APP = "11-3d0d4688", FANMADE = "An unofficial fan project. It is not made, approved or supported by Niantic, Scopely, Nintendo, The Pokémon Company, Creatures or GAME FREAK.";
(() => {
  const real = window.fetch.bind(window), byId = id => document.getElementById(id);
  const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const say = t => { const p = document.querySelector("#main .loading p"); if (p) p.textContent = t; };
  let reg, offline = false, leaving = false;

  /* ---------- everything the app is made of ---------- */
  async function settle() {
    if (!("serviceWorker" in navigator)) return;
    try { reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }); } catch (e) { console.warn(e); return; }
    if (navigator.serviceWorker.controller) { offline = true; return; }
    say("Getting the app onto this phone…");
    await new Promise(ok => {
      const done = () => { offline = !!navigator.serviceWorker.controller; ok(); };
      navigator.serviceWorker.addEventListener("controllerchange", done, { once: true });
      const w = reg.installing || reg.waiting || reg.active;
      w?.addEventListener("statechange", () => { if (w.state === "redundant") done(); });
      setTimeout(done, 90000);
    });
  }
  navigator.serviceWorker?.addEventListener("message", e => { if (e.data.part) say(`Getting the app onto this phone: ${Math.round(e.data.part * 100)}%`); });

  // A new version comes in the background. It is used after a tap, or the next time the app starts.
  function updates() {
    if (!reg) return;
    const offer = w => { if (w && navigator.serviceWorker.controller) note(w); };
    offer(reg.waiting);
    reg.addEventListener("updatefound", () => { const w = reg.installing; w?.addEventListener("statechange", () => { if (w.state === "installed") offer(w); }); });
    const look = () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => {}); };
    setInterval(look, 36e5); document.addEventListener("visibilitychange", look);
    reg.active?.postMessage("more"); // the text reader for screenshots, which is big, comes last
  }
  function note(w) {
    if (byId("newapp")) return;
    const d = document.createElement("div"); d.id = "newapp"; d.className = "say build row between";
    d.innerHTML = "<div><b>A new version of the app is ready</b><p>Your list stays as it is.</p></div><button class=\"btn main\">Use it now</button>";
    d.querySelector("button").onclick = e => {
      e.target.disabled = true; e.target.textContent = "Starting it…"; leaving = true;
      navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
      navigator.serviceWorker.controller?.postMessage("stop"); // it only hands over once its downloads have ended
      w.postMessage("now");
      setTimeout(() => { leaving = false; d.innerHTML = "<div><b>The new version is ready</b><p>It starts the next time you open the app.</p></div>"; }, 20000);
    };
    byId("main").before(d);
  }

  /* ---------- the engine ---------- */
  let worker, seq = 0, dead = "", up;
  const waiting = new Map(), started = new Promise(r => up = r);
  async function engine() {
    if (typeof DecompressionStream === "undefined" || typeof WebAssembly === "undefined") { dead = "This iPhone's software is too old for the app. Install the newest iOS under Settings, General, Software Update."; up(); return; }
    const get = async p => { try { const r = await real(p); if (r.ok) return r; } catch { /* offline */ } return caches.match(p); };
    const [r, code] = await Promise.all([get("engine.bin"), get("engine.js")]);
    if (!r || !code) { dead = "The app needs the internet the first time. Connect and open it again."; up(); return; }
    const b = await r.arrayBuffer();
    // From the text, not the address: then it also starts where a browser would look for the address online.
    worker = new Worker(URL.createObjectURL(new Blob([await code.text()], { type: "text/javascript" })));
    worker.onmessage = e => {
      const m = e.data;
      if (m.ready) return again().then(() => up(true));
      if (m.failed) { dead = m.failed; up(); for (const w of waiting.values()) w({ error: dead }); waiting.clear(); return; }
      waiting.get(m.id)?.(m); waiting.delete(m.id);
    };
    worker.onerror = e => { dead = "The app could not start. Close it and open it again."; console.error(e.message); up(); };
    worker.postMessage({ start: b }, [b]);
  }
  // The engine gets a copy of the body: it may be needed once more.
  const send = x => new Promise(ok => { const id = ++seq; waiting.set(id, m => { asked.delete(id); ok(m); }); if (x.method === "POST") asked.add(id); worker.postMessage({ id, ...x }); });
  const asked = new Set();

  /* ---------- the browser closed the database ---------- */
  // An iPhone does that now and then while the app is in the background. Nothing can be saved after it, and
  // only a new start helps. What he just did is kept over that start and then sent again, exactly once.
  const NOTSAVED = "The phone could not save this. Close the app and open it again.";
  function keepFor(x) {
    try {
      if (Date.now() - (+sessionStorage.again || 0) < 60000) return error(NOTSAVED); // it did not help just now
      const b = x.body ? new Uint8Array(x.body) : [];
      let t = ""; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
      sessionStorage.kept = JSON.stringify({ method: x.method, path: x.path, body: x.body && btoa(t), type: x.type });
      sessionStorage.again = Date.now();
    } catch { try { delete sessionStorage.kept; } catch { /* no storage */ } return error(NOTSAVED); }
    leaving = "again"; location.reload();
    return new Promise(() => {});
  }
  async function again() {
    let x, unsure; try { x = sessionStorage.kept; unsure = sessionStorage.unsure; delete sessionStorage.kept; delete sessionStorage.unsure; } catch { return; } // first of all, so that it is never sent twice
    if (unsure) tell("The app had to start again", "Look whether your last change is there.");
    if (!x) return;
    x = JSON.parse(x); if (x.body) x.body = Uint8Array.from(atob(x.body), c => c.charCodeAt(0)).buffer;
    try { localStorage.changed = "1"; } catch { /* no storage */ }
    const m = await Promise.race([send(x), new Promise(r => setTimeout(r, 30000))]);
    if (!m) return tell("The app had to start again", "Look whether your last change is there.");
    if (m.error || m.status >= 400) {
      let why = ""; try { if (!m.lost) why = JSON.parse(new TextDecoder().decode(m.body)).error; } catch { /* no reason given */ }
      tell("Your last change was not saved", why ? why[0].toUpperCase() + why.slice(1) + "." : "Close the app and open it again. Then enter it once more.");
    } else tell("Your last change is saved", "The app had to start again for that.");
  }
  function tell(h, t) {
    byId("told")?.remove();
    const d = document.createElement("div"); d.id = "told"; d.className = "say wait row between";
    d.innerHTML = `<div role="status"><b>${h}</b><p></p></div><button class="btn">OK</button>`;
    d.querySelector("p").textContent = t;
    d.querySelector("button").onclick = () => d.remove();
    byId("main").before(d);
  }

  const error = t => new Response(JSON.stringify({ error: t }), { status: 500, headers: { "Content-Type": "application/json" } });
  async function ask(url, o = {}) {
    const first = early(url, o); if (first) return first;
    await started;
    if (dead) return error(dead);
    if (leaving === "again") return new Promise(() => {}); // the page is about to go
    if (o.method === "POST") { changes++; try { localStorage.changed = "1"; } catch { /* no storage */ } }
    const q = new Request("https://app.invalid/", { method: o.method || "GET", body: o.body }), body = o.body ? await q.arrayBuffer() : null;
    const x = { method: o.method || "GET", path: url.pathname + url.search, body, type: q.headers.get("Content-Type") || "" };
    const m = await send(x);
    if (m.lost && x.method === "POST" && (m.error || m.status >= 400) && url.pathname !== "/api/update") return keepFor(x); // raids and events can wait
    if (m.error) return error(m.error);
    const res = new Response([204, 304].includes(m.status) ? null : m.body, { status: m.status, headers: m.head });
    keep(url, res);
    if (o.method === "POST") { clearTimeout(remember.t); remember.t = setTimeout(remember, 700); }
    return res;
  }
  window.fetch = (x, o) => {
    const u = new URL(typeof x === "string" ? x : x.url, location.href);
    return u.origin === location.origin && u.pathname.startsWith("/api/") && !u.pathname.startsWith("/api/art/") ? ask(u, o) : real(x, o);
  };

  /* ---------- the pages of the last time, until the engine is there ---------- */
  const SNAP = "pogo-last", now = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19); };
  let snap = null, live = false, last = {};
  async function recall() {
    try {
      if (localStorage.changed) return; // closed right after a change: the pages of before would be out of date
      const r = await (await caches.open(SNAP)).match("last"); if (!r) return;
      const s = await r.json(); if (s.app === APP && s.day === now().slice(0, 10)) snap = s;
    } catch { /* start without */ }
  }
  function early(url, o) {
    if (live || !snap || o.method === "POST") return;
    const k = { "/api/where": "where", "/api/dict": "dict", "/api/state": "state", "/api/app/info": "info" }[url.pathname]; if (!k || url.search || !snap[k]) return;
    if (k === "info") { if (early.info) return; early.info = true; } // the first page may show the last numbers, the sending has to wait
    const v = k === "info" ? { ...snap.info, text: "", old: true } : k === "state" ? { ...snap.state, now: now(), rev: -1, undo: "", undoStep: 0 } : snap[k]; // -1: the page asks again as soon as it can
    return new Response(JSON.stringify(v), { headers: { "Content-Type": "application/json" } });
  }
  function keep(url, res) {
    const k = { "/api/where": "where", "/api/dict": "dict", "/api/app/info": "info", "/api/app/sent": "info" }[url.pathname]; if (k && res.ok) res.clone().json().then(v => last[k] = v);
  }
  let changes = 0;
  async function remember() {
    if (!live || typeof S === "undefined" || !S?.report || !last.dict && !snap?.dict) return;
    const n = changes, r = await (await ask(new URL("/api/rev", location.href))).json().catch(() => null);
    if (r !== S.rev) return; // this page has not seen the newest yet
    const s = { app: APP, day: S.now.slice(0, 10), where: last.where || snap?.where, dict: last.dict || snap?.dict, info: last.info || snap?.info, state: S };
    try {
      if (remember.rev !== s.state.rev) await (await caches.open(SNAP)).put("last", new Response(JSON.stringify(s)));
      remember.rev = s.state.rev; if (n === changes) delete localStorage.changed;
    } catch { /* the next start takes a moment longer */ }
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) remember(); });
  setInterval(remember, 20000);

  /* ---------- pictures ---------- */
  // The small pictures of everything on the list, a few at a time, so that they are there without internet.
  let fetching = false;
  globalThis.appPictures = async () => {
    if (fetching || !offline || !navigator.onLine || navigator.connection?.saveData) return;
    fetching = true;
    const want = [...new Set(S.report.views.filter(v => !v.status && D.species[v.species]?.a).map(v => `/api/art/s${v.shiny ? "s" : ""}/${D.species[v.species].a}`))];
    const have = new Set((await (await caches.open("pogo-pictures")).keys()).map(r => new URL(r.url).pathname)), l = want.filter(u => !have.has(u));
    let miss = 0; // several in a row: there is no real internet, so leave the rest for later
    await Promise.all(Array.from({ length: 4 }, async () => { while (l.length && miss < 8 && navigator.onLine && !leaving) miss = await real(l.pop()).then(r => r.ok, () => false) ? 0 : miss + 1; }));
    fetching = false;
  };
  addEventListener("online", () => setTimeout(() => { if (typeof S !== "undefined" && S?.report) appPictures(); }, 3000));
  globalThis.appState = el => { if (el) el.textContent = offline ? "Everything is on this phone, so it also works without internet." : "It does not work without internet yet. Close the app and open it once more while you are online."; };

  /* ---------- links to files, which the engine makes ---------- */
  document.addEventListener("click", async e => {
    const a = e.target.closest?.('a[href^="/api/"]'); if (!a) return;
    e.preventDefault();
    try {
      const r = await ask(new URL(a.href)); if (!r.ok) throw new Error((await r.json()).error);
      const type = (r.headers.get("Content-Type") || "").split(";")[0], name = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "")?.[1] || (type === "text/calendar" ? "Pokemon GO events.ics" : "PoGo Manager.html");
      const f = new File([await r.blob()], name, { type });
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }).catch(x => { if (x.name !== "AbortError") throw x; });
      else { const l = document.createElement("a"); l.href = URL.createObjectURL(f); l.download = name; l.click(); }
    } catch (x) { toast(x.message); }
  }, true);

  /* ---------- the bar at the bottom ---------- */
  const BAR = [["home", "Home", "home"], ["raid", "Raids", "raid"], ["add", "Add", "add"], ["list", "Pokémon", "ball"]];
  function bar() {
    ICON.ball = "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM3 12h6M15 12h6M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z";
    const n = document.createElement("nav"); n.id = "bar"; n.setAttribute("aria-label", "Main pages");
    const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
    n.innerHTML = BAR.map(([k, t, i]) => `<a href="#${k}" data-bar="${k}">${svg(i)}${t}</a>`).join("") + `<button type="button" id="barmore">${svg("list")}More</button>`;
    document.body.append(n);
    byId("barmore").onclick = () => byId("menu").click();
    const mark = () => { const p = location.hash.slice(1).split("/")[0] || "home"; n.querySelectorAll("a").forEach(a => a.dataset.bar === p ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")); };
    addEventListener("hashchange", mark); mark();
    n.addEventListener("click", e => { const a = e.target.closest("a"); if (a && a.getAttribute("aria-current")) { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); } });
  }

  /* ---------- first of all: onto the Home Screen ---------- */
  const share = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Share button" style="vertical-align:-5px"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>';
  function install() {
    document.documentElement.classList.add("app", "install");
    byId("main").innerHTML = `<div class="installpage stack"><img src="ball.svg" alt="" width="84" height="84"><h1>PoGo Manager for the iPhone</h1><p class="muted">Free, and it works without internet. Put it on your Home Screen first. It then opens like any other app.</p>
      <ol class="steps"><li>Tap ${share} <b>Share</b>. If you do not see it, tap <b>•••</b> first.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. If there is a switch <b>Open as Web App</b>, leave it on.</li><li>Open <b>PoGo Manager</b> from your Home Screen while you have internet.</li></ol>
      <p class="small muted">This has to be done in Safari. Your list is not needed yet: the app asks for it.</p><button class="btn" id="anyway">Use it here in the browser</button><p class="small muted">${FANMADE}</p></div>`;
    return new Promise(ok => byId("anyway").onclick = () => { document.documentElement.classList.remove("install"); byId("main").innerHTML = loading; try { sessionStorage.anyway = "1"; } catch { /* asks again */ } ok(); });
  }
  let loading = "";

  globalThis.appBoot = async () => {
    loading = byId("main").innerHTML;
    let anyway = ""; try { anyway = sessionStorage.anyway; } catch { /* no storage */ }
    if (ios && !standalone && !anyway) await install();
    await Promise.all([recall(), settle()]);
    say("Working out the best use for every Pokémon…");
    engine(); bar(); updates();
    navigator.storage?.persist?.().catch(() => {});
    started.then(ok => { live = true; if (ok && snap) setTimeout(() => { if (typeof catchUp === "function") catchUp(); }, 50); if (ok) setTimeout(remember, 1500); });
  };
  // A phone may stop the engine or close the database while the app is in the background. Then start over,
  // which takes a moment. While he is typing it waits for the save, which is kept over the start.
  const typing = () => document.querySelector("dialog[open]") || document.activeElement?.matches?.("input,select,textarea");
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || !live || !worker) return;
    for (let i = 0; i < 3; i++) { // three tries, because the clock may have stood still in between
      const answer = await Promise.race([send({ check: true }), new Promise(r => setTimeout(r, 5000))]);
      if (document.hidden || answer?.ok || answer && typing()) return;
      if (answer) break;
    }
    try { if (asked.size) sessionStorage.unsure = "1"; } catch { /* no storage */ }
    location.reload();
  });
})();
