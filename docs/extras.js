"use strict";
/* Weather, research and eggs, Pokédex, calendar, printing and the second copy. Loaded before app.js. */

/* ---------- weather ---------- */
let W = null;
const SKY = { sunny: "Sunny or clear", rain: "Rainy", "partly cloudy": "Partly cloudy", cloudy: "Cloudy", windy: "Windy", snow: "Snow", fog: "Fog" };
const SKYICON = {
  sunny: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5", cloudy: "M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 11a3.5 3.5 0 0 1-.5 7z",
  "partly cloudy": "M8 19a3.5 3.5 0 0 1-.4-7A5 5 0 0 1 17 13a3 3 0 0 1-.4 6zM9 5l.7 1.6M15 3.500v1.700M20 7l-1.500 1M12.500 7.200a3.500 3.500 0 0 1 5.500 3", rain: "M7 14a4 4 0 0 1-.5-8A6 6 0 0 1 18 7a3.500 3.500 0 0 1-.5 7zM8 17l-1 3M12.500 17l-1 3M17 17l-1 3",
  windy: "M3 9h11a2.500 2.500 0 1 0-2.500-2.500M3 13h15a2.500 2.500 0 1 1-2.500 2.500M3 17h8", snow: "M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9", fog: "M4 8h16M6 12h12M4 16h16"
};
const skyPic = k => `<svg class="sky" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${SKYICON[k]}"/></svg>`;
async function loadWeather() {
  const first = !W; W = await api("weather").catch(() => W);
  if (W && (first || ui.skyset) && !ui.skytouched) { ui.weather = W.hours[0].sky; ui.skyset = true; }
}
const degrees = c => /^en-US|^en$/i.test(navigator.language) ? Math.round(c * 9 / 5 + 32) + "°F" : c + "°C";
const clockHour = t => new Date(t).toLocaleTimeString("en-US", { hour: "numeric" });
function weatherLine() {
  if (!W) return remote && !onApp ? "" : `<div class="line">${skyPic("partly cloudy")}<div class="grow"><b>See which types the weather boosts</b><div class="small muted">Set your town once. Raids then use the weather outside as well.</div></div><a class="btn sm" href="#${onApp ? "app" : "settings"}/town">Set my town</a></div>`;
  const h = W.hours[0], next = W.hours.find(x => x.sky !== h.sky);
  return `<div class="line">${skyPic(h.sky)}<div class="grow"><b>${SKY[h.sky]} now, ${degrees(h.temp)}</b><div class="row small" style="margin:.2rem 0"><span class="muted">Boosts</span>${W.types[h.sky].map(type).join("")}</div>${next ? `<div class="small muted">${SKY[next.sky]} from about ${clockHour(next.time)}: ${W.types[next.sky].join(", ")}</div>` : ""}<div class="small muted">Estimated for ${esc(W.place.split(",")[0])}. The icon in the game decides. ${ext("https://open-meteo.com/", "Weather data by Open-Meteo", "")}</div></div></div>`;
}

/* ---------- what is a species good for, for this trainer ---------- */
const family = s => [s, ...later(s)];
function owned() { return new Set([...S.report.views.map(v => D.species[v.species]?.d), ...(S.dex || [])]); }
function reasons() {
  const have = owned(), wish = new Map(S.report.wishes.filter(w => !w.shadow).map(w => [w.species, w])), cd = new Map(), need = new Map();
  for (const c of S.report.community) for (const s of c.species || []) if (!D.species[s]?.m) cd.set(sp(s).y, c);
  for (const p of S.report.plan) if (!p.wait && p.candy && p.can !== "yes" && need.size < 12 && !need.has(sp(p.role.form).y)) need.set(sp(p.role.form).y, p);
  return (s, stays) => { // a costume that stays as it is cannot evolve
    const l = [], f = stays ? [s] : family(s), w = f.map(x => wish.get(x)).find(Boolean), c = cd.get(sp(s).y), p = need.get(sp(s).y), miss = f.filter(x => !have.has(sp(x).d) && !D.species[x].m);
    if (miss.includes(s)) l.push(["New for your Pokédex", "good"]);
    if (w) l.push([`Wish list: strong ${w.uses[0].type} attacker`, "good"]);
    if (c) l.push([`Community Day ${when(c.start)}`, ""]);
    if (p) l.push([`Candy for your ${nm(V.get(p.id))}`, ""]);
    if (miss.length && !miss.includes(s)) l.push([`Evolves into ${sp(miss[0]).n.replace(/ \(.+/, "")}, still missing`, "", true]); // nice to know, no reason by itself
    return l;
  };
}
const why = l => l.map(([t, c]) => `<span class="tag ${c}">${esc(t)}</span>`).join(" ");

/* ---------- what events bring ---------- */
const isOver = t => t.end && new Date(t.end) <= now();
const tasksNow = () => (S.tasks || []).filter(t => !isOver(t));
const taskEvent = t => t.group ? `<span class="tag">${esc(t.group)}${t.end ? `, until ${when(t.end)}` : ""}</span>` : "";
const megaBase = form => form.replace(/_(mega|primal)(_\w)?$/, "");
// Where the Mega Energy for a Mega can come from right now.
function energyTasks(form) {
  const by = new Map();
  for (const t of tasksNow()) for (const i of t.items || []) if (i.species === megaBase(form)) by.set(i.n, [...(by.get(i.n) || []), t]);
  return [...by].sort((a, b) => b[0] - a[0]).map(([n, l]) => `<p class="small"><b>${n0(n)} from Field Research:</b> ${l.map(t => esc(t.text) + (t.end ? ` (until ${when(t.end)})` : "")).join(", or ")}</p>`).join("");
}
// At most three lines on what an event has for him. Nothing when its page could not be read.
function spotLines(e, r = reasons()) {
  const have = owned(), fresh = [], use = [], raids = [], seen = new Set(), named = new Set();
  const at = l => { const m = new Map(); for (const [w, t] of l) m.set(w, [...(m.get(w) || []), t]); return [...m].map(([w, x]) => `${x.join(", ")} (${w})`).join(", "); };
  for (const s of e.spots || []) for (const x of s.mons) {
    const k = D.species[x.species]; if (!k || k.m) continue;
    if (!have.has(k.d)) { if (!seen.has(k.d)) fresh.push([esc(s.where), esc(k.n)]); seen.add(k.d); continue; }
    const w = r(x.species, x.stays).find(([t, , minor]) => !minor && /^(Wish|Candy)/.test(t));
    if (w && use.length < 4 && !named.has(x.species)) { named.add(x.species); use.push(`${esc(k.n)} ${esc(s.where)} (${esc(w[0][0].toLowerCase() + w[0].slice(1))})`); }
  }
  for (const s of e.spots || []) if (/[35]-star|Mega/.test(s.where)) raids.push(`${esc(s.where[0].toUpperCase() + s.where.slice(1))}: ${s.mons.map(x => esc(x.name || sp(x.species).n)).join(", ")}`);
  return [fresh.length ? `<b class="good">New for your Pokédex:</b> ${at(fresh)}` : "", use.length ? `<b>Useful:</b> ${use.join(", ")}` : "", raids.join(". ")].filter(Boolean);
}
const xpSentence = e => (e.kind === "community-day" ? "" : e.note || "").match(/[^.]*\d[\d,]* XP\b[^.]*\./)?.[0].trim() || "";

