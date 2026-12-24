"use strict";
/* Pages added on top of app.js. Loaded first: everything here is a function that runs later. */

/* ---------- small helpers ---------- */
const famName = f => { const m = /^FAMILY_(.+)$/.exec(f); if (m) return m[1].split("_").map(w => w[0] + w.slice(1).toLowerCase()).join(" "); return Object.values(D.species).find(s => s.y === f && !s.m)?.n || f; };
const famPic = f => { const k = f.replace(/^FAMILY_/, "").toLowerCase(); return D.species[k] ? k : Object.keys(D.species).find(i => D.species[i].y === f) || ""; };
const item = n => S.account.find(k => k.name.trim().toLowerCase() === n)?.value;
// A number box shows no commas, so a long number is written next to it as the game writes it.
const bigText = n => n >= 1e4 ? `= ${n0(n)}` : "", bigNote = n => `<span class="small muted" data-big>${bigText(+n)}</span>`;
const now = () => new Date(Date.now() + ui.skew);
const onNow = e => new Date(e.start) <= now() && now() < new Date(e.end);
const onToday = e => { const d = now(), a = new Date(d.getFullYear(), d.getMonth(), d.getDate()), b = +a + 864e5; return new Date(e.start) < b && new Date(e.end) > d; };
const oppName = k => (/_shadow$/.test(k) ? "Shadow " : "") + sp(k.replace(/_shadow$/, "")).n;
const oppPic = k => pic(k.replace(/_shadow$/, ""), { shadow: /_shadow$/.test(k) });
async function copyText(t) {
  try { return await navigator.clipboard.writeText(t); } catch { /* the phone view has no clipboard access: copy the old way */ }
  const x = document.createElement("textarea"); x.value = t.length > 2e4 ? "list" : t; x.readOnly = true; x.style.cssText = "position:fixed;opacity:0"; (modal.open ? modal : drawer.open ? drawer : document.body).append(x); x.select(); x.setSelectionRange(0, x.value.length);
  let given = false; const give = e => { if (!e.clipboardData) return; e.clipboardData.setData("text/plain", t); e.preventDefault(); given = true; };
  document.addEventListener("copy", give, true); const ok = document.execCommand("copy") && (given || t.length <= 2e4); document.removeEventListener("copy", give, true); x.remove();
  if (!ok) throw new Error("Copying is blocked here. Select the text and copy it yourself.");
}
// Copies one search text that shows a whole team, or lists several when one is not enough.
async function findInGame(ids) {
  const b = await api("search", { ids: [...new Set(ids)] });
  if (b.length === 1) { await copyText(b[0].text); toast("Copied. Paste it into the game's search box to see this team."); return; }
  modal.innerHTML = `<h2>Find them in the game</h2><p class="muted" style="margin:.4rem 0 1rem">One search cannot show exactly these, so use one after the other.</p><div class="stack">${b.map(x => `<div class="row" style="flex-wrap:nowrap"><div class="code" style="flex:1">${esc(x.text)}</div><button class="btn sm" data-copy="${esc(x.text)}">Copy</button></div>`).join("")}</div><div class="row" style="margin-top:1rem"><button class="btn" data-act="closemodal">Close</button></div>`;
  modal.showModal();
}
const findBtn = ids => `<button class="btn sm" data-find="${ids.join(",")}">Copy search text</button>`;

/* ---------- today ---------- */
// What starts and ends today: this is what he opens the program for on such a day.
const bigDay = () => S.report.community.some(c => c.species && onToday(c)) || (S.calendar || []).some(e => ["raid-hour", "raid-day", "pokemon-spotlight-hour"].includes(e.kind) && (e.species?.length || superMega(e)) && onToday(e));
function today() {
  const l = [], add = (icon, t, s, b = "") => l.push(`<div class="line">${icon}<div class="grow"><b>${t}</b><div class="small muted">${s}</div></div>${b}</div>`);
  const ball = '<img src="ball.svg" alt="" width="40" height="40">';
  const cd = S.report.community.find(c => c.species);
  if (cd) {
    const n = days(cd.start);
    if (onToday(cd)) add(pic(cd.species[0]), `${esc(cd.name)} is ${cd.on ? "on now" : "today"}`, `Evolve ${cd.on ? "" : `after ${hour(cd.start)} and `}before ${hour(cd.end)}. Enter each catch and see at once whether it beats the ones you planned. ${esc(evHelp(cd))}`, '<a class="btn sm main" href="#cd/live">Open live mode</a>');
    else if (n <= 7) { const c = cd.picks.reduce((a, p) => a + p.candy, 0), h = S.candy?.[sp(cd.species[0]).y]; add(pic(cd.species[0]), `${esc(cd.name)} is ${inDays(n).toLowerCase()}`, c ? `The plan needs ${n0(c)} candy${h ? `, and you have ${n0(h.n)}` : ""}.` : "Catch some on the day and evolve the best ones.", '<a class="btn sm" href="#cd">See the plan</a>'); }
  }
  for (const e of (S.calendar || []).filter(e => ["raid-hour", "raid-day", "max-mondays", "max-battles", "pokemon-spotlight-hour"].includes(e.kind) && (e.species?.length || superMega(e)) && onToday(e)).slice(0, 3)) { const [s] = /raid/.test(e.kind) ? usefulFirst(e) : e.species; add(s ? pic(s) : ball, esc(e.name), `Today, ${hour(e.start)} to ${hour(e.end)}. ${esc([/spotlight/.test(e.kind) && e.bonuses?.length ? e.bonuses.join(", ") + "." : "", evHelp(e)].filter(Boolean).join(" "))}`, s && /raid/.test(e.kind) ? nextBtn(s, e, "See my team") : ""); }
  l.push(...[todoLine(), weatherLine()].filter(Boolean));
  for (const e of (S.calendar || []).filter(e => e.kind === "timed-research" && e.note && new Date(e.end) > now() && days(e.start) <= 1 && !/ticket|US\$|purchase/i.test(e.note))) {
    const xp = xpSentence(e), n = days(e.start), gift = e.note.match(/Rewards: .+?\.(?= |$)/)?.[0];
    if (xp && n < 1) add(BALL, esc(e.name), `${esc(xp)} Until ${when(e.end)}.`, '<a class="btn sm" href="#events">Details</a>');
    else if (gift && /\blog in\b/i.test(e.note)) add(BALL, esc(e.name), `${n < 0 ? "If you have it, finish" : `Open Pokémon GO ${n ? "tomorrow" : "today"} to get it. Finish`} it and claim the rewards by ${when(e.end)}, ${hour(e.end)}. ${esc(gift)}`, '<a class="btn sm" href="#events">Details</a>');
  }
  for (const e of (S.calendar || []).filter(e => e.spots && onToday(e))) { const x = spotLines(e).slice(0, 2).filter(t => !/^In /.test(t)); if (x.length) add(BALL, esc(e.name), x.join("<br>"), '<a class="btn sm" href="#events">Details</a>'); }
  const can = canDo(S.report.can), rare = rareWorth();
  if (can.length) { const p = can[0], v = V.get(p.id); add(pic(p.role.form, v), `${plural(can.length, "step")} you can do now`, `With their own candy and your stardust. Best one first: ${esc(valueName(p))}. ${esc(p.gain)}`, '<a class="btn sm main" href="#build/now">Show them</a>'); }
  if (rare.length) { const p = rare[0], v = V.get(p.id); add(pic(p.role.form, v), "Worth your Rare Candy", `${esc(valueName(p))} takes ${rareAmount(p.rare)}. ${SPECIAL[p.special]}.${rare.length > 1 ? ` ${n0(rare.length - 1)} more like this.` : ""}`, '<a class="btn sm" href="#build/now">Show them</a>'); }
  const known = Object.keys(S.candy || {}).length;
  if (known < 5) add(ball, "Tell the plan how much candy you have", "Then it can say what you can do today and how much is missing for the rest.", '<a class="btn sm" href="#build/candy">Enter candy</a>');
  const w = S.report.wishes.find(w => w.where?.[0] === "In raids now" && w.gain >= 8);
  if (w) add(pic(w.species, w), `${w.shadow ? "Shadow " : ""}${esc(sp(w.species).n)} is in raids now`, `You have none, and it would ${esc(wishRole(w.uses[0]))}.`, '<a class="btn sm" href="#wish">Wish list</a>');
  const h = S.history || [], a = h[0], b = h[h.length - 1];
  return `<section><h2>Today</h2><div class="panel">${l.join("") || '<p class="muted">Nothing special today.</p>'}</div>${h.length > 1 && a.power !== b.power ? `<p class="small muted" style="margin-top:.6rem">Raid strength ${b.power}, ${b.power > a.power ? "up" : "down"} ${Math.abs(b.power - a.power).toFixed(1)} since ${when(a.day + "T00:00")}. 100 would mean six of the best attackers of every type. <a href="#me/progress">See your progress</a></p>` : ""}</section>`;
}

