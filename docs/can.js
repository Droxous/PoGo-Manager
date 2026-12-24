"use strict";
/* What can really be done today. The candy of the Pokémon itself and stardust are the currency. Rare
   Candy is hard to get, so what needs it stands apart, and what was never counted is asked for. */
const SPECIAL = { Legendary: "It is Legendary, so its own candy is hard to get. This is what Rare Candy is for", Mythical: "It is Mythical, so its own candy is hard to get. This is what Rare Candy is for", "Ultra Beast": "It is an Ultra Beast, so its own candy is hard to get. This is what Rare Candy is for", "Great value": "Few of your upgrades do as much for their price", "Top attacker": "It is one of the strongest attackers of its type in the game. Its candy can be caught too, so there is no hurry", "Perfect IVs": "It has perfect IVs, so there is no better one to wait for. Its candy can be caught too, so there is no hurry" };
const rareAmount = r => [r?.candy && plural(r.candy, "Rare Candy", "Rare Candy"), r?.xl && plural(r.xl, "Rare Candy XL", "Rare Candy XL")].filter(Boolean).join(" and ");
const askName = (a, p) => a === "candy" ? `${famName(p.family)} candy` : a;
const canDo = l => l.filter(p => p.can === "yes");
const isHard = p => /^(Legendary|Mythical|Ultra Beast)$/.test(p.special || ""); // a rare Pokémon, not just a very good one
// The steps that are worth Rare Candy and cannot be done without it, the rare Pokémon first.
const rareWorth = () => S.report.can.filter(p => p.can === "rare" && p.special && p.rare).sort((a, b) => isHard(b) - isHard(a));
const rareTags = p => (p.can === "rare" ? '<span class="tag rarec">Rare Candy</span>' : "") + (isHard(p) || p.can === "rare" && p.special && p.special !== "Great value" ? `<span class="tag lucky">${esc(p.special)}</span>` : "");
const rareWhy = p => p.special && (p.can === "rare" || p.can === "short" && (p.short?.candy || p.short?.xl)) ? `<p class="small muted">${p.can === "short" ? "Worth saving Rare Candy for. " : ""}${SPECIAL[p.special]}.</p>` : "";
// The line on a Pokémon's own card, for a step that only Rare Candy makes possible.
function rareCard(v) {
  const p = S.report.can.find(p => p.id === v.id && p.can === "rare"); if (!p) return "";
  return `<div class="say ${p.special ? "evolve" : "wait"}"><b>${p.special ? "Worth your Rare Candy" : "Only possible with Rare Candy"}</b><p class="small">${esc(cap(valueName(p)))}${rareAmount(p.rare) ? ` takes ${rareAmount(p.rare)}` : ""}, because its own candy is not enough. ${p.special ? SPECIAL[p.special] : "Its candy can be caught, so better keep the Rare Candy for a rare one"}.</p></div>`;
}
/* A count, and how old it is when that starts to matter. */
function candyBtn(f) {
  const c = S.candy?.[f], old = c?.day && daysTo(c.day) < -14;
  return `<button class="link small" data-candy="${f}">${c ? `You have ${n0(c.n)} candy${c.xl ? `, ${n0(c.xl)} XL` : ""}${old ? `, counted ${when(c.day + "T00:00")}` : ""}` : "Enter your candy"}</button>`;
}
function missText(p) {
  const s = p.short || {}, l = [s.candy && `${n0(s.candy)} more ${esc(famName(p.family))} candy`, s.xl && `${n0(s.xl)} more XL candy`, s.dust && `${n0(s.dust)} more stardust`, ...(p.lack || []).map(x => x.have >= x.need ? `your ${esc(x.item)}, which another one needs more` : /TM$/.test(x.item) ? `about ${plural(x.need - x.have, `more ${x.item}`)}` : `${n0(x.need - x.have)} more ${esc(x.item)}`)].filter(Boolean);
  return andList(l);
}
function canText(p) {
  if (p.wait) return "";
  const b = p.candy + p.xl > 0 ? ` · ${candyBtn(p.family)}` : "";
  if (p.can === "yes") return `<span class="good">You can do this now</span>${b}`;
  if (p.can === "task") return `<span class="good">You have what it takes.</span> First ${esc(p.task)}${b}`;
  if (p.can === "rare") return `${rareAmount(p.rare) ? `<span class="rarecandy">Takes ${rareAmount(p.rare)}</span>, because its own candy is not enough` : '<span class="rarecandy">Needs Rare Candy first</span>, because it goes on from a step that takes it'}${p.task ? `. Also, first ${esc(p.task)}` : ""}${b}`;
  if (p.can === "short") return `<span class="warn">Not enough yet.</span> Needs ${missText(p)}${b}`;
  return `<span class="warn">Not known yet.</span> ${cap(andList((p.ask || ["candy"]).map(a => esc(askName(a, p)))))} not entered${b}`;
}
const partText = p => { const v = V.get(p.id), evo = p.role.form !== v.species; return p.part ? `<p class="small"><b>With what you have now:</b> ${evo ? `evolve it into ${esc(sp(p.role.form).n)}` : ""}${p.part.level > v.level ? `${evo ? " and " : ""}power it up to level ${p.part.level}, CP ${n0(p.part.cp)}` : ""} (${[p.part.dust && `${n0(p.part.dust)} stardust`, p.part.candy && `${n0(p.part.candy)} candy`, p.part.xl && `${n0(p.part.xl)} XL`].filter(Boolean).join(", ")}).</p>` : ""; };