/* ---------- research and eggs ---------- */
function finds() {
  const megas = new Map(S.report.megas.map(m => [megaBase(m.form), m.form])), item = i => i.species ? megas.has(i.species) ? [["For " + sp(megas.get(i.species)).n, "good"]] : [["You have none that can use it", "", true]] : [["Works for any Pokémon", ""]];
  const r = reasons(), tab = ui.finds || "tasks", tasks = tasksNow().map(t => ({ t, rs: [...t.rewards.map(x => [x, r(x.species, x.stays)]), ...(t.items || []).map(x => [x, item(x)])] })), eggs = new Map();
  const rank = l => Math.min(9, l.reduce((n, [, c, minor]) => n + (minor ? .1 : c ? 2 : 1), 0));
  tasks.forEach(x => x.score = Math.max(...x.rs.map(([, l]) => rank(l)))); tasks.sort((a, b) => b.score - a.score);
  for (const e of S.eggs || []) { const k = e.km + (e.sync ? " Adventure Sync" : e.gift ? " from gifts" : ""); eggs.set(k, [...(eggs.get(k) || []), [e, r(e.species, e.stays)]]); }
  const cp = x => x.min ? `CP ${n0(x.min)}${x.max > x.min ? " to " + n0(x.max) : ""}` : "";
  const one = ([x, l], egg) => x.n ? `<div class="line">${x.species ? pic(megas.get(x.species) || x.species) : BALL}<div class="grow"><b>${esc(`${n0(x.n)} ${x.name}`)}</b>${x.species ? `<div class="small muted">for ${esc(sp(x.species).n)}</div>` : ""}<div class="chips" style="margin-top:.25rem">${why(l)}</div></div></div>` : `<div class="line">${pic(x.species)}<div class="grow"><b>${esc(x.name || sp(x.species).n)}</b><div class="small muted">${[egg ? "" : cp(x), egg && x.rarity >= 4 ? "rare" : "", x.regional ? "only in some regions" : "", x.shiny ? "can be shiny" : ""].filter(Boolean).join(" · ")}</div>${l.length ? `<div class="chips" style="margin-top:.25rem">${why(l)}</div>` : ""}</div></div>`;
  const only = ui.findsAll ? x => true : x => x.some(([, , minor]) => !minor);
  const T = tasks.filter(x => only(x.rs.flatMap(y => y[1]))), E = [...eggs].map(([k, l]) => [k, l.filter(x => only(x[1])).sort((a, b) => rank(b[1]) - rank(a[1])), l.length]).filter(x => x[1].length);
  main.innerHTML = head("Research & eggs", "What field research and eggs give right now, and which of it helps you.", `<label class="c"><input type="checkbox" id="findsall" ${ui.findsAll ? "checked" : ""}> Show everything</label>`) + tabs("finds", [["tasks", "Research tasks"], ["eggs", "Eggs"]], tab) +
    (tab === "tasks" ? `<p class="muted" style="margin-bottom:1rem">The highest CP shown means a perfect 15/15/15. Spin stops to find tasks, and delete the ones that do not help.</p><div class="grid wide">${T.map(x => `<div class="panel"><h3>${esc(x.t.text)}</h3>${taskEvent(x.t)}${x.rs.map(y => one(y)).join("")}</div>`).join("") || empty(S.tasks?.length ? "None of the current tasks give something you need." : `No task list yet. ${dataHow()}.`)}</div>`
      : `<div class="grid wide">${E.map(([k, l, n]) => `<div class="panel"><div class="row between"><h2>${esc(k)}</h2><span class="small muted">${l.length} of ${n}</span></div>${l.map(x => one(x, true)).join("")}</div>`).join("") || empty(S.eggs?.length ? "No current egg holds something you need." : `No egg list yet. ${dataHow()}.`)}</div>`) + `<p class="small muted" style="margin-top:1rem">${liveText()}</p>`;
}
function liveText() {
  const t = S.live || S.built, h = Math.round((Date.now() - new Date(t)) / 36e5);
  return `Raids, events, research and eggs were last checked ${h < 1 ? "less than an hour ago" : h < 48 ? plural(h, "hour") + " ago" : "on " + when(t)}.`;
}

/* ---------- new versions of the program ---------- */
let prog; // { build, ready, error, why, temp, can }
async function programLook(force) {
  if (remote) return;
  prog = await api("program", { do: "look", force: !!force }).catch(() => prog || api("program").catch(() => null));
  drawProgram(); const n = $("#prognote"); if (n) n.innerHTML = programNote();
}
const programNote = () => prog?.ready && !remote ? `<div class="say build row between" style="margin:1rem 0"><div><b>A new version of PoGo Manager is ready</b><p>It starts by itself the next time you open the program. Your list stays as it is.</p></div><button class="btn" data-act="programrestart">Start it now</button></div>`
  : prog?.temp && !remote ? '<div class="say wait" style="margin:1rem 0"><b>PoGo Manager was not taken out of its zip file</b><p>It runs from a folder for temporary files, which Windows clears now and then. Close it, open the zip file you downloaded, drag <b>PoGo Manager</b> to the desktop and open it there. Your list is kept somewhere else and stays as it is.</p></div>' : "";
const programPanel = () => remote ? "" : `<div class="panel stack"><h2>The program itself</h2><div id="progbox" class="stack">${programText()}</div></div>`;
function programText() {
  if (!prog) return '<p class="muted">Checking…</p>';
  return `<p class="muted">This is version ${prog.build}. ${prog.ready ? `Version ${prog.ready} is ready and starts the next time you open the program.` : prog.can ? "New versions come in by themselves. Each one is tried on a copy of your list before it is used, and nothing about you or your list is sent." : "This copy cannot replace itself."}</p>${!prog.error || prog.ready ? "" : prog.why ? `<p class="warn">${esc(prog.why)}.</p>` : '<p class="small muted">The last look for a new version did not work. It is tried again by itself.</p>'}${prog.can ? `<div class="row">${prog.ready ? '<button class="btn main" data-act="programrestart">Start it now</button>' : '<button class="btn" data-act="programlook">Look for a new version</button>'}</div><label class="c"><input type="checkbox" data-set="holdProgram" ${S.settings.holdProgram ? "checked" : ""}> Do not fetch new versions</label>` : ""}`;
}
function drawProgram() { const b = $("#progbox"); if (b) b.innerHTML = programText(); }
async function programRestart(b) {
  b.disabled = true; b.textContent = "Starting…";
  const was = prog.build; await api("program", { do: "restart" });
  for (let i = 0; i < 80; i++) { // the new version answers at the same address
    await new Promise(r => setTimeout(r, 500));
    const p = await fetch("/api/program").then(r => r.json()).catch(() => null);
    if (p && p.build !== was) return location.reload();
  }
  toast("Close this window and open PoGo Manager again");
}
// With nothing on the list yet, the first page only asks where to start.
const welcome = () => `<div class="hero"><h1>Welcome to PoGo Manager</h1><p>It says which of your Pokémon to keep, build, evolve and transfer.</p></div><section><h2>Start with your list</h2><div class="grid"><div class="panel stack"><h3>From an Excel sheet</h3><p class="muted small">The columns are found by their names: Pokémon, CP and the three IVs are enough.</p><a class="btn main" href="#settings">Import a sheet</a></div><div class="panel stack"><h3>From another computer</h3><p class="muted small">Use a backup file that was saved there.</p><a class="btn" href="#settings/backup">Open a backup file</a></div><div class="panel stack"><h3>One by one</h3><p class="muted small">Type them in, or read them from screenshots of the appraisal.</p><a class="btn" href="#add">Add Pokémon</a></div></div></section>`;