/* ---------- community day, live ---------- */
let liveTick;
const span = ms => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), p = x => String(x).padStart(2, "0"); return (d ? d + (d === 1 ? " day " : " days ") : "") + `${Math.floor(s % 86400 / 3600)}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`; };
// The Community Days to choose from in live mode, and the chosen one. On the day itself there is only that one.
const liveDay = () => { const all = S.report.community.filter(c => c.species), day = all.filter(onToday), l = day.length ? day : all; return [l, l[ui.liveEv] || l[0]]; };
function live() {
  const [cds, c] = liveDay();
  if (!c) { main.innerHTML = head("Live mode", "", '<a class="btn" href="#cd">Back to the plan</a>') + empty("No Community Day with a known Pokémon is in the calendar yet."); return; }
  const base = c.species.filter(s => !D.species[s]?.m), first = base[0], fam = [...new Set([...base, ...base.flatMap(later)])], L = ui.live;
  const candy = S.candy?.[sp(first).y];
  main.innerHTML = head("Live mode", "Enter each good catch while you play. The answer comes from your whole list and today's plan.", '<a class="btn" href="#cd">Back to the plan</a>') +
    (cds.length > 1 ? tabs("liveEv", cds.map((x, i) => [i, esc(x.name)]), cds.indexOf(c)) : "") +
    `<div class="panel cd livecd"><div class="cdtop" style="${colours(sp(first).t)}"><div><h2>${esc(c.name)}</h2><p id="countlabel"></p><div class="clock" id="count"></div></div><div class="cdart">${pic(first, { size: "mid" })}</div></div>
    <form id="live" class="cdbody"><div class="livegrid"><label class="f">Pokémon<select name="species">${fam.map(f => `<option value="${f}" ${L.species === f ? "selected" : ""}>${esc(sp(f).n)}</option>`).join("")}</select></label>${[["cp", "CP", 10, 9999], ["a", "Attack", 0, 15], ["d", "Defense", 0, 15], ["s", "HP", 0, 15]].map(([k, l, a, b]) => `<label class="f">${l}<input type="number" inputmode="numeric" name="${k}" min="${a}" max="${b}" required></label>`).join("")}</div>
    <div class="row" style="margin-top:.9rem"><label class="c"><input type="checkbox" name="shiny"> Shiny</label><label class="c"><input type="checkbox" name="shadow"> Shadow</label><button class="btn main" style="margin-left:auto">Is it better?</button></div><div id="liveout" style="margin-top:1rem"></div>${candyMega(c) ? `<p class="small">${esc(candyMega(c).text)}</p>` : ""}</form></div>
  <div class="panel" id="livejobs" style="margin-top:1.2rem" hidden></div>
  ${askCard()}${c.note && !(new Date(c.end) <= now()) ? `<div class="say keep" style="margin-top:1.2rem"><b>Easier on the day</b><p class="small">${esc(c.note)}</p></div>` : ""}<div class="two" style="margin-top:1.2rem"><div class="panel"><h2>Evolve these ${c.on ? "now" : onToday(c) ? `today, after ${hour(c.start)}` : "on the day"}</h2>${c.picks.map(p => { const v = V.get(p.id); return `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)} → ${esc(sp(p.form).n)}</button><div class="small muted">${esc(p.use)}: ${esc(p.why)}. ${p.candy} candy</div></div><button class="btn sm" data-act="evolve" data-id="${v.id}" data-form="${p.form}">Evolved it</button></div>`; }).join("") || `<p class="muted">${c.done?.length ? "You evolved all that were planned. A better catch goes here." : "Nothing planned yet. Your first good catch goes here."}</p>`}
    <div class="row" style="margin-top:.8rem"><span class="small muted">${candy ? `You have ${n0(candy.n)} ${esc(famName(sp(first).y))} candy.` : ""}</span><button class="btn sm" data-candy="${sp(first).y}">Update candy</button></div></div>
  <div class="panel"><h2>Entered so far</h2>${L.log.map(x => `<div class="line">${pic(x.species, x)}<div class="grow"><b>${esc(sp(x.species).n)} CP ${x.cp}</b> <span class="muted small">${x.a}/${x.d}/${x.s}</span><div class="small ${x.good ? "good" : "muted"}">${esc(x.text)}</div></div>${x.added ? '<span class="tag">On your list</span>' : ""}</div>`).join("") || '<p class="muted">Nothing yet.</p>'}</div></div>`;
  const tick = () => {
    if (!$("#count")) return clearInterval(liveTick);
    const a = new Date(c.start) - now(), b = new Date(c.end) - now();
    $("#countlabel").textContent = a > 0 ? "Starts in" : b > 0 ? `Time left to evolve, until ${hour(c.end)}` : "The time to evolve is over";
    $("#count").textContent = span(a > 0 ? a : b);
    $("#count").classList.toggle("soon", a <= 0 && b < 36e5);
  };
  clearInterval(liveTick); tick(); liveTick = setInterval(tick, 1000); run(() => liveJobs(c));
}
async function liveCheck(f) {
  const d = new FormData(f), m = { species: d.get("species"), shiny: d.has("shiny"), shadow: d.has("shadow") };
  for (const k of ["cp", "a", "d", "s"]) m[k] = +d.get(k);
  m.typed = sp(m.species).n;
  const r = await api("check", m), v = r.view, [, c] = liveDay();
  const all = r.picks.find(p => p.name === c.name)?.picks || [], p = all.find(p => p.id === v.id);
  if (v.bad) { $("#liveout").innerHTML = `<div class="say wait"><b>That CP is not possible with those IVs.</b> Check the numbers.</div>`; return; }
  // Who had this job before?
  const old = p && c.picks.find(o => o.use === p.use && o.form === p.form), o = old && V.get(old.id);
  const perfect = m.a + m.d + m.s === 45;
  const good = !!p || perfect || ["build", "evolve", "wait"].includes(v.verdict); // wait: a second one for the same job, to evolve on the day
  const text = p ? `Evolve it into ${sp(p.form).n} for ${p.use}${o ? `, instead of the CP ${o.cp} with ${o.a}/${o.d}/${o.s}` : ""}` : perfect ? "A perfect one. Keep it" : good ? v.head : "The ones you have are better";
  ui.live.species = m.species;
  ui.live.log.unshift({ ...m, good, text });
  ui.live.cur = m;
  $("#liveout").innerHTML = `<div class="say ${good ? "build" : "transfer"}"><h2>${good ? "Yes, keep this one" : m.shiny ? "Keep it for the shiny" : "No need for this one"}</h2><p>${esc(text)}.${p ? ` <span class="muted">${esc(p.why)}</span>` : ""}</p>${good && v.evo ? `<p class="small">Evolve it? <b>${esc(v.evo.head)}</b>${evoIs(v, "yes", "wait", "dex") ? `, into ${evoName(v.evo)}` : ""}.</p>` : ""}<div class="row" style="margin-top:.8rem"><button type="button" class="btn ${good ? "main" : ""}" data-act="liveadd">Add it to my list</button><button type="button" class="btn" data-act="livenext">Next catch</button></div></div>`;
}
// Most of a hundred catches are no use. The texts leave them out, by the same rules as the answer above.
async function liveJobs(c) {
  const k = liveJobs.want = S.rev + c.name;
  if (liveJobs.key !== k) { const l = await api("live?name=" + encodeURIComponent(c.name)); if (liveJobs.want !== k) return; liveJobs.list = l; liveJobs.key = k; }
  const el = $("#livejobs"), rows = []; if (!el || !liveJobs.list.length) return;
  for (const j of liveJobs.list) { const same = rows.find(r => !j.beat && !r.beat && r.use === j.use && r.text === j.text); if (same) { same.forms.push(j.form); same.hits = Math.min(same.hits, j.hits); } else rows.push({ ...j, forms: [j.form] }); }
  const say = j => {
    const look = /&0attack/.test(j.text) ? "attack 5 or less, with defense and HP 11 or more" : "attack, defense and HP of 11 or more";
    if (j.use === "Raids") return !j.better ? `Yours is ${j.beat}, and nothing is stronger.` : `${j.pair ? `You want a good second one next to your ${j.beat}. It` : `The one to beat is your ${j.beat}. A stronger one`} has attack ${j.attack === 15 ? "15" : j.attack + " or more"}, and ${j.total} or more in all three together.${j.better <= 40 ? ` Only ${n0(j.better)} of the 4,096 possible ones do it.` : ""} One that is nearly as strong is worth it too when its CP is clearly higher than yours, because it takes less to power up.`;
    if (!j.text) return `Yours has IV rank ${n0(j.rank)} of 4,096. There is hardly a better one.`;
    return `${j.beat ? `Yours is ${j.beat}, IV rank ${n0(j.rank)} of 4,096.` : "You have no good one yet."} Look for ${look}. ${j.hits > 99 ? "All" : `About ${j.hits} in 100`} of those are ${j.beat ? "better" : "good enough"}.${j.cp ? ` Above CP ${n0(j.cp)} it can be too strong for this league.` : ""}`;
  };
  el.innerHTML = `<h2>What to look for</h2><p class="small muted" style="margin:.3rem 0 .6rem;max-width:80ch">Put a text into the search box of your Pokémon storage. It shows only what you caught in the last 24 hours and could use. Enter those above.</p>${rows.map(j => `<div class="line">${pic(j.forms[0])}<div class="grow"><b>${esc(j.use)} as ${j.forms.map(f => esc(sp(f).n)).join(" or ")}</b><div class="small muted">${say(j)}</div>${j.text ? `<div class="code" style="margin-top:.4rem">${esc(j.text)}</div>` : ""}</div>${j.text ? `<button class="btn sm" data-copy="${esc(j.text)}">Copy</button>` : ""}</div>`).join("")}`;
  el.hidden = false;
}

