"use strict";
/* ---------- data and small helpers ---------- */
let S, D, V = new Map();           // server state, dictionary, Pokémon by id
let remote = false;                 // true when shown on a phone
const $ = (q, r = document) => r.querySelector(q);
const main = $("#main"), drawer = $("#drawer"), modal = $("#modal");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const n0 = n => Math.round(n || 0).toLocaleString("en-US");
const nm = v => (v.shadow ? "Shadow " : "") + v.name;
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : "";
const plural = (n, one, many) => `${n0(n)} ${n === 1 ? one : many || one + "s"}`;
const TYPES = { normal: "#929da3", fire: "#ff9d55", water: "#5090d6", electric: "#f4d23c", grass: "#63bc5a", ice: "#73cec0", fighting: "#ce416b", poison: "#aa6bc8", ground: "#d97845", flying: "#8fa9de", psychic: "#fa7179", bug: "#91c12f", rock: "#c5b78c", ghost: "#5269ad", dragon: "#0b6dc3", dark: "#5a5465", steel: "#5a8ea2", fairy: "#ec8fe6" };
const WHITE = new Set(["fighting", "ghost", "dragon", "dark"]);
const VERDICT = { build: "Power up or new move", evolve: "Evolve", wait: "Wait", keep: "Keep", transfer: "Transfer" };
const LEAGUE = { 1500: "Great League", 2500: "Ultra League", 10000: "Master League", 500: "Little Cup" };
const KIND = { great: "Great League", ultra: "Ultra League", master: "Master League", little: "Little Cup" };
const WEATHER = ["sunny", "rain", "partly cloudy", "cloudy", "windy", "snow", "fog"];

const sending = new Map(); // a double click sends the same thing twice: the second one gets the answer of the first
function api(path, data) {
  if (data === undefined || data instanceof FormData) return ask(path, data);
  const k = path + JSON.stringify(data);
  if (!sending.has(k)) sending.set(k, ask(path, data).finally(() => sending.delete(k)));
  return sending.get(k);
}
async function ask(path, data) {
  const o = data === undefined ? {} : { method: "POST", headers: { "X-PoGo": "1" }, body: data instanceof FormData ? data : JSON.stringify(data) };
  let r;
  try { r = await fetch("/api/" + path, o); } catch { throw new Error("The program has been closed. Start PoGo Manager again."); }
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ? j.error[0].toUpperCase() + j.error.slice(1) : "Something went wrong");
  return j;
}
function setState(s) {
  S = s; ui.skew = new Date(S.now) - Date.now();
  if (toast.step && toast.step !== S.undoStep) { toast.step = 0; $("#toast").innerHTML = ""; } // that Undo would take back something else now
  if (remote) Object.assign(S.settings, JSON.parse(localStorage.look || "{}")); // a phone has its own text size and colours
  V = new Map(S.report.views.map(v => [v.id, v]));
  if (ui.boss?.i >= 0 && (ui.boss.i = bossAt(bossKey(ui.boss))) < 0) ui.boss = null; // it has left the raids
  const h = document.documentElement, t = S.settings.theme;
  h.dataset.theme = t === "auto" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : t;
  h.dataset.text = S.settings.textSize;
  h.dataset.team = S.settings.team || "";
  $("#theme").textContent = h.dataset.theme === "dark" ? "Light mode" : "Dark mode";
  $("#undoline").innerHTML = undoLine(); if ($("#findout").innerHTML) findRun();
  document.querySelectorAll("[data-size]").forEach(b => b.setAttribute("aria-pressed", b.dataset.size === S.settings.textSize));
}
// The message with Undo goes away after a few seconds. This line stays, and pressing it again takes back the step before.
const undoLine = () => S.undo && S.undoStep !== ui.newsStep && !looking() ? `<button class="undo" data-act="undo" data-step="${S.undoStep}" title="${esc(S.undo)}">Undo: ${esc(S.undo)}</button>` : "";
const active = () => S.report.views.filter(v => !v.status);
const worth = v => v.verdict === "build" || v.verdict === "evolve"; // the "worth building" of the first page and the menu
const looking = () => remote && !onApp; // the phone view of the computer's list: it may not take anything off it
const badRows = () => remote ? "#list/bad" : "#settings/rows";
const sp = id => D.species[id] || { n: id || "Unknown", t: [], d: 0, a: 0, f: [], c: [] };
const mv = id => id ? (D.moves[id]?.n || id) : "";
const colours = t => `--a:${TYPES[t[0]] || "#888"};--b:${TYPES[t[1] || t[0]] || "#888"}`;

/* ---------- shared pieces ---------- */
const type = t => `<span class="type" style="--t:${TYPES[t]}${WHITE.has(t) ? ";--tt:#fff" : ""}">${esc(t)}</span>`;
const badge = v => `<span class="v ${v.verdict}">${v.verdict === "build" ? v.newMove ? "New move" : "Power up" : VERDICT[v.verdict] || ""}</span>`;
function pic(id, o = {}) {
  const s = sp(id), big = o.size === "big" || o.size === "mid";
  return `<span class="pic ${o.size || ""} ${o.shadow ? "shadow" : ""} ${s.a ? "" : "off"}" style="${colours(s.t)}">${s.a ? `<img src="/api/art/${big ? "b" : "s"}${o.shiny ? "s" : ""}/${s.a}" alt="" loading="lazy">` : ""}</span>`;
}
document.addEventListener("error", e => { if (e.target.tagName === "IMG") e.target.closest(".pic")?.classList.add("off"); }, true);
function tags(v) {
  const t = [];
  if (v.new) t.push(["new", "New"]);
  if (v.shiny) t.push(["shiny", "✦ Shiny"]);
  if (v.shadow) t.push(["shadow", "Shadow"]);
  if (v.gmax) t.push(["max", "Gigantamax"]); else if (v.dmax) t.push(["max", "Dynamax"]);
  if (v.lucky) t.push(["lucky", "Lucky"]);
  if (v.bestBuddy) t.push(["", "Best Buddy"]);
  if (v.stars === 4) t.push(["shiny", "100%"]);
  if (v.bad) t.push(["max", "Check CP"]);
  return t.map(x => `<span class="tag ${x[0]}">${x[1]}</span>`).join("");
}
const sex = v => v.gender === "M" ? " ♂" : v.gender === "F" ? " ♀" : "";
const ivs = v => `<span class="ivs" aria-hidden="true">${[v.a, v.d, v.s].map(x => `<i class="${x === 15 ? "full" : ""}" style="--w:${x / 15 * 100}%"></i>`).join("")}</span><span class="ivt">${v.a}/${v.d}/${v.s} · ${v.pct}%</span>`;
const who = v => `<div class="who">${pic(v.species, v)}<div><button class="link" data-open="${v.id}">${esc(v.name)}${sex(v)}</button><div class="tags">${tags(v)}</div></div></div>`;
const chip = v => `<button class="chip" data-open="${v.id}">${pic(v.species, v)}<span><b>${esc(nm(v))}</b> CP ${n0(v.cp)}</span></button>`;
// Where to look for newer raids, events and Pokémon. The phone has no settings page.
const dataHow = () => onApp ? "Tap Look for new raids and events under Phone and computer" : remote ? "Update game data on the computer" : "Update game data in Sheet & settings";
const empty = t => `<div class="empty"><img src="ball.svg" alt=""><p>${t}</p></div>`;
const head = (t, p, x = "") => `<div class="head"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ""}</div>${x}</div>`;
const tabs = (name, list, cur) => `<div class="tabs">${list.map(([k, l]) => `<button class="tab" data-tab="${name}" data-val="${esc(k)}" aria-pressed="${String(k) === String(cur)}">${l}</button>`).join("")}</div>`;
const meter = (p, c) => `<div class="meter" title="${Math.round(p)}%"><i style="width:${Math.min(100, p)}%;${c ? `--m:${c}` : ""}"></i></div>`;
function useText(r) {
  if (r.kind === "raid") return `${cap(r.type)} raids`;
  if (r.kind === "max") return `${cap(r.type)} Max Battles`;
  if (r.kind === "rocket") return "Team Rocket";
  return KIND[r.kind];
}
const when = s => new Date(s.replace(/Z$/, "")).toLocaleDateString("en-US", { month: "short", day: "numeric" });
function toast(t, undo) {
  if (remote && !onApp) undo = false;
  $("#toast").innerHTML = `<div><span>${esc(t)}</span>${undo ? '<button data-act="undo">Undo</button>' : ""}</div>`;
  toast.step = undo ? S.undoStep : 0;
  clearTimeout(toast.t); toast.t = setTimeout(() => $("#toast").innerHTML = "", undo ? 9000 : 5000);
}
async function run(f) { try { await f(); } catch (e) { toast(e.message); } }
async function act(type, ids, extra = {}) {
  setState(await api("action", { type, ids, ...extra }));
  render(true); toast(S.undo, true);
  if (S.gap && (!remote || onApp)) setTimeout(() => gapBox(S.gap), 50); // after the form that asked for it has closed
}

/* ---------- pages ---------- */
const ICON = {
  tips: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.5 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z",
  cd: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 13v4M10 15h4",
  home: "M3 11 12 4l9 7v9h-6v-6H9v6H3z", list: "M4 6h16M4 12h16M4 18h16", wish: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.6A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z", compare: "M4 5h6v14H4zM14 5h6v14h-6z", events: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", clean: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13", build: "M12 20V5m0 0-6 6m6-6 6 6",
  battle: "M8 5v14l11-7z", friends: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0-1-5.8M17 14a6 6 0 0 1 5 6", nick: "M4 20l1-5L16 4l4 4L9 19zM13 7l4 4", me: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  howto: "M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14",
  todo: "M4 6l1.500 1.500L8 5M4 12l1.500 1.500L8 11M4 18l1.500 1.500L8 17M11.500 6.500H20M11.500 12.500H20M11.500 18.500H20",
  finds: "M8 3h8v3H8zM6 5H5v16h14V5h-1M9 11h6M9 15h4", dex: "M5 3h14v18H5zM9 3v18M12.500 8h3.500M12.500 12h3.500",
  raid: "M12 3l2.6 5.6 6 .7-4.4 4.1 1.2 6L12 16.5 6.6 19.4l1.2-6L3.4 9.3l6-.7z", pvp: "M5 4l9 9m-3 3 5-5m-1 4 4 4M19 4l-9 9m3 3-5-5m1 4-4 4", rocket: "M7 4v16M7 4h6a4 4 0 0 1 0 9H7m5 0 6 7", add: "M12 5v14M5 12h14", settings: "M4 7h10m4 0h2M4 17h2m4 0h10M14 4v6M8 14v6"
};
ICON.app = "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2";
const PAGES = {
  home: ["Home", home], todo: ["This week", todoPage], tips: ["My tips", tipsPage], cd: ["Community Day", community], list: ["My Pokémon", list], add: ["Add Pokémon", add], clean: ["Clean up", clean], build: ["Build plan", build],
  raid: ["Raids", raid], pvp: ["Battle League", pvp], rocket: ["Team Rocket", rocket], battle: ["Battle simulator", battlePage], wish: ["Wish list", wish], finds: ["Research & eggs", finds], dex: ["Pokédex", dexPage], friends: ["Friends & trades", friendsPage], nick: ["Nicknames", nickPage], me: ["Trainer", trainerPage], compare: ["Compare", compare], events: ["Events", events], howto: ["How to", guidesPage], app: ["Phone app", handPage], settings: ["Sheet & settings", settings]
};
const ui = { list: { q: "", verdict: "", type: "", show: "", sort: "cp", dir: -1, n: 120 }, clean: "spare", pick: JSON.parse(localStorage.pick || "{}"), cleared: new Map(), build: "best", raid: "boss", boss: null, weather: "", friend: +(localStorage.friend || 0), dbl: localStorage.dbl === "1", mark: false, rtype: "dragon", mtype: "", league: "1500", noxl: true, rocket: "", helper: null,
  skew: 0, liveEv: 0, live: { log: [], species: "", cur: null }, candyq: "", candyn: 30, mtypef: "", pvp: "best", team: ["", "", ""], foes: [], entries: [], cmp: ["", ""], evmine: false, addtab: "type", genie: null, shots: [], shotkey: 0 };
let page = "home";

// The short menu keeps what is used every week in sight, and the rest one click away.
const SHORT = ["home", "todo", "tips", "add", "clean", "build", "raid", "battle", "howto", "app"];
function nav() {
  const v = active(), c = { clean: v.filter(x => x.verdict === "transfer").length, build: v.filter(worth).length, list: v.length, todo: todoOpen(todoList()).length };
  const simple = S.settings.simple, all = !simple || ui.navmore || !SHORT.includes(page), shown = simple ? [...SHORT, ...(all ? Object.keys(PAGES).filter(k => !SHORT.includes(k)) : [])].map(k => [k, PAGES[k]]) : Object.entries(PAGES);
  $("#nav").innerHTML = undoLine() + shown.filter(([k]) => !remote || k !== "settings").map(([k, p]) => `<a href="#${k}" ${k === page ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>${p[0]}${c[k] ? `<span class="count">${n0(c[k])}</span>` : ""}</a>`).join("") + (simple && !all ? '<button class="more" data-act="navmore">More</button>' : "") + `<button class="more" data-act="navsimple">${simple ? "Use the full menu" : "Use a shorter menu"}</button>`;
}
// The button or box that was used is drawn again with the page. It gets the focus back, so the keyboard goes on from there. Boxes with text look after themselves.
function focusKey() {
  const e = document.activeElement; if (remote || !main.contains(e) || !e.matches("button,a,select,summary,input[type=checkbox]")) return "";
  return e.id ? "#" + CSS.escape(e.id) : e.localName + [...e.attributes].filter(a => a.name.startsWith("data-")).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
}
// These pages are about his list, so without one they all say the same.
const NEEDLIST = ["list", "clean", "build", "nick", "pvp", "rocket", "raid", "compare", "tips"];
const noList = () => main.innerHTML = head(PAGES[page][0]) + `<div class="panel stack"><h2>Your list is empty</h2><p class="muted">${onApp ? "Get your list from the computer, or add your first Pokémon here." : remote ? "Import your sheet on the computer, or add your first Pokémon here." : "Import your sheet, or add your first Pokémon."} Then this page has something to tell you.</p><div class="row">${remote && !onApp ? "" : `<a class="btn main" href="#${onApp ? "app" : "settings"}">${onApp ? "Get my list" : "Import a sheet"}</a>`}<a class="btn" href="#add">Add Pokémon</a></div></div>`;
function render(stay) {
  const y = scrollY, f = stay ? focusKey() : "";
  nav(); if (!S.report.views.length && NEEDLIST.includes(page)) noList(); else PAGES[page][1]();
  if (stay) scrollTo(0, y); else scrollTo(0, 0);
  if (f) ($(f, main) || main).focus({ preventScroll: true });
  render.at = performance.now(); quiet.owed = false;
}

/* ---------- Back ---------- */
/* An open card is a step of its own in the history, so Back closes it and the page behind it stays as it was. A card that was closed
   by hand leaves its step behind, and Back and Forward walk past it. Every step has a number and remembers how far down the page was. */