/* ---------- where the data comes from ---------- */
const SOURCES = [["Pokémon, moves and prices", ["gm"], 1], ["Battle League moves", ["pvpoke"], 1], ["Battle League rankings", ["r500", "r1500", "r2500", "r10000"], 1], ["Raids", ["raids"]], ["Team Rocket teams", ["rocket"]], ["Events", ["events"]], ["Field research", ["research"]], ["Eggs", ["eggs"]], ["List of shinies", ["shiny"], 1], ["List of pictures", ["art"], 1]];
// One line for each kind of data: when it last came in, and whether something is wrong with it.
const sourceList = () => SOURCES.map(([name, keys, big]) => {
  const h = keys.map(k => S.health?.[k]).filter(Boolean), bad = h.find(x => x.bad), good = h.map(x => x.good || S.built).sort()[0] || S.built;
  return { name, big, bad: bad?.bad || "", good, via: h.find(x => x.via)?.via || "", unread: h.flatMap(x => x.unread || []) };
});
const sickSources = () => sourceList().filter(s => s.bad);
const daysOld = t => Math.floor((now() - new Date(t)) / 864e5);
function healthBox() {
  const l = sourceList(), n = l.filter(s => s.bad).length, lost = l.reduce((a, s) => a + s.unread.length, 0);
  return `<details ${n ? "open" : ""}><summary>${n ? `${plural(n, "source")} did not answer last time` : "All sources are working"}${lost ? `. ${plural(lost, "entry", "entries")} could not be read` : ""}</summary><div style="margin-top:.5rem">${l.map(s => `<div class="line"><b class="${s.bad ? "warn" : "good"}" style="width:1.4rem">${s.bad ? "!" : "✓"}</b><div class="grow"><b>${s.name}</b><div class="small muted">${s.bad ? `Still using what came in on ${when(s.good)}. It is tried again by itself.` : `Came in on ${when(s.good)}${s.via ? `, from a stand-in: ${esc(s.via)}` : ""}.`}${s.unread.length ? ` ${plural(s.unread.length, "entry", "entries")} could not be read: ${esc(s.unread.slice(0, 5).join(", "))}${s.unread.length > 5 ? " and more" : ""}.` : ""}</div></div></div>`).join("")}</div><p class="small muted" style="margin-top:.5rem">Each source is on its own: when one stops, the others go on, and most have a second and third place to come from.</p></details>`;
}
// Only worth a word on the first page when it goes on for weeks.
function oldDataNote() {
  const l = sourceList().filter(s => daysOld(s.good) >= (s.big ? 45 : 14)); if (!l.length || remote) return "";
  const off = !S.settings.autoUpdate;
  const since = new Date(l.map(s => s.good).sort()[0]).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  return `<div class="say wait" style="margin:1rem 0"><b>${l.length > 5 ? "The game data is" : "Some game data is"} getting old</b><p>${l.length > 5 ? "Nothing new" : `${esc(l.map(s => s.name).join(", "))}: nothing new`} since ${since}, so raids, events and advice may be out of date. ${off ? "Updating by itself is turned off." : "Is the computer on the internet?"} <a href="#settings">Look at the sources</a></p></div>`;
}

/* ---------- pokédex ---------- */
const REGIONS = [["Kanto", 1, 151], ["Johto", 152, 251], ["Hoenn", 252, 386], ["Sinnoh", 387, 493], ["Unova", 494, 649], ["Kalos", 650, 721], ["Alola", 722, 809], ["Galar and Hisui", 810, 905], ["Paldea", 906, 1025], ["Newer", 1026, 9999]];
const regions = () => REGIONS.filter(r => r[1] < 1026 || Object.values(D.species).some(s => s.d >= r[1] && s.r));
let dexCache;
function dexBase() { // the plain form of every number that is in the game
  if (dexCache?.d === D) return dexCache.m;
  const m = new Map();
  for (const [k, s] of Object.entries(D.species)) if (!s.m && s.r) { const o = m.get(s.d); if (!o || k.length < o.length) m.set(s.d, k); }
  dexCache = { d: D, m }; return m;
}
function howTo() {
  const w = new Map(), add = (s, t) => { if (!D.species[s] || D.species[s].m) return; const d = sp(s).d; const l = w.get(d) || []; if (l.length < 3 && !l.includes(t)) w.set(d, [...l, t]); };
  // Evolving one that is on the list. Which one is the same answer as on its card.
  const best = new Map();
  for (const v of active()) for (const d of v.evo?.dex || []) best.set(d, { v, to: v.evo.to, hold: v.evo.answer === "wait", candy: v.evo.pay?.candy || 0 });
  for (const b of S.bosses) add(b.species, "In raids now");
  const evs = (S.calendar || []).filter(e => e.spots && new Date(e.end) > now()).sort((a, b) => a.start.localeCompare(b.start));
  for (const e of evs) for (const s of e.spots) if (new Date(e.start) > now() || !/raids/i.test(s.where)) for (const x of s.mons) add(x.species, `${e.name}${new Date(e.start) > now() ? ` from ${when(e.start)}` : ""}, ${s.where}`);
  for (const t of tasksNow()) for (const x of t.rewards) add(x.species, "Research: " + t.text);
  for (const e of S.eggs || []) add(e.species, `${e.km} eggs${e.regional ? ", only in some regions" : ""}`);
  for (const e of S.calendar || []) if (new Date(e.end) > now()) for (const s of e.species || []) add(s, `${EV[e.kind] || "Event"} ${when(e.start)}`);
  return { w, best };
}
function dexPage() {
  if (COLLECT[ui.dextab]) return collectPage(ui.dextab);
  const base = dexBase(), have = owned(), listed = new Set(S.report.views.map(v => D.species[v.species]?.d)), { w, best } = howTo(), i = +(ui.dexreg ?? -1), all = [...base.keys()];
  const inR = d => i < 0 || d >= REGIONS[i][1] && d <= REGIONS[i][2], ticks = new Set(S.dex || []);
  const list = all.filter(inR).sort((a, b) => a - b), miss = list.filter(d => !have.has(d)), easy = d => best.get(d) && !best.get(d).hold ? 0 : w.has(d) ? 1 : best.get(d) ? 2 : 3;
  const show = ui.dexshow || "easy", L = show === "have" ? list.filter(d => have.has(d)) : show === "all" ? miss : miss.filter(d => easy(d) < 2);
  if (show !== "have") L.sort((a, b) => easy(a) - easy(b) || a - b);
  const line = d => {
    const k = base.get(d), b = best.get(d), g = have.has(d);
    return `<div class="line">${pic(k)}<div class="grow"><b>${esc(sp(k).n.replace(/ \(.+/, ""))}</b> <span class="muted small">#${d}</span>${g ? ticks.has(d) && !listed.has(d) ? '<div class="small muted">Ticked by you</div>' : "" : `${b ? `<div class="small">${b.hold ? "Comes later from" : "Evolve"} <button class="link" data-open="${b.v.id}">${esc(nm(b.v))} CP ${n0(b.v.cp)}</button>${b.hold ? b.v.evo.until ? `, on ${when(b.v.evo.until)}` : ", which is waiting" : `${sp(b.to).d === d ? "" : ` on into ${esc(sp(b.to).n)}`}${b.candy ? `, ${n0(b.candy)} candy` : ""}`}</div>` : ""}${(w.get(d) || []).map(t => `<div class="small muted">${esc(t)}</div>`).join("")}`}</div>${!g ? `<button class="btn sm" data-dex="${d}">I have it</button>` : ticks.has(d) && !listed.has(d) ? `<button class="btn sm" data-dex="${d}" data-off="1">Undo</button>` : ""}</div>`;
  };
  const n = all.filter(d => have.has(d)).length;
  main.innerHTML = head("Pokédex", `${n0(n)} of ${n0(all.length)} found. Counted from your list, plus the ones you tick because you had them before.`) + dexTabs() +
    `<div class="panel strength">${[["All", 1, 9999], ...regions()].map(([t, a, b], j) => { const x = all.filter(d => d >= a && d <= b), h = x.filter(d => have.has(d)).length; return `<button class="line" data-dexreg="${j - 1}" ${j - 1 === i ? 'aria-current="true"' : ""}><span style="width:9rem;text-align:left">${t}</span><span class="grow">${meter(x.length ? h / x.length * 100 : 0, "var(--build)")}</span><span class="small num" style="width:6.5rem">${h} / ${x.length}</span></button>`; }).join("")}</div>
  <section><div class="row between" style="margin-bottom:.8rem"><h2>${i < 0 ? "All regions" : REGIONS[i][0]}</h2></div>${tabs("dexshow", [["easy", `Can get now (${miss.filter(d => easy(d) < 2).length})`], ["all", `All missing (${miss.length})`], ["have", `Found (${list.length - miss.length})`]], show)}
  ${L.length ? `<div class="grid wide dexgrid">${L.slice(0, ui.dexn || 90).map(line).join("")}</div>${L.length > (ui.dexn || 90) ? '<div class="row" style="justify-content:center;margin-top:1rem"><button class="btn" data-act="moredex">Show more</button></div>' : ""}` : empty(show === "have" ? "None found here yet." : show === "easy" ? "Nothing missing here can be had right now." : "Complete. Nothing is missing here!")}
  ${show !== "have" && miss.length > 1 && i >= 0 ? `<p class="small muted" style="margin-top:1rem">Already have all of ${REGIONS[i][0]} in the game? <button class="link" data-dex="${miss.join(",")}">Tick all ${miss.length}</button></p>` : ""}</section>`;
}

