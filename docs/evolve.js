"use strict";
/* Should it evolve? The answer comes from the engine (v.evo); this shows it on the card, in the list and
   on its own tab of the build plan. Evolving cannot be undone in the game, so the warnings come first. */
const EVOS = { yes: ["Evolve", "build"], wait: ["Wait", "wait"], dex: ["Pokédex", "evolve"], other: ["Another one", "keep"], later: ["Not now", "keep"], no: ["No", "transfer"], check: ["Check it", "wait"] };
const evoIs = (v, ...k) => !!v.evo && k.includes(v.evo.answer);
const evoName = x => x.to ? esc(sp(x.to).n) : "";
const evoVia = x => x.via?.length ? `, by way of ${andList(x.via.map(s => esc(sp(s).n)))}` : "";
// For the list: the answer, and what it becomes.
const evoCell = v => v.evo ? `<span class="v ${EVOS[v.evo.answer][1]}">${EVOS[v.evo.answer][0]}</span>${evoIs(v, "yes", "wait", "dex") ? `<div class="small muted">into ${evoName(v.evo)}</div>` : ""}` : "";
const evoRank = v => v.evo ? Object.keys(EVOS).indexOf(v.evo.answer) : 9;

/* Everything the evolution takes, one by one, and whether it is there. */
const TAKEN = { yes: ["✓", "good", "There"], no: ["✕", "warn", "Missing"], ask: ["?", "muted", "Not counted"], do: ["•", "", "To do"] };
function takesList(v) {
  const x = v.evo, fam = sp(v.species).y; if (!x.takes?.length) return "";
  const all = x.takes.every(t => t.have !== "no" && t.have !== "ask"), first = all && x.pay?.can === "short"; // counted, but promised to another step
  return `<h3>What it takes</h3><ul class="takes">${x.takes.map(t => { const [i, c, say] = TAKEN[t.have], candy = / candy$/.test(t.text); return `<li><span class="${c}" role="img" aria-label="${say}">${i}</span><span>${esc(t.text)}${candy ? ` · ${candyBtn(fam)}` : t.have === "ask" ? ` · ${remote && !onApp ? "not counted yet" : `<a href="#${onApp ? "app" : "settings"}">Enter how many you have</a>`}` : t.note ? ` · <span class="muted">${esc(t.note)}</span>` : ""}</span></li>`; }).join("")}</ul>${first ? `<p class="small warn">You have it, but steps that do more for you need it first.</p>` : ""}${x.pay?.can === "rare" && x.pay.rare ? `<p class="small"><span class="rarecandy">Its own candy is not enough.</span> The rest would take ${rareAmount(x.pay.rare)}.</p>` : ""}`;
}
function evoDay(v) {
  const x = v.evo, on = x.today && S.report.community.find(c => c.on && c.picks.some(p => p.id === v.id));
  if (on) return `<p class="small"><b>${esc(on.name)}</b>: on now, until ${hour(on.end)}. <a href="#cd">See the plan</a></p>`;
  if (!x.until) return "";
  const l = S.report.community.filter(c => c.start === x.until), c = l.find(c => c.picks?.some(p => p.id === v.id)) || l[0];
  return `<p class="small">${c ? `<b>${esc(c.name)}</b>: ` : ""}${new Date(x.until).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${c ? `, ${evHours({ ...c, kind: "community-day" })}. <a href="#cd">See the plan</a>` : ""}</p>`;
}
/* For some days after a Community Day: did he evolve the ones that were picked? The list cannot know, and
   as long as it does not, nothing of that family is let go. One tap for each. */