/* ---------- candy ---------- */
const mvName = m => esc(mv(m));
/* TMs a plan step needs, and what is in the bag */
function tmText(p) {
  if (p.wait || !p.tms) return "";
  const v = V.get(p.id), evolved = p.role.form === v.species;
  return p.tms.map(t => {
    const have = item(t.item.toLowerCase()), f = t.for && V.get(t.for), name = `<b>${mvName(t.move)}</b>`;
    if (!t.tries) return "";
    const say = t.elite ? (f ? `needs an ${t.item}. Yours does more for ${esc(f.name)} CP ${n0(f.cp)}, so this one waits for another one or for an event` : t.none ? `needs an ${t.item}, and you have none. It waits for one, or for an event` : `uses your ${t.item}`)
      : `${t.maybe ? "may need " : ""}${t.tries === 1 ? `one ${t.item}` : `about ${t.tries} ${t.item}s`}${have === undefined ? "" : t.none ? ", and you have none" : `, you have ${n0(have)}`}`;
    return `<p class="small ${t.none ? "warn" : "muted"}">${name}: ${say}${evolved && !t.none ? ` · <button class="link small" data-act="tm" data-id="${p.id}" data-move="${t.move}" data-slot="${t.slot}">I taught it</button>` : ""}</p>`;
  }).join("");
}
function tmBox(d) {
  const v = V.get(d.id), slot = +d.slot, pick = slot && v.charged2;
  const unlock = slot === 2 && !v.charged2;
  modal.innerHTML = `<form id="tmform" data-id="${v.id}" data-move="${d.move}" data-slot="${slot}"><h2>${esc(v.name)} learned ${mvName(d.move)}</h2><p class="muted" style="margin:.5rem 0 1rem">The TMs you used are taken off your items.${unlock ? " So are the stardust and candy for the second charged move." : ""}</p><div class="row">${pick ? `<label class="f" style="flex:1 1 12rem">It replaced<select name="slot"><option value="1">${v.charged ? mvName(v.charged) : "The first charged move"}</option><option value="2" ${slot === 2 ? "selected" : ""}>${mvName(v.charged2)}</option></select></label>` : ""}<label class="f" style="flex:1 1 9rem">TMs used<input type="number" inputmode="numeric" name="count" min="0" max="999" required value="${unlock ? 0 : 1}"></label></div><div class="row" style="margin-top:1.2rem"><button class="btn main">Save</button><button type="button" class="btn" data-act="closemodal">Cancel</button></div></form>`;
  modal.showModal();
}
const FRIENDS = [["No friends", 0], ["Good Friends", 3], ["Great Friends", 5], ["Ultra Friends", 7], ["Best Friends", 10], ["Forever Friends", 12]];
const passNow = () => (S.calendar || []).find(e => /^GO Pass/i.test(e.name) && onNow(e));
function buddyTip(p) {
  const c = p.now.filter(x => !V.get(x.id)?.bad).slice(0, 6).find(x => x.buddy), v = c && V.get(c.id);
  return v ? `<p class="small" style="margin-top:.4rem"><b>Make ${esc(v.name)} CP ${n0(v.cp)} your buddy first.</b> A Best Buddy fights one level higher.</p>` : "";
}
function candyTab() {
  const need = new Map();
  for (const p of S.report.plan) { const x = need.get(p.family) || { n: 0, xl: 0 }; x.n += p.candy; x.xl += p.xl; need.set(p.family, x); }
  const own = new Map(); for (const v of active()) { const f = sp(v.species).y; if (f) own.set(f, (own.get(f) || 0) + 1); }
  const q = ui.candyq.toLowerCase(), all = [...new Set([...need.keys(), ...own.keys(), ...Object.keys(S.candy || {})])].map(f => ({ f, name: famName(f), need: need.get(f) })).filter(x => !/^dex\d+$/.test(x.name) && (!q || x.name.toLowerCase().includes(q)) && (!ui.candymega || megaForms(x.f).length));
  all.sort((a, b) => !!b.need - !!a.need || (a.need ? [...need.keys()].indexOf(a.f) - [...need.keys()].indexOf(b.f) : a.name.localeCompare(b.name)));
  const row = x => { const c = S.candy?.[x.f]; return `<tr><td><div class="who">${pic(famPic(x.f))}<b>${esc(x.name)}</b></div></td><td><input type="number" inputmode="numeric" min="0" class="cn" data-cn="${x.f}" aria-label="${esc(x.name)} candy" value="${c ? c.n : ""}"></td><td><input type="number" inputmode="numeric" min="0" class="cn" data-cx="${x.f}" aria-label="${esc(x.name)} XL candy" value="${c?.xl || ""}"></td><td>${energyInputs(x.f)}</td><td class="small">${x.need ? `${n0(x.need.n)} candy${x.need.xl ? `, ${n0(x.need.xl)} XL` : ""}` : '<span class="muted">Not in the plan</span>'}</td></tr>`; };
  return `<div class="row between" style="margin-bottom:.9rem"><p class="muted" style="max-width:60ch">Fill in the ones you care about, starting at the top. Those are what the plan needs. You have ${n0(item("rare candy"))} Rare Candy and ${n0(item("rare candy xl"))} Rare Candy XL, which work for any of them but are kept apart in the plan. <a href="#add/shots">Read them from screenshots</a> instead of typing.</p><input type="search" id="candyq" placeholder="Find a Pokémon" aria-label="Find a Pokémon" value="${esc(ui.candyq)}" style="width:14rem"></div>
  <label class="c" style="margin-bottom:.8rem"><input type="checkbox" id="candymega" ${ui.candymega ? "checked" : ""}> Only the ones that can Mega Evolve</label><div class="tablewrap"><table><thead><tr><th>Family</th><th>Candy</th><th>XL candy</th><th>Mega Energy</th><th>The plan needs</th></tr></thead><tbody>${all.slice(0, q ? 60 : ui.candyn).map(row).join("")}</tbody></table></div>${!q && all.length > ui.candyn ? `<p style="text-align:center;margin-top:1rem"><button class="btn" data-act="morecandy">Show more (${n0(all.length - ui.candyn)} left)</button></p>` : ""}`;
}
function candyBox(f) {
  const c = S.candy?.[f];
  modal.innerHTML = `<form id="candyform" data-f="${f}"><div class="who">${pic(famPic(f))}<h2>${esc(famName(f))} candy</h2></div><div class="grid" style="margin:1rem 0"><label class="f">Candy<input type="number" inputmode="numeric" name="n" min="0" max="999999" ${megaForms(f).length ? "" : "required"} value="${c ? c.n : ""}"></label><label class="f">XL candy<input type="number" inputmode="numeric" name="xl" min="0" max="999999" value="${c?.xl || ""}"></label>${megaForms(f).map(id => `<label class="f">${energyName(id)}${energyOf(id) ? ` ${energyOf(id)}` : ""}<input type="number" inputmode="numeric" name="e:${id}" min="0" max="999999" value="${S.energy?.[id] ?? ""}"></label>`).join("")}</div><div class="row"><button class="btn main">Save</button><button type="button" class="btn" data-act="closemodal">Cancel</button></div></form>`;
  modal.showModal();
}