const places = new Map(); let step = { n: 0 };
const stepOn = (n, card) => { step = { n, card, at: location.hash }; };
function stepAdd(card) { // a new step, and with it the ones ahead are gone
  if (!card) stepOn(step.n + 1); else { places.set(step.n, { y: scrollY, list: { ...ui.list } }); stepOn(step.n + 1, true); }
  for (const n of [...places.keys()]) if (n >= step.n) places.delete(n);
  history[card ? "pushState" : "replaceState"]({ n: step.n, card }, "");
}
function walked() {
  const s = history.state, from = step; if (s?.n === from.n) return; // popstate and hashchange both tell about the same step
  places.set(from.n, { y: scrollY, list: { ...ui.list } });
  if (s?.n === undefined) return stepAdd(); // a link
  stepOn(s.n, s.card);
  if (modal.open) modal.close();
  if (drawer.open) return drawer.close();
  if (step.at === from.at && (step.card || from.card)) history.go(step.n < from.n ? -1 : 1);
}
addEventListener("popstate", walked);
// Goes back to where the page was. Some pages fill up a moment later, so it is tried again until they are long enough.
function toPlace(y, n = 15) {
  scrollTo(0, y); const at = step.n;
  if (n && document.documentElement.scrollHeight - innerHeight < y - 2) setTimeout(() => { if (step.n === at) toPlace(y, n - 1); }, 100);
}
function route() {
  const [p, arg] = location.hash.slice(1).split("/"), been = places.get(step.n); // been: he came here with Back or Forward
  page = PAGES[p] ? p : "home";
  if (page === "list" && been) Object.assign(ui.list, been.list);
  else if (page === "list" && arg !== undefined) Object.assign(ui.list, { q: "", fam: false, type: "", show: "", verdict: "", n: 120 }, VERDICT[arg] ? { verdict: arg } : { show: arg });
  if (page === "clean" && arg) ui.clean = arg;
  if (page === "build" && arg) ui.build = arg;
  if ((page === "settings" || page === "app") && arg === "town") setTimeout(() => { $("#town-panel")?.scrollIntoView({ block: "center" }); $("#town")?.focus(); }, 400);

  if (page === "howto" && arg) ui.howto = arg;
  if (page === "friends" && arg) ui.friends = arg;
  if (page === "me" && arg) ui.me = arg;
  if (page === "dex" && arg) ui.dextab = arg;
  if (page === "raid" && arg) ui.raid = arg;
  if (page === "add") ui.addtab = arg || "type";
  if (remote && page === "settings") page = "home";
  document.title = PAGES[page][0] + " · PoGo Manager";
  $("#menu").textContent = PAGES[page][0]; $(".side").classList.remove("open"); $("#menu").setAttribute("aria-expanded", "false");
  render();
  const spot = page === "settings" && { rows: "#rows-check", backup: "#backups", copy: "#copy-panel" }[arg];
  if (been) return toPlace(been.y);
  if (page === "add") nameFocus();
  if (spot) { const go = () => $(spot)?.scrollIntoView(); go(); settings.full.then(go); } // again once the panels above it are full
}

function home() {
  if (!S.report.views.length) { main.innerHTML = onApp ? appWelcome() : welcome(); return; }
  const a = active(), by = k => a.filter(v => v.verdict === k).length;
  const pink = S.report.views.filter(v => v.status === "evolved"), fresh = a.filter(v => v.new), bad = a.filter(v => v.bad);
  const inv = a.filter(worth).length;
  const jobs = [
    pink.length && ["--pink", pink.length, "evolved leftovers", "The pink rows. Each one is already on your list as its evolved form, so these entries can go.", "#clean/evolved", "Clear them"],
    fresh.length && ["--new", fresh.length, "new catches", `The blue rows. ${plural(fresh.filter(v => v.verdict === "transfer").length, "is a spare", "are spares")}, ${fresh.filter(v => ["build", "evolve"].includes(v.verdict)).length} are worth building.`, "#list/new", "Go through them"],
    by("transfer") && ["--transfer", by("transfer"), "spares to transfer", "You have a better one of each. Shinies, costumes, legendaries and anything you wrote a note on are left out." + (transferDay() ? ` ${esc(transferText(transferDay()))}` : ""), "#clean/spare", "Start clearing"],
    bad.length && ["--wait", bad.length, "rows to double-check", "The CP is not possible with those IVs, so one of the numbers was probably mistyped.", badRows(), "See suggestions"]
  ].filter(Boolean);
  const top = valueTop(4);
  const seen = new Set(), ev = S.report.events.filter(e => { const k = e.name; if (seen.has(k)) return false; seen.add(k); return e.kind !== "raid-battles" && e.kind !== "community-day" && e.yours?.length; }).slice(0, 5);
  const first = narrow.matches && bigDay() ? today() : ""; // on a phone, on the day of an event
  main.innerHTML = `${S.rescued ? `<div class="say wait" style="margin-bottom:1rem"><b>Your saved list was damaged or missing, so this is the backup from ${esc(backupName(S.rescued).split(",")[0])}</b><p>Changes made after that are missing. A damaged file is kept next to it in case someone can repair it.</p></div>` : ""}${first}<div class="hero"><h1>${n0(a.length)} Pokémon. ${n0(inv)} worth building, ${n0(by("transfer"))} you can let go.</h1>
    <div class="split" aria-hidden="true">${Object.keys(VERDICT).map(k => `<span style="--c:var(--${k});flex:${by(k)}"></span>`).join("")}</div>
    <div class="legend">${Object.entries(VERDICT).map(([k, l]) => `<a href="#list/${k}"><span class="dot" style="--c:var(--${k})"></span><b>${n0(by(k))}</b> ${l}</a>`).join("")}</div></div>
  ${appLine()}<div id="prognote">${programNote()}</div>${copyNote()}${oldDataNote()}${askCard()}${first ? "" : today()}
  ${tipsHome()}
  ${jobs.length ? `<section><h2>Tidy up</h2><div class="grid">${jobs.map(j => `<div class="panel job" style="--c:var(${j[0]})"><span class="big">${n0(j[1])}</span><h3>${j[2]}</h3><p class="muted small">${j[3]}</p><a class="btn sm" href="${j[4]}">${j[5]}</a></div>`).join("")}</div></section>` : ""}
  ${S.report.community.some(c => c.species) ? `<section><h2>Next Community Days</h2><div class="two">${S.report.community.filter(c => c.species).slice(0, 2).map(c => cdCard(c, true)).join("")}</div></section>` : ""}
  <section><div class="row between"><h2>Best value for your stardust</h2><a href="#build/best">Whole list</a></div><div class="grid" style="margin-top:.8rem">${top.map((p, i) => poster(p, i)).join("") || empty("Nothing left to build. Impressive.")}</div></section>
  <div class="two"><section><h2>In raids now</h2><div class="stack bosses">${byWorth(S.bosses.map((b, i) => [b, i]).filter(([b]) => /^(5|M|E|S)/i.test(b.tier))).map(([b, i]) => bossBtn(b, i, true)).join("") || empty("Not known. It appears here when the raid list comes in again.")}</div></section>
  <section><div class="row between" style="margin-bottom:.8rem"><h2>Coming up for your Pokémon</h2><a href="#events">All events</a></div><div class="panel">${ev.map(e => `<div class="line">${pic(e.species[0])}<div class="grow"><b>${esc(e.name)}</b><div class="small muted">${when(e.start)} · you have ${e.yours.length}. ${esc([e.tip, evHelp(e)].filter(Boolean).join(" "))}</div></div></div>`).join("") || empty("No events for your Pokémon in the current calendar.")}</div></section></div>`;
}
function poster(p, i) {
  const v = V.get(p.id), f = sp(p.role.form);
  return `<button class="poster" data-open="${v.id}" style="${colours(f.t)}"><span class="rank">${stepNo(p) || i + 1}</span>${pic(p.role.form, { size: "mid", shiny: v.shiny })}<div class="txt"><div class="nm">${esc(valueName(p))}</div><p>CP ${n0(v.cp)}${v.shadow ? " · Shadow" : ""} ${p.role.kind === "raid" ? ` · ${useText(p.role)}` : ""}</p><p>${esc(p.gain)}</p><p><b>${p.dust ? n0(p.dust) + " stardust" : "No stardust"}</b>${p.candy ? `, ${n0(p.candy)} candy` : ""}</p><p>${p.can === "yes" ? "You can do this now" : "Count its candy first"}</p></div></button>`;
}
// The list changes while a page is open, so a button names its boss and not a place in the list.
const bossKey = b => [b.species, b.tier, b.shadow ? 1 : 0].join("|");
const bossAt = k => S.bosses.findIndex(b => bossKey(b) === k);
const bossBtn = (b, i, go) => `<button class="boss" data-boss="${esc(bossKey(b))}" ${go ? "" : `aria-pressed="${!!ui.boss && bossKey(ui.boss) === bossKey(b)}"`}>${pic(b.species, b)}<span><b>${esc(b.name)}</b><br><span class="small muted">${esc(b.tier)}${/star/i.test(b.tier) ? "" : " raid"}${b.day ? ", only today" : ""}${go ? " · see my best team" : ""}</span></span></button>`;

/* ---------- community day ---------- */
const days = s => Math.ceil((new Date(s.slice(0, 10) + "T00:00") - new Date(new Date().toDateString())) / 864e5);
const inDays = n => n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
const hour = s => new Date(s).toLocaleTimeString("en-US", { hour: "numeric" });
const special = r => r.moves?.find(m => sp(r.form).e?.includes(m));
function cdCard(c, small) {
  const mega = candyMega(c), first = c.species?.[0], forms = [...new Set((c.learn || []).map(l => l.species))], candy = c.picks.reduce((n, p) => n + p.candy, 0);
  const art = forms.length ? forms : first ? [first] : [];
  return `<div class="panel cd"><div class="cdtop" style="${colours(sp(art[0]).t)}"><div><span class="rank">${c.on ? "On now" : inDays(days(c.start))}</span><h2>${esc(c.name)}</h2><p>${new Date(c.start).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}, ${hour(c.start)}${c.learn ? `. Evolve before ${hour(c.end)}` : ""}</p></div><div class="cdart">${art.map(f => pic(f, { size: "mid" })).join("")}</div></div>
  <div class="cdbody">${c.on ? `<p class="good" style="margin-bottom:.4rem"><b>It is on now. Evolve before ${hour(c.end)}.</b></p>` : ""}${(c.learn || []).map(l => `<p><b>${esc(sp(l.species).n)}</b> learns <b>${esc(l.move)}</b>${!small && l.info ? ` <span class="muted small">${esc(l.info)}</span>` : ""}</p>`).join("")}
  ${c.picks.length ? `<h3 style="margin-top:.8rem">Evolve these ${c.on ? "now" : "on the day"}</h3>${c.picks.slice(0, small ? 3 : 20).map(p => { const v = V.get(p.id); return `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)} → ${esc(sp(p.form).n)}</button><div class="small muted">${esc(p.use)}: ${esc(p.why)}</div></div>${small && !c.on ? "" : `<span class="small muted">${p.candy} candy</span>`}${c.on ? `<button class="btn sm" data-act="evolve" data-id="${v.id}" data-form="${p.form}">Evolved it</button>` : ""}</div>`; }).join("")}` : c.done?.length ? '<p class="good" style="margin-top:.6rem">You evolved all that were planned.</p>' : first ? '<p class="muted">You have none that can evolve on the day yet. Catch some during the event.</p>' : `<p class="muted">The Pokémon is not announced yet. ${dataHow()} to check again.</p>`}
  ${!mega ? "" : small ? `<p class="small" style="margin-top:.8rem">${esc(mega.short)}</p>` : `<div class="say evolve" style="margin-top:.8rem"><b>More candy with a Mega</b><p class="small">${esc(mega.text)}${S.energy?.[mega.form] === undefined ? ` ${energyText(mega.form)}` : ""}</p></div>`}
  ${small ? '<a class="btn sm" href="#cd" style="margin-top:.8rem">Full plan</a>' : `${c.picks.length ? `<p class="small muted" style="margin-top:.6rem">${c.on ? `This takes ${candy} candy. Better ones may turn up today` : `Have ${candy} candy ready. Better ones may turn up on the day`}: enter them in <a href="#cd/live">live mode</a>.</p>` : ""}
  ${c.note ? `<div class="say keep" style="margin-top:.8rem"><b>Easier on the day</b><p class="small">${esc(c.note)}</p></div>` : ""}
  ${c.stuck?.length ? `<div class="say wait" style="margin-top:.8rem"><b>Shadows that cannot learn it yet</b><p class="small">${esc(c.warn)}.</p><div class="chips" style="margin-top:.5rem">${c.stuck.map(i => chip(V.get(i))).join("")}</div></div>` : ""}
  ${c.hold?.length ? `<h3 style="margin-top:1rem">${c.on ? "Keep these for now" : "Hold until then"}</h3><p class="small muted">Not needed for a job above, but kept off the transfer list until the day is over.</p><div class="chips" style="margin-top:.5rem">${c.hold.map(i => chip(V.get(i))).join("")}</div>` : ""}
  <div class="row" style="margin-top:1rem">${remote || !c.species ? "" : `<button class="btn sm" data-print="${S.report.community.indexOf(c)}">Print this plan</button>`}${calLink("one=" + encodeURIComponent(c.name + c.start), "Add to my calendar", "btn sm")}</div>`}</div></div>`;
}
function community() {
  if (location.hash === "#cd/live") return live();
  const cds = S.report.community, fam = new Set([...cds, ...(S.report.asked || [])].flatMap(c => [...c.picks.map(p => p.id), ...(c.hold || []), ...(c.stuck || [])]));
  const g = new Map();
  for (const v of active()) { const r = v.roles?.[0]; if (v.verdict === "wait" && !fam.has(v.id) && r?.legacy && r.form !== v.species && special(r)) g.set(r.form, [...(g.get(r.form) || []), v]); }
  main.innerHTML = head("Community Day", "Evolutions are planned around the special moves. Anything with a Community Day coming up is held, and never put on the transfer list, until the day is over.", S.report.community.some(c => c.species) ? '<a class="btn main" href="#cd/live">Live mode</a>' : "") + askCard() +
    `<div class="two">${cds.map(c => cdCard(c)).join("") || empty(`No Community Day in the calendar yet. ${dataHow()} to check again.`)}</div>
  <section><h2>Waiting for a Community Day to be announced</h2><p class="muted" style="margin-bottom:.8rem">Their best move only comes from an event, so hold these evolutions. An Elite TM is the other way to get it.</p>${g.size ? `<div class="panel">${[...g].map(([f, l]) => `<div class="line">${pic(f)}<div class="grow"><b>${esc(sp(f).n)}</b> with ${esc(mv(special(l[0].roles[0])))}<div class="chips" style="margin-top:.35rem">${l.map(chip).join("")}</div></div></div>`).join("")}</div>` : empty("Nothing is waiting.")}</section>`;
}