/* ---------- calendar ---------- */
const calLink = (q, text, cls = "btn") => `<a class="${cls}" href="/api/calendar.ics?${q}${remote ? "&view=1" : ""}" ${remote ? "" : 'download="Pokemon GO events.ics"'}>${text}</a>`;
function calendarBox() {
  return `<section><h2>Put them in a calendar</h2><div class="panel stack"><p class="muted">Makes a file with Community Days, raid days, and raid and spotlight hours for Pokémon you have. Each comes with a reminder, and Community Days list what to evolve.${remote ? "" : " Open it in Outlook, or email it to the phone and tap it there."}</p><div class="row">${calLink("", "My events", "btn main")}${calLink("all=1", "All events")}</div><p class="small muted">Dates added this way do not change by themselves. After new announcements, make the file again.</p></div></section>`;
}
function linkBox() {
  return `<section><h2>Official pages and guides</h2><div class="panel row">${[["https://store.pokemongo.com/offer-redemption", "Redeem a promo code"], ["https://pokemongo.com/news", "Pokémon GO news"], ["https://leekduck.com/events/", "Event details"], ["https://pvpoke.com/", "PvPoke battle rankings"]].map(([u, t]) => ext(u, t)).join("")}</div></section>`;
}
const ext = (u, t, cls = "btn") => `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;

/* ---------- print ---------- */
function printBox() { let el = $("#print"); if (!el) { el = document.createElement("div"); el.id = "print"; document.body.append(el); } return el; }
async function printCd(i) {
  const c = S.report.community[i]; if (!c) return;
  const ids = c.picks.map(p => p.id), find = ids.length ? await api("search", { ids }) : [];
  const el = printBox();
  el.innerHTML = `<h1>${esc(c.name)}</h1><p class="big">${new Date(c.start).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}, ${hour(c.start)}${c.learn?.length ? `. Evolve before ${hour(c.end)}` : ""}</p>
  ${(c.learn || []).map(l => `<p><b>${esc(sp(l.species).n)}</b> learns <b>${esc(l.move)}</b>${l.info ? `. ${esc(l.info)}` : ""}</p>`).join("")}
  ${c.bonuses?.length ? `<ul>${c.bonuses.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
  <h2>Evolve these</h2>${c.picks.length ? `<table><thead><tr><th></th><th></th><th>Pokémon</th><th>CP</th><th>IVs</th><th>Into</th><th>For</th><th>Candy</th></tr></thead><tbody>${c.picks.map(p => { const v = V.get(p.id); return `<tr><td><span class="box"></span></td><td>${pic(v.species, v)}</td><td><b>${esc(nm(v))}</b></td><td>${v.cp}</td><td>${v.a}/${v.d}/${v.s}</td><td>${esc(sp(p.form).n)}</td><td>${esc(p.use)}</td><td>${p.candy}</td></tr>`; }).join("")}</tbody></table><p>Candy needed: <b>${c.picks.reduce((n, p) => n + p.candy, 0)}</b></p>` : "<p>Catch some on the day and evolve the best ones.</p>"}
  ${find.length ? `<p>Search text: ${find.map(x => `<code>${esc(x.text)}</code>`).join(" ")}</p>` : ""}
  ${c.note ? `<p><b>Easier on the day.</b> ${esc(c.note)}</p>` : ""}
  <h2>Good catches today</h2><table class="blank"><thead><tr><th>Pokémon</th><th>CP</th><th>Attack</th><th>Defense</th><th>HP</th><th>Evolve?</th></tr></thead><tbody>${"<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>".repeat(7)}</tbody></table>`;
  await printNow(el);
}
// The pocket guide: one page for a phone or on paper, for when the computer is far away.
function pocketBox() {
  modal.innerHTML = `<h2>Pocket guide</h2><p style="margin:.5rem 0">Your raid teams, Team Rocket teams, best attackers of each type, coming events and your best IVs, on one page. It works anywhere, also without internet.</p>
  ${remote ? `<div class="row"><a class="btn main" href="/api/pocket" download>Save it on this phone</a><a class="btn" href="/api/pocket?view=1" target="_blank">Just look</a></div><p class="small muted" style="margin-top:.8rem">You find it in your downloads. Open it there when you are out.</p>`
    : `<div class="row"><button class="btn main" data-act="pocketprint">Print, or save as PDF</button><a class="btn" href="/api/pocket" download>Save as a web page</a></div><h3 style="margin-top:1.1rem">Getting it on a phone</h3><ul class="rules" style="margin-top:.4rem"><li>On an iPhone, the <button class="link" data-goto="app">phone app</button> has all of this and your whole list.</li><li>At home: open this program on the phone with <button class="link" data-goto="settings">Phone view</button>, then <b>Raids > Pocket guide > Save it on this phone</b>.</li><li>Or choose <b>Print</b>, pick <b>Save as PDF</b> as the printer, and email the file to yourself.</li></ul><p class="small muted" style="margin-top:.8rem">It shows your list as it is now. Make a new one when the raid bosses change or after you build something.</p>`}
  <div class="row" style="margin-top:1rem"><button class="btn" data-act="closemodal">Close</button></div>`;
  modal.showModal();
}
const pocketBtn = '<button class="btn" data-act="pocket">Pocket guide</button>';
async function pocketPrint() {
  const r = await fetch("/api/pocket?view=1"); if (!r.ok) throw new Error("The guide could not be made. Try again.");
  const d = new DOMParser().parseFromString(await r.text(), "text/html"), el = printBox();
  // On paper: one table row for each team, and no search texts, because nobody types those from paper.
  const team = x => {
    const s = x.querySelector("summary"), ty = l => [...l].map(t => t.textContent).join(", "), weak = x.querySelector("p .t")?.parentElement, note = [...x.querySelectorAll("p:not(.s)")].filter(p => p !== weak && !/^The lowest/.test(p.textContent)).map(p => p.textContent.replace(/ The lowest .*/, ""));
    return `<tr><td><b>${esc(s.querySelector("b").textContent)}</b>${weak ? `<br>Weak to ${esc(ty(weak.querySelectorAll(".t")))}` : ""}${note.map(n => `<br><small>${esc(n)}</small>`).join("")}</td><td>${[...x.querySelectorAll("li")].map((l, i) => { const [mv, foe] = [...l.querySelectorAll("small")].map(m => m.textContent), n = l.querySelector("b").textContent, cp = l.textContent.match(/CP [\d,]+/)[0]; return `<div>${i + 1}. <b>${esc(n)}</b> ${cp} <small>${esc(mv || "")}${foe ? `, ${esc(foe)}` : ""}</small></div>`; }).join("") || "None ready"}</td></tr>`;
  };
  const part = id => { const x = d.getElementById(id), l = x ? [...x.querySelectorAll("details")] : []; return l.length ? `<h2>${esc(x.querySelector("h2").textContent)}</h2><table class="pk"><tbody>${l.map(team).join("")}</tbody></table>` : ""; };
  el.innerHTML = `<h1>PoGo pocket guide</h1><p>${esc(d.querySelector("header p").textContent)}</p>${["raids", "rocket", "types", "pvp"].map(part).join("")}<h2>The next three weeks</h2>${[...d.querySelectorAll("#days .d")].map(x => `<p><b>${esc(x.querySelector("b").textContent)}</b>, ${esc(x.querySelector("small").textContent)}${[...x.querySelectorAll("li")].map(l => `. ${esc(l.textContent)}`).join("")}</p>`).join("")}`;
  modal.close(); await printNow(el);
}
async function printNow(el) {
  await Promise.all([...el.querySelectorAll("img")].map(m => { m.loading = "eager"; return m.complete ? 0 : new Promise(ok => { m.onload = m.onerror = ok; setTimeout(ok, 4000); }); }));
  window.print();
}