/* ---------- mega ---------- */
// One caught in a Super Mega Raid has Mega Level 1, so it needs no energy for its first time.
const bigSoon = m => m.first && !((S.energy?.[m.form] ?? 0) >= m.first) && (S.calendar || []).find(e => superMega(e) && e.species?.includes(m.form) && new Date(e.end) > now());
function megaTab() {
  const l = S.report.megas.filter(m => !ui.mtypef || m.types.includes(ui.mtypef) || m.uses.some(u => u.type === ui.mtypef));
  $("#raid").innerHTML = `<p class="muted" style="max-width:70ch;margin-bottom:1rem">While your Mega is fighting in a raid, everyone's attacks of the types it boosts do 30% more damage, and all others 10% more. The boost stops when it faints. The first evolution costs the most Mega Energy; after that it is cheap or free.</p>
  <div class="row" style="margin-bottom:1rem"><select data-ui="mtypef" aria-label="Type" style="width:14rem"><option value="">Any type</option>${Object.keys(S.best).map(t => `<option value="${t}" ${t === ui.mtypef ? "selected" : ""}>${cap(t)}</option>`).join("")}</select></div>
  <div class="two">${l.slice(0, 40).map(m => { const v = V.get(m.id); return `<div class="panel"><div class="who">${pic(m.form, { size: "mid", shiny: v.shiny })}<div><h2>${esc(sp(m.form).n)}</h2><button class="link" data-open="${v.id}">Your ${esc(v.name)} CP ${n0(v.cp)}</button><span class="muted small"> ${v.a}/${v.d}/${v.s}</span><div class="row" style="margin-top:.4rem"><span class="small muted">Boosts</span>${m.types.map(type).join("")}</div></div></div>
    <div style="margin-top:.6rem">${m.uses.map(u => `<div class="line"><div class="grow">${type(u.type)}</div><div class="mbar">${meter(u.now, "var(--build)")}<div style="margin-top:3px">${meter(u.pct, "color-mix(in srgb,var(--evolve) 55%,transparent)")}</div></div><span class="small num" style="width:6.5rem">${u.now ? Math.round(u.now) + "% → " : ""}${Math.round(u.pct)}%</span></div>`).join("")}</div>
    ${bigSoon(m) ? `<p class="small" style="margin-top:.5rem"><b>Comes in Super Mega Raids on ${when(bigSoon(m).start)}.</b> One caught there can Mega Evolve without the first ${n0(m.first)} ${energyName(m.form)}${m.evolve ? `, so do not evolve your ${esc(v.name)} just for this` : ""}.</p>` : ""}<p class="small muted" style="margin-top:.5rem">${m.evolve ? "Evolve it first. " : ""}${n0(m.first)} ${energyName(m.form)} the first time, then ${n0(m.next)} or less.${m.bosses?.length ? ` <b class="good">Good now against ${m.bosses.map(i => esc(S.bosses[i].name)).join(", ")}.</b>` : ""}</p>${sp(m.form).p ? `<p class="small"><b>${esc(mv(sp(m.form).p))}</b> comes by itself while it is Mega Evolved, and gets stronger with its Mega Level. It does not work against Pokémon in Gyms.</p>` : ""}<p class="small">${energyText(m.form, m.first, m.next)}</p>${energyTasks(m.form)}</div>`; }).join("") || empty("None of your Pokémon can Mega Evolve for this type.")}</div>
  <p class="small muted" style="margin-top:.8rem">Solid bar: with its level and moves today. Faint bar: level 40 with the best moves. 100% is the best ordinary attacker of that type.</p>`;
}
function megaPanel(p) {
  if (!p.megas?.length) return "";
  return `<div class="panel"><h2>Mega to bring</h2><p class="small muted">Level 40, best moves</p>${p.megas.slice(0, 5).map((c, i) => { const v = V.get(c.id); return `<div class="line"><span class="muted">${i + 1}</span>${pic(c.form)}<div class="grow"><button class="link" data-open="${v.id}">${esc(sp(c.form).n)}</button><div class="small muted">from your ${esc(v.name)} CP ${n0(v.cp)}${c.boost?.length ? ` · boosts everyone's ${c.boost.join(" and ")} moves` : ""}</div></div><div class="barcol">${meter(c.score, "var(--evolve)")}<span class="small">${c.now ? Math.round(c.now) + "% → " : ""}${Math.round(c.score)}%</span></div></div>`; }).join("")}</div>`;
}