/* ---------- the parts below the list: Rare Candy, tasks, counts, not enough ---------- */
const askFams = l => { const m = new Map(); for (const p of l) if (!p.wait && p.ask?.includes("candy")) { const x = m.get(p.family) || { f: p.family, n: 0, xl: 0, p }; x.n += p.candy; x.xl += p.xl; m.set(p.family, x); } return [...m.values()]; };
function countForm(l) {
  const fam = askFams(l), items = [...new Set(l.flatMap(p => p.wait ? [] : p.ask || []))].filter(a => a !== "candy"), show = fam.slice(0, ui.askall ? 99 : 8);
  if (!fam.length && !items.length) return "";
  const num = (n, label) => `<input type="number" inputmode="numeric" min="0" max="999999999" class="cn" name="${esc(n)}" aria-label="${esc(label)}">`;
  return `<section><h2>Count these first (${fam.length + items.length})</h2><p class="muted" style="margin:.3rem 0 .8rem;max-width:70ch">These would help, but their counts were never entered, so nobody can say yet whether you can do them. In the game, open the Pokémon: its candy is under the CP. Fill in what you like and save.</p>
  <form id="countform" class="panel">${items.map(i => `<div class="line"><div class="grow"><b>${esc(i)}</b></div>${num("i:" + i, i)}</div>`).join("")}${show.map(x => { const v = V.get(x.p.id); return `<div class="line">${pic(famPic(x.f))}<div class="grow"><b>${esc(famName(x.f))} candy</b><div class="small muted">${esc(valueName(x.p))}: ${n0(x.p.candy)} candy${x.p.xl ? `, ${n0(x.p.xl)} XL` : ""}${v ? `, your CP ${n0(v.cp)}` : ""}</div></div>${num("c:" + x.f, famName(x.f) + " candy")}${x.xl ? `<label class="small muted">XL ${num("x:" + x.f, famName(x.f) + " XL candy")}</label>` : ""}</div>`; }).join("")}
  <div class="row" style="margin-top:.9rem"><button class="btn main">Save these counts</button>${fam.length > show.length ? `<button type="button" class="btn" data-act="askall">Show ${n0(fam.length - show.length)} more</button>` : ""}${remote && !onApp ? "" : '<a class="btn" href="#add/shots">Read them from screenshots</a>'}</div></form></section>`;
}
async function countSave(f) {
  const d = new FormData(f), candy = {}, items = [];
  for (const [k, v] of d) {
    if (v === "") continue; const n = Math.max(0, Math.round(+v || 0)), id = k.slice(2);
    if (k[0] === "i") items.push({ name: id, value: n }); else Object.assign(candy[id] ||= { n: S.candy?.[id]?.n || 0, xl: S.candy?.[id]?.xl || 0 }, k[0] === "c" ? { n } : { xl: n });
  }
  if (!items.length && !Object.keys(candy).length) return toast("Fill in at least one first");
  if (Object.keys(candy).length) setState(await api("candy", candy));
  for (const item of items) setState(await api("settings", { item }));
  render(true); toast("Saved. The list is up to date");
}
/* Everything that is not simply possible, each with its reason. row draws one step. */
function restGroups(l, row) {
  const g = k => l.filter(p => !p.wait && p.can === k), rare = g("rare"), good = rare.filter(p => p.special).sort((a, b) => isHard(b) - isHard(a)), other = rare.filter(p => !p.special), task = g("task"), short = g("short").sort((a, b) => !!b.part - !!a.part);
  const sec = (t, h, x, n = 6) => x.length ? `<section><h2>${t} (${x.length})</h2><p class="muted" style="margin:.3rem 0 .8rem;max-width:70ch">${h}</p><div class="stack">${x.slice(0, n).map(row).join("")}</div>${x.length > n ? `<details class="morerows"><summary>Show ${n0(x.length - n)} more</summary><div class="stack" style="margin-top:.8rem">${x.slice(n).map(row).join("")}</div></details>` : ""}</section>` : "";
  const fold = (t, h, x) => x.length ? `<section><details class="fold"><summary><h2>${t} (${x.length})</h2></summary><p class="muted" style="margin:.6rem 0 .8rem;max-width:70ch">${h}</p><div class="stack">${x.slice(0, 25).map(row).join("")}</div></details></section>` : "";
  return sec("Worth your Rare Candy", `You have ${n0(item("rare candy") || 0)} Rare Candy${item("rare candy xl") ? ` and ${n0(item("rare candy xl"))} Rare Candy XL` : ""}, and it is hard to get. These need it, and they deserve it: rare Pokémon whose candy you cannot simply go and catch, and the best of the others. The amounts are together no more than you have.`, good) +
    sec("Paid for, but do this first", "The candy and stardust are there. The game asks for one more thing before they evolve.", task) + countForm(l) +
    fold("Possible with Rare Candy, but better not", "These are easier to get candy for: catch more, use Pinap Berries, or walk one as your buddy. Keep the Rare Candy for the ones above.", other) +
    fold("Not enough yet", "What is missing is on each line. Some can be started with what you have.", short);
}
function nowTab() {
  const l = S.report.can, yes = canDo(l), show = ui.nowall ? yes : yes.slice(0, 12), sum = k => yes.reduce((n, p) => n + p[k], 0), row = p => valueRow(p, "");
  return `<div class="panel"><p><b>${yes.length ? `You can do ${plural(yes.length, "step")} right now.` : "Nothing can be done with what is counted so far."}</b> ${yes.length ? sum("dust") + sum("candy") ? `All of them together take ${n0(sum("dust"))} stardust and ${n0(sum("candy"))} candy, so doing one does not get in the way of another.` : "They cost no stardust and no candy, only TMs." : ""}</p><p class="small muted">Paid with each Pokémon's own candy and your stardust. TMs and evolution items are checked too. Rare Candy is never counted here.</p></div>
  <div class="stack" style="margin-top:1rem">${show.map((p, i) => valueRow(p, i + 1)).join("")}</div>${yes.length > show.length ? `<p style="text-align:center;margin-top:1rem"><button class="btn" data-act="nowall">Show ${n0(yes.length - show.length)} more</button></p>` : ""}${restGroups(l, row)}`;
}
/* A step took more candy than was counted. Rare Candy is only taken off when he says he used it. */
function gapBox(g) {
  modal.innerHTML = `<h2>Did you use Rare Candy?</h2><p style="margin:.7rem 0">That took ${andList([g.candy && `${n0(g.candy)} candy`, g.xl && `${n0(g.xl)} XL candy`].filter(Boolean))} more than your ${esc(famName(g.family))} count.</p><div class="row"><button class="btn main" data-act="gapyes" data-n="${g.candy}" data-xl="${g.xl}">Yes, take ${rareAmount(g)} off</button><button class="btn" data-act="gapno">No, my count was old</button></div>`;
  modal.showModal();
}