/* ---------- list ---------- */
const SHOW = { now: ["Can do today", v => S.report.can.some(p => p.id === v.id && p.can === "yes")], evoyes: ["Worth evolving", v => evoIs(v, "yes")], evowait: ["Evolve later", v => evoIs(v, "wait")], evodex: ["Evolve for the Pokédex", v => evoIs(v, "dex")], evono: ["Better not evolved", v => evoIs(v, "no", "other", "later")], purify: ["Worth purifying", v => pureIs(v, "yes", "one")], new: ["New catches", v => v.new], shiny: ["Shiny", v => v.shiny], shadow: ["Shadow", v => v.shadow], lucky: ["Lucky", v => v.lucky], buddy: ["Best Buddies", v => v.bestBuddy], max: ["Dynamax", v => v.dmax || v.gmax], perfect: ["90% IVs and up", v => v.pct >= 90], noted: ["Kept only by your note", v => v.noteOnly], care: ["Look before transferring", v => v.verdict === "transfer" && v.care], bad: ["CP looks mistyped", v => v.bad], rocket: ["Ready for Team Rocket", v => v.roles?.some(r => r.kind === "rocket")] };
function filtered() {
  const f = ui.list, q = f.q.trim().toLowerCase(), fams = f.fam ? famsFor(q) : new Set();
  const l = active().filter(v => (!f.verdict || v.verdict === f.verdict) && (!f.type || v.types.includes(f.type)) && (!f.show || SHOW[f.show][1](v)) &&
    (!q || fams.has(sp(v.species).y) || q.split(/\s+/).every(w => (v.name + " " + v.typed + " " + (v.notes || "") + " " + (v.costume || "") + " " + mv(v.fast) + " " + mv(v.charged) + " " + v.head + " cp" + v.cp + " " + v.cp).toLowerCase().includes(w))));
  const key = { name: v => v.name, cp: v => v.cp, level: v => v.level, pct: v => v.pct, verdict: v => Object.keys(VERDICT).indexOf(v.verdict), evo: evoRank }[f.sort];
  return l.sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : b.cp - a.cp) * (x === y ? 1 : f.dir); });
}
function list() {
  const f = ui.list;
  const opt = (l, c, all) => `<option value="">${all}</option>` + l.map(([k, n]) => `<option value="${k}" ${k === c ? "selected" : ""}>${n}</option>`).join("");
  main.innerHTML = head("My Pokémon", "Select any Pokémon to see what it can become, what it costs and why.", `<div class="row"><button class="btn" data-act="marklucky" aria-pressed="${!!ui.mark}">${ui.mark ? "Done marking" : "Mark lucky ones"}</button><a class="btn main" href="#add">Add a catch</a></div>`) +
    (ui.mark ? `<div class="say" style="margin-bottom:1rem"><p>In the game, search your Pokémon for <span class="code" style="padding:.1rem .4rem">lucky</span>. Then tick the same ones here. Lucky Pokémon power up for half the stardust.</p></div>` : "") +
    `<div class="filters"><input type="search" id="q" placeholder="Name, move, CP or note" aria-label="Search" value="${esc(f.q)}">
    <select data-f="verdict" aria-label="Advice">${opt(Object.entries(VERDICT), f.verdict, "Any advice")}</select>
    <select data-f="type" aria-label="Type">${opt(Object.keys(TYPES).map(t => [t, cap(t)]), f.type, "Any type")}</select>
    <select data-f="show" aria-label="Show">${opt(Object.entries(SHOW).map(([k, x]) => [k, x[0]]), f.show, "Everything")}</select></div><div id="rows"></div>`;
  rows();
}
function rows() {
  const f = ui.list, l = filtered(), on = f.q.trim() || f.verdict || f.type || f.show;
  const th = (k, n, c = "") => `<th class="${c}" aria-sort="${f.sort === k ? (f.dir > 0 ? "ascending" : "descending") : "none"}"><button data-sort="${k}">${n}${f.sort === k ? (f.dir > 0 ? " ↑" : " ↓") : ""}</button></th>`;
  $("#rows").innerHTML = `<div class="row between" style="margin-bottom:.6rem"><span class="row"><span class="muted">${plural(l.length, "Pokémon", "Pokémon")}</span>${on && l.length ? `<button class="btn sm" data-act="showall">Show all ${n0(active().length)}</button>` : ""}</span>${famNote()}${f.show === "new" && l.length ? `<button class="btn sm" data-act="seenall">Mark all ${l.length} as reviewed</button>` : ""}</div>` + (l.length ? `<div class="tablewrap"><table><thead><tr>${ui.mark ? "<th>Lucky</th>" : ""}${th("name", "Pokémon")}${th("cp", "CP", "num")}${th("level", "Level", "num wide")}${th("pct", "IVs", "wide")}${th("verdict", "What to do", "wide")}${th("evo", "Evolve it?", "wide evo")}<th class="wide">Why</th></tr></thead><tbody>${l.slice(0, f.n).map(v => `<tr data-mon="${v.id}">${ui.mark ? `<td><input type="checkbox" data-lucky="${v.id}" aria-label="${esc(v.name)} CP ${v.cp} is lucky" ${v.lucky ? "checked" : ""} ${v.shadow ? "disabled" : ""}></td>` : ""}<td>${who(v)}<div class="narrow small" style="margin:.35rem 0 .1rem">${badge(v)} <span class="muted">${v.a}/${v.d}/${v.s}, level ${v.bad ? "?" : v.level}</span><div style="margin-top:.2rem">${esc(v.head)}</div></div></td><td class="num">${n0(v.cp)}</td><td class="num wide">${v.bad ? "?" : v.level}</td><td class="wide">${ivs(v)}</td><td class="wide">${badge(v)}</td><td class="wide evo">${evoCell(v)}</td><td class="small wide">${esc(v.head)}</td></tr>`).join("")}</tbody></table></div>` : empty(`No Pokémon match.</p><p>${on ? '<button class="btn main" data-act="showall">Clear the filters</button>' : ""}`)) +
    (l.length > f.n ? `<p style="text-align:center;margin-top:1rem"><button class="btn" data-act="more">Show more (${n0(l.length - f.n)} left)</button></p>` : "");
}

/* ---------- clean up ---------- */
const spares = () => active().filter(v => v.verdict === "transfer").sort((a, b) => a.name.localeCompare(b.name) || b.cp - a.cp);
// A few spares are worth more than one candy: a trade or an evolution comes first. They start without a tick and stay out of the search groups.
const tradeOf = v => S.report.trades.find(t => t.id === v.id), notYet = v => !!tradeOf(v) || /Evolve it first/.test(v.care || "");
const careOf = v => [tradeOf(v) && `Better to trade. ${tradeOf(v).why}.`, v.care].filter(Boolean).join(" ");
// Only what he changed himself is remembered, so a new spare starts with the right tick.
const picked = v => ui.pick[v.id] ?? !notYet(v), leftOut = () => spares().filter(v => ui.pick[v.id] === false);
function setPicks(l, on) {
  for (const v of l) if (on === !notYet(v)) delete ui.pick[v.id]; else ui.pick[v.id] = on;
  for (const id in ui.pick) if (!V.has(id) || V.get(id).status) delete ui.pick[id];
  localStorage.pick = JSON.stringify(ui.pick);
}
const spareSets = () => { const l = spares(); return { go: l.filter(picked), last: l.filter(v => notYet(v) && !picked(v)) }; };
const leftNote = () => { const n = leftOut().length, z = spareSets().last.length; return (z ? `<span class="small muted">${n0(z)} better traded or evolved first.</span> ` : "") + (n ? `<span class="small muted">${n0(n)} left out.</span> <button class="btn sm" data-act="keepleft">Always keep ${n === 1 ? "it" : "these"}</button>` : ""); };
// What has to be known about a group before the ones in it are transferred.
function groupNotes(x) {
  const l = x.ids.map(id => V.get(id)).filter(v => v && careOf(v)), also = (x.extra || []).map(id => V.get(id)).filter(Boolean);
  return (l.length ? `<div class="warn small" style="margin-top:.6rem"><b>Look at ${l.length === 1 ? "this one" : "these"} first</b>${l.map(v => `<div>${esc(nm(v))} CP ${n0(v.cp)}: ${esc(careOf(v))}</div>`).join("")}</div>` : "") +
    (also.length ? `<p class="warn small" style="margin-top:.6rem">Careful: this search also shows ${also.map(v => `${esc(v.name)} CP ${v.cp} (${v.a}/${v.d}/${v.s})`).join(", ")}, which ${also.length === 1 ? "is" : "are"} not in this group.</p>` : "");
}
const lastLines = (l, b) => `<p class="muted small">For ${l.length === 1 ? "this one" : "these"} ${[l.some(tradeOf) && "a trade", l.some(v => !tradeOf(v)) && "an evolution"].filter(Boolean).join(" or ")} is worth more than a transfer, so ${l.length === 1 ? "it is" : "they are"} not in the other groups.${looking() ? "" : ` If you transfer ${l.length === 1 ? "it" : "one"} after all, mark it here.`}</p>${l.map(v => `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button><div class="warn small">${esc(careOf(v))}</div></div>${looking() ? "" : `<button class="btn sm" data-gone="${v.id}">I transferred it</button>`}</div>`).join("")}<h3 style="margin:.8rem 0 .4rem">Find them in the game</h3>${b.map(x => `<div class="row" style="flex-wrap:nowrap;margin-top:.4rem"><div class="code" style="flex:1">${esc(x.text)}</div><button class="btn sm" data-copy="${esc(x.text)}">Copy</button></div>`).join("")}`;
const searchFor = l => l.length ? api("search", { ids: l.map(v => v.id) }) : [];
function clean() {
  const pink = S.report.views.filter(v => v.status === "evolved"), gone = S.report.views.filter(v => v.status === "gone"), sl = spares();
  let h = head("Clean up", "Nothing here touches your game. You transfer in Pokémon GO, then mark it done here.") +
    tabs("clean", [["spare", `Spares (${sl.length})`], ["trade", `Better to trade (${S.report.trades.length})`], ["evolved", `Evolved (${pink.length})`], ["gone", `Removed (${gone.length})`]], ui.clean);
  if (ui.clean === "trade") h += trades();
  else if (ui.clean === "evolved") {
    h += pink.length ? `<div class="panel wrapline"><div class="row between" style="margin-bottom:.6rem"><p>These became something else, which is already on your list.</p>${looking() ? "" : `<button class="btn main" data-act="clearpink">Clear all ${pink.length}</button>`}</div>${looking() ? `<p class="small muted">Clear them on the computer.</p>` : ""}${pink.map(v => { const b = V.get(v.becameId); return `<div class="line">${pic(v.species, v)}<div class="grow"><b>${esc(v.name)}</b> CP ${v.cp} <span class="muted small">${v.a}/${v.d}/${v.s}</span></div><span aria-hidden="true">→</span>${b ? chip(b) : `<span class="warn">${esc(v.becameNote)} (not found on the list, check first)</span>`}</div>`; }).join("")}</div>` : empty("No evolved leftovers.");
  } else if (ui.clean === "gone") {
    h += gone.length ? `<div class="panel">${gone.slice().reverse().slice(0, 300).map(v => `<div class="line">${pic(v.species, v)}<div class="grow"><b>${esc(v.name)}</b> CP ${v.cp} <span class="muted small">${v.a}/${v.d}/${v.s} · ${v.goneWhy === "evolved" ? "evolved" : "transferred"} ${esc(v.goneAt)}</span></div>${looking() ? "" : `<button class="btn sm" data-restore="${v.id}">Put back</button>`}</div>`).join("")}</div>` : empty("Pokémon you remove from the list show up here, so you can put them back.");
  } else if (ui.helper) { h += `<div id="helper">${$("#helper")?.innerHTML || '<p class="muted">Preparing search texts…</p>'}</div>`; } // the old groups stay until the new ones are there, so nothing jumps
  else if (!sl.length) h += empty("No spares. Your collection is tidy.");
  else {
    const g = Map.groupBy ? Map.groupBy(sl, v => v.name) : sl.reduce((m, v) => m.set(v.name, [...(m.get(v.name) || []), v]), new Map());
    const twice = transferDay();
    if (twice) h += `<div class="say keep" style="margin-bottom:1rem"><b>Double candy for transfers</b><p>${esc(transferText(twice))}</p></div>`;
    h += `<div class="tablewrap"><table><thead><tr><th><input type="checkbox" id="all" aria-label="Select all, except the ones with something to do first" ${sl.every(v => picked(v) || notYet(v)) ? "checked" : ""}></th><th>Spare</th><th class="num wide">CP</th><th class="wide">IVs</th><th class="wide">Keeping instead</th><th></th></tr></thead><tbody>${[...g.values()].flat().map(v => { const why = (v.better || []).slice(0, 2).map(id => V.get(id)).filter(Boolean).map(b => `<div>${esc(b.name)} CP ${n0(b.cp)} <span class="muted">${b.a}/${b.d}/${b.s}</span></div>`).join(""), care = careOf(v) ? `<div class="warn">${esc(careOf(v))}</div>` : ""; return `<tr data-mon="${v.id}"><td><input type="checkbox" data-pick="${v.id}" aria-label="Select ${esc(v.name)} CP ${v.cp}" ${picked(v) ? "checked" : ""}></td><td>${who(v)}<div class="narrow small" style="margin-top:.35rem"><b>CP ${n0(v.cp)}</b> <span class="muted">${v.a}/${v.d}/${v.s}${why ? ", keeping" : ""}</span>${why || `<div>${esc(v.head)}</div>`}${care}</div></td><td class="num wide">${n0(v.cp)}</td><td class="wide">${ivs(v)}</td><td class="small wide">${why || esc(v.head)}${care}</td><td><button class="btn sm" data-lock="keep" data-id="${v.id}">Keep it</button></td></tr>`; }).join("")}</tbody></table></div>
    <div class="panel sticky row between"><div class="row"><b><span id="pickn">${n0(sl.filter(picked).length)}</span> selected</b><span id="leftn" class="row">${leftNote()}</span></div><button class="btn main" data-act="helper">Find them in the game</button></div>`;
  }
  main.innerHTML = h;
  if (ui.clean === "spare" && ui.helper) helper();
}
async function helper() {
  await run(async () => {
    const { go, last } = spareSets(), b = await searchFor(go), z = await searchFor(last); ui.batches = b;
    if (!$("#helper")) return;
    const before = [...ui.cleared.values()].filter(ids => ids.every(id => V.get(id)?.status)).length; // an Undo brings its group back
    $("#helper").innerHTML = `<div class="panel" style="margin-bottom:1rem"><div class="row between"><h2>${b.length ? plural(b.length, "group") + " to go" : "All done"}</h2><button class="btn sm" data-act="nohelper">Back to the list</button></div><p class="muted" style="margin-top:.4rem">Type a search text into the search box of your Pokémon storage. Check that the game shows the Pokémon listed, and transfer them there. ${looking() ? "Mark them done on the computer afterwards." : "Then press Done here."}</p><p class="small muted" data-easier></p></div>
    <div class="stack">${b.map((x, i) => `<div class="panel"><div class="row between" style="margin-bottom:.7rem"><h3>Group ${before + i + 1} of ${before + b.length}: ${plural(x.ids.length, "Pokémon", "Pokémon")}</h3><div class="row"><button class="btn sm" data-copy="${esc(x.text)}">Copy text</button>${looking() ? "" : `<button class="btn sm main" data-batch="${i}">Done, I transferred these</button>`}</div></div><div class="code">${esc(x.text)}</div><div class="chips" style="margin-top:.7rem">${x.ids.map(id => V.get(id)).filter(Boolean).map(chip).join("")}</div>${groupNotes(x)}</div>`).join("") || (last.length ? "" : empty("Nothing left in this selection."))}${last.length ? `<div class="panel" id="lastgroup"><h3>Look at these last: ${plural(last.length, "Pokémon", "Pokémon")}</h3>${lastLines(last, z)}</div>` : ""}</div>`;
    phoneHint(); render.at = performance.now();
  });
}
// The computer cannot paste into the game, but the phone can.
async function phoneHint(where = "Clean up") {
  const el = $("[data-easier]"); if (!el || remote) return;
  phoneHint.app ||= await api("phoneapp/qr").then(q => !q.missing, () => false);
  if (el.isConnected) el.innerHTML = `<b>Easier:</b> open ${where} on your phone${phoneHint.app ? ", in the phone app. There, Copy goes straight into the game" : " with the phone view. There you can copy the text and paste it into the game"}. <button class="link small" data-goto="app">Show me how</button>`;
}