/* ---------- battle league: cups and team test ---------- */
// Only Pokémon caught this season may enter a Catch Cup. The list does not say when that was, so there is nothing to rank.
const catchCup = /catch cup/i, realCups = () => (S.cups || []).filter(c => !catchCup.test(c.title));
function catchNote(e) {
  const s = (S.calendar || []).find(x => x.kind === "season" && x.start <= e.start && x.end > e.start);
  return ` <span class="small muted">Only Pokémon caught since ${s ? new Date(s.start).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "the season began"}</span>`;
}
function cupOf(text) { // "Holiday Cup: Great League Edition" -> cup key
  const cp = /ultra/i.test(text) ? 2500 : /master/i.test(text) ? 10000 : 1500;
  if (/mega edition/i.test(text)) return "mega/" + cp;
  if (catchCup.test(text)) return "";
  const c = (S.cups || []).find(c => c.cp === cp && text.toLowerCase().includes(c.title.toLowerCase())) || (S.cups || []).find(c => /EUIC/.test(text) && /EUIC/.test(c.title));
  return c ? c.key : /cup/i.test(text) ? "" : String(cp);
}
const cupTitle = k => LEAGUE[k] || S.cups?.find(c => c.key === k)?.title || k;
function seasonBar() {
  const gbl = (S.calendar || []).filter(e => e.kind === "go-battle-league"), cur = gbl.find(onNow), next = gbl.filter(e => new Date(e.start) > now()).sort((a, b) => a.start.localeCompare(b.start))[0];
  const parts = e => e.name.split(" | ")[0].replace(/, and /g, ", ").replace(/ and (?=[A-Z0-9][^,]*(Cup|League))/g, ", ").split(", ").map(x => x.trim()).filter(Boolean);
  const show = (e, t) => e ? `<div class="row"><b>${t}</b>${parts(e).map(x => { const k = cupOf(x); return k ? `<button class="btn sm" data-tab="league" data-val="${k}">${esc(x)}</button>` : `<span class="tag">${esc(x)}</span>${catchCup.test(x) ? catchNote(e) : ""}`; }).join("")}</div>` : "";
  return cur || next ? `<div class="panel stack" style="margin-bottom:1.1rem;gap:.6rem">${show(cur, cur ? `On until ${when(cur.end)}` : "")}${show(next, next ? `From ${when(next.start)}` : "")}</div>` : "";
}
const ownName = (x, v) => `${v.shadow ? "Shadow " : ""}${sp(x.role.form).n} (yours, CP ${v.cp}${x.role.form !== v.species ? " " + v.name : ""})`;
function teamOptions() { // text shown in the box -> fighter
  const m = new Map();
  for (const x of ui.entries || []) m.set(ownName(x, V.get(x.id)).toLowerCase(), { id: x.id, form: x.role.form, text: ownName(x, V.get(x.id)) });
  return m;
}
async function teamTest() {
  const o = teamOptions();
  $("#pvpout").innerHTML = `<p class="muted" style="margin-bottom:.9rem;max-width:70ch">Pick one to three Pokémon. Each fights the top 40 opponents of ${esc(cupTitle(ui.league))} with 0, 1 and 2 shields on both sides. Anything not marked “yours” gets the best moves and good IVs.</p>
  <form id="teamform" class="row">${[0, 1, 2].map(i => `<input type="text" list="dl-team" name="t${i}" autocomplete="off" placeholder="${["Lead", "Switch", "Closer"][i]}" aria-label="${["Lead", "Switch", "Closer"][i]}" value="${esc(ui.team[i] || "")}" style="flex:1 1 14rem;width:auto">`).join("")}<button class="btn main">Test the team</button></form>
  <datalist id="dl-team">${[...o.values()].map(x => `<option value="${esc(x.text)}">`).join("")}${Object.values(D.species).filter(s => s.r).map(s => `<option value="${esc(s.n)}">`).join("")}</datalist>
  <div id="teamout" style="margin-top:1.2rem"></div>`;
  if (ui.team.some(Boolean)) await teamRun();
}
async function teamRun() {
  const o = teamOptions(), team = ui.team.filter(Boolean).map(t => {
    const x = o.get(t.trim().toLowerCase()); if (x) return { id: x.id, form: x.form };
    const sh = /^shadow /i.test(t), id = byName.get(t.trim().toLowerCase().replace(/^shadow /, "")); if (!id) throw new Error(`“${t}” is not in the list. Pick one of the suggestions.`);
    return { form: id, shadow: sh };
  });
  if (!team.length) throw new Error("Choose at least one Pokémon first");
  const lg = ui.league, r = await api("matchups", { league: lg, team, extra: ui.foes.filter(k => k) });
  if (!$("#teamout") || ui.league !== lg) return;
  const wl = q => `<span class="wl" aria-label="${q.map((x, i) => `${i} shields ${x > 500 ? "win" : "loss"}`).join(", ")}">${q.map((x, i) => `<i class="${x > 500 ? "w" : "l"}" title="${i} ${i === 1 ? "shield" : "shields"}: ${x > 500 ? "win" : "loss"} (${x})">${x > 500 ? "W" : "L"}</i>`).join("")}</span>`;
  const beat = x => x.r.some(q => q[1] > 500), bad = r.rows.filter(x => !beat(x));
  $("#teamout").innerHTML = `<div class="team">${r.team.map(t => { const v = V.get(t.id); return `<div class="slot">${pic(t.form, { shadow: t.shadow })}<b>${t.shadow ? "Shadow " : ""}${esc(sp(t.form).n)}</b><span class="small muted">${v ? "yours, " : ""}CP ${n0(t.cp)} at level ${t.level}${t.buddy ? `, ${t.buddy} as your buddy` : ""}<br>${t.moves.filter(Boolean).map(mv).map(esc).join(", ")}</span><span class="small" style="margin-top:.4rem">Beats ${t.wins[0]}, ${t.wins[1]} and ${t.wins[2]} of ${r.rows.length} with 0, 1 and 2 shields</span></div>`; }).join("")}</div>
  <div class="say ${bad.length ? "wait" : "build"}" style="margin:1rem 0"><b>${bad.length ? `Nobody on this team beats ${plural(bad.length, "opponent")} with one shield each` : "There is an answer to every top opponent"}</b>${bad.length ? `<div class="chips" style="margin-top:.5rem">${bad.slice(0, 12).map(x => `<span class="chip">${oppPic(x.opp)}${esc(oppName(x.opp))}</span>`).join("")}</div>` : ""}</div>
  <div class="row" style="margin-bottom:.8rem"><input type="text" id="foe" list="dl-species" placeholder="Add an opponent you keep meeting" aria-label="Add an opponent" style="width:19rem"></div>
  <div class="tablewrap"><table><thead><tr><th>Opponent</th>${r.team.map(t => `<th>${esc(sp(t.form).n)}</th>`).join("")}</tr></thead><tbody>${r.rows.map(x => `<tr><td><div class="who">${oppPic(x.opp)}<div><b>${esc(oppName(x.opp))}</b><div class="small muted">#${x.pos} · ${(x.moves || []).map(mv).map(esc).join(", ")}</div></div></div></td>${x.r.map(q => `<td>${wl(q)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="small muted" style="margin-top:.6rem">W is a win and L a loss, with 0, 1 and 2 shields from left to right. Both sides start with full health and no energy.</p>`;
}

