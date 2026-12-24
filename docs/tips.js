"use strict";
/* My tips: the whole collection in one short report. Everything comes from the same numbers as the other pages. Loaded before app.js. */

const million = n => n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")} million` : n0(n);
const typeName = t => cap(t);
const andList = l => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
// Bug and Poison are hardly ever the best choice in a raid, so a gap there does not matter much.
const strengths = () => Object.entries(S.report.strength).filter(([t]) => t !== "bug" && t !== "poison").sort((a, b) => b[1].now - a[1].now);

// The next event that doubles the candy for transfers, when it is worth waiting for.
function transferDay() {
  return (S.calendar || []).filter(e => new Date(e.end) > now() && +new Date(e.start) < +now() + 30 * 864e5).sort((a, b) => a.start.localeCompare(b.start)).map(e => ({ e, b: boosts(e).find(b => /transfer/i.test(b.t) && b.kind === "candy" && !b.paid) })).find(x => x.b);
}
const transferText = x => new Date(x.e.start) <= now() ? `On now, until ${hour(x.e.end)}: ${x.b.t}.` : `${x.b.t} on ${when(x.e.start)}, ${evHours(x.e)}. Wait for it if you have the room.`;

const frust = v => v.shadow && !v.frustGone && v.charged === "FRUSTRATION";
/* Each tip: k = section, t = title, h = why, ids = Pokémon to show, go = page, b = text of the button. In order of importance. */
function tipList() {
  const r = S.report, out = [], add = (k, t, h, go, b, ids = []) => out.push({ k, t, h, go, b, ids: [...new Set(ids)].filter(i => V.get(i)).slice(0, 4), more: new Set(ids).size - 4 });
  const have = item("stardust") || 0, steps = valuePicks(have), worth = valueWorth(), cost = worth.reduce((n, p) => n + p.dust, 0), free = steps.filter(p => !p.dust);
  const soon = (S.calendar || []).filter(e => new Date(e.end) > now() && +new Date(e.start) < +now() + 45 * 864e5).sort((a, b) => a.start.localeCompare(b.start));

  // --- do these first ---
  const cd = r.community.find(c => c.species && c.picks.length && new Date(c.end) > now() && days(c.start) <= 21);
  if (cd) {
    const names = [...new Set(cd.picks.map(p => V.get(p.id).name))], candy = cd.picks.reduce((n, p) => n + p.candy, 0), moves = [...new Set(cd.picks.map(p => `${sp(p.form).n} learns ${p.move}`))];
    if (cd.on) add("do", `Evolve your ${andList(names)} now, before ${hour(cd.end)}`, `${cd.name} is on: ${andList(moves)}. That takes ${n0(candy)} candy. After ${hour(cd.end)} they would not learn it any more.`, "cd", "See the plan", cd.picks.map(p => p.id));
    else add("do", `Get your ${andList(names)} ready for ${when(cd.start)}`, `${cd.name}: evolve between ${hour(cd.start)} and ${hour(cd.end)}, and ${andList(moves)}. Have ${n0(candy)} candy ready. Do not evolve before that.`, "cd", "See the plan", cd.picks.map(p => p.id));
  }
  if (free.length) add("do", `Do the ${plural(free.length, "upgrade")} that ${free.length === 1 ? "costs" : "cost"} no stardust`, `The best one: ${valueName(free[0])}. ${free[0].gain}.`, "build/best", "Open the list", free.map(p => p.id));
  if (steps.length > free.length) {
    const paid = steps.filter(p => p.dust);
    if (cost < have * .7) add("do", `Spend your stardust, you have more than enough`, `You have ${million(have)}. All ${n0(worth.length)} upgrades worth doing take ${million(cost)} together, so there is no reason to hold back. The best one you can do now: ${valueName(paid[0])}. ${paid[0].gain}.`, "build/best", "Start at the top", paid.map(p => p.id));
    else add("do", `Spend your stardust from the top of the list only`, `You have ${million(have)}, and it does not reach for everything. The best use now: ${valueName(paid[0])}. ${paid[0].gain}.`, "build/best", "Open the list", paid.map(p => p.id));
  }
  const open = askFams(worth);
  if (open.length) add("do", `Count the candy of ${andList(open.slice(0, 3).map(x => famName(x.f)))}`, `${open.length === 1 ? "An upgrade is" : `Upgrades for ${n0(open.length)} families are`} worth it, but their candy was never entered. Then the plan can say which ones you can do today.`, "build/now", "Enter them", open.map(x => x.p.id));
  const weak = strengths().reverse().find(([t, s]) => s.built - s.now > 10 && r.plan.some(p => !p.wait && p.role.kind === "raid" && p.role.type === t));
  if (weak) {
    const [t, s] = weak, l = r.plan.filter(p => !p.wait && p.role.kind === "raid" && p.role.type === t);
    add("do", `Close your ${typeName(t)} gap`, `Your best six reach ${Math.round(s.now)}% in ${typeName(t)} raids, ${strengths().at(-1)[0] === t ? "your weakest type" : "one of your weakest types"} that you can fix with what you have. Building your own can lift it to ${Math.round(s.built)}%. Start with ${l.length === 1 ? "this one" : "these"}.`, "raid/type", "See raid teams", l.map(p => p.id));
  }
  // With the candy known, the steps it does not cover. Otherwise the ones that cannot be caught whenever you like.
  const rare = item("rare candy") || 0, short = rareWorth().filter(p => p.rare.candy), scarce = worth.filter(p => p.candy && V.get(p.id).guard?.some(g => /^(Legendary|Mythical|Ultra Beast)/.test(g)));
  if (rare && short.length) add("do", `Use your ${n0(rare)} Rare Candy on ${short.length === 1 ? "this one" : "these"}`, `The best use: ${n0(short[0].rare.candy)} for this step: ${valueName(short[0])}. ${SPECIAL[short[0].special]}. Keep Rare Candy away from Pokémon you can simply catch.`, "build/now", "See the steps", short.map(p => p.id));
  else if (rare && scarce.length) add("do", `Keep your ${n0(rare)} Rare Candy for ${scarce.length === 1 ? "this one" : "these"}`, `The best use: ${valueName(scarce[0])}, ${n0(scarce[0].candy)} candy. You cannot go out and catch more of ${scarce.length === 1 ? "it" : "them"}, so their candy is the hardest to get. For the others, catch more or walk them as a buddy.`, "build/best", "See the steps", scarce.map(p => p.id));
  for (const [name, l] of [["Elite Charged TM", r.chargedTM], ["Elite Fast TM", r.fastTM]]) {
    const x = l.find(x => x.mine), n = item(name.toLowerCase());
    if (n && x) add("do", `Your ${name} belongs on ${nm(V.get(x.id))}`, `${mv(x.move)} lifts it from ${Math.round(x.from)}% to ${Math.round(x.to)}% in ${x.use}${tmNow(x)}. That is the best use among yours, and these are hard to replace.`, "build/best", "Compare the choices", [x.id]);
    else if (n) add("avoid", `Keep your ${name} for now`, "None of yours would get much out of it right now. These are hard to replace, so wait for a better use.", "build/best", "Compare the choices");
  }

  // --- mistakes to avoid ---
  const wait = active().filter(v => v.verdict === "wait" && !frust(v) && !askOf(v.id)), sure = new Set(r.community.flatMap(c => c.picks.map(p => p.id)));
  if (wait.length) add("avoid", `Do not evolve ${wait.length === 1 ? "this one" : `these ${n0(wait.length)}`} yet`, "They would miss their best move, which only comes from a Community Day or another event. Evolve them on the day.", "list/wait", "All that wait", wait.sort((a, b) => sure.has(b.id) - sure.has(a.id) || b.cp - a.cp).map(v => v.id));
  if (r.skip.length) { const x = r.skip[0]; add("avoid", `Do not power up ${r.skip.length === 1 ? "this one" : `these ${n0(r.skip.length)}`}, even with their high CP`, `${nm(V.get(x.id))} CP ${n0(V.get(x.id).cp)}: ${x.why.replace(/^./, c => c.toLowerCase())}. The stardust does more elsewhere.`, "build/best", "See why", r.skip.map(x => x.id)); }
  const slot = (id, k) => r.value.some(p => p.id === id && p.tms?.some(t => t.slot === k && t.tries));
  const own = active().filter(v => v.verdict !== "transfer" && (sp(v.species).e?.includes(v.fast) && !slot(v.id, 0) || sp(v.species).e?.includes(v.charged) && !slot(v.id, 1))).sort((a, b) => b.cp - a.cp);
  if (own.length) { const v = own[0], m = sp(v.species).e.includes(v.charged) ? v.charged : v.fast; add("avoid", `Do not change the special moves of ${own.length === 1 ? "this one" : `these ${n0(own.length)}`}`, `They know a move that a normal TM cannot bring back, like ${mv(m)} on your ${nm(v)}.`, "list", "My Pokémon", own.map(v => v.id)); }
  const stuck = r.community.find(c => c.stuck?.length && new Date(c.end) > now());
  if (stuck) add("avoid", `Do not evolve your shadow ${sp(stuck.species[0]).n} on ${when(stuck.start)}`, `${stuck.warn}.`, "cd", "See the plan", stuck.stuck);
  const twice = transferDay(), sl = spares();
  if (sl.length > 9) twice && new Date(twice.e.start) > now() ? add("avoid", `Do not transfer your ${n0(sl.length)} spares before ${when(twice.e.start)}`, `${twice.e.name.split(" | ")[0]}, ${evHours(twice.e)}: ${twice.b.t}. If your storage is full, let the common ones go now.`, "clean/spare", "See the spares") : add("do", `Let your ${n0(sl.length)} spares go`, `You have a better one of each, and every transfer gives candy.${twice ? ` ${transferText(twice)}` : ""}`, "clean/spare", "See the spares");

  // --- good for this collection ---
  const fr = r.freeing.map(id => V.get(id)), kept = tmsKept(), rest = active().filter(v => v.verdict === "wait" && frust(v)).length - fr.length;
  if (fr.length) {
    const e = r.events.find(e => /takeover/i.test(e.name) && new Date(e.end) > now());
    add("habit", `Free ${fr.length === 1 ? "this shadow" : `these ${fr.length} shadows`} of Frustration ${e ? `from ${when(e.start)}` : "at the next Team Rocket takeover"}`, `It only comes off during a takeover, with one Charged TM each. ${kept ? `Keep ${kept} of your ${n0(item("charged tm"))} for that, and do not spend them on anything else. ` : ""}${e ? "" : "None is announced yet. "}${rest > 0 ? `${n0(rest)} more can follow when you have TMs to spare.` : ""}`.trim(), "list/wait", "All that wait", fr.map(v => v.id));
  }
  const w = r.wishes.find(x => x.where?.length);
  if (w) add("habit", `Go for ${w.shadow ? "Shadow " : ""}${sp(w.species).n}`, `${w.where.join(". ")}. You have none, and it would add the most to your raid teams: ${w.uses.slice(0, 2).map(u => `${Math.round(u.pct)}% in ${typeName(u.type)}, ${yours(u)}`).join("; ")}.`, "wish", "See the wish list");
  const dust = soon.filter(e => e.species?.length).map(e => ({ e, b: boosts(e).find(b => b.kind === "dust" && /catch/i.test(b.t) && !b.paid) })).filter(x => x.b).map(x => ({ ...x, each: catchDust(x.e.species[0], { mult: times(x.b.t), star: true }) })).map(x => ({ ...x, all: x.each * Math.min(3, (new Date(x.e.end) - new Date(x.e.start)) / 36e5) })).sort((a, b) => b.all - a.all)[0];
  const stop = dust && bonusEnd(dust.e);
  if (dust) add("habit", new Date(dust.e.start) <= now() ? `Use a Star Piece now, until ${stop.toDateString() === now().toDateString() ? hour(stop) : when(dust.e.end)}` : `Save your Star Pieces for ${when(dust.e.start)}`, `${dust.e.name.split(" | ")[0]}: ${dust.b.t}. Each ${sp(dust.e.species[0]).n} gives about ${n0(Math.floor(dust.each))} stardust with a Star Piece on.${countOf("Star Piece")}`, "howto/dust", "More on stardust");
  const m = r.megas[0];
  if (m) add("habit", `${m.evolve ? "Work towards" : "Use"} ${sp(m.form).n} in raids`, `It is the Mega that helps you most. It powers up ${andList(m.types.map(typeName))} moves for everyone in the raid. The first time costs ${n0(m.first)} ${energyName(m.form)}, later times ${n0(m.next)} or nothing.${S.energy?.[m.form] === undefined ? "" : ` You have ${n0(S.energy[m.form])}.`}`, "raid/mega", "All my Megas", [m.id]);
  const swap = r.trades.filter(t => t.kind === "evolve");
  if (swap.length) add("habit", `Trade ${swap.length === 1 ? "this one" : "these"} instead of evolving`, `${swap[0].why}. Swap with someone who has the same kind, and you both save.`, "friends/trades", "See the trades", swap.map(t => t.id));
  const x = r.maxPlan?.[0];
  if (x) add("habit", `Put your Max Particles into ${nm(V.get(x.id))} first`, `${x.why}.`, "raid/max", "See the Max plan", r.maxPlan.map(x => x.id));
  const building = new Set(worth.filter(p => p.dust || p.verdict === "evolve").map(p => p.id)); // these will not fit the league any more
  const lg = [1500, 2500, 10000].map(k => [k, (r.leagues[k] || []).filter(x => x.role.ready && !x.xl && !building.has(x.id))]).sort((a, b) => b[1].length - a[1].length)[0];
  if (lg?.[1].length) add("habit", `In Battle League, ${LEAGUE[lg[0]]} suits you best`, `${lg[1].length === 1 ? "One of your best is" : `${n0(lg[1].length)} of your best are`} ready to play there without any stardust${lg[1].length < 3 ? ". Build one or two more for a full team" : ""}.`, "pvp", "Pick a team", lg[1].map(x => x.id));

  // --- what makes the advice better ---
  const bad = active().filter(v => v.bad);
  if ((!remote || onApp) && !Object.keys(S.candy || {}).length) add("sharp", "Enter your candy", "Then the plan knows what you can really pay for. Only the families on your build plan matter.", "build/candy", "Enter candy");
  if (bad.length) add("sharp", `Check ${plural(bad.length, "entry", "entries")} with an impossible CP`, "One of the numbers was probably mistyped, so the advice for these may be wrong.", badRows().slice(1), "Check them", bad.map(v => v.id));
  return out;
}
const TIPKIND = { do: ["Do these first", "build"], avoid: ["Mistakes to avoid", "transfer"], habit: ["Good for your collection", "keep"], sharp: ["For even better tips", "wait"] };
const tipRow = (t, i) => `<div class="panel tip" style="--c:var(--${TIPKIND[t.k][1]})"><span class="n">${i + 1}</span><div class="grow"><h3>${esc(t.t)}</h3><p>${esc(t.h)}</p>${t.ids.length ? `<div class="chips">${t.ids.map(i => chip(V.get(i))).join("")}${t.more > 0 ? `<span class="small muted">and ${n0(t.more)} more</span>` : ""}</div>` : ""}</div><a class="btn sm" href="#${t.go}">${esc(t.b)}</a></div>`;
function tipsPage() {
  const l = tipList(), s = strengths(), ty = l => l.map(([t, x]) => `${type(t)} <b>${Math.round(x.now)}%</b>`).join(" &nbsp; ");
  main.innerHTML = head("My tips", "Your collection, looked over from top to bottom. The tips change by themselves when your list does.", remote || !l.length ? "" : '<button class="btn" data-act="printtips">Print my tips</button>') +
    (active().length ? `<div class="two"><div class="panel"><h2>Your strongest raid types</h2><p style="margin:.6rem 0">${ty(s.slice(0, 3))}</p><p class="small muted">Raid bosses weak to these are your best bet.</p></div><div class="panel"><h2>Your weakest raid types</h2><p style="margin:.6rem 0">${ty(s.slice(-3).reverse())}</p><p class="small muted">100% means six of the best ordinary attackers in the game.</p></div></div>` : "") +
    (Object.entries(TIPKIND).map(([k, [t]]) => { const x = l.filter(t => t.k === k); return x.length ? `<section><h2>${t}</h2><div class="stack">${x.map(tipRow).join("")}</div></section>` : ""; }).join("") || empty("No tips yet. Add some Pokémon first."));
}
function tipsHome() {
  const l = tipList().filter(t => t.k === "do").slice(0, 3);
  return l.length ? `<section><div class="row between"><h2>Tips for you</h2><a href="#tips">All my tips</a></div><div class="panel" style="margin-top:.8rem">${l.map(t => `<div class="line"><div class="grow"><b>${esc(t.t)}</b><div class="small muted">${esc(t.h)}</div></div><a class="btn sm" href="#${t.go}">${esc(t.b)}</a></div>`).join("")}</div></section>` : "";
}
Object.assign(LATE, {
  printtips: async () => {
    const l = tipList(), el = printBox();
    el.innerHTML = `<h1>My tips</h1>${Object.entries(TIPKIND).map(([k, [t]]) => { const x = l.filter(t => t.k === k); return x.length ? `<h2>${t}</h2><ol>${x.map(t => `<li><b>${esc(t.t)}.</b> ${esc(t.h)}${t.ids.length ? ` <i>${t.ids.map(i => `${esc(nm(V.get(i)))} CP ${n0(V.get(i).cp)}`).join(", ")}${t.more > 0 ? ` and ${n0(t.more)} more` : ""}</i>` : ""}</li>`).join("")}</ol>` : ""; }).join("")}`;
    await printNow(el);
  }
});