/* ---------- Mega Energy ---------- */
const megaForms = f => Object.entries(D.species).filter(([, s]) => s.m && s.r && s.y === f).map(([id]) => id);
const energyName = id => /_primal$/.test(id) ? "Primal Energy" : "Mega Energy";
const energyOf = id => { const x = /Mega ([A-Z])\b/.exec(sp(id).n); return x ? x[1] : ""; };
function energyText(id, first, next) {
  const n = S.energy?.[id], b = t => `<button class="link small" data-candy="${sp(id).y}">${t}</button>`;
  if (n === undefined) return b(`Enter your ${energyName(id)}`);
  const h = b(`You have ${n0(n)}`);
  return n >= first ? `<span class="good">Enough ${energyName(id)}, also for the first time</span> · ${h}` : n >= next ? `<span class="good">Enough if it has done it before.</span> The first time takes ${n0(first - n)} more · ${h}` : `<span class="warn">${n0(next - n)} more needed</span>, or ${n0(first - n)} more for the first time · ${h}`;
}
const energyInputs = f => megaForms(f).map(id => `<label class="small muted energy">${energyOf(id) ? energyOf(id) + " " : ""}<input type="number" inputmode="numeric" min="0" max="999999" class="cn" data-en="${id}" aria-label="${esc(sp(id).n)} ${energyName(id)}" value="${S.energy?.[id] ?? ""}"></label>`).join("");