/* ---------- compare ---------- */
const monText = v => `${nm(v)}${sex(v)} CP ${v.cp}, ${v.a}/${v.d}/${v.s}`;
function compare() {
  const l = active(), c = ui.cmp;
  main.innerHTML = head("Compare", "Two of your Pokémon side by side. The better number in each row is marked.") + `<div class="two">${[0, 1].map(i => `<input type="text" list="dl-mons" data-cmp="${i}" autocomplete="off" aria-label="${i ? "Second" : "First"} Pokémon" placeholder="Type a name or CP" value="${c[i] && V.get(c[i]) ? esc(monText(V.get(c[i]))) : ""}">`).join("")}</div><datalist id="dl-mons">${l.slice().sort((a, b) => a.name.localeCompare(b.name) || b.cp - a.cp).map(v => `<option value="${esc(monText(v))}">`).join("")}</datalist><div id="cmpout" style="margin-top:1.2rem"></div>`;
  const a = V.get(c[0]), b = V.get(c[1]);
  if (a && b) run(() => cmpOut(a, b)); else if (a) {
    const same = l.filter(v => v.id !== a.id && sp(v.species).y === sp(a.species).y).sort((x, y) => y.cp - x.cp).slice(0, 24);
    $("#cmpout").innerHTML = same.length ? `<div class="panel"><h2>Others in the same family</h2><div class="chips" style="margin-top:.6rem">${same.map(v => `<button class="chip" data-vs="${v.id}">${pic(v.species, v)}<span><b>${esc(nm(v))}</b> CP ${n0(v.cp)} <span class="muted">${v.a}/${v.d}/${v.s}</span></span></button>`).join("")}</div></div>` : "";
  } else $("#cmpout").innerHTML = empty("Choose the first Pokémon.");
}
async function cmpOut(a, b) {
  const [x, y] = await Promise.all([api("mon?id=" + a.id), api("mon?id=" + b.id)]);
  if (!$("#cmpout")) return;
  const rows = [], add = (l, p, q, n = null, low) => { const w = n && n[0] !== n[1] ? (n[0] > n[1]) !== !!low ? 0 : 1 : -1; rows.push(`<tr><th scope="row">${l}</th>${[p, q].map((t, i) => `<td class="${w === i ? "best" : ""}">${t}${w === i ? ' <span aria-label="better">✓</span>' : ""}</td>`).join("")}</tr>`); };
  add("What to do", badge(a), badge(b));
  add("Best use", `<span class="small">${esc(a.head)}</span>`, `<span class="small">${esc(b.head)}</span>`);
  add("CP", n0(a.cp), n0(b.cp), [a.cp, b.cp]);
  add("Level", a.bad ? "?" : a.level, b.bad ? "?" : b.level, [a.level, b.level]);
  add("IVs", ivs(a), ivs(b), [a.pct, b.pct]);
  add("Moves", [a.fast, a.charged, a.charged2].filter(Boolean).map(mv).map(esc).join(", ") || "Not recorded", [b.fast, b.charged, b.charged2].filter(Boolean).map(mv).map(esc).join(", ") || "Not recorded");
  const c40 = d => `${n0(d.to40.dust)} stardust, ${n0(d.to40.candy)} candy`;
  add("To level 40", c40(x), c40(y), [x.to40.dust, y.to40.dust], true);
  const forms = [...new Set([...x.forms, ...y.forms].map(f => f.form))].filter(f => x.forms.some(z => z.form === f) && y.forms.some(z => z.form === f));
  for (const f of forms) {
    const p = x.forms.find(z => z.form === f), q = y.forms.find(z => z.form === f), n = esc(sp(f).n);
    add(`${n} at level 40`, `CP ${n0(p.cp40)}`, `CP ${n0(q.cp40)}`, [p.cp40, q.cp40]);
    for (const r of p.raid || []) { const s = (q.raid || []).find(z => z.type === r.type); if (s) add(`${n} in ${esc(r.type)} raids`, Math.round(r.score) + "%", Math.round(s.score) + "%", [r.score, s.score]); }
    for (const l of p.leagues) { const m = q.leagues.find(z => z.league === l.league); if (m && l.score && (!/Little/.test(l.league) || S.settings.littleCup)) { const t = z => z.over ? "CP too high" : `IV rank ${n0(z.iv.rank)}`; add(`${n} in ${l.league}`, t(l), t(m), [l.over ? 1e9 : l.iv.rank, m.over ? 1e9 : m.iv.rank], true); } }
  }
  if (!forms.length) for (const [d, i] of [[x, 0], [y, 1]]) for (const f of d.forms) if (f.raid?.length) add(`${esc(sp(f.form).n)} in raids`, ...[0, 1].map(j => j === i ? f.raid.map(r => `${type(r.type)} ${Math.round(r.score)}%`).join(" ") : ""));
  $("#cmpout").innerHTML = `<div class="tablewrap cmp"><table><thead><tr><th></th>${[a, b].map(v => `<th>${who(v)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}

/* ---------- wish list ---------- */
const yours = u => u.best < 1 ? "you have none yet" : `your best once built ${Math.round(u.best)}%${u.sixth < 1 ? "" : `, your sixth ${Math.round(u.sixth)}%`}`;
const wishRole = u => u.pct > u.best || u.pct >= 80 ? `be a strong ${typeName(u.type)} attacker` : `join your best six for ${typeName(u.type)}`;
function wish() {
  const ty = Object.entries(S.report.strength).sort((a, b) => a[1].now - b[1].now), w = S.report.wishes, nowW = w.filter(x => x.where?.length), rest = w.filter(x => !x.where?.length);
  const card = x => `<div class="panel"><div class="who">${pic(x.species, { size: "mid", shadow: x.shadow })}<div><h3 style="font-size:1.1rem">${x.shadow ? "Shadow " : ""}${esc(sp(x.species).n)}</h3>${x.uses.map(u => `<div class="small" style="margin-top:.25rem">${type(u.type)} ${Math.round(u.pct)}% <span class="muted">· ${yours(u)}</span></div>`).join("")}${x.where?.length ? `<p class="small good" style="margin-top:.4rem">${x.where.map(esc).join(". ")}</p>` : ""}${x.how ? `<p class="small" style="margin-top:.4rem">${esc(x.how)}.</p>` : ""}</div></div></div>`;
  main.innerHTML = head("Wish list", "Strong Pokémon you do not have, sorted by how much they would add to your raid teams.") +
    `<section style="margin-top:0"><h2>You can get these now or soon</h2><div class="grid wide">${nowW.map(card).join("") || empty("Nothing you need is in raids, with Team Rocket or in the calendar.")}</div></section>
  <section><h2>Watch for these</h2><p class="muted" style="margin-bottom:.8rem">Not in the current calendar. They usually come back in raids.</p><div class="grid wide">${rest.slice(0, 18).map(card).join("")}</div></section>
  <section><h2>Your raid strength by type</h2><p class="muted" style="margin-bottom:.8rem">Average of your best six, weakest type first. 100% means six of the best ordinary attackers in the game.</p><div class="panel strength">${ty.map(([t, s]) => `<button class="line" data-rtype="${t}">${type(t)}<span class="grow">${meter(s.now, "var(--build)")}<span style="display:block;margin-top:3px">${meter(s.built, "color-mix(in srgb,var(--evolve) 55%,transparent)")}</span></span><span class="small num" style="width:7rem">${Math.round(s.now)}% → ${Math.round(s.built)}%</span></button>`).join("")}</div><p class="small muted" style="margin-top:.6rem">Solid bar: today. Faint bar: once the ones you own are evolved and at level 40.</p></section>`;
}

/* ---------- events ---------- */
const EV = { "community-day": "Community Day", "raid-hour": "Raid hour", "raid-day": "Raid day", "raid-battles": "Raids", "max-mondays": "Max Monday", "max-battles": "Max Battle Day", "go-battle-league": "Battle League", "pokemon-spotlight-hour": "Spotlight hour", "pokemon-go-tour": "GO Tour", "choose-your-path": "Research", "go-rocket-takeover": "Team Rocket", "timed-research": "Research", "go-pass": "GO Pass", season: "Season", event: "Event" };
function events() {
  const mine = new Map(S.report.events.map(e => [e.name + e.start, e])), r = reasons();
  // What it pays extra for everybody, and what there is to do and to find.
  const more = e => {
    if (e.kind === "community-day" || e.kind === "pokemon-spotlight-hour") return "";
    const b = (e.bonuses || []).filter(t => !/^Paid ticket|GO Pass Deluxe/.test(t)), x = [b.length ? `<b>Extra:</b> ${b.slice(0, 4).map(esc).join(" · ")}${b.length > 4 ? ` · ${b.length - 4} more` : ""}` : "", esc(e.note || ""), ...spotLines(e, r)].filter(Boolean);
    return x.map(t => `<div class="small" style="margin-top:.2rem">${t}</div>`).join("");
  };
  const l = (S.calendar || []).filter(e => new Date(e.end) > now() && e.kind !== "season" && (!ui.evmine || mine.get(e.name + e.start)?.yours?.length)).sort((a, b) => a.start.localeCompare(b.start));
  const line = e => { const m = mine.get(e.name + e.start); return `<div class="line evline">${e.species?.length ? pic(e.species[0]) : '<img src="ball.svg" alt="" width="48" height="48" style="opacity:.6">'}<div class="grow"><b>${esc(e.name.split(" | ")[0])}</b><div class="small muted"><span class="tag">${EV[e.kind] || "Event"}</span> ${e.start.slice(0, 10) === e.end.slice(0, 10) ? `${when(e.start)}, ${evHours(e)}` : `${when(e.start)} to ${when(e.end)}`}${e.link ? ` · ${ext(e.link, "Details", "")}` : ""}${m?.yours?.length ? ` · you have ${m.yours.length}. ${esc(m.tip)}` : ""}${evHelp(e) ? `${m?.yours?.length && m.tip ? " " : " · "}${esc(evHelp(e))}` : ""}</div>${more(e)}</div>${/^raid/.test(e.kind) && e.species?.length ? nextBtn(usefulFirst(e)[0], e, "My team") : e.kind === "community-day" ? '<a class="btn sm" href="#cd">My plan</a>' : e.kind === "go-battle-league" ? '<a class="btn sm" href="#pvp">My picks</a>' : ""}</div>`; };
  const cur = l.filter(e => new Date(e.start) <= now()), soon = l.filter(e => new Date(e.start) > now()), months = new Map();
  for (const e of soon) { const k = new Date(e.start).toLocaleDateString("en-US", { month: "long", year: "numeric" }); months.set(k, [...(months.get(k) || []), e]); }
  main.innerHTML = head("Events", "Everything announced so far, and what it means for your Pokémon.", `<label class="c"><input type="checkbox" id="evmine" ${ui.evmine ? "checked" : ""}> Only events for Pokémon I have</label>`) +
    `<p class="small muted" style="margin-bottom:.8rem">${liveText()}</p><section style="margin-top:0"><h2>On now</h2><div class="panel">${cur.map(line).join("") || '<p class="muted">Nothing right now.</p>'}</div></section>${calendarBox()}${[...months].map(([k, x]) => `<section><h2>${k}</h2><div class="panel">${x.map(line).join("")}</div></section>`).join("")}${linkBox()}`;
}

/* ---------- trades ---------- */
function trades() {
  const g = k => S.report.trades.filter(t => t.kind === k), line = t => { const v = V.get(t.id); return `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button> <span class="small muted">${v.a}/${v.d}/${v.s}</span><div class="small muted">${esc(t.why)}</div></div><button class="btn sm" data-lock="keep" data-id="${v.id}">Keep it</button></div>`; };
  const a = g("evolve"), b = g("reroll");
  return `<p class="muted" style="max-width:72ch;margin-bottom:1rem">These are on your spares list, but a trade does more than a transfer. Both sides still get candy, and a trade gives new random IVs. A lucky trade has at least 12 in each and costs half the stardust to power up.</p>
  <div class="two"><div class="panel"><div class="row between"><h2>Free evolution after a trade</h2>${a.length ? findBtn(a.map(t => t.id)) : ""}</div><p class="small muted">Swap these with someone who has the same kind, and both evolve without candy.</p>${a.map(line).join("") || '<p class="muted">None among your spares.</p>'}</div>
  <div class="panel"><div class="row between"><h2>Worth a second chance at IVs</h2>${b.length ? findBtn(b.map(t => t.id)) : ""}</div><p class="small muted">Good species, but these have low IVs. Swap like for like and one may come back great.</p>${b.map(line).join("") || '<p class="muted">None among your spares.</p>'}</div></div>
  <p class="small muted" style="margin-top:.8rem">Shadows and mythical Pokémon cannot be traded, except Meltan and Melmetal. Each one can only be traded once. Legendary, shiny and new-to-the-Pokédex Pokémon count as a Special Trade: one a day, and more stardust.</p>`;
}

/* ---------- screenshots ---------- */
function shotsTab() {
  return `<div class="panel stack drop" id="drop"><h2>Add from screenshots</h2><p class="muted" style="max-width:72ch">In the game, open a Pokémon and tap the appraisal button, just above the menu button at the bottom. When the three bars show, take a screenshot. Do as many as you like, then choose them all here${remote ? "" : ", drag them in, or paste one"}. They are read on this ${remote ? "phone" : "computer"} and not sent anywhere. Check the numbers before adding them.</p><p class="muted small" style="max-width:72ch">To add the moves too, close the appraisal, scroll down until the attacks show, and take a second screenshot right after the first. The two are matched by themselves. If the candy and stardust show on it, those are filled in as well. A picture without the three bars only updates candy.</p><div class="row"><label class="btn main" tabindex="0">Choose screenshots<input type="file" id="shots" accept="image/*" multiple hidden></label><span id="shotstat" class="muted" role="status"></span></div></div><div id="shotlist" style="margin-top:1.2rem"></div>`;
}
async function addShots(files) {
  files = [...files].filter(f => /^image\//.test(f.type) || /\.(png|jpe?g|webp|heic)$/i.test(f.name)); if (!files.length) return toast("Those are not pictures");
  if (ui.reading) return toast("Still reading the last ones");
  // Phones number their pictures, so name order is the order they were taken in. The moves follow their Pokémon.
  files.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  ui.reading = true; const failed = [];
  try {
    for (const [i, f] of files.entries()) {
      const st = $("#shotstat"); if (st) st.textContent = `Reading ${i + 1} of ${files.length}…`;
      try {
        const { page: pg, ...x } = await Shots.read(f), st = keepStock(pg.stock), last = ui.shots[ui.shots.length - 1];
        // The candy tells whose page it is. When it is not the one before, only the candy is taken.
        const mv = st && (!last?.species || sp(last.species).y !== st) ? "stock" : attachMoves(pg.lines);
        if (mv === "ok" || mv === "stock" || !mv && st) { shotList(); continue; }
        if (mv) throw new Error(mv);
        const [m] = await api("read", [x]);
        ui.shots.push({ ...x, ...m, name: m.species ? sp(m.species).n : "", cp: m.species || x.cps.length ? m.cp : "", go: m.same ? "skip" : m.sure && m.older?.length === 1 && V.get(m.older[0])?.species === m.species ? m.older[0] : "add", key: ++ui.shotkey });
      } catch (e) { failed.push(`${f.name}: ${e.message}`); }
      if (page === "add" && ui.addtab === "shots") shotList();
    }
  } finally { ui.reading = false; const st = $("#shotstat"); if (st) st.textContent = ""; shotList(); }
  if (failed.length) toast(`Could not read ${failed.slice(0, 3).join("; ")}`);
}
function shotState(x) {
  if (x.go === "skip" && x.same) return '<span class="muted">Already on your list</span>';
  if (!x.species) return '<span class="warn">Type the name</span>';
  if (!x.bars && !x.touched) return '<span class="warn">No appraisal bars found. Fill in the IVs</span>';
  if (!x.sure) return '<span class="warn">Please check: the numbers do not quite fit</span>';
  return '<span class="good">✓ Name, CP and IVs fit</span>';
}
function shotList() {
  const l = ui.shots, n = l.filter(x => x.go !== "skip").length, el = $("#shotlist"); if (!el) return;
  const up = l.filter(x => !["add", "skip"].includes(x.go)).length, c = stockCount();
  el.innerHTML = l.length || c ? `${l.length ? `<p class="muted" style="margin-bottom:.8rem">${[[n - up, "new"], [up, "to update"], [l.length - n, "already up to date"]].filter(x => x[0]).map(x => x.join(" ")).join(", ")}</p>` : ""}<div class="stack">${stockPanel()}${l.map(x => `<div class="panel shot" data-k="${x.key}"><button class="thumb" data-zoom="${x.key}" aria-label="Show the screenshot"><img src="${x.thumb}" alt=""></button><div class="grow"><div class="shotgrid"><label class="f nm">Pokémon<input type="text" list="dl-species" data-s="name" autocomplete="off" value="${esc(x.name)}"></label>${[["cp", "CP", 9999], ["a", "Attack", 15], ["d", "Defense", 15], ["s", "HP", 15]].map(([k, t, m]) => `<label class="f">${t}<input type="number" inputmode="numeric" data-s="${k}" min="0" max="${m}" value="${x[k]}"></label>`).join("")}</div>
    <div class="row" style="margin-top:.6rem"><label class="c"><input type="checkbox" data-s="shiny" ${x.shiny ? "checked" : ""}> Shiny</label><label class="c"><input type="checkbox" data-s="lucky" ${x.lucky ? "checked" : ""}> Lucky</label><label class="c"><input type="checkbox" data-s="shadow" ${x.shadow ? "checked" : ""}> Shadow</label><select data-s="go" aria-label="What to do" style="width:auto;max-width:100%"><option value="add" ${x.go === "add" ? "selected" : ""}>Add as new</option>${[...(x.older || []), x.same].map(i => V.get(i)).filter(Boolean).map(v => `<option value="${v.id}" ${x.go === v.id ? "selected" : ""}>Update my ${esc(v.name)} CP ${v.cp}</option>`).join("")}<option value="skip" ${x.go === "skip" ? "selected" : ""}>Skip</option></select><span class="small state">${shotState(x)}</span></div>
    ${shotMoves(x).length ? `<div class="row small" style="margin-top:.5rem"><span class="muted">Moves</span><b>${shotMoves(x).map(m => esc(D.moves[m].n)).join(", ")}</b><button class="btn sm" data-nomoves="${x.key}">Leave out</button></div>` : ""}
    ${x.others?.length ? `<div class="row small" style="margin-top:.5rem"><span class="muted">Could also be</span>${x.others.map(o => `<button class="btn sm" data-other="${o}">${esc(sp(o).n)}</button>`).join("")}</div>` : ""}</div></div>`).join("")}</div><div class="panel sticky row between"><b>${[n && plural(n, "Pokémon", "Pokémon"), c && plural(c, "count")].filter(Boolean).join(" and ") || "Nothing"} to save</b><div class="row"><button class="btn" data-act="clearshots">Clear the list</button><button class="btn main" data-act="saveshots" ${n + c && !ui.reading ? "" : "disabled"}>${ui.reading ? "Still reading…" : "Save them"}</button></div></div>` : "";
}
async function shotEdit(t) {
  const box = t.closest("[data-k]"), x = ui.shots.find(s => s.key === +box.dataset.k), k = t.dataset.s;
  if (t.type === "checkbox") x[k] = t.checked; else if (k === "go") { x.go = t.value; return shotList(); } else x[k] = k === "name" ? t.value : t.value === "" ? "" : +t.value;
  if (["shiny", "shadow", "lucky"].includes(k)) return;
  if ("ads".includes(k)) x.touched = true;
  x.species = byName.get(String(x.name).trim().toLowerCase()) || "";
  if (!shotMoves(x).every(m => canKnow(x.species).includes(m))) x.fast = x.charged = x.charged2 = "";
  if (x.species) {
    const [m] = await api("read", [{ species: x.species, cps: [+x.cp || 0], a: +x.a, d: +x.d, s: +x.s }]);
    Object.assign(x, { sure: m.sure, same: m.same, older: m.older });
  }
  box.querySelector(".state").innerHTML = shotState(x);
}
async function saveShots() {
  const l = ui.shots.filter(x => x.go !== "skip");
  for (const x of l) if (!x.species) throw new Error("One of them still needs a name. Pick it from the suggestions, or choose Skip.");
  const before = new Set(S.report.views.map(v => v.id));
  setState(await api("addmany", { ...stockData(), mons: l.map(x => ({ species: x.species, typed: sp(x.species).n, cp: +x.cp, a: +x.a, d: +x.d, s: +x.s, shiny: !!x.shiny, shadow: !!x.shadow, lucky: !!x.lucky, fast: x.fast || "", charged: x.charged || "", charged2: x.charged2 || "", update: x.go === "add" ? "" : x.go })) }));
  const ids = new Set(l.filter(x => x.go !== "add").map(x => x.go)), done = S.report.views.filter(v => !before.has(v.id) || ids.has(v.id));
  ui.shots = []; ui.stock = {}; ui.dust = null; render(true);
  if (!l.length) return toast(S.undo, true);
  $("#shotlist").innerHTML = `<div class="panel"><h2>Saved. Here is the verdict</h2>${done.map(v => `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button><div class="small muted">${esc(v.head)}</div></div>${badge(v)}</div>`).join("")}</div>`;
  toast(S.undo, true);
}

/* ---------- what if ---------- */
function whatIfBox(v, d) {
  if (v.bad) return "";
  const f = d.forms[d.forms.length - 1]?.form, start = Math.min(50, Math.max(v.level + .5, v.level < 40 ? 40 : 50));
  return `<div id="whatif" data-id="${v.id}"><h3 style="margin-bottom:.6rem">What if I power it up?</h3><div class="panel" style="background:var(--panel2)"><div class="row"><label class="f" style="flex:1 1 9rem">As<select name="form">${d.forms.map(x => `<option value="${x.form}" ${x.form === f ? "selected" : ""}>${esc(sp(x.form).n)}</option>`).join("")}</select></label><label class="f" style="flex:2 1 12rem">To level <output>${start}</output><input type="range" name="level" min="${Math.min(50, v.level)}" max="50" step="0.5" value="${start}"></label></div><div class="out small" style="margin-top:.7rem;min-height:5.5rem"></div></div></div>`;
}
let whatT;
function whatIfRun() {
  const b = $("#whatif"); if (!b) return;
  const id = b.dataset.id, form = b.querySelector("select").value, level = b.querySelector("input").value;
  b.querySelector("output").textContent = level;
  clearTimeout(whatT); whatT = setTimeout(() => run(async () => {
    const w = await api(`whatif?id=${id}&form=${form}&level=${level}`), v = V.get(id); if (!b.isConnected || !v) return;
    const c = S.candy?.[sp(v.species).y], fits = Object.entries(w.fits).filter(([k, x]) => x && (!/Little/.test(k) || S.settings.littleCup)).map(x => x[0]);
    b.querySelector(".out").innerHTML = `<p><b>CP ${n0(w.cp)}</b> · ${w.hp} HP · ${n0(w.cost.dust)} stardust, ${n0(w.cost.candy)} candy${w.cost.xl ? `, ${n0(w.cost.xl)} XL candy` : ""}${c ? ` <span class="muted">(you have ${n0(c.n)}${w.cost.xl ? ` and ${n0(c.xl)} XL` : ""})</span>` : ""}</p><p>${w.raid.map(r => `${type(r.type)} ${Math.round(r.score)}%`).join(" &nbsp;")}</p><p class="muted">Can enter ${fits.join(", ")}</p>${form === v.species && +level > v.level ? `<button class="btn sm" style="margin-top:.5rem" data-act="powered" data-id="${id}" data-level="${level}">I powered it up to level ${level}</button>` : ""}`;
  }), 90);
}

/* ---------- phone ---------- */
async function phoneBox() {
  const el = $("#phonebox"); if (!el) return;
  const p = await api("phone"); phoneShow(p);
}
function phoneShow(p) {
  const el = $("#phonebox"); if (!el) return;
  el.innerHTML = p.on ? (p.urls.length ? `<div class="row" style="align-items:flex-start;gap:1.2rem"><svg class="qr" viewBox="0 0 ${p.size} ${p.size}" role="img" aria-label="QR code that opens the phone view"><rect width="100%" height="100%" fill="#fff"/><path d="${p.qr}" fill="#000"/></svg><div class="stack" style="flex:1 1 13rem"><p><b>Point the phone's camera at this code.</b> The phone must be on the same Wi-Fi.</p><p class="small">Or open <b>${esc(p.urls[0])}</b> and enter PIN <b class="pin">${esc(p.pin)}</b></p>${p.urls.length > 1 ? `<p class="small muted">If that does not open, try ${p.urls.slice(1).map(esc).join(" or ")}</p>` : ""}</div></div>` : '<p class="warn">This computer is not connected to a home network right now.</p>') + `<p class="small muted">The first time, Windows asks whether PoGo Manager may use the network. Choose Allow for private networks. The phone view works while this window is open, and only at home. From the phone you can look things up, add catches and mark upgrades. Deleting, importing and settings stay here.</p><div class="row"><button class="btn" data-phone="off">Turn off</button><button class="btn" data-phone="new">New PIN</button></div>`
    : `${p.error ? `<p class="warn">${esc(p.error)}</p>` : ""}<p class="muted">Open this program on a phone at home, for adding screenshots straight from the phone and checking catches while playing. It stays off until you turn it on, needs a PIN, and only answers devices on your own Wi-Fi. Use it on your home network, not on public Wi-Fi.</p><div class="row"><button class="btn main" data-phone="on">Turn on</button></div>`;
}