/* ---------- build plan ---------- */
// What the move brings before any powering up.
const tmNow = x => x.now && V.get(x.id).level < 40 ? ` at level 40, and to ${Math.round(x.now)}% as it is` : "";
function eliteTMs() {
  const tm = (t, l) => `<div class="panel"><h3>${t}</h3>${l.slice(0, 5).map(x => { const v = V.get(x.id); return `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(v.name)} CP ${n0(v.cp)}</button><div class="small muted">Learn ${esc(mv(x.move))} for ${x.use}</div></div>${x.mine ? `<button class="btn sm" data-act="tm" data-id="${v.id}" data-move="${x.move}" data-slot="${t.includes("Fast") ? 0 : 1}">Use yours here</button>` : ""}<span class="small num">${x.from}% → <b class="good">${x.to}%</b>${tmNow(x) ? `<br><span class="muted">${Math.round(x.now)}% as it is</span>` : ""}</span></div>`; }).join("") || '<p class="muted small">None of yours needs one right now.</p>'}</div>`;
  return `<section><h2>Where to spend Elite TMs</h2><p class="muted" style="margin-bottom:.8rem">You have ${S.account.find(k => /elite fast/i.test(k.name))?.value ?? 0} Elite Fast TM and ${S.account.find(k => /elite charged/i.test(k.name))?.value ?? 0} Elite Charged TM. The best use is at the top. The numbers are for level 40 and compare with the best ordinary attacker of that type.</p><div class="two">${tm("Elite Fast TM", S.report.fastTM)}${tm("Elite Charged TM", S.report.chargedTM)}</div></section>`;
}
function build() {
  const list = [["best", "Best value"], ["now", "Can do today"], ["evo", "Evolutions"], ["walk", "Buddy"], ["all", "Full builds"], ["raid", "Raids"], ["pvp", "Battle League"], ["wait", "Worth waiting for"], ["candy", "My candy"]];
  if (ui.build === "best") { main.innerHTML = head("Build plan", "The most strength for the least stardust and candy, best first. Do them from the top and nothing is wasted.") + tabs("build", list, "best") + valueTab(); return; }
  if (ui.build === "now") { main.innerHTML = head("Build plan", "Only what you can really do today.") + tabs("build", list, "now") + nowTab(); return; }
  if (ui.build === "evo") { main.innerHTML = head("Build plan", "Which of your Pokémon should evolve, and which should not.") + tabs("build", list, "evo") + evoTab(); return; }
  if (ui.build === "walk") { main.innerHTML = head("Build plan", "Who to walk with as your buddy, and what for.") + tabs("build", list, "walk") + walkTab(); return; }
  const dust = S.account.find(k => /^stardust$/i.test(k.name))?.value || 0;
  const pl = S.report.plan.filter(p => ui.build === "all" ? !p.wait : ui.build === "wait" ? p.wait : ui.build === "raid" ? !p.wait && p.role.kind === "raid" : !p.wait && p.role.kind !== "raid");
  let sum = 0, cut = false, h = "";
  pl.forEach((p, i) => {
    const v = V.get(p.id), f = sp(p.role.form);
    if (ui.build !== "wait" && !cut && dust && sum + p.dust > dust) { cut = true; h += `<div class="cut">Your ${n0(dust)} stardust runs out about here</div>`; }
    sum += p.dust;
    h += `<div class="panel plan"><span class="n">${i + 1}</span>${pic(p.role.form, v)}<div><div class="row"><button class="link" data-open="${v.id}">${esc(v.name)}${sex(v)} CP ${n0(v.cp)}${p.role.form !== v.species ? " → " + esc(f.n) : ""}</button>${badge({ verdict: p.verdict, newMove: p.role.level <= v.level })}${rareTags(p)}<span class="tag">${useText(p.role)}</span>${tags(v)}</div><p class="muted">${esc(p.gain)}</p><p class="small">${canText(p)}</p>${rareWhy(p)}${tmText(p)}${p.wait ? `<p class="warn">${esc(p.wait)}</p>` : ""}${p.rather ? `<p class="small muted">${esc(p.rather)}.</p>` : ""}<details><summary>Steps</summary><ol>${p.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol></details></div><div class="num small"><b>${n0(p.dust)}</b> stardust${v.lucky ? " (lucky)" : ""}<br>${n0(p.candy)} candy${p.xl ? `<br>${n0(p.xl)} XL candy` : ""}${p.item ? `<br>${esc(p.item)}` : ""}<br><span class="muted">total ${n0(sum)}</span>${p.wait ? "" : `<br><button class="btn sm" style="margin-top:.4rem" data-act="did" data-id="${v.id}" data-form="${p.role.form}" data-level="${p.role.level || ""}">I did this</button>`}</div></div>`;
  });
  main.innerHTML = head("Build plan", ui.build === "candy" ? "Your candy, XL candy and Mega Energy. The plan works with these counts." : "Everything taken all the way to its best level, in order of how much it helps you. Every step counts the ones above it, so the list spreads across types instead of piling into one.") +
    tabs("build", list, ui.build) + (ui.build === "candy" ? candyTab() :
    `<div class="stack">${h || empty("Nothing here right now.")}</div>${eliteTMs()}`);
}