/* ---------- items ---------- */
const DEFITEMS = ["Trainer Level", "Stardust", "Rare Candy", "Rare Candy XL", "Star Piece", "Lucky Egg", "Purified Gem", "Fast TM", "Charged TM", "Elite Fast TM", "Elite Charged TM", "Sun Stone", "King's Rock", "Metal Coat", "Dragon Scale", "Upgrade", "Sinnoh Stone", "Unova Stone", "Glacial Lure Module", "Mossy Lure Module", "Magnetic Lure Module", "Rainy Lure Module", "Gimmighoul Coins"];
const itemKey = n => n.trim().toLowerCase().replace("magnectic", "magnetic");
// The next event that pays extra for one of the two, so it is not used up before.
const nextBoost = (kind, ok) => (S.calendar || []).filter(e => new Date(e.end) > now() && +new Date(e.start) < +now() + 45 * 864e5).sort((a, b) => a.start.localeCompare(b.start)).map(e => ({ e, b: boosts(e).find(b => b.kind.includes(kind) && !b.paid && !/go pass|rank \d/i.test(b.t) && times(b.t) > 1 && ok(b)) })).find(x => x.b);
function saveFor(kind) {
  const e = nextBoost(kind, b => kind !== "dust" || /catch/i.test(b.t));
  return e ? `Next good time: ${esc(e.e.name.split(" | ")[0])}, ${new Date(e.e.start) <= now() ? "on now" : when(e.e.start)}. ${esc(e.b.t)}.` : "No event with a bonus for it is announced yet.";
}
function boostItem(name, what, kind) {
  const n = item(name.toLowerCase());
  return `<div class="line"><div class="grow"><b>${name}</b><div class="small muted">${what} ${saveFor(kind)}</div></div><input type="number" inputmode="numeric" min="0" class="cn" data-acc="${name}" aria-label="${name}" value="${n ?? ""}" placeholder="0">${n ? `<button class="btn sm" data-act="useditem" data-item="${name}">Used one</button>` : ""}</div>`;
}
function itemsPanel() {
  const have = new Set(S.account.map(k => itemKey(k.name))), top = ["star piece", "lucky egg"], l = [...S.account, ...DEFITEMS.filter(n => !have.has(itemKey(n))).map(n => ({ name: n }))].filter(k => !top.includes(itemKey(k.name)));
  return `<div class="panel stack" id="items"><h2>Your items</h2><div>${boostItem("Star Piece", "50% more stardust for 30 minutes.", "dust")}${boostItem("Lucky Egg", "Double XP for 30 minutes.", "xp")}</div><p class="muted small">The rest is used for the stardust budget, evolutions, TMs and raids. An empty box means it was never counted.</p><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr));gap:.7rem">${l.map(k => `<label class="f">${esc(k.name)}<input type="number" inputmode="numeric" min="0" data-acc="${esc(k.name)}" value="${k.value ?? ""}">${itemKey(k.name) === "stardust" ? bigNote(k.value) : ""}</label>`).join("")}</div></div>`;
}
const countOf = (name, one = name) => { const n = item(name.toLowerCase()); return n === undefined ? "" : ` You have ${n ? plural(n, one) : "none"}.`; };