const askOf = id => { for (const c of S.report.asked || []) { const p = c.picks.find(p => p.id === id); if (p) return { c, p }; } };
const askBtns = ({ c, p }) => `<div class="row" style="margin-top:.5rem"><button class="btn sm main" style="white-space:normal;text-align:left" data-act="cdyes" data-id="${p.id}">Yes, it is ${/^[AEIOU]/.test(sp(p.form).n) ? "an" : "a"} ${esc(sp(p.form).n)} with ${esc(p.move)}</button><button class="btn sm" data-act="cdno" data-id="${p.id}" data-day="${c.start.slice(0, 10)}">No</button><button class="link small" data-act="evolve" data-id="${p.id}" data-form="${p.form}">Evolved, but with another move</button></div>`;
const askCard = () => (S.report.asked || []).map(c => `<section class="asked" style="margin-bottom:1.5rem"><div class="panel"><h2>Did you evolve ${c.picks.length === 1 ? "this one" : "these"} on ${new Date(c.start).toLocaleDateString("en-US", { month: "long", day: "numeric" })}?</h2><p class="small muted">${esc(c.name)} is over.${S.candy?.[sp(c.species[0]).y] ? " With a yes, the candy it took goes off your count." : ""} Until you answer, or until ${new Date(new Date(c.end).getTime() + D.askDays * 864e5).toLocaleDateString("en-US", { month: "long", day: "numeric" })}, none of that family is on the transfer list.</p>${c.picks.map(p => { const v = V.get(p.id); return `<div class="line">${pic(p.form, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button> <span class="small muted">${v.a}/${v.d}/${v.s}</span>${askBtns({ c, p })}</div></div>`; }).join("")}</div></section>`).join("");
// The next question moves to the same spot, so the second click of a double click must not answer it.
const askTap = f => async b => { if (performance.now() - (askTap.at || -999) < 800) return; askTap.at = performance.now(); await f(b.dataset); drawer.close(); askTap.at = performance.now(); };
// The move that a Community Day teaches, while it is on.
const dayMove = t => S.report.community.filter(c => c.on).flatMap(c => c.learn || []).find(l => l.species === t)?.move;
/* The panel on a Pokémon's card. */
function evoCard(v) {
  const x = v.evo; if (!x || askOf(v.id)) return ""; // the question is in the panel above
  const [, c] = EVOS[x.answer], why = (x.why || []).filter(w => w !== v.head && !(v.why || []).some(y => w !== y && w.endsWith(y))), o = x.other && V.get(x.other), yes = evoIs(v, "yes", "wait", "dex");
  return `<div class="say ${c} evobox"><h3>Should you evolve it?</h3><div class="who">${x.to ? pic(x.to, v) : ""}<div><b class="evohead">${esc(x.head)}</b>${x.to ? `<div class="small">${yes ? `Into ${evoName(x)}${evoVia(x)}` : `It would become ${evoName(x)}`}${x.cp ? `, CP ${n0(x.cp)} right after` : ""}</div>` : ""}</div></div>
    ${why.length ? `<ul>${why.map(w => `<li>${esc(w)}.</li>`).join("")}</ul>` : ""}${evoDay(v)}
    ${takesList(v)}${x.care?.length ? `<h3>${yes ? "Before you press Evolve" : "Also"}</h3><ul>${x.care.map(w => `<li class="${/exclusive|own note|costume|Stop at/.test(w) ? "warn" : ""}">${esc(w)}.</li>`).join("")}</ul>` : ""}
    ${o ? `<h3>${x.answer === "other" || /another one/.test(x.head) ? "This one goes first" : v.verdict === "transfer" ? "This one stays" : "The one you have"}</h3><div class="row">${chip(o)}${evoIs(o, "wait") ? `<span class="small muted">${esc(o.evo.head)}</span>` : ""}</div>` : ""}
    ${yes && x.answer !== "wait" && V.get(v.id) === v ? `<p style="margin-top:.8rem"><button class="btn sm" data-act="evolve" data-id="${v.id}" data-form="${x.to}">I evolved it</button></p>` : ""}</div>`;
}
/* When he marks an evolution that was not advised, he may not have pressed the button yet. */
function evoWarn(v, to) {
  const x = v.evo; if (!x || !v.id || askOf(v.id)) return ""; // he was asked whether he did it
  const ok = evoIs(v, "yes", "dex") && (!to || x.to === to || x.via?.includes(to)), lose = (x.care || []).filter(w => /exclusive|own note/.test(w));
  if (ok && !lose.length) return "";
  return `<div class="say wait" style="margin:.8rem 0"><b>Not evolved yet? Then look at this first.</b><ul>${ok ? "" : `<li>The advice for this one: ${esc(x.head)}${evoIs(v, "yes", "wait", "dex") && x.to ? `, into ${evoName(x)}` : ""}.</li>`}${lose.map(w => `<li>${esc(w)}.</li>`).join("")}</ul></div>`;
}

// One line for a number of the Pokédex. There are many of these.
const dexRow = v => { const x = v.evo, p = x.pay; return `<div class="line">${pic(x.to, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)} → ${evoName(x)}</button>${/later/.test(x.head) ? ' <span class="tag on">Useful later too</span>' : ""}<div class="small muted">${x.dex.map(d => "#" + d).join(" and ")}${x.via?.length ? evoVia(x) : ""}${x.takes?.some(t => t.have === "do") ? `. ${esc(x.takes.filter(t => t.have === "do").map(t => t.text).join(". "))}` : ""}</div><div class="small">${p.candy ? `<b>${n0(p.candy)}</b> candy. ` : ""}${canText(p)}</div></div><button class="btn sm" data-act="evolve" data-id="${v.id}" data-form="${x.to}">I evolved it</button></div>`; };

/* ---------- the tab of the build plan ---------- */
const PAYORDER = { yes: 0, task: 1, "": 2, rare: 3, short: 4 };
function evoLists() {
  const l = active().filter(v => v.evo), at = new Map(S.report.can.map((p, i) => [p.id, i])), of = k => l.filter(v => v.evo.answer === k), pay = v => PAYORDER[v.evo.pay.can || ""];
  const slow = v => v.evo.today ? -1 : /can wait/.test(v.evo.head) ? 1 : 0, place = v => at.get(v.id) ?? 998;
  return { l,
    yes: of("yes").sort((a, b) => slow(a) - slow(b) || pay(a) - pay(b) || place(a) - place(b)),
    wait: of("wait").sort((a, b) => (a.evo.until || "9").localeCompare(b.evo.until || "9") || (b.roles?.[0]?.score || 0) - (a.roles?.[0]?.score || 0)),
    dex: of("dex").sort((a, b) => pay(a) - pay(b) || a.evo.pay.candy / a.evo.dex.length - b.evo.pay.candy / b.evo.dex.length || a.evo.dex[0] - b.evo.dex[0]) };
}
function evoRow(v, i) {
  const x = v.evo, open = x.why.slice(0, x.answer === "dex" ? 1 : 2), rest = [...x.why.slice(open.length), ...(x.care || [])];
  return `<div class="panel plan"><span class="n">${i ?? ""}</span>${pic(x.to, v)}<div><div class="row"><button class="link" data-open="${v.id}">${esc(nm(v))} → ${evoName(x)}</button><span class="v ${EVOS[x.answer][1]}">${esc(x.head)}</span></div>
    <p class="small muted">Your CP ${n0(v.cp)}, ${v.a}/${v.d}/${v.s}${x.cp ? `. CP ${n0(x.cp)} right after${evoVia(x)}` : ""}</p>${open.map(w => `<p>${esc(w)}.</p>`).join("")}${evoDay(v)}
    ${x.answer === "wait" ? "" : `<p class="small">${canText(x.pay)}</p>`}
    ${rest.length || x.takes?.length > 1 ? `<details><summary>${x.care?.length ? "What it takes, and what to look out for" : "More about it"}</summary>${takesList(v)}${rest.length ? `<ul class="rules">${rest.map(w => `<li>${esc(w)}.</li>`).join("")}</ul>` : ""}</details>` : ""}</div>
    <div class="num small">${x.pay.candy ? `<b>${n0(x.pay.candy)}</b> candy` : "No candy"}${x.answer === "wait" ? "" : `<br><button class="btn sm" style="margin-top:.4rem" data-act="evolve" data-id="${v.id}" data-form="${x.to}">I evolved it</button>`}</div></div>`;
}
/* Many evolutions in one go, under a Lucky Egg. The game itself knows which ones can be paid for, so its
   own search word does that part, and nothing has to be counted here first. */
const EVOXP = 1000, NEWXP = 1000; // the same numbers as in the guides
// A task or a time of day does not fit into half an hour, and Zygarde changes its form with cells instead of evolving.
const inEgg = v => !v.evo.takes?.some(t => t.have === "do") && !v.species.startsWith("zygarde");
const evoSteps = v => 1 + (v.evo.via?.length || 0);
function eggPanel(yes, dex) {
  const l = [...yes, ...dex], free = l.filter(inEgg);
  if (free.length < 5) return "";
  const steps = free.reduce((n, v) => n + evoSteps(v), 0), fresh = free.reduce((n, v) => n + (v.evo.dex?.length || 0), 0), xp = steps * EVOXP + fresh * NEWXP;
  const ev = nextBoost("xp", b => /evol/i.test(b.t)), on = ev && new Date(ev.e.start) <= now();
  return `<section id="evoegg"><h2>Many at once, with a Lucky Egg</h2><div class="panel stack"><p>Every evolution gives ${n0(EVOXP)} XP, and a new Pokédex entry ${n0(NEWXP)} more. A Lucky Egg doubles both. All ${n0(free.length)} from this page that need no task come to <b>${n0(xp * 2)} XP</b> that way, against ${n0(xp)} without. You need the candy for them, and they do not all fit into one Lucky Egg, so start with the ones that help your teams.${countOf("Lucky Egg")}</p>
    <p>${ev ? `<b>${esc(ev.e.name)}</b> gives extra XP for evolving: ${esc(ev.b.t)}. ${on ? "It is on now." : `If you can wait, that pays the most: ${when(ev.e.start)}${ev.e.start.slice(0, 10) === ev.e.end.slice(0, 10) ? `, ${evHours(ev.e)}` : ` to ${when(ev.e.end)}`}.`}` : "No event with extra XP for evolving is announced for the next weeks."}</p>
    <ol class="steps"><li>Press a button below and copy a search text into the search box of your Pokémon storage. The end of it, <span class="code" style="padding:.05rem .35rem">evolve</span>, leaves only the ones that the game lets you evolve right now.</li><li>Mark them with the star, so that you find them quickly.</li><li>Turn on the Lucky Egg and evolve one after the other.</li></ol>
    <div class="row"><button class="btn main" data-act="evofind" data-k="yes">The ones that help your teams (${n0(yes.filter(v => free.includes(v)).length)})</button><button class="btn" data-act="evofind" data-k="dex">The ones for the Pokédex (${n0(dex.filter(v => free.includes(v)).length)})</button></div></div></section>`;
}
async function evoFind(k) {
  const l = evoLists()[k].filter(inEgg), bs = await api("search", { ids: l.map(v => v.id) });
  if (!bs.length) return toast("Nothing to look for");
  const box = t => `<div class="row" style="flex-wrap:nowrap"><div class="code" style="flex:1">${esc(t)}</div><button class="btn sm" data-copy="${esc(t)}">Copy</button></div>`, into = i => { const v = V.get(i); return v ? `<span class="tag">${esc(nm(v))} CP ${n0(v.cp)} → ${evoName(v.evo)}</span>` : ""; };
  modal.innerHTML = `<h2>Find them in the game</h2><p class="muted" style="margin:.4rem 0 1rem">${bs.length > 1 ? `Do these ${n0(bs.length)} one after the other. ` : ""}Each text shows only the ones below it that you have enough candy and items for. If the game shows nothing, none of them can evolve yet.</p>
    ${k === "dex" ? `<div class="say" style="margin-bottom:1rem"><b>All at once</b><p class="small" style="margin:.3rem 0 .6rem">This one shows everything that would give you a new Pokédex entry right now. Take the ones that are listed further down, and leave the rest.</p>${box("evolve&evolvenew")}</div>` : ""}
    <div class="stack">${bs.map((b, i) => `<div>${bs.length > 1 ? `<h3>Search ${i + 1} of ${bs.length}</h3>` : ""}${box(b.text + "&evolve")}<div class="chips" style="margin-top:.5rem">${b.ids.map(into).join("")}</div>${b.extra?.length ? `<p class="warn small" style="margin-top:.4rem">Careful: this can also show ${b.extra.map(id => V.get(id)).filter(Boolean).map(v => `${esc(v.name)} CP ${v.cp} (${v.a}/${v.d}/${v.s})`).join(", ")}, which should not evolve now.</p>` : ""}</div>`).join("")}</div>
    <p class="small muted" style="margin-top:1rem">Afterwards, press "I evolved it" here for each one, so your list stays right.</p><div class="row" style="margin-top:.6rem"><button class="btn" data-act="closemodal">Close</button></div>`;
  modal.showModal(); modal.scrollTop = 0;
}
function evoTab() {
  const { l, yes, wait, dex } = evoLists(), ready = yes.filter(v => v.evo.pay.can === "yes").length, dexnow = dex.filter(v => v.evo.pay.can === "yes"), rest = l.length - yes.length - wait.length - dex.length, max = yes.filter(v => v.verdict !== "evolve").length;
  if (!l.length) return empty("Nothing on your list can evolve.");
  const more = (k, x, n) => ui[k] || x.length <= n ? "" : `<p style="text-align:center;margin-top:1rem"><button class="btn" data-act="evomore" data-k="${k}">Show ${n0(x.length - n)} more</button></p>`, cut = (k, x, n) => x.slice(0, ui[k] ? 999 : n);
  const sec = (id, t, h, x, k, n) => x.length ? `<section id="${id}"><h2>${t} (${n0(x.length)})</h2><p class="muted" style="margin:.3rem 0 .8rem;max-width:70ch">${h}</p>${k === "evod" ? `<div class="grid wide dexgrid">${cut(k, x, n).map(dexRow).join("")}</div>` : `<div class="stack">${cut(k, x, n).map((v, i) => evoRow(v, i + 1)).join("")}</div>`}${more(k, x, n)}</section>` : "";
  return `<div class="panel"><p><b>${plural(l.length, "Pokémon", "Pokémon")} of yours can still evolve.</b> ${n0(yes.length)} should${max && max < yes.length ? `: ${n0(yes.length - max)} for your raid and battle teams, and ${n0(max)} only for Max Battles` : ""}. ${ready ? `You can do ${n0(ready)} of them right now. ` : ""}${n0(wait.length)} should wait for something. ${n0(dex.length)} are worth it once, for your Pokédex. The other ${n0(rest)} are better left as they are for now.</p><p class="small muted">Evolving cannot be undone in the game. Open a Pokémon to see its answer before you press the button. A Pokémon that is not on this page has its reason on its card.</p></div>
  ${sec("evoyes", "Evolve these", "They make one of your teams better. The ones you can pay for come first.", yes, "evoy", 12)}
  ${countForm(yes.map(v => v.evo.pay))}
  ${eggPanel(yes, dex)}
  ${sec("evowait", "Evolve these later", "The right ones, but not the right moment. Evolved now, they would miss their best move or have no use yet.", wait, "evow", 8)}
  ${sec("evodex", "Once, for the Pokédex", `One Pokémon for every number that is missing here, the cheapest first.${dexnow.length ? ` You can do ${n0(dexnow.length)} of them now, for ${n0(dexnow.reduce((n, v) => n + v.evo.pay.candy, 0))} candy.` : ""} Had it before? Tick it on the <a href="#dex">Pokédex page</a> and it goes away here.`, dex, "evod", 24)}`;
}
Object.assign(LATE, {
  cdyes: askTap(({ id }) => { const { p } = askOf(id); return act("evolve", [id], { value: p.form, [sp(p.form).f.includes(p.moveId) ? "fast" : "charged"]: p.moveId || "" }); }),
  cdno: askTap(async ({ id, day }) => { setState(await api("todo", { key: `evono:${day}:${id}`, done: true })); render(true); toast(S.undo, true); }),
  evofind: b => evoFind(b.dataset.k), evomore: b => { ui[b.dataset.k] = true; render(true); } });