/* ---------- raids ---------- */
// On a phone, at a gym, his team comes first and everything else after it.
const narrow = matchMedia("(max-width:860px)");
narrow.addEventListener("change", () => { if (page === "raid") raid(); else if (page === "home") home(); });
const raidSet = () => [ui.weather ? cap(ui.weather) : "Any weather", FRIENDS[ui.friend][0].toLowerCase() + (ui.dbl && ui.friend ? ", bonus doubled" : "")].join(", ");
const raidOptions = h => narrow.matches ? `<details class="panel fold opts" ${ui.ropts ? "open" : ""}><summary><b id="optsum">${raidSet()}</b> <span class="small muted">Change, or pick another boss</span></summary>${h}</details>` : h;
document.addEventListener("toggle", e => { if (e.target.matches?.(".opts")) ui.ropts = e.target.open; }, true);
function raid() {
  if (!["boss", "shadow", "type", "mega", "max"].includes(ui.raid)) ui.raid = "boss"; // an address typed by hand
  main.innerHTML = head("Raids", "Your strongest teams, from Pokémon you already own.", pocketBtn) + tabs("raid", [["boss", "Against a boss"], ["shadow", "Shadow Raids"], ["type", "Best by type"], ["mega", "Megas"], ["max", "Max Battles"]], ui.raid) + oldDataNote() + '<div id="raid"></div>';
  (({ boss: raidBoss, shadow: raidBoss, type: raidType, mega: megaTab, max: raidMax })[ui.raid] || raidBoss)();
}
function raidBoss() {
  const dark = ui.raid === "shadow", isShadow = e => /^shadow/i.test(e.name), next = dark ? [] : S.report.events.filter(e => e.kind === "raid-battles" && e.start > S.now && !isShadow(e)).slice(0, 5);
  const l = dark ? shadowBosses() : byWorth(S.bosses.map((b, i) => [b, i]).filter(([b]) => !b.shadow && !/^1/.test(b.tier)));
  if (!ui.boss || !!ui.boss.shadow !== dark) { const x = l.find(([b]) => /^5/.test(b.tier)) || l[0]; ui.boss = x ? { ...x[0], i: x[1] } : null; }
  const about = dark ? `<p class="muted" style="max-width:70ch;margin:0 0 1rem">Team Rocket takes over a Gym, and the boss is a Shadow Pokémon: it hits 20% harder and takes 20% more damage. Beat it, and you can catch it as a shadow.</p>` : "";
  $("#raid").innerHTML = `${dark ? `${narrow.matches ? "" : about}${l.length ? "" : empty("No Shadow Raid bosses are known right now. Type any Pokémon below to plan for it.")}` : l.length ? "" : empty("The raid bosses of today are not known. Type any Pokémon below to plan for it.")}<div class="chips bosses">${l.map(([b, i]) => bossBtn(b, i)).join("")}</div>
  ${raidOptions(`${next.length ? `<div class="row small" style="margin-top:.9rem"><span class="muted">Next up:</span>${next.flatMap(e => usefulFirst(e).map(s => nextBtn(s, e, `${esc(sp(s).n)} · ${when(e.start)}`))).join("")}</div>` : ""}
  <div class="row" style="margin:1rem 0"><input type="text" id="anyboss" list="dl-species" placeholder="Any other ${dark ? "shadow " : ""}boss" aria-label="Any other boss" style="width:16rem"><select id="weather" aria-label="Weather" style="width:12rem"><option value="">Any weather</option>${WEATHER.map(w => `<option ${w === ui.weather ? "selected" : ""} value="${w}">${cap(w)}</option>`).join("")}</select><select id="friend" aria-label="Friends in the raid" style="width:15rem">${FRIENDS.map((f, i) => `<option value="${i}" ${i === ui.friend ? "selected" : ""}>${f[0]}${i ? ` (+${f[1] * (ui.dbl ? 2 : 1)}%)` : ""}</option>`).join("")}</select><label class="c"><input type="checkbox" id="dbl" ${ui.dbl ? "checked" : ""}> Friendship bonus is doubled</label></div>${passNow() ? `<p class="small muted" style="margin:-.5rem 0 1rem">${esc(passNow().name)} is on now. Some GO Passes double the friendship bonus, so check yours in the game.</p>` : ""}`)}<div id="bossout"></div>${narrow.matches ? about : ""}${dark ? shadowMore() : ""}`;
  if (ui.boss) bossOut(); else $("#bossout").hidden = true;
}
// What the boss shows when it can be caught.
function catchText(p) {
  const c = p.catch; if (!c) return "";
  const v = V.get(c.mine);
  return `<div class="small catchcp"><b>When you catch ${c.form === p.boss ? "it" : esc(sp(c.form).n)}</b><br>Perfect: <b>CP ${n0(c.best[0])}</b>, or <b>${n0(c.best[1])}</b> in ${c.sky.join(" or ")} weather<br>Very good: from CP ${n0(c.good[0])}, or ${n0(c.good[1])}<br><span class="muted">${v ? `Your best: ${v.a}/${v.d}/${v.s}` : "You have none yet"}</span></div>`;
}
async function bossOut() {
  const b = ui.boss; if (!b) return raidBoss();
  await run(async () => {
    const p = await api(`raid?boss=${b.species}&tier=${encodeURIComponent(b.tier)}&shadow=${b.shadow ? 1 : 0}&weather=${encodeURIComponent(ui.weather)}&friend=${ui.friend}&double=${ui.dbl ? 1 : 0}`);
    if (!$("#bossout") || ui.boss !== b) return;
    const row = (c, i, built) => { const v = V.get(c.id); return `<div class="line"><span class="muted">${i + 1}</span>${pic(c.form, { shadow: c.shadow })}<div class="grow">${v ? `<button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}${c.form !== v.species ? " → " + esc(sp(c.form).n) : ""}</button>` : `<b>${c.shadow ? "Shadow " : ""}${esc(sp(c.form).n)}</b>`}<div class="small muted">${esc(mv(c.fast))} + ${esc(mv(c.charged))}${c.legacy ? ' <span class="warn">exclusive move</span>' : ""}${built ? "" : v && !c.buddy ? ` · level ${c.level}` : ""}${c.buddy ? ` <span class="good">as your buddy, level ${c.level}</span>` : ""}</div>${c.stuck ? '<div class="small warn">Still has Frustration: needs a Rocket takeover first</div>' : ""}${v?.bad ? '<div class="small warn">Check its CP first</div>' : ""}</div><div class="barcol">${meter(c.score, built ? "var(--evolve)" : v ? "var(--build)" : "")}<span class="small">${Math.round(c.score)}%</span></div></div>`; };
    const none = '<p class="muted" style="margin-top:.6rem">Nothing here yet.</p>', six = p.now.filter(c => !V.get(c.id)?.bad).slice(0, 6).map(c => c.id), odd = p.built.slice(0, 8).some(c => c.stuck || V.get(c.id)?.bad);
    const group = p.shadow && !/^1/.test(p.tier) ? Math.max(2, p.people) : p.people, sure = !p.rules && p.people;
    const weak = Object.entries(p.weak).sort((x, y) => y[1] - x[1]);
    const small = narrow.matches; if ($("#optsum")) $("#optsum").textContent = raidSet();
    const catching = worthText(p) + catchText(p);
    const who = `<div class="who">${pic(p.boss, { size: "mid" })}<div><h2>${p.shadow ? "Shadow " : ""}${esc(sp(p.boss).n)}</h2><div class="row" style="margin:.3rem 0">${p.types.map(type).join("")}</div><div class="row small">Weak to ${weak.map(([t, m]) => type(t) + (m > 2 ? "<b>double</b>" : "")).join("")}</div>${small ? "" : catching}</div></div>`;
    const need = p.rules ? `<p><b>${esc(p.rules[0])}</b></p><ul class="rules small" style="margin-top:.5rem">${p.rules.slice(1).map(r => `<li>${esc(r)}</li>`).join("")}</ul>`
      : !p.people ? `<p>${active().length ? "None of your Pokémon is ready for this boss yet. Check that their moves are on your list." : "No Pokémon ready for this boss yet. Add your list first."}</p>`
      : `<p><b>${group > 20 ? "Too strong for teams like yours today</b>, even with 20 trainers" : `About ${plural(group, "trainer")}</b> with ${group === 1 ? "a team" : "teams"} like yours today`}${p.peopleBuilt && p.peopleBuilt < p.people ? `, ${p.peopleBuilt} once built` : ""}.</p>`;
    const more = sure ? `<p class="small muted">${p.peopleMega < p.people ? `About ${plural(p.peopleMega, "trainer")} if you bring your best Mega. ` : ""}Your team alone takes off about ${p.share}% of its HP in time${p.shareBuilt > p.share ? `, ${p.shareBuilt}% once built` : ""}. ${p.shadow && !/^1/.test(p.tier) ? "For the time it is not enraged, so bring gems. " : ""}${ui.friend ? `A rough estimate that counts ${FRIENDS[ui.friend][0]} fighting next to each other.` : "A rough estimate. Friends in the raid add damage, so pick them above."}</p>${buddyTip(p)}` : "";
    const go = six.length ? `<div class="row" style="margin-top:.5rem">${findBtn(six)}${p.rules ? "" : '<button class="btn sm main" data-act="simraid">Simulate this raid</button>'}</div>` : "";
    const today = `<div class="panel"><h2>Use today</h2><p class="small muted">As they are, with the moves on your sheet</p>${p.now.slice(0, 8).map((c, i) => row(c, i)).join("") || none}</div>`;
    const later = `<div class="panel"><h2>Worth building for this</h2><p class="small muted">Evolved, level 40, best moves${odd ? ". The numbers “once built” leave out the marked ones" : ""}</p>${p.built.slice(0, 8).map((c, i) => row(c, i, true)).join("") || none}</div>`;
    const best = `<div class="panel"><h2>Best in the game</h2><p class="small muted">For comparison</p>${p.best.slice(0, 8).map((c, i) => row(c, i)).join("")}</div>`;
    $("#bossout").innerHTML = (small ? `<div class="stack"><div class="panel">${who}<div style="margin-top:.6rem">${need}${go}</div></div>${today}${megaPanel(p)}${more + catching ? `<div class="panel">${more}${catching}</div>` : ""}</div>${p.shadow ? shadowPanel(p) : ""}<div class="stack">${later}${best}</div>`
      : `<div class="panel row between" style="margin-bottom:1.2rem">${who}<div style="max-width:24rem">${need}${more}${go}</div></div>${p.shadow ? shadowPanel(p) : ""}<div class="two">${today}${later}${megaPanel(p)}${best}</div>`) + `
    <p class="small muted" style="margin-top:.8rem">Percentages compare with the best ordinary counter (not shadow or Mega) at level 40. Shadows and Megas can pass 100%.</p>`;
    if (toBoss.jump) { toBoss.jump = false; $("#bossout").scrollIntoView(); }
  });
}
const typeTabs = (name, cur, list) => `<div class="chips" style="margin-bottom:1.1rem">${list.map(t => `<button class="type" style="--t:${TYPES[t]}${WHITE.has(t) ? ";--tt:#fff" : ""};border:3px solid ${t === cur ? "var(--text)" : "transparent"};font-size:.88rem;padding:.25rem .85rem" data-tab="${name}" data-val="${t}" aria-pressed="${t === cur}">${t}</button>`).join("")}</div>`;
function raidType() {
  const t = ui.rtype, l = (S.report.raid[t] || []).filter(x => V.get(x.id).verdict !== "transfer");
  $("#raid").innerHTML = typeTabs("rtype", t, Object.keys(S.best)) + `<div class="two"><div class="panel"><h2>Your ${cap(t)} attackers</h2><p class="small muted">Solid bar: today. Faint bar: evolved, level 40, best moves.</p>${l.slice(0, 12).map((x, i) => { const v = V.get(x.id), r = x.role; return `<div class="line"><span class="muted">${i + 1}</span>${pic(r.form, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}${r.form !== v.species ? " → " + esc(sp(r.form).n) : ""}</button><div class="small muted">${r.moves.map(mv).map(esc).join(" + ")}${r.legacy ? ' <span class="warn">exclusive move</span>' : ""}</div></div><div class="barcol">${meter(r.now || 0, "var(--build)")}<div style="margin-top:3px">${meter(r.score, "color-mix(in srgb,var(--evolve) 55%,transparent)")}</div><span class="small">${Math.round(r.now || 0)}% → ${Math.round(r.score)}%</span></div></div>`; }).join("") || empty(`No strong ${t} attackers yet.`)}</div>
  <div class="panel"><h2>Best in the game</h2><p class="small muted">Level 40, perfect IVs</p>${S.best[t].map((b, i) => `<div class="line"><span class="muted">${i + 1}</span>${pic(b.species, b)}<div class="grow"><b>${b.shadow ? "Shadow " : ""}${esc(sp(b.species).n)}</b><div class="small muted">${esc(mv(b.fast))} + ${esc(mv(b.charged))}</div></div><span>${Math.round(b.pct)}%</span></div>`).join("")}</div></div>`;
}
function raidMax() {
  const m = S.report.max, k = Object.keys(m);
  $("#raid").innerHTML = `${k.length ? `${maxPlanBox()}<h2 style="margin:2rem 0 .5rem">Best attackers by type</h2>` : ""}<p class="muted" style="margin-bottom:1rem">A Max Move takes its type from the fast move, so each Pokémon is listed with the fast move to use.</p><div class="two">${k.map(t => `<div class="panel"><div class="row" style="margin-bottom:.4rem">${type(t)}</div>${m[t].slice(0, 3).map(x => { const v = V.get(x.id), r = x.role; return `<div class="line">${pic(r.form, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}${r.form !== v.species ? " → " + esc(sp(r.form).n) : ""}</button><div class="small muted">${esc(mv(r.moves[0]))}${v.gmax ? " · Gigantamax" : ""}</div></div><span class="small muted">power ${Math.round(r.score)}</span></div>`; }).join("")}</div>`).join("") || empty("No Dynamax Pokémon on the list.")}</div>`;
}

/* ---------- battle league ---------- */
function pvp() {
  const lg = ui.league, cups = realCups();
  main.innerHTML = head("Battle League", "Species strength comes from PvPoke. IV rank is out of 4,096 and 1 is best; low attack usually helps under a CP limit.") + seasonBar() +
    `<div class="tabs">${Object.keys(S.report.leagues).sort((a, b) => a - b).map(k => `<button class="tab" data-tab="league" data-val="${k}" aria-pressed="${k === lg}">${LEAGUE[k]}</button>`).join("")}<select data-ui="league" aria-label="Special cup" style="width:auto"><option value="">Special cups…</option>${cups.map(c => `<option value="${esc(c.key)}" ${c.key === lg ? "selected" : ""}>${esc(c.title)}</option>`).join("")}</select></div>
    ${cups.find(c => c.key === lg)?.rules ? `<p class="muted small" style="margin-bottom:1rem">${cups.find(c => c.key === lg).rules.map(esc).join(" ").replace(/Pokemon/g, "Pokémon")}</p>` : ""}
    <div class="row between">${tabs("pvp", [["best", "My best"], ["test", "Test a team"]], ui.pvp)}${ui.pvp === "best" ? `<label class="c"><input type="checkbox" id="noxl" ${ui.noxl ? "checked" : ""}> Hide ones that need XL candy</label>` : ""}</div><div id="pvpout"><p class="muted">Working it out…</p></div>`;
  run(async () => {
    const e = S.report.leagues[lg] || await api("league?league=" + encodeURIComponent(lg));
    if (!$("#pvpout") || ui.league !== lg) return;
    ui.entries = e;
    if (ui.pvp === "test") await teamTest(); else await pvpBest(lg, e.filter(x => !ui.noxl || !x.xl));
  });
}
// In a Mega league a Mega may be over the limit. The game lowers its level for the battle.
const low = x => sp(x.role.form).m && V.get(x.id).level > x.role.level;
async function pvpBest(lg, l) {
  $("#pvpout").innerHTML = `<h2>Suggested teams</h2><div id="teams" class="two" style="margin:.8rem 0 2rem"><p class="muted">Simulating battles…</p></div><h2 style="margin-bottom:.8rem">Your best for ${esc(cupTitle(lg))}</h2>` +
    (l.length ? `<div class="tablewrap"><table><thead><tr><th>Use</th><th>From</th><th class="num">Rating</th><th class="num">IV rank</th><th>Moves</th><th>To get there</th></tr></thead><tbody>${l.slice(0, 30).map(x => { const v = V.get(x.id), r = x.role; return `<tr data-mon="${v.id}"><td><div class="who">${pic(r.form, v)}<div><button class="link" data-open="${v.id}">${v.shadow ? "Shadow " : ""}${esc(sp(r.form).n)}</button><div class="small muted">#${x.pos} in the league</div></div></div></td><td class="small">${esc(v.name)}<br>CP ${n0(v.cp)}</td><td class="num"><b>${Math.round(r.score)}</b></td><td class="num">${n0(r.ivRank)}<br><span class="small muted">${r.ivPct}%</span></td><td class="small">${r.moves.map(mv).map(esc).join(", ")}${r.legacy ? '<br><span class="warn">exclusive move</span>' : ""}${r.moves.some(m => /_PLUS$/.test(m)) ? '<br><span class="muted">The one with a + comes by itself</span>' : ""}</td><td class="small">${r.ready ? '<span class="good">Ready</span>' : `${low(x) ? "" : `Level ${r.level}<br>`}<span class="muted">${n0(r.cost.dust)} dust, ${r.cost.candy + (r.evoCandy || 0)} candy${r.cost.xl ? `, ${r.cost.xl} XL` : ""}</span>`}${r.buddy ? `<br><span class="good">Level ${r.buddy} as your buddy</span>` : ""}${low(x) ? `<br><span class="muted">The game lowers it to level ${r.level} for the battle</span>` : ""}${sp(r.form).m ? `<br><span class="muted">Takes ${energyName(r.form)}</span>` : ""}</td></tr>`; }).join("")}</tbody></table></div>` : empty("Nothing fits without XL candy. Untick the box to see more."));
  const t = await api(`teams?league=${encodeURIComponent(lg)}&noxl=${ui.noxl ? 1 : 0}`);
  if (!$("#teams") || ui.league !== lg) return;
  ui.sugg = t;
  $("#teams").innerHTML = t.map((x, n) => `<div class="panel"><div class="team">${x.ids.map((id, i) => { const v = V.get(id); return `<button class="slot" data-open="${id}"><span class="small muted">${["Lead", "Switch", "Closer"][i]}</span>${pic(x.forms[i], v)}<b>${v.shadow ? "Shadow " : ""}${esc(sp(x.forms[i]).n)}</b><span class="small muted">from ${x.forms[i] === v.species ? "" : esc(v.name) + " "}CP ${n0(v.cp)}</span>${x.need?.[i] ? `<span class="small warn">${esc(x.need[i])}</span>` : ""}</button>`; }).join("")}</div><p class="small" style="margin-top:.7rem">Has an answer to <b>${x.coverage}%</b> of the 40 top opponents in simulated battles.${x.weak?.length ? ` <span class="muted">Watch out for ${x.weak.map(oppName).map(esc).join(", ")}.</span>` : ""}</p><div class="row" style="margin-top:.7rem"><button class="btn sm" data-test="${n}">Every matchup</button>${findBtn(x.ids)}</div></div>`).join("") || empty("Not enough Pokémon for a team here yet. Try showing the ones that need XL candy.");
}

/* ---------- rocket ---------- */
// The starter and Snorlax grunts have three sentences, and the list of lineups has only the first.
const ALSO = { "Winning is for winners.": ["Get ready to be defeated!", "Don't bother, I've already won."] };
function rocket() {
  const l = S.report.rocket, boss = x => !/Grunt$/.test(x.lineup.title), q = ui.rocket, said = /^say:/.test(q) && q.slice(4), says = [...new Set(l.map(x => x.lineup.quote).filter(Boolean))];
  const shown = l.filter(x => said ? x.lineup.quote === said : q === "boss" ? boss(x) : !q || (x.lineup.type || "mixed") === q);
  const ty = [...new Set(l.filter(x => !boss(x)).map(x => x.lineup.type || "mixed"))];
  main.innerHTML = head("Team Rocket", "Teams from your Pokémon exactly as they are today, picked to win fast. The first charged moves draw out shields from leaders and Giovanni, so quick moves count for more there.", pocketBtn) +
    `<div class="tabs"><button class="tab" data-tab="rocket" data-val="" aria-pressed="${!q}">Everyone</button><button class="tab" data-tab="rocket" data-val="boss" aria-pressed="${q === "boss"}">Giovanni and leaders</button><select style="width:12rem" id="rtypesel" aria-label="Grunt type"><option value="">Grunt type…</option>${ty.map(t => `<option value="${t}" ${q === t ? "selected" : ""}>${cap(t)}</option>`).join("")}</select></div>
  ${says.length && q !== "boss" ? `<details class="panel" ${said || !q ? "open" : ""} style="margin-bottom:1.1rem"><summary><b>What does the grunt say?</b></summary><p class="small muted" style="margin:.5rem 0">${said ? "Your team for the one who says:" : "Tap the sentence from the start of the battle to see your team for it."}</p><div class="tabs" style="margin:0">${says.filter(t => !said || t === said).flatMap(t => [t, ...(ALSO[t] || [])].map(x => `<button class="tab" data-tab="rocket" data-val="${said === t ? "" : "say:" + esc(t)}" aria-pressed="${said === t}">${esc(x)}</button>`)).join("")}${said ? '<button class="tab" data-tab="rocket" data-val="">Another sentence</button>' : ""}</div></details>` : ""}
  <div class="two">${shown.map(x => `<div class="panel"><div class="row between"><h2>${esc(x.lineup.name.replace("-type", ""))}</h2><div class="row">${x.lineup.type ? type(x.lineup.type) : ""}${x.team?.length ? findBtn(x.team.map(p => p.id)) + `<button class="btn sm" data-act="simrocket" data-name="${esc(x.lineup.name)}">Simulate</button>` : ""}</div></div><div class="team" style="margin-top:.8rem">${(x.team || []).map((p, i) => { const v = V.get(p.id); return `<button class="slot" data-open="${p.id}">${pic(v.species, v)}<b>${esc(nm(v))}</b><span class="small muted">CP ${n0(v.cp)}<br>${esc(mv(v.fast))}${v.charged ? ` + ${esc(mv(v.charged))}` : ""}</span><div class="small" style="margin-top:.5rem">vs ${x.lineup.slots[i].map(m => esc(m.name)).join(", ")}</div></button>`; }).join("") || empty("No Pokémon ready for this one.")}</div></div>`).join("")}</div>`;
}

/* ---------- add or check a catch ---------- */
function form(m = {}) {
  const s = m.species ? sp(m.species) : null, o = (l, c) => `<option value="">Not sure</option>` + l.map(x => `<option value="${x}" ${x === c ? "selected" : ""}>${esc(mv(x))}${s.e?.includes(x) ? " (exclusive)" : ""}</option>`).join("");
  const has = (l, c) => c && D.moves[c] && !l.includes(c) ? [...l, c] : l;
  const iv = (k, l) => `<label class="f">${l}<input type="number" name="${k}" min="0" max="15" required value="${m[k] ?? ""}"></label>`;
  const ck = (k, l) => `<label class="c"><input type="checkbox" name="${k}" ${m[k] ? "checked" : ""}> ${l}</label>`;
  return `<form id="mon" data-id="${m.id || ""}"${m.id ? ` data-was="${esc(JSON.stringify({ species: m.species, cp: m.cp, fast: m.fast, charged: m.charged, charged2: m.charged2, notes: m.notes, status: m.status }))}"` : ""}><div style="display:grid;gap:.9rem;grid-template-columns:repeat(6,minmax(0,1fr))"><label class="f" style="grid-column:span 3">Pokémon<input type="text" name="name" list="dl-species" required autocomplete="off" value="${esc(s?.n || "")}"></label><label class="f" style="grid-column:span 1">CP<input type="number" name="cp" min="10" max="9999" required value="${m.cp || ""}"></label><label class="f" style="grid-column:span 2">Gender<select name="gender"><option value="">None or unknown</option><option value="M" ${m.gender === "M" ? "selected" : ""}>Male</option><option value="F" ${m.gender === "F" ? "selected" : ""}>Female</option></select></label>
  <div style="grid-column:span 6;display:grid;grid-template-columns:repeat(3,1fr);gap:.9rem">${iv("a", "Attack IV")}${iv("d", "Defense IV")}${iv("s", "HP IV")}</div>
  <label class="f" style="grid-column:span 2">Fast move<select name="fast">${s ? o(has(s.f, m.fast), m.fast) : '<option value="">Pick a Pokémon first</option>'}</select></label><label class="f" style="grid-column:span 2">Charged move<select name="charged">${s ? o([...new Set(has([...s.c, ...(m.shadow ? ["FRUSTRATION"] : []), ...(m.charged === "RETURN" ? ["RETURN"] : [])], m.charged))], m.charged) : '<option value="">Pick a Pokémon first</option>'}</select></label><label class="f" style="grid-column:span 2">Second charged move<select name="charged2">${s ? o(has(s.c, m.charged2), m.charged2).replace("Not sure", "Not unlocked") : '<option value="">Not unlocked</option>'}</select></label>
  <div class="row" style="grid-column:span 6;gap:1.2rem">${ck("shadow", "Shadow")}${ck("frustGone", "Frustration removed")}${ck("shiny", "Shiny")}${ck("dmax", "Dynamax")}${ck("gmax", "Gigantamax")}${ck("lucky", "Lucky")}${ck("bestBuddy", "Best Buddy")}<span class="boost">${ck("boosted", "It was my buddy when I read this CP")}</span></div>
  <label class="f" style="grid-column:span 2">Costume or event<input type="text" name="costume" value="${esc(m.costume)}"></label><label class="f" style="grid-column:span 4">Notes<input type="text" name="notes" value="${esc(m.notes)}"></label></div>
  <div class="row" style="margin-top:1.2rem">${m.id ? '<button class="btn main" value="save">Save changes</button><button type="button" class="btn" data-act="closemodal">Cancel</button>' : '<button class="btn main" value="check">Should I keep it?</button><button class="btn" value="save">Add to my list</button>'}</div></form>`;
}
let byName;
// Finds a Pokémon by the name that was typed, also as "Mega Lucario" or "alolan marowak", and without the marks in "Farfetch'd".
const nameWords = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").split(/[^a-z0-9♀♂]+/).filter(Boolean).sort().join(" ");
function nameFinder(species) {
  const full = new Map(), words = new Map();
  for (const [k, s] of Object.entries(species)) { full.set(s.n.toLowerCase(), k); const w = nameWords(s.n); if (!words.has(w)) words.set(w, k); }
  return { get: t => full.get(t) ?? words.get(nameWords(t)) };
}
const noName = t => { if (t.value.trim()) toast("Pick one from the suggestions"); };
function readForm(f) {
  const d = new FormData(f), id = byName.get(String(d.get("name")).trim().toLowerCase());
  if (!id) throw new Error("Choose a Pokémon from the suggestions");
  const m = { ...(V.get(f.dataset.id) || {}), id: f.dataset.id, species: id, typed: sp(id).n, fixes: [], sheetStars: 0 };
  for (const k of ["cp", "a", "d", "s"]) m[k] = +d.get(k);
  for (const k of ["gender", "fast", "charged", "charged2", "costume", "notes"]) m[k] = d.get(k) || "";
  for (const k of ["shadow", "frustGone", "shiny", "dmax", "gmax", "lucky", "bestBuddy", "boosted"]) m[k] = d.has(k);
  const o = {}; for (const k of ["id", "species", "typed", "cp", "a", "d", "s", "gender", "fast", "charged", "charged2", "shadow", "frustGone", "shiny", "dmax", "gmax", "lucky", "bestBuddy", "boosted", "costume", "notes"]) o[k] = m[k];
  if (f.dataset.was) o.was = JSON.parse(f.dataset.was); // the program refuses when somebody changed it in the meantime
  return o;
}
function add() {
  const t = ui.addtab;
  main.innerHTML = head("Add Pokémon", t !== "type" ? "" : "Type in what the appraisal shows. You get an answer against everything you already own, before adding it.") + tabs("addtab", [["type", "Type it in"], ["shots", "From screenshots"], ["genie", "From Poke Genie"]], t) +
    (t === "shots" ? shotsTab() : t === "genie" ? genieTab() : `<div class="panel">${form()}</div><div id="answer" style="margin-top:1.2rem"></div>`);
  if (t === "shots") { shotList(); run(() => Shots.load()); }
  if (t === "genie") genieList();
}
// With a mouse and a keyboard the next catch can be typed at once. On a phone this would only bring up the keyboard.
const nameFocus = () => { if (!remote && ui.addtab === "type") $("#mon [name=name]")?.focus({ preventScroll: true }); };
// The question gets a plain answer first. One that has something to do before it goes never gets a plain "No".
const answerOf = (v, trade) => v.verdict !== "transfer" ? "Yes, keep it" : /Evolve it first/.test(v.care || "") ? "Yes, until you have evolved it" : trade ? "No, but trade it if you can" : v.care ? "No, but have a last look first" : "No, you can transfer it";
// A CP that fits no level is nearly always a typing mistake, and now the game is still open next to it.
async function badBox(id) {
  const d = await api("mon?id=" + id), v = V.get(id); if (!v) return;
  drawer.fixes = d.fixes; drawer.mon = id;
  modal.innerHTML = `<h2>CP ${n0(v.cp)} does not fit ${v.a}/${v.d}/${v.s}</h2><p style="margin:.8rem 0">No level gives ${esc(nm(v))} this CP with these IVs, so one of the numbers is probably mistyped. Check the CP and the three bars in the game.${v.boosted ? "" : " If it is your Best Buddy and was your buddy when you read the CP, press Correct it and tick that."}</p>${d.fixes?.length ? `<p class="small muted">One of these is likely:</p><div class="chips" style="margin-top:.5rem">${d.fixes.map((f, i) => `<button class="btn sm" data-fix="${i}">${esc(f.text)}</button>`).join("")}</div>` : ""}<div class="row" style="margin-top:1.2rem"><button class="btn main" data-act="edit" data-id="${id}" data-cp="1">Correct it</button><button class="btn" data-act="closemodal">Keep it like this</button></div>`;
  modal.showModal();
}
// The reasons to evolve, or to wait with it, are in the panel below this one.
const sayWhy = v => (v.why || []).filter(w => !v.evo?.why?.includes(w));
const say = v => `<div class="say ${v.verdict}"><div class="row">${badge(v)}<b>${esc(v.head)}</b></div>${sayWhy(v).length ? `<ul>${sayWhy(v).map(w => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}${v.next?.length ? `<h3 style="margin-top:.8rem">What to do</h3><ol>${v.next.map(w => `<li>${esc(w)}</li>`).join("")}</ol>` : ""}${askOf(v.id) ? askBtns(askOf(v.id)) : ""}${v.care ? `<p class="warn small" style="margin-top:.5rem">${esc(v.care)}</p>` : ""}</div>`;

/* ---------- detail card ---------- */
function arc(level) {
  const a = Math.PI * (1 - Math.min(1, (level - 1) / 49)), x = 100 + 92 * Math.cos(a), y = 100 - 92 * Math.sin(a);
  return `<svg class="arc" viewBox="0 0 200 106" aria-hidden="true"><path d="M8 100a92 92 0 0 1 184 0" fill="none" stroke="#fff6" stroke-width="2.5"/><path d="M8 100A92 92 0 0 1 ${x} ${y}" fill="none" stroke="#fff" stroke-width="3"/><circle cx="${x}" cy="${y}" r="5" fill="#fff"/></svg>`;
}
async function open(id) {
  if (!V.has(id)) return;
  await run(async () => {
    const at = step.n, d = await api("mon?id=" + id), v = V.get(id); if (!v || step.n !== at) return; // taken now: new raids may have come in, or he went on to another page
    const bar = (l, x) => `<span>${l}</span><div class="b ${x === 15 ? "full" : ""}" style="--w:${x / 15 * 100}%"></div><b class="num">${x}</b>`;
    const evos = sp(v.species).v || [];
    drawer.innerHTML = `<button class="x" data-act="close" aria-label="Close">✕</button><div class="card-top" style="${colours(v.types)}">${arc(v.level)}<div class="cp"><small>CP</small>${n0(v.cp)}</div><button class="cpedit" data-act="edit" data-id="${id}" data-cp="1">Change CP</button>${pic(v.species, { size: "big", shiny: v.shiny })}<h2>${esc(v.name)}${sex(v)}</h2><div class="row" style="justify-content:center;margin-top:.4rem">${v.types.map(type).join("")}</div></div>
    <div class="card-body"><div class="row">${v.evo && !askOf(v.id) ? `<span class="v wrap ${EVOS[v.evo.answer][1]}">Evolve it? ${esc(v.evo.head)}</span>` : ""}${tags(v)}<span class="tag">Level ${v.bad ? "unknown" : v.level}</span>${v.row ? `<span class="tag">Sheet row ${v.row}</span>` : ""}</div>${say(v)}${evoCard(v)}${pureCard(v)}${valueCard(v)}${rareCard(v)}
    ${d.fixes?.length ? `<div class="say wait"><b>This CP is not possible with these IVs.</b><p class="small">Check it in the game. One of these is likely:</p><div class="chips" style="margin-top:.5rem">${d.fixes.map((f, i) => `<button class="btn sm" data-fix="${i}">${esc(f.text)}</button>`).join("")}</div></div>` : ""}
    <div><div class="row between" style="margin-bottom:.6rem"><h3>Appraisal</h3><b>${v.stars}★ · ${v.pct}%</b></div><div class="bars">${bar("Attack", v.a)}${bar("Defense", v.d)}${bar("HP", v.s)}</div></div>
    <div><h3>Moves</h3><p>${[v.fast, v.charged, v.charged2].filter(Boolean).map(m => esc(mv(m))).join(", ") || "Not recorded"}</p>${v.max ? `<div class="row between" style="margin-top:.4rem"><span class="small muted">${maxText(v.max)}</span><button class="btn sm" data-maxedit="${v.id}">Change</button></div>` : ""}</div>${v.nick ? `<div><h3>Nickname</h3><div class="row" style="margin-top:.4rem"><b class="code" style="padding:.25rem .6rem">${esc(v.nick)}</b><button class="btn sm" data-copy="${esc(v.nick)}" data-say="Copied. Paste it as the nickname in the game.">Copy</button><label class="c small"><input type="checkbox" data-named="${v.id}" ${v.named === v.nick ? "checked" : ""}> Named it in the game</label></div></div>` : ""}
    ${v.guard?.length ? `<div><h3>Protected because</h3><ul style="margin:.3rem 0 0;padding-left:1.2rem">${v.guard.map(g => `<li>${esc(g)}</li>`).join("")}</ul></div>` : v.notes ? `<div><h3>Notes</h3><p>${esc(v.notes)}</p></div>` : ""}
    ${v.verdict === "transfer" && v.better?.length ? `<div><h3>Keeping instead</h3><div class="chips" style="margin-top:.5rem">${v.better.map(i => V.get(i)).filter(Boolean).map(chip).join("")}</div></div>` : ""}
    <div><h3 style="margin-bottom:.6rem">What it can be</h3><div class="stack">${d.forms.map(f => `<div class="panel" style="background:var(--panel2)"><div class="who">${pic(f.form, v)}<div><b>${esc(sp(f.form).n)}</b><div class="small muted">CP ${n0(f.cpNow)} now · ${n0(f.cp40)} at level 40 · ${n0(f.cp50)} at level 50</div></div></div>
      ${f.raid?.length ? `<p class="small" style="margin-top:.6rem"><b>Raids</b> ${f.raid.map(r => `${type(r.type)} ${Math.round(r.score)}%`).join(" &nbsp;")}</p>` : ""}
      <table class="small" style="margin-top:.4rem"><tbody>${f.leagues.filter(l => !/Little/.test(l.league) || S.settings.littleCup).map(l => `<tr><td style="padding:.3rem 0">${l.league}</td><td style="padding:.3rem .5rem">${l.over ? '<span class="muted">CP already too high</span>' : `IV rank <b>${n0(l.iv.rank)}</b> · stop at level ${l.iv.level}, CP ${n0(l.iv.cp)}`}</td><td class="num" style="padding:.3rem 0">${l.score ? `#${l.pos}` : ""}</td></tr>`).join("")}</tbody></table></div>`).join("")}</div></div>
    ${whatIfBox(v, d)}
    ${sp(v.species).w ? `<p class="small muted">As your buddy it finds 1 candy every ${sp(v.species).w} km, and in half of that while it is Excited.</p>` : ""}
    <div><h3>Find it in the game</h3><div class="row" style="margin-top:.4rem;flex-wrap:nowrap"><div class="code" style="flex:1">${esc(d.search)}</div><button class="btn sm" data-copy="${esc(d.search)}">Copy</button></div></div>
    <div><h3 style="margin-bottom:.5rem">Actions</h3><div class="row">${evos.length ? `<button class="btn" data-act="evolve" data-id="${id}">I evolved it</button>` : ""}${v.pure ? `<button class="btn" data-act="purify" data-id="${id}">I purified it</button>` : ""}${famButton(v)}<button class="btn" data-act="compare" data-id="${id}">Compare</button><button class="btn" data-act="edit" data-id="${id}">Edit</button>${v.lock === "keep" ? `<button class="btn" data-lock="" data-id="${id}">Stop always keeping</button>` : `<button class="btn" data-lock="keep" data-id="${id}">Always keep</button>`}${v.lock === "transfer" ? `<button class="btn" data-lock="" data-id="${id}">Unmark transfer</button>` : v.verdict !== "transfer" ? `<button class="btn" data-lock="transfer" data-id="${id}">Mark for transfer</button>` : ""}${v.new ? `<button class="btn" data-seen="${id}">Mark as reviewed</button>` : ""}${looking() ? "" : `<button class="btn danger" data-gone="${id}">I transferred it</button>`}</div></div></div>`;
    drawer.fixes = d.fixes; drawer.mon = id; whatIfRun();
    if (!drawer.open) drawer.showModal(); drawer.scrollTop = 0;
    if (!step.card) stepAdd(true);
  });
}
// every stage after this one, next stage first
function later(id) {
  const out = [...(sp(id).v || [])];
  for (const x of out) for (const y of sp(x).v || []) if (!out.includes(y)) out.push(y);
  return out;
}
/* "2026-12-22_150405_before-import.json" as people say it */
function backupName(f) {
  const m = f.match(/^(\d{4})-(\d\d)-(\d\d)_(\d\d)(\d\d)\d\d_(.*)\.json$/); if (!m) return f;
  const why = m[6].replace(/-/g, " ").replace(/^before removing (\d+)$/, "before removing $1 Pokémon");
  return `${new Date(m[1], m[2] - 1, m[3], m[4], m[5]).toLocaleString("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}, ${why}`;
}
function evolveBox(id, to) {
  const v = V.get(id), e = later(v.species), pick = t => { const s = sp(t), day = !frust(v) && dayMove(t), sel = m => mv(m) === day ? "selected" : ""; return `<label class="f">Fast move<select name="fast"><option value="">Not sure</option>${s.f.map(m => `<option value="${m}" ${sel(m)}>${esc(mv(m))}</option>`).join("")}</select></label><label class="f">Charged move<select name="charged"><option value="">Not sure</option>${[...s.c, ...(v.shadow ? ["FRUSTRATION"] : [])].map(m => `<option value="${m}" ${sel(m)}>${esc(mv(m))}</option>`).join("")}</select></label>${v.charged2 || v.unlocked ? `<label class="f">Second charged move<select name="charged2"><option value="">Not sure</option>${s.c.map(m => `<option value="${m}">${esc(mv(m))}</option>`).join("")}</select></label>` : ""}`; };
  modal.innerHTML = `<form id="evo" data-id="${id}"><h2>Evolved ${esc(v.name)} CP ${v.cp}</h2><p class="muted">Moves change when a Pokémon evolves, so check them in the game. Leave CP empty to have it worked out.</p>${evoWarn(v, to)}<div class="grid" style="margin:1rem 0"><label class="f">Into<select name="to">${e.map(t => `<option value="${t}" ${t === to ? "selected" : ""}>${esc(sp(t).n)}</option>`).join("")}</select></label><label class="f">New CP<input type="number" name="cp" min="10" max="9999"></label><span id="evomoves" style="display:contents">${pick(e.includes(to) ? to : e[0])}</span></div><div class="row"><button class="btn main">Save</button><button type="button" class="btn" data-act="closemodal">Cancel</button></div></form>`;
  modal.showModal();
  $("#evo [name=to]").onchange = x => $("#evomoves").innerHTML = pick(x.target.value);
}

/* ---------- sheet & settings ---------- */
function settings() {
  const s = S.settings, bad = active().filter(v => v.bad), fixes = active().filter(v => v.fixes?.length);
  const opt = (l, c) => l.map(([k, n]) => `<option value="${k}" ${String(k) === String(c) ? "selected" : ""}>${n}</option>`).join("");
  main.innerHTML = head("Sheet & settings", `${S.imported ? `Loaded from ${esc(S.imported)}.` : "No sheet loaded yet."}${S.edits ? ` ${plural(S.edits, "change")} made here since then.` : ""}`) + `<div class="two">
  <div class="panel stack"><h2>Excel sheet</h2><p class="muted">Import an updated CP sheet. Pink rows are treated as evolved and blue rows as new, the same as now.</p><div class="row"><label class="btn main" tabindex="0">Import a sheet<input type="file" id="file" accept=".xlsx" hidden></label><a class="btn" href="/api/export" download>Save as Excel</a></div><p class="small muted">The saved file has the same columns as the original, plus a Recommendations sheet.</p><div id="importbox"></div></div>
  <div class="panel stack"><h2>Game data</h2><p class="muted">${liveText()} Moves and battle rankings are from ${when(S.built)}. Both refresh by themselves while the program is open. Your Pokémon list is never sent anywhere.</p><div class="row"><button class="btn main" data-act="update">Update now</button></div>${healthBox()}</div>
  ${programPanel()}
  ${pcPanels()}
  <div class="panel stack"><h2>Phone view</h2><div id="phonebox" class="stack"><p class="muted">Checking…</p></div></div>
  <div class="panel stack"><h2>Preferences</h2><label class="f">Team colors<select data-set="team">${opt([["", "Pokédex red"], ["mystic", "Mystic blue"], ["valor", "Valor red"], ["instinct", "Instinct yellow"]], s.team)}</select></label><label class="f">Copies to keep for the same raid job<select data-set="copies">${opt([1, 2, 3, 4, 5, 6].map(x => [x, x]), s.copies)}</select></label>
  <label class="c"><input type="checkbox" data-set="useNotes" ${s.useNotes ? "checked" : ""}> Never suggest transferring a Pokémon with a note</label><label class="c"><input type="checkbox" data-set="littleCup" ${s.littleCup ? "checked" : ""}> Include Little Cup (500 CP)</label><label class="c"><input type="checkbox" data-set="pictures" ${s.pictures ? "checked" : ""}> Download Pokémon pictures</label><label class="c"><input type="checkbox" data-set="autoUpdate" ${s.autoUpdate ? "checked" : ""}> Keep raids, events and game data up to date by itself</label></div>
  ${remindPanel()}
  ${itemsPanel()}</div>
  <section id="rows-check"><h2>Rows to double-check (${bad.length})</h2><p class="muted" style="margin-bottom:.8rem">No level gives this CP with these IVs, so one number is off. Compare with the game, then open the row to fix it.</p>${bad.length ? `<div class="panel">${bad.map(v => `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(v.name)} CP ${v.cp}</button> <span class="muted small">${v.a}/${v.d}/${v.s}${v.row ? ` · sheet row ${v.row}` : ""}</span></div><button class="btn sm" data-open="${v.id}">See likely fixes</button></div>`).join("")}</div>` : empty("Every CP checks out.")}</section>
  <section><h2>Spelling fixed on import (${fixes.length})</h2><details><summary>Show</summary><div class="panel" style="margin-top:.7rem">${fixes.map(v => `<div class="line"><div class="grow"><button class="link" data-open="${v.id}">${esc(v.name)} CP ${v.cp}</button><div class="small muted">${v.fixes.map(esc).join(". ")}</div></div></div>`).join("")}</div></details></section>
  <section id="backups"><h2>Backups</h2><div class="panel stack"><p class="muted">A backup is made every day before the first change, and before every import and large clean-up. The newest 40 are kept. Files are kept in <span class="code" style="padding:.1rem .4rem">${esc(S.dir)}</span></p><div class="row"><a class="btn" href="/api/backup" download>Save a backup file</a><label class="btn" tabindex="0">Open a backup file<input type="file" id="bkfile" accept=".json,application/json" hidden></label>${S.backups?.length ? `<select id="bk" style="width:22rem" aria-label="Backup">${S.backups.map(b => `<option value="${esc(b)}">${esc(backupName(b))}</option>`).join("")}</select><button class="btn" data-act="restorebk">Go back to this one</button>` : ""}</div><div id="bkbox"></div><p class="small muted">To move to another computer, save a backup file here and open it there.</p></div></section>`;
  settings.full = Promise.all([run(phoneBox), run(pcBoxes)]);
}
let sheetFile, backupFile;
const sendBackup = mode => { const d = new FormData(); d.append("file", backupFile); d.append("mode", mode); return api("openbackup", d); };
async function backupPreview(f) {
  backupFile = f; $("#bkbox").innerHTML = "";
  const p = await sendBackup("preview"), row = (n, k) => `<tr><td>${n}</td><td class="num">${n0(p.file[k])}</td><td class="num">${n0(p.now[k])}</td></tr>`;
  $("#bkbox").innerHTML = `<div class="say keep stack"><b>${esc(f.name)}</b><p class="small muted">File from ${new Date(f.lastModified).toLocaleString([], { dateStyle: "long", timeStyle: "short" })}</p><table><thead><tr><th></th><th class="num">In this file</th><th class="num">Here now</th></tr></thead><tbody>${row("Pokémon", "mons")}${row("Keep or transfer choices", "choices")}${row("Candy counts", "candy")}${row("Changes since the last import", "edits")}</tbody></table>${p.unknown ? `<p class="warn">${plural(p.unknown, "entry", "entries")} in the file are Pokémon this version does not know yet. Update game data first.</p>` : ""}<p>Opening it replaces the list, items, candy and settings here. What is here now is kept as a backup first.</p><div class="row"><button class="btn main" data-act="openbk">Use this file</button><button class="btn" data-act="closebk">Cancel</button></div></div>`;
  $("#bkbox").scrollIntoView({ block: "nearest" });
}
async function preview(f) {
  sheetFile = f; const d = new FormData(); d.append("file", f); d.append("mode", "preview");
  const p = await api("import", d);
  $("#importbox").innerHTML = `<div class="say keep stack"><b>${esc(f.name)}</b><p>${plural(p.rows, "row")}: ${p.new} new (blue), ${p.evolved} evolved (pink). Not on your list yet: ${p.added}. On your list but not in this file: ${p.missing}.${p.changed ? ` The same Pokémon with a new CP or form: ${p.changed}. They keep your choices and nicknames.` : ""}</p>${p.back ? `<p class="warn">${plural(p.back, "Pokémon", "Pokémon")} you removed here ${p.back === 1 ? "is" : "are"} still in this file. Replacing the list brings ${p.back === 1 ? "it" : "them"} back.</p>` : ""}${p.unknown?.length ? `<p class="warn">Not recognised: ${p.unknown.map(esc).join(", ")}</p>` : ""}${p.edits ? `<p class="warn">You made ${plural(p.edits, "change")} here since the last import. Replacing the list loses any that are not in the file.</p>` : ""}<div class="row"><button class="btn main" data-import="replace">Replace my list</button><button class="btn" data-import="merge">Only add the ${p.added} new ones</button></div></div>`;
}

/* ---------- events ---------- */
// Saves run one after another, each on top of the last, so quick clicks do not undo each other.
let saving = Promise.resolve();
const save = f => saving = saving.then(() => run(async () => { setState(await api("settings", f())); render(true); }));
const pref = (k, v) => remote ? (localStorage.look = JSON.stringify({ ...JSON.parse(localStorage.look || "{}"), [k]: v }), setState(S), render(true)) : save(() => ({ settings: { ...S.settings, [k]: v } }));
const ACTS = {
  copylater: async () => { await api("pc/copy", { later: true }); S.copy = null; render(true); },
  xpsure: () => xpSave({ ...ui.xpnew, sure: true }),
  news: () => newsBox(), tour: () => tourShow(0), tourend: () => tourShow(null),
  friendbox: () => friendBox(), programlook: async b => { b.disabled = true; b.textContent = "Looking…"; await programLook(true); toast(prog?.ready ? "A new version is ready" : prog?.error ? prog.why || "That did not work this time" : "You have the newest version"); }, programrestart: b => programRestart(b), luckyreset: () => luckyRuleSave(0, 0), luckyplus: () => luckySave((S.trainer.oldLucky || 0) + 1), morenick: () => { ui.nickn = (ui.nickn || 60) + 60; render(true); },
  unfriend: async b => { setState(await api("unfriend", { id: b.dataset.id })); modal.close(); render(true); toast(S.undo, true); },
  asknotify: async () => { const p = await Notification.requestPermission(); render(true); toast(p === "granted" ? "Windows notifications are on" : "Not allowed, so reminders show inside the program"); },
  ...LATE,
  undo: async b => { const was = S.undo; setState(await api("undo", { step: +b.dataset.step || toast.step || 0 })); drawer.close(); render(true); toast(`Undone: ${was}`); },
  close: () => drawer.close(), closemodal: () => modal.close(),
  more: () => { ui.list.n += 300; rows(); },
  showall: () => { Object.assign(ui.list, { q: "", fam: false, type: "", show: "", verdict: "", n: 120 }); render(); },
  seenall: () => act("seen", filtered().map(v => v.id)),
  clearpink: () => act("remove", S.report.views.filter(v => v.status === "evolved").map(v => v.id), { value: "evolved" }),
  helper: () => { const { go, last } = spareSets(); if (!go.length && (!last.length || leftOut().length)) return toast("Select at least one first"); ui.helper = true; ui.cleared = new Map(); render(); },
  nohelper: () => { ui.helper = false; render(); },
  keepleft: () => act("lock", leftOut().map(v => v.id), { value: "keep" }),
  edit: b => { modal.innerHTML = `<h2 style="margin-bottom:1rem">Edit ${esc(V.get(b.dataset.id).name)}</h2>` + form(V.get(b.dataset.id)); if (!modal.open) modal.showModal(); if (b.dataset.cp) $("#mon [name=cp]", modal).select(); },
  evolve: b => evolveBox(b.dataset.id, b.dataset.form || V.get(b.dataset.id).evo?.to),
  tm: b => tmBox(b.dataset),
  marklucky: () => { ui.mark = !ui.mark; render(true); },
  did: b => { const d = b.dataset, v = V.get(d.id); if (d.form !== v.species) return evolveBox(d.id, d.form); if (+d.level > v.level) return act("power", [d.id], { level: +d.level }); return open(d.id); },
  powered: async b => { await act("power", [b.dataset.id], { level: +b.dataset.level }); drawer.close(); },
  compare: b => { ui.cmp = [b.dataset.id, ""]; drawer.close(); if (page === "compare") render(); else location.hash = "compare"; },
  morecandy: () => { ui.candyn += 400; render(true); },
  liveadd: async () => { const m = ui.live.cur; setState(await api("save", m)); ui.live.log[0].added = true; render(true); $("#live [name=cp]").focus(); toast(S.undo, true); },
  livenext: () => { render(true); $("#live [name=cp]").focus(); },
  clearshots: () => { ui.shots = []; ui.stock = {}; ui.dust = null; shotList(); }, saveshots: saveShots,
  cleargenie: () => { ui.genie = null; genieList(); }, savegenie: async b => { b.disabled = true; try { await saveGenie(); } finally { b.disabled = false; } },
  update: async b => { b.disabled = true; b.textContent = "Downloading…"; try { setState(await api("update", {})); D = await api("dict"); names(); ui.boss = null; const n = sickSources().length; toast(n ? `Updated. ${plural(n, "source")} did not answer, so the old data stays there` : "Game data is up to date"); } finally { render(true); } },
  openbk: async b => { b.disabled = true; try { setState(await sendBackup("replace")); } finally { b.disabled = false; } backupFile = null; location.hash = "home"; render(); toast(S.undo, true); },
  closebk: () => { backupFile = null; $("#bkbox").innerHTML = ""; },
  navmore: () => { ui.navmore = true; nav(); }, navsimple: () => { ui.navmore = false; return pref("simple", !S.settings.simple); },
  todospares: nextSpares, dustbox: dustBox, printtodo: printTodo, pocket: pocketBox, pocketprint: pocketPrint, printguide: printGuide, allboosts: () => { ui.allboosts = true; render(true); },
  sparesdone: async () => { await act("remove", ui.batches[0].ids, { value: "transferred" }); modal.close(); },
  notown: () => setTown(null),
  moredex: () => { ui.dexn = (ui.dexn || 90) + 150; render(true); },
  restorebk: async () => { setState(await api("restore", { name: $("#bk").value })); render(); toast(S.undo, true); }
};
// These buttons take something off the page, and the next one of its kind moves to the same spot. There the second click of a double click must not count.
const MOVES = "[data-batch],[data-tagged],[data-gone],[data-restore],[data-lock],[data-act=did],[data-act=powered],[data-act=undo]", tapped = { x: -99, y: -99 };
document.addEventListener("click", e => {
  const b = e.target.closest("button,[data-mon]"), again = Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 40 && performance.now() - render.at < 800, moves = !!b?.matches(MOVES);
  Object.assign(tapped, { x: e.clientX, y: e.clientY, moves: moves || again && tapped.moves });
  if (again && tapped.moves) return e.preventDefault();
  if (!b) return;
  if (e.target.closest("input,label,a") && !e.target.closest("button")) return;
  const d = b.dataset;
  run(async () => {
    if (d.act) await ACTS[d.act](b);
    else if (d.open) { if (b.closest("#findout")) findClear(); await open(d.open); }
    else if (d.tab) { ui[d.tab] = d.val; if (d.tab === "league") { ui.team = ["", "", ""]; } if (d.tab === "clean") ui.helper = null; render(true); if (/^say:/.test(d.val)) scrollTo(0, 0); }
    else if (d.sort) { const f = ui.list; if (f.sort === d.sort) f.dir *= -1; else Object.assign(f, { sort: d.sort, dir: ["name", "verdict"].includes(d.sort) ? 1 : -1 }); rows(); }
    else if (d.find) await findInGame(d.find.split(","));
    else if (d.candy) candyBox(d.candy);
    else if (d.vs) { ui.cmp[1] = d.vs; render(true); }
    else if (d.rtype) { ui.rtype = d.rtype; ui.raid = "type"; location.hash = "raid"; }
    else if (d.test) { const t = ui.sugg[d.test], o = [...teamOptions().values()]; ui.team = t.ids.map((id, i) => o.find(x => x.id === id && x.form === t.forms[i])?.text || ""); ui.pvp = "test"; render(); }
    else if (d.phone) phoneShow(await api("phone", { on: d.phone !== "off", newPin: d.phone === "new" }));
    else if (d.zoom) { modal.innerHTML = `<img src="${ui.shots.find(x => x.key === +d.zoom).thumb}" alt="Screenshot" style="width:min(24rem,100%);display:block;margin:auto"><div class="row" style="justify-content:center;margin-top:1rem"><button class="btn" data-act="closemodal">Close</button></div>`; modal.showModal(); }
    else if (d.gall || d.gmore) genieClick(d);
    else if (d.nomoves) { Object.assign(ui.shots.find(s => s.key === +d.nomoves), { fast: "", charged: "", charged2: "" }); shotList(); }
    else if (d.nostock) { if (d.nostock === "dust") ui.dust = null; else delete ui.stock[d.nostock]; shotList(); }
    else if (d.dexreg) { ui.dexreg = d.dexreg; ui.dexn = 90; render(true); }
    else if (d.dex) { const l = d.dex.split(",").map(Number), y = scrollY; setState(await api("dex", { dex: l, have: !d.off })); render(true); scrollTo(0, y); toast(l.length > 1 ? S.undo : d.off ? "Taken off" : "Ticked", !remote || onApp); }
    else if (d.town) await setTown(ui.towns[d.town]);
    else if ("copyto" in d) { const r = await api("pc/copy", { folder: d.copyto }); S.copy = null; if (page === "home") render(true); await pcBoxes(); toast(d.copyto ? "Copied. This now happens by itself" : "Second copy is off"); copyFound(r); }
    else if (d.print) await printCd(+d.print);
    else if (d.other) { const x = ui.shots.find(s => s.key === +b.closest("[data-k]").dataset.k); x.others = [x.species, ...x.others.filter(o => o !== d.other)].filter(Boolean); x.species = d.other; x.name = sp(d.other).n; x.sure = true; shotList(); }
    else if (d.copy) { await copyText(d.copy); toast(d.say || "Copied. Paste it into the game's search box."); }
    else if (d.goto) { modal.close(); location.hash = d.goto; }
    else if (d.tour) tourShow(+d.tour);
    else if (d.friend) friendBox(d.friend, d.up);
    else if (d.untrade) { modal.trade = modal.trade.filter(i => i !== d.untrade); tradeChips(); }
    else if (d.maxedit) maxBox(d.maxedit);
    else if (d.maxup) await act("max", [d.maxup], { slot: +d.slot, count: +d.to });
    else if (d.tagjob) { ui.tag = ui.tag === d.tagjob ? "" : d.tagjob; await tagDraw(); }
    else if (d.tagged) await tagDone(b);
    else if (d.tickid) { setState(await api("tick", { kind: d.kind, ids: [d.tickid], have: !d.off })); render(true); toast(d.off ? "Taken off" : "Ticked", true); }
    else if ("lock" in d) { await act("lock", [d.id], { value: d.lock }); drawer.close(); }
    else if (d.seen) { await act("seen", [d.seen]); drawer.close(); }
    else if (d.gone) { await act("remove", [d.gone], { value: "transferred" }); drawer.close(); }
    else if (d.restore) await act("restore", [d.restore]);
    else if (d.batch) { const ids = ui.batches[d.batch].ids; ui.cleared.set(ids[0], ids); await act("remove", ids, { value: "transferred" }); }
    else if (d.boss) { const i = bossAt(d.boss); if (i < 0) { toast("That one is no longer in raids"); render(true); } else toBoss({ ...S.bosses[i], i }); }
    else if (d.next) { toBoss(raidOf(d.next, d.shadow, d.tier)); }
    else if (d.size) await pref("textSize", d.size);
    else if (b.id === "menu") b.setAttribute("aria-expanded", $(".side").classList.toggle("open"));
    else if (b.id === "theme") await pref("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    else if (d.fix) { const f = drawer.fixes[d.fix], v = V.get(drawer.mon), o = {}; for (const k of ["id", "species", "typed", "gender", "fast", "charged", "charged2", "shadow", "frustGone", "shiny", "dmax", "gmax", "lucky", "bestBuddy", "boosted", "costume", "notes"]) o[k] = v[k]; setState(await api("save", { ...o, cp: f.cp, a: f.a, d: f.d, s: f.s })); if (modal.open) modal.close(); drawer.close(); render(true); toast(S.undo, true); }
    else if (d.import) { const f = new FormData(); f.append("file", sheetFile); f.append("mode", d.import); setState(await api("import", f)); location.hash = "home"; render(); toast(S.undo, true); }
    else if (d.mon) await open(d.mon);
  });
});
let qt;
document.addEventListener("input", e => {
  const t = e.target;
  if (t.closest?.("#whatif")) whatIfRun();
  if (t.closest?.("#main #mon")) $("#answer").innerHTML = ""; // the answer was for the numbers before
  if (t.type === "number") { const g = (t.nextElementSibling || t.parentElement.nextElementSibling); if (g && "big" in g.dataset) g.textContent = bigText(+t.value); }
  if (t.id === "find") findRun();
  if (t.id === "candyq") { clearTimeout(qt); qt = setTimeout(() => { ui.candyq = t.value; const at = t.selectionStart; render(true); const n = $("#candyq"); n.focus(); n.setSelectionRange(at, at); }, 200); }
  if (t.id === "colq") { clearTimeout(qt); qt = setTimeout(() => { ui.colq = t.value; ui.dexn = 90; const at = t.selectionStart; render(true); const n = $("#colq"); n.focus(); n.setSelectionRange(at, at); }, 200); }
  if (t.id === "q") { clearTimeout(qt); qt = setTimeout(() => { ui.list.q = t.value; ui.list.fam = false; ui.list.n = 120; rows(); }, 120); }
  if (t.name === "name" && t.form?.id === "mon") {
    const id = byName.get(t.value.trim().toLowerCase());
    if (id && t.form.dataset.sp !== id) { t.form.dataset.sp = id; const m = {}; for (const [k, v] of new FormData(t.form)) m[k] = v === "on" ? true : v; const x = document.createElement("div"); x.innerHTML = form({ ...m, species: id }); for (const k of ["fast", "charged", "charged2"]) t.form.elements[k].innerHTML = x.querySelector(`[name=${k}]`).innerHTML; }
  }
});
document.addEventListener("change", e => {
  const t = e.target, d = t.dataset;
  if (d.ui) { if (t.value || d.ui !== "league") { ui[d.ui] = t.value; if (d.ui === "league") ui.team = ["", "", ""]; render(true); } }
  else if (d.s) run(() => shotEdit(t));
  else if (d.gon || d.gpick || t.id === "geniefrom") genieEdit(t);
  else if ("sdust" in d || d.sn || d.sx) stockEdit(t);
  else if (d.medaln) run(() => medalSave(t));
  else if (d.task) run(async () => { setState(await api("trainer", { tasks: { [d.task]: Math.max(0, Math.round(+t.value || 0)) } })); const m = t.closest(".line").querySelector(".meter i"), [l, i] = d.task.split(":"); m.style.width = Math.min(100, t.value / D.levelTasks[l][i].goal * 100) + "%"; });
  else if (d.named) run(async () => { const v = V.get(d.named); setState(await api("action", { type: "named", ids: [d.named], value: t.checked ? v.nick || "" : "" })); render(true); toast(S.undo, true); });
  else if (d.todo) run(async () => { const y = scrollY; setState(await api("todo", { key: d.todo, done: t.checked })); render(true); scrollTo(0, y); });
  else if (t.id === "shots") { run(() => addShots(t.files)).then(() => t.value = ""); }
  else if (t.id === "genie") { run(() => readGenie(t.files[0])).then(() => t.value = ""); }
  else if (d.cn || d.cx) { const f = d.cn || d.cx, r = t.closest("tr"), n = r.querySelector("[data-cn]").value, x = r.querySelector("[data-cx]").value; run(async () => { setState(await api("candy", { [f]: n === "" && x === "" ? null : { n: Math.max(0, Math.round(+n || 0)), xl: Math.max(0, Math.round(+x || 0)) } })); nav(); }); }
  else if (d.en) run(async () => { setState(await api("energy", { [d.en]: t.value === "" ? null : Math.max(0, Math.round(+t.value || 0)) })); });
  else if (t.id === "candymega") { ui.candymega = t.checked; render(true); }
  else if (t.id === "findsall") { ui.findsAll = t.checked; render(true); }
  else if (t.id === "evmine") { ui.evmine = t.checked; render(true); }
  else if (d.cmp) { const v = active().find(v => monText(v) === t.value); if (v || !t.value) { ui.cmp[d.cmp] = v?.id || ""; render(true); } else toast("Pick one from the suggestions"); }
  else if (t.id === "foe") { const id = byName.get(t.value.trim().toLowerCase()); if (id) { ui.foes = [id, ...ui.foes].slice(0, 10); run(teamRun); } else noName(t); }
  else if (d.f) { ui.list[d.f] = t.value; ui.list.n = 120; rows(); }
  else if (d.pick) { setPicks([V.get(d.pick)], t.checked); $("#pickn").textContent = n0(spares().filter(picked).length); $("#leftn").innerHTML = leftNote(); $("#all").checked = spares().every(v => picked(v) || notYet(v)); }
  else if (t.id === "all") { ui.pick = {}; if (!t.checked) setPicks(spares().filter(v => !notYet(v)), false); else setPicks([]); render(true); }
  else if (t.id === "noxl") { ui.noxl = t.checked; render(true); }
  else if (t.id === "weather") { ui.weather = t.value; ui.skytouched = true; bossOut(); }
  else if (t.id === "friend" || t.id === "dbl") { ui.friend = +$("#friend").value; ui.dbl = $("#dbl").checked; localStorage.friend = ui.friend; localStorage.dbl = ui.dbl ? "1" : ""; raidBoss(); $("#" + t.id).focus(); }
  else if (d.lucky) run(async () => { const y = scrollY; await act("lucky", [d.lucky], { value: t.checked ? "yes" : "" }); scrollTo(0, y); document.querySelector(`[data-lucky="${d.lucky}"]`)?.focus({ preventScroll: true }); }).then(() => { t.checked = !!V.get(d.lucky)?.lucky; });
  else if (t.id === "anyboss") { const s = t.value.trim().toLowerCase(), id = byName.get(s.replace(/^shadow /, "")); if (id) { ui.boss = raidOf(id, ui.raid === "shadow" || s.startsWith("shadow ") && !sp(id).m); toBoss.jump = narrow.matches; raidBoss(); } else noName(t); }
  else if (t.id === "rtypesel") { ui.rocket = t.value; render(true); }
  else if (t.id === "file" && t.files[0]) run(() => preview(t.files[0]));
  else if (t.id === "bkfile" && t.files[0]) { const f = t.files[0]; t.value = ""; run(() => backupPreview(f)); }
  else if (d.set) pref(d.set, t.type === "checkbox" ? t.checked : ["copies", "remind"].includes(d.set) ? +t.value : t.value);
  else if (d.acc) { const x = Math.max(0, Math.round(+t.value || 0)); save(() => ({ item: { name: d.acc, value: x } })); }
});
document.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target;
  run(async () => {
    if (f.id === "evo") { const d = new FormData(f); await act("evolve", [f.dataset.id], { value: d.get("to"), cp: +d.get("cp") || 0, fast: d.get("fast"), charged: d.get("charged"), charged2: d.get("charged2") || "" }); modal.close(); drawer.close(); if (+d.get("cp") && V.get(f.dataset.id)?.bad) await badBox(f.dataset.id); return; }
    if (f.id === "pureform") return pureSave(f);
    if (f.id === "tmform") { const d = new FormData(f); await act("tm", [f.dataset.id], { value: f.dataset.move, slot: +(d.get("slot") || f.dataset.slot), count: +d.get("count") || 0 }); modal.close(); return; }
    if (f.id === "findform") return findRun(true);
    if (f.id === "dustform") return dustSave(f);
    if (f.id === "friendform") return friendSave(f);
    if (f.id === "maxform") return maxSave(f);
    if (f.id === "luckyrule") { const x = new FormData(f); return luckyRuleSave(+x.get("n"), +x.get("year")); }
    if (f.id === "luckyform") return luckySave(+new FormData(f).get("n") || 0);
    if (f.id === "xpform") { const d = new FormData(f); return xpSave({ level: +d.get("level"), into: +d.get("into") || 0 }); }
    if (f.id === "townform") return findTown($("#town").value);
    if (f.id === "copyform") { const r = await api("pc/copy", { folder: $("#copydir").value }); S.copy = null; await pcBoxes(); toast("Copied. This now happens by itself"); return copyFound(r); }
    if (f.id === "live") return liveCheck(f);
    if (f.id === "teamform") { const d = new FormData(f); ui.team = [0, 1, 2].map(i => d.get("t" + i)); return teamRun(); }
    if (f.id === "countform") return countSave(f);
    if (f.id === "candyform") { const d = new FormData(f), en = [...d].filter(([k]) => k.startsWith("e:")).map(([k, v]) => [k.slice(2), v === "" ? null : +v]); if (d.get("n") !== "" || d.get("xl") !== "") setState(await api("candy", { [f.dataset.f]: { n: +d.get("n") || 0, xl: +d.get("xl") || 0 } })); if (en.some(([k, v]) => v !== (S.energy?.[k] ?? null))) setState(await api("energy", Object.fromEntries(en))); modal.close(); render(true); return; }
    const m = readForm(f);
    if (e.submitter?.value === "check") {
      const r = await api("check", m), v = r.view;
      $("#answer").innerHTML = `<div class="panel stack">${v.bad ? "" : `<h2 class="plain">${answerOf(v, r.trade)}</h2>`}<div class="who">${pic(v.species, { size: "mid", shiny: v.shiny })}<div><h2>${esc(v.name)} CP ${n0(v.cp)}</h2><p class="muted">${v.stars}★ · ${v.pct}% · level ${v.bad ? "unknown" : v.level}</p></div></div>${v.bad ? '<p class="warn">This CP is not possible with those IVs. Check the numbers again to get an answer.</p>' : say(v) + (r.trade && !/Evolve it first/.test(v.care || "") ? `<p class="small">${esc(r.trade.why)}.</p>` : "") + evoCard(v)}${pureCard(v)}${r.better?.length ? `<div><h3>You already have</h3><div class="chips" style="margin-top:.4rem">${r.better.map(chip).join("")}</div></div>` : ""}<div class="row"><button class="btn ${v.verdict === "transfer" || v.bad ? "" : "main"}" form="mon" value="save">Add to my list</button></div></div>`;
      $("#answer").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const old = V.get(m.id), had = new Set(V.keys()), card = m.id && drawer.open;
    setState(await api("save", m)); if (modal.open) modal.close(); render(true); toast(S.undo, true);
    const id = m.id || [...V.keys()].find(k => !had.has(k));
    if (card) await open(id); // it shows at once what the new numbers change
    if (V.get(id)?.bad && !(old?.bad && ["cp", "a", "d", "s"].every(k => old[k] === m[k]))) await badBox(id); else if (!m.id) nameFocus();
  });
});
for (const k of ["dragover", "drop"]) document.addEventListener(k, e => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); if (k === "drop" && page === "add" && ui.addtab === "shots") run(() => addShots(e.dataTransfer.files)); if (k === "drop" && page === "add" && ui.addtab === "genie") run(() => readGenie(e.dataTransfer.files[0])); });
document.addEventListener("paste", e => { if (page === "add" && ui.addtab === "shots" && e.clipboardData?.files.length) run(() => addShots(e.clipboardData.files)); });
drawer.addEventListener("click", e => { if (e.target === drawer) drawer.close(); });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("label.btn")) e.target.click(); });
document.addEventListener("click", e => { if (e.target.closest("#nav a")) $(".side").classList.remove("open"); });
document.addEventListener("click", e => { if (e.target.closest(".skip")) { e.preventDefault(); main.focus(); main.scrollIntoView(); } });
new MutationObserver(() => { const h = $("h2", modal); if (h) h.id = "modaltitle"; }).observe(modal, { childList: true }); // the name of the dialog for a screen reader
addEventListener("hashchange", () => { walked(); drawer.close(); route(); });
function names() {
  byName = nameFinder(D.species);
  $("#dl-species").innerHTML = Object.values(D.species).map(s => `<option value="${esc(s.n)}">`).join("");
}
// Draws the page again only when nobody is in the middle of something.
const quiet = () => {
  const e = document.activeElement, busy = drawer.open || modal.open || ["add", "settings", "compare", "app"].includes(page) || e?.closest("form") || e?.matches("input:not([type=checkbox]),select,textarea");
  if (busy) quiet.owed = true; else render(true); // catchUp tries again
};
// The phone and a second window change the same list. Catch up with them.
async function catchUp() {
  if (document.hidden || refresh.busy || sending.size) return;
  try { if (await api("rev") !== S.rev && !sending.size) { setState(await api("state")); quiet(); } else if (quiet.owed) quiet(); } catch { /* closed, or no Wi-Fi: the next click says so */ }
}
// Raids and events change every few days, moves and rankings every few weeks. Offline is fine.
async function refresh() {
  if (!refresh.busy && new Date(Date.now() + ui.skew).toDateString() !== new Date(S.now).toDateString()) { setState(await api("state").catch(() => S)); quiet(); } // left open overnight
  if (!S.settings.autoUpdate || refresh.busy) return;
  const age = t => Date.now() - new Date(t || 0), all = age(S.tried || S.built) > (sickSources().some(s => s.big) ? 1 : 7) * 864e5;
  if (!all && age(S.live) < 3 * 36e5) return;
  refresh.busy = true;
  try {
    const s = await api("update" + (all ? "" : "?live=1"), {}).catch(() => null); if (!s) return;
    if (all) { D = await api("dict"); names(); }
    setState(s);
    quiet();
  } finally { refresh.busy = false; }
}
(async () => {
  try {
    await globalThis.appBoot?.();
    const w = await api("where"); remote = w.phone; onApp = w.app && w.build; document.documentElement.classList.toggle("phone", remote);
    if (onApp) { document.documentElement.classList.add("app"); PAGES.app[0] = "Phone and computer"; }
    handArrived();
    [D] = await Promise.all([api("dict"), api("state").then(s => S = s), onApp && appInfo()]);
    history.scrollRestoration = "manual"; if (history.state?.n === undefined) history.replaceState({ n: 0 }, ""); stepOn(history.state.n, history.state.card);
    setState(S); names(); route();
    loadWeather().then(() => { if (W && page === "home") quiet(); }); setInterval(loadWeather, 30 * 6e4);
    setInterval(catchUp, 2e4); addEventListener("focus", catchUp);
    if (onApp) return appRun();
    if (remote) return;
    new EventSource("/api/window");
    refresh(); setInterval(refresh, 30 * 6e4); setTimeout(() => programLook(), 4000); setInterval(() => programLook(), 6.1 * 36e5);
    await newsOnce(); setTimeout(remindRun, 3000); setInterval(remindRun, 6e4);
  } catch (e) { main.innerHTML = empty(esc(e.message)); }
})();