/* ---------- this computer: town and second copy ---------- */
// Home says so when there is no second copy, or when it stopped working some days ago.
function copyNote() {
  const c = S.copy; if (!c || remote) return "";
  const box = (h, t, b) => `<div class="say wait stack" style="margin:1rem 0"><div><b>${h}</b><p>${t}</p></div><div class="row">${b}</div></div>`, look = '<a class="btn" href="#settings/copy">Choose a folder</a>';
  if (c.at || c.error) return box("The second copy of your list is out of date", `${c.at ? `The last good one is from ${when(c.at)}.` : "It has not worked yet."} ${c.error ? `The last try did not work: ${esc(c.error)}.` : ""}`, '<a class="btn" href="#settings/copy">Look at it</a>');
  const name = c.to && esc(c.to.split(/[\\/]/).filter(Boolean).pop()), use = c.to ? `<button class="btn main" data-copyto="${esc(c.to)}">Keep a copy in ${name}</button>` : "";
  return c.lost ? box("Choose the folder for the second copy again", "The file that says where it goes was damaged, so no second copy is made right now. Your list itself is fine.", `${use}${look}<button class="btn" data-act="copylater">No second copy</button>`)
    : box("Your list is only on this computer", `If something happens to the computer, the list is gone too. A second copy ${c.to ? `in ${name}` : "on a USB stick or in OneDrive"} keeps it safe, and is made by itself after every change.`, `${use || look}<button class="btn" data-act="copylater">Not now</button>`);
}
// The chosen folder already had a list in it, for example from the old computer.
function copyFound(r) {
  if (!r?.found) return;
  modal.innerHTML = `<h2>There was already a list in that folder</h2><p style="margin:.8rem 0">It may be from your old computer. Nothing was lost: it is still there, in the folder <b>PoGo Manager backup</b>, under the name <b>${esc(r.found)}</b>.</p><p style="margin-bottom:1rem">To use that list, choose <b>Open a backup file</b> below and pick it. You see what is in it before anything is replaced.</p><button class="btn main" data-act="closemodal">OK</button>`;
  modal.showModal();
}
async function pcBoxes() {
  const p = await api("pc"), t = $("#townbox"), c = $("#copybox"); if (!t || !c) return;
  t.innerHTML = p.place ? `<p>Using <b>${esc(p.place.name)}</b></p><div class="row"><button class="btn" data-act="notown">Remove</button></div>` : "";
  t.insertAdjacentHTML("beforeend", `<form id="townform" class="row" style="flex-wrap:nowrap"><input type="text" id="town" placeholder="Town or ZIP code" aria-label="Town or ZIP code" autocomplete="off" style="flex:1;min-width:0"><button class="btn">Find</button></form><div id="townlist" class="stack"></div>`);
  c.innerHTML = p.copyTo ? `<p>Copying to <span class="code" style="padding:.1rem .4rem">${esc(p.copyTo)}</span></p>${p.copyErr ? `<p class="warn">The last copy did not work: ${esc(p.copyErr)}</p>` : p.copied ? `<p class="small good">✓ Last copy ${new Date(p.copied).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</p>` : ""}<div class="row"><button class="btn" data-copyto="${esc(p.copyTo)}">Copy now</button><button class="btn" data-copyto="">Stop copying</button></div>`
    : `${p.suggest.length ? `<div class="row">${p.suggest.map(x => `<button class="btn" data-copyto="${esc(x)}">Use ${esc(x.split(/[\\/]/).filter(Boolean).pop())}</button>`).join("")}</div>` : ""}<form id="copyform" class="row" style="flex-wrap:nowrap"><input type="text" id="copydir" placeholder="Other folder, such as E:\\" aria-label="Folder for the copy" autocomplete="off" style="flex:1;min-width:0"><button class="btn">Use it</button></form>`;
}
const pcPanels = () => `<div class="panel stack" id="town-panel"><h2>Weather near you</h2><p class="muted">Shows which types are boosted and sets the weather for raids. Only the town's position, to within a few miles, is sent to the free service Open-Meteo.</p><div id="townbox" class="stack"></div></div>
  <div class="panel stack" id="copy-panel"><h2>Second copy</h2><p class="muted">Keeps a spare copy of the list in OneDrive or on a USB stick after every change, in case something happens to this computer.</p><div id="copybox" class="stack"></div></div>`;
async function findTown(q) {
  const l = await api("pc/find?q=" + encodeURIComponent(q)); ui.towns = l;
  $("#townlist").innerHTML = l.length ? l.map((p, i) => `<button class="btn" data-town="${i}">${esc(p.name)}</button>`).join("") : '<p class="muted">Not found. Try the nearest larger town.</p>';
}
async function setTown(p) {
  try { W = await api("pc/place", p || { name: "" }); } catch (e) { await pcBoxes(); throw e; } // the town is kept, the weather follows later
  ui.skytouched = false; ui.weather = W ? W.hours[0].sky : ""; ui.skyset = !!W; await pcBoxes(); toast(W ? `Weather set for ${W.place.split(",")[0]}` : "Weather is off"); }

/* ---------- moves from a second screenshot ---------- */
const letters = t => t.toLowerCase().replace(/[^a-z]/g, "");
function apart(a, b) { // letters wrong, missing or extra
  let r = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = n; }
  return r[b.length];
}
const canKnow = s => { const x = D.species[s]; return x ? [...new Set([...x.f, ...x.c, ...(x.e || []), "FRUSTRATION", "RETURN"])].filter(m => D.moves[m]) : []; };
// Only the moves this species can learn are considered, so a misread letter does no harm.
function movesIn(lines, species) {
  const known = canKnow(species).map(id => ({ id, k: letters(D.moves[id].n), f: !!D.moves[id].f })), found = [];
  for (const t of lines) {
    if (t === t.toUpperCase()) continue; // headings and types are in capitals: PSYCHIC is a type there, Psychic a move
    const w = t.replace(/[^A-Za-z' -]/g, " ").split(/[\s-]+/).filter(Boolean); let best = null;
    if (w.length > 6) continue; // a sentence
    for (let i = 0; i < w.length; i++) for (let j = i + 1; j <= Math.min(w.length, i + 4); j++) {
      const k = letters(w.slice(i, j).join(""));
      for (const m of known) { const d = apart(k, m.k); if (d <= (m.k.length > 8 ? 2 : m.k.length > 3 ? 1 : 0) && (!best || d < best.d)) best = { ...m, d }; }
    }
    if (best && !found.some(m => m.id === best.id)) found.push(best);
  }
  return { fast: found.filter(m => m.f).map(m => m.id), charged: found.filter(m => !m.f).map(m => m.id) };
}
const movePage = lines => lines.some(t => /GYMS\s*&|TRAINER\s+BATTLES|NEW\s+ATTACK/.test(t));
const shotMoves = x => [x.fast, x.charged, x.charged2].filter(Boolean);
/* A picture of the moves belongs to the Pokémon pictured just before it. Answers "" when this is not
   such a picture, "ok", or what is wrong. */
function attachMoves(lines) {
  if (!movePage(lines)) return "";
  const t = ui.shots[ui.shots.length - 1];
  if (!t) return "this shows moves, but there is no Pokémon before it that they belong to";
  if (!t.species) return "the name of the Pokémon before it was not read, so its moves were left out";
  if (shotMoves(t).length) return "this shows moves, but the Pokémon before it already has them";
  const m = movesIn(lines, t.species);
  if (!m.fast.length && !m.charged.length) return `no moves found that ${sp(t.species).n} can know`;
  Object.assign(t, { fast: m.fast[0] || "", charged: m.charged[0] || "", charged2: m.charged[1] || "" });
  if (m.charged.includes("FRUSTRATION")) { t.shadow = true; t.lucky = false; }
  if (t.go === "skip" && t.same) t.go = t.same; // already on the list, and now its moves are known
  return "ok";
}

/* ---------- candy and stardust from screenshots ---------- */
const famNames = () => famNames.d === D ? famNames.m : (famNames.d = D, famNames.m = Object.values(D.species).filter(s => s.y && !s.m).map(s => [s.y, letters(s.n.replace(/ \(.+/, ""))]));
function candyFamily(name) {
  const k = letters(name); if (k.length < 3) return "";
  let best = ["", 9]; for (const [f, n] of famNames()) { const d = apart(k, n); if (d < best[1]) best = [f, d]; }
  return best[1] <= (k.length > 6 ? 2 : 1) ? best[0] : "";
}
// Remembers what one picture shows, and answers which family it is about.
function keepStock(s) {
  if (s?.dust !== undefined) ui.dust = s.dust;
  if (!s || s.n === undefined) return "";
  const f = candyFamily(s.name); if (!f) return "";
  (ui.stock ||= {})[f] = { n: s.n, xl: s.xl ?? S.candy?.[f]?.xl ?? 0 };
  return f;
}
const stockCount = () => Object.keys(ui.stock || {}).length + (ui.dust != null ? 1 : 0);
const stockData = () => ({ candy: ui.stock || {}, ...(ui.dust != null ? { dust: ui.dust } : {}) });
function stockPanel() {
  if (!stockCount()) return "";
  const num = (l, a, v) => `<label class="f">${l}<input type="number" inputmode="numeric" min="0" ${a} value="${v}"></label>`;
  return `<div class="panel stack"><h3>Candy and stardust seen</h3><p class="small muted">Check them against the game before saving.</p>${ui.dust != null ? `<div class="row stock"><b>Stardust</b>${num("Now", "data-sdust", ui.dust)}${bigNote(ui.dust)}<span class="small muted">was ${n0(item("stardust") || 0)}</span><button class="btn sm" data-nostock="dust">Leave out</button></div>` : ""}${Object.entries(ui.stock || {}).map(([f, c]) => `<div class="row stock">${pic(famPic(f))}<b>${esc(famName(f))}</b>${num("Candy", `data-sn="${f}"`, c.n)}${num("XL candy", `data-sx="${f}"`, c.xl)}${S.candy?.[f] ? `<span class="small muted">was ${n0(S.candy[f].n)}</span>` : ""}<button class="btn sm" data-nostock="${f}">Leave out</button></div>`).join("")}</div>`;
}
function stockEdit(t) {
  const d = t.dataset, n = Math.max(0, Math.round(+t.value || 0));
  if ("sdust" in d) ui.dust = n; else if (d.sn) ui.stock[d.sn].n = n; else ui.stock[d.sx].xl = n;
}

/* ---------- this week ---------- */
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function monday() { const d = now(); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7)); }
/* Every entry either goes away by itself once it is done, or has a key and can be ticked. */
function todoList() {
  const wk = monday(), l = [], a = active(), add = (group, x) => l.push({ group, ...x }), end = +now() + 7 * 864e5;
  const soon = e => new Date(e.end) > now() && +new Date(e.start) < end;
  for (const c of S.report.community) if (c.species && soon(c)) add("Play", { key: "cd:" + c.name + c.start, pic: pic(c.species[0]), t: c.name, s: `${c.on ? `On now, until ${hour(c.end)}` : `${when(c.start)}, ${evHours({ ...c, kind: "community-day" })}`}. ${c.picks.length ? `Evolve ${plural(c.picks.length, "Pokémon", "Pokémon")} from the plan, with ${n0(c.picks.reduce((n, p) => n + p.candy, 0))} candy ready.` : "Catch some and evolve the best ones."} ${evHelp(c)}`, b: '<a class="btn sm" href="#cd">See the plan</a>' });
  const bosses = new Set(S.bosses.map(b => b.species + (b.shadow ? "*" : "")));
  for (const w of S.report.wishes.filter(w => bosses.has(w.species + (w.shadow ? "*" : ""))).slice(0, 3)) add("Play", { key: `raid:${w.species}${w.shadow ? "*" : ""}:${wk}`, pic: pic(w.species, w), t: `Raid ${w.shadow ? "Shadow " : ""}${sp(w.species).n}`, s: `In raids now. You have none, and it would ${wishRole(w.uses[0])}.`, b: `<button class="btn sm" data-next="${w.species}" data-shadow="${w.shadow ? 1 : ""}">My team</button>` });
  const mine = new Map(S.report.events.map(e => [e.name + e.start, e]));
  for (const e of (S.calendar || []).filter(e => ["raid-hour", "raid-day", "pokemon-spotlight-hour", "max-battles"].includes(e.kind) && soon(e)).slice(0, 4)) add("Play", { key: "ev:" + e.name + e.start, pic: e.species?.length ? pic(e.species[0]) : BALL, t: e.name, s: `${new Date(e.start).toLocaleDateString("en-US", { weekday: "long" })} ${when(e.start)}, ${hour(e.start)} to ${hour(e.end)}. ${[mine.get(e.name + e.start)?.tip, evHelp(e)].filter(Boolean).join(" ")}` });
  for (const f of (S.friends || []).filter(f => f.due && f.level < 5 && daysTo(f.due) <= 7)) { const n = daysTo(f.due); add("Play", { key: "friend:" + f.id + f.due, pic: BALL, t: `${f.name}: ${FLEVEL[f.level + 1]} Friends ${n <= 0 ? "now" : n === 1 ? "tomorrow" : `in ${n} days`}`, s: `Agree on a time, and both turn on a Lucky Egg first.${countOf("Lucky Egg")}`, b: '<a class="btn sm" href="#friends/list">Friends</a>' }); }
  const r = reasons();
  for (const t of tasksNow().map(t => ({ t, x: t.rewards.find(x => r(x.species, x.stays).some(y => /^Wish/.test(y[0]))) })).filter(x => x.x).slice(0, 2)) add("Play", { key: `task:${t.t.text}:${wk}`, pic: pic(t.x.species), t: `Research: ${t.t.text}`, s: `Can give ${sp(t.x.species).n}. ${r(t.x.species).find(y => /^Wish/.test(y[0]))[0]}.` });

  const wt = walkTodo(); if (wt) add("Play", { key: `walk:${S.report.walks[0].id}:${wk}`, ...wt });
  const yes = canDo(S.report.can).filter(p => !p.after), top = yes.slice(0, 3), more = yes.find(p => valueKind(p) !== "moves" && !top.includes(p));
  for (const p of more ? [...top, more] : top) { const v = V.get(p.id), moves = valueKind(p) === "moves", tm = (p.tms || []).filter(t => t.tries); add("Build", { pic: pic(p.role.form, v), t: valueName(p), s: `Your CP ${n0(v.cp)}. ${p.gain}. ${p.dust ? n0(p.dust) + " stardust" : "No stardust"}${p.candy ? `, ${n0(p.candy)} candy` : ""}${p.xl ? `, ${n0(p.xl)} XL` : ""}.`, b: moves ? tm.length === 1 && !tm[0].none ? `<button class="btn sm" data-act="tm" data-id="${v.id}" data-move="${tm[0].move}" data-slot="${tm[0].slot}">I taught it</button>` : `<button class="btn sm" data-open="${v.id}">Show it</button>` : `<button class="btn sm" data-act="did" data-id="${v.id}" data-form="${p.role.form}" data-level="${p.role.level || ""}">I did this</button>` }); }
  const rc = rareWorth()[0]; if (rc) add("Build", { key: `rare:${rc.id}:${wk}`, pic: pic(rc.role.form, V.get(rc.id)), t: `Rare Candy: ${valueName(rc)}`, s: `Takes ${rareAmount(rc.rare)}. ${SPECIAL[rc.special]}. Tick it to keep the Rare Candy for now.`, b: '<a class="btn sm" href="#build/now">Look</a>' });
  for (const [x, slot, n] of [[S.report.fastTM.find(x => x.mine), 0, "Elite Fast TM"], [S.report.chargedTM.find(x => x.mine), 1, "Elite Charged TM"]]) if (x) { const v = V.get(x.id); add("Build", { key: `tm:${slot}:${x.id}:${wk}`, skip: true, pic: pic(v.species, v), t: `Use your ${n} on ${nm(v)} CP ${n0(v.cp)}`, s: `Learn ${mv(x.move)}: ${x.from}% to ${x.to}% for ${x.use}${tmNow(x)}. Tick it to keep the TM for now.`, b: `<button class="btn sm" data-act="tm" data-id="${v.id}" data-move="${x.move}" data-slot="${slot}">Use it</button>` }); }

  const sl = spares(), twice = sl.length && transferDay(), early = twice && new Date(twice.e.start) > now(), pink = S.report.views.filter(v => v.status === "evolved"), fresh = a.filter(v => v.new), bad = a.filter(v => v.bad);
  // Before a day that pays double for transfers there is nothing to do yet: it is shown, but does not count as open.
  if (sl.length) add("Tidy up", { pic: BALL, later: early, t: early ? `Keep your ${plural(sl.length, "spare")} until ${when(twice.e.start)}, ${hour(twice.e.start)}` : `Transfer ${sl.length > 12 ? "a group of " : ""}spares`, s: early ? `Transfers give double candy then, until ${hour(twice.e.end)}. Storage full? Do a group now.` : `${twice ? `Double candy until ${hour(twice.e.end)}. ` : ""}${plural(sl.length, "spare")} left. The search text finds them in the game.`, b: '<button class="btn sm" data-act="todospares">Show the next group</button>' });
  if (pink.length) add("Tidy up", { pic: BALL, t: `Clear ${plural(pink.length, "evolved leftover")}`, s: "They are on your list as what they became.", b: '<a class="btn sm" href="#clean/evolved">Look and clear</a>' });
  if (fresh.length) add("Tidy up", { pic: BALL, t: `Go through ${plural(fresh.length, "new catch", "new catches")}`, s: "See what each one is good for.", b: '<a class="btn sm" href="#list/new">Show them</a>' });

  const fam = askFams(S.report.can).slice(0, 5).map(x => x.f);
  if (fam.length) add("Keep it accurate", { pic: BALL, t: `Enter candy for ${fam.map(famName).join(", ")}`, s: "The plan needs these next. Type them in, or take a screenshot of each one's page.", b: '<a class="btn sm" href="#build/now">Type them</a>' });
  add("Keep it accurate", { key: "dust:" + wk, pic: BALL, t: `Is your stardust still about ${n0(item("stardust") || 0)}?`, s: "Tick it if so. Otherwise change it, and the plan follows.", b: '<button class="btn sm" data-act="dustbox">Change</button>' });
  const x = S.trainer.xp?.at(-1); if (x && daysTo(x.day) <= -7) add("Keep it accurate", { key: "xp:" + wk, pic: BALL, t: "Enter your XP again", s: "It works out when you reach the next trainer level.", b: '<a class="btn sm" href="#me/level">Enter it</a>' });
  if (bad.length) add("Keep it accurate", { pic: BALL, t: `Fix ${plural(bad.length, "row")} with a wrong number`, s: "Their CP does not fit their IVs, so their advice cannot be trusted.", b: `<a class="btn sm" href="${badRows()}">Show them</a>` });
  for (const x of l) x.done = !!(x.key && S.done?.[x.key]);
  return l;
}
const todoOpen = l => l.filter(x => !x.done && !x.later);
const BALL = '<img src="ball.svg" alt="" width="48" height="48">';
function todoLine() {
  const n = todoOpen(todoList()).length;
  return n ? `<div class="line">${BALL}<div class="grow"><b>This week's list has ${plural(n, "thing")} left</b><div class="small muted">What to play, build and tidy up, in one place.</div></div><a class="btn sm main" href="#todo">Open the list</a></div>` : "";
}
function todoPage() {
  const l = todoList(), left = todoOpen(l).length, gone = S.report.views.filter(v => v.status === "gone" && v.goneAt >= monday()).length;
  const row = x => `<div class="line todo ${x.done ? "done" : ""}">${x.key ? `<label class="tick"><input type="checkbox" data-todo="${esc(x.key)}" aria-label="Done: ${esc(x.t)}" ${x.done ? "checked" : ""}></label>` : '<span class="tick"></span>'}${x.pic}<div class="grow"><b>${esc(x.t)}</b><div class="small muted">${esc(x.s)}</div></div>${x.b || ""}</div>`;
  main.innerHTML = head("This week", `${left ? `${plural(left, "thing")} left.` : "All done. Enjoy the game!"}${gone ? ` You have cleared ${plural(gone, "Pokémon", "Pokémon")} since Monday.` : ""} The list renews itself as things change.`, remote ? "" : '<button class="btn" data-act="printtodo">Print the list</button>') + askCard() +
    ["Play", "Build", "Tidy up", "Keep it accurate"].map(g => { const x = l.filter(y => y.group === g).sort((a, b) => (a.done || !!a.later) - (b.done || !!b.later)); return x.length ? `<section><h2>${g}</h2><div class="panel">${x.map(row).join("")}</div></section>` : ""; }).join("");
}
async function printTodo() {
  const l = todoOpen(todoList()), el = printBox();
  el.innerHTML = `<h1>Pokémon GO, week of ${when(monday() + "T00:00")}</h1>${["Play", "Build", "Tidy up", "Keep it accurate"].map(g => { const x = l.filter(y => y.group === g); return x.length ? `<h2>${g}</h2><table><tbody>${x.map(y => `<tr><td style="width:20pt"><span class="box"></span></td><td style="width:40pt">${y.pic}</td><td><b>${esc(y.t)}</b><br>${esc(y.s)}</td></tr>`).join("")}</tbody></table>` : ""; }).join("")}`;
  await printNow(el);
}
async function nextSpares() {
  const { go, last } = spareSets(), out = leftOut().length, note = out ? `<p class="small muted" style="margin-top:.6rem">${plural(out, "spare")} without a tick on Clean up ${out === 1 ? "is" : "are"} left out.</p>` : "";
  if (!go.length && last.length) {
    modal.innerHTML = `<h2>Worth more than a transfer</h2>${lastLines(last, await searchFor(last))}${note}<div class="row" style="margin-top:1rem"><button class="btn" data-act="closemodal">Close</button></div>`;
    return modal.showModal();
  }
  const [b] = await searchFor(go); if (!b) return toast(out ? "The ones left have no tick on Clean up" : "No spares left");
  ui.batches = [b];
  modal.innerHTML = `<h2>Transfer these ${b.ids.length}</h2><p class="muted" style="margin:.4rem 0 1rem">Type this into the search box of your Pokémon storage. Check that the game shows the ones below, and transfer them there. ${looking() ? "Mark them done on the computer afterwards." : "Then press Done."}</p><div class="row" style="flex-wrap:nowrap"><div class="code" style="flex:1">${esc(b.text)}</div><button class="btn sm" data-copy="${esc(b.text)}">Copy</button></div><div class="chips" style="margin-top:.8rem">${b.ids.map(i => V.get(i)).filter(Boolean).map(v => `<span class="tag">${esc(nm(v))} CP ${n0(v.cp)}</span>`).join("")}</div>${groupNotes(b)}${note}<p class="small muted" style="margin-top:.6rem" data-easier></p><div class="row" style="margin-top:1rem">${looking() ? "" : '<button class="btn main" data-act="sparesdone">Done, I transferred these</button>'}<button class="btn" data-act="closemodal">Close</button></div>`;
  modal.showModal(); phoneHint();
}
function dustBox() {
  modal.innerHTML = `<form id="dustform"><h2>Your stardust</h2><label class="f" style="margin:1rem 0">Stardust<input type="number" inputmode="numeric" name="n" min="0" max="999999999" required value="${item("stardust") || 0}">${bigNote(item("stardust"))}</label><div class="row"><button class="btn main">Save</button><button type="button" class="btn" data-act="closemodal">Cancel</button></div></form>`;
  modal.showModal();
}
async function dustSave(f) {
  await api("addmany", { mons: [], dust: +new FormData(f).get("n") });
  setState(await api("todo", { key: "dust:" + monday(), done: true })); modal.close(); render(true); toast("Saved");
}

/* ---------- quick find ---------- */
function findClear() { $("#find").value = ""; $("#findout").innerHTML = ""; }
document.addEventListener("keydown", e => { if (e.key === "Escape" && e.target.closest?.("#findform")) findClear(); });
document.addEventListener("click", e => { if (!e.target.closest("#findform")) $("#findout").innerHTML = ""; });
document.addEventListener("focusin", e => { if (e.target.id === "find" && !$("#findout").innerHTML) findRun(); });
function findRun(go) {
  const q = $("#find").value.trim().toLowerCase(), ws = q.split(/\s+/), out = $("#findout");
  if (q.length < 2) { out.innerHTML = ""; return; }
  const l = active().filter(v => { const t = `${nm(v)} ${v.cp} ${v.a}/${v.d}/${v.s}`.toLowerCase(); return ws.every(w => t.includes(w)); }).sort((a, b) => b.name.toLowerCase().startsWith(ws[0]) - a.name.toLowerCase().startsWith(ws[0]) || b.cp - a.cp);
  if (go) { if (l.length === 1) return open(l[0].id); Object.assign(ui.list, { type: "", show: "", verdict: "", n: 120 }); location.hash = "list/"; setTimeout(() => { ui.list.q = $("#find").value.trim(); $("#find").value = ""; out.innerHTML = ""; render(); }, 60); return; }
  out.innerHTML = l.slice(0, 6).map(v => `<button type="button" data-open="${v.id}">${esc(nm(v))} <b>CP ${n0(v.cp)}</b></button>`).join("") + (l.length > 6 ? `<span>${n0(l.length - 6)} more: press Enter</span>` : l.length ? "" : "<span>None on your list</span>");
}