/* ---------- the whole evolution family in My Pokémon ---------- */
const stem = s => s.toLowerCase().replace(/ \(.+/, "");
// The families of which a species name starts with the search text.
function famsFor(q) { q = q.trim().toLowerCase(); return q.length < 3 ? new Set() : new Set(Object.values(D.species).filter(s => !s.m && s.y && s.n.toLowerCase().startsWith(q)).map(s => s.y)); }
function famNote() {
  const f = ui.list, fams = famsFor(f.q); if (!fams.size || fams.size > 3) return "";
  const l = active().filter(v => fams.has(sp(v.species).y)), kinds = [...new Map(l.sort((a, b) => sp(a.species).d - sp(b.species).d).map(v => [stem(v.name), v.name.replace(/ \(.+/, "")])).values()];
  if (f.fam) return `<button class="btn sm" data-act="famoff" aria-pressed="true">Show only ${esc(cap(f.q.trim()))} again</button>`;
  const more = kinds.filter(k => !k.toLowerCase().includes(f.q.trim().toLowerCase()));
  return more.length ? `<button class="btn sm" data-act="famon">Show the evolutions too: ${esc(more.length > 4 ? `${more.slice(0, 3).join(", ")} and ${more.length - 3} more` : andList(more))}</button>` : "";
}
function famButton(v) {
  const y = sp(v.species).y, n = y ? active().filter(x => sp(x.species).y === y).length : 0;
  return n > 1 ? `<button class="btn" data-act="famlist" data-name="${esc(v.name.replace(/ \(.+/, ""))}">Show the whole family (${n0(n)})</button>` : "";
}

Object.assign(LATE, {
  askall: () => { ui.askall = true; render(true); }, nowall: () => { ui.nowall = true; render(true); },
  gapno: () => { modal.close(); },
  gapyes: async b => { modal.close(); for (const [k, n] of [["Rare Candy", +b.dataset.n], ["Rare Candy XL", +b.dataset.xl]]) if (n) setState(await api("settings", { item: { name: k, value: Math.max(0, (item(k.toLowerCase()) || 0) - n) } })); render(true); toast("Taken off your Rare Candy"); },
  useditem: b => save(() => ({ item: { name: b.dataset.item, value: Math.max(0, (item(b.dataset.item.toLowerCase()) || 0) - 1) } })),
  famon: () => { ui.list.fam = true; ui.list.n = 120; rows(); }, famoff: () => { ui.list.fam = false; rows(); },
  famlist: b => { Object.assign(ui.list, { q: b.dataset.name, fam: true, type: "", show: "", verdict: "", n: 120 }); drawer.close(); if (page === "list") render(); else location.hash = "list"; }
});
