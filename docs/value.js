"use strict";
/* Best value: the most strength for the least stardust, candy and TMs. */
const GRADE = { 3: ["Great value", "keep"], 2: ["Good value", "evolve"], 1: ["Fair value", "wait"] };
const valueKind = p => p.verdict === "evolve" ? "evolve" : p.dust ? "power" : "moves";
const VALUEKINDS = [["", "Everything"], ["evolve", "Evolutions"], ["power", "Power-ups"], ["moves", "New moves only"]];
function valueName(p) {
  const v = V.get(p.id), k = valueKind(p), up = p.role.level > p.from ? ` to level ${p.role.level}` : "";
  return k === "evolve" ? `Evolve ${nm(v)} into ${sp(p.role.form).n}` + (up ? `, then power it up${up}` : "") : k === "power" ? `Power up ${p.after && v.species !== p.role.form ? sp(p.role.form).n : nm(v)}${up}` : `Teach ${nm(v)} ${(p.tms || []).filter(t => t.tries).map(t => mv(t.move)).join(" and ") || "better moves"}`;
}
/* What to do with an amount of stardust: down the list, best first, leaving out what does not fit and
   everything that is not simply possible. An amount above what he has is a "what if" for the stardust only. */
function valuePicks(budget) {
  const out = [], took = new Set(), dust = item("stardust") || 0; let left = budget;
  S.report.value.forEach((p, i) => {
    const s = p.short || {}, fits = p.can === "yes" || budget > dust && p.can === "short" && s.dust && !s.candy && !s.xl && !p.lack && !p.ask;
    if (!fits || p.after && !took.has(p.after) || p.dust > left) return;
    took.add(i + 1); left -= p.dust; out.push(p);
  });
  return out;
}
// The steps on the page, with the stardust that is set there. A step has the same number everywhere, or none when it cannot be done.
const valueCap = () => ui.budget === "" || ui.budget === undefined ? item("stardust") || 0 : +ui.budget, stepNo = p => valuePicks(valueCap()).indexOf(p) + 1;
// Everything on the list that is worth its price, whether or not it can be paid today.
const valueWorth = () => S.report.value.filter(p => p.can !== "short");
// Charged TMs that the list leaves alone, for the next Team Rocket takeover.
const tmsKept = () => Math.min(S.report.freeing.length, Math.floor((item("charged tm") || 0) / 2));
const valueTop = n => [...canDo(S.report.value).filter(p => !p.after), ...S.report.value.filter(p => !p.can && !p.after)].slice(0, n);
function tmCount(l) {
  const n = {};
  for (const p of l) for (const t of p.tms || []) if (t.tries) n[t.item] = (n[t.item] || 0) + t.tries;
  return Object.entries(n).map(([k, x]) => { const have = item(k.toLowerCase()); return `<span class="${have !== undefined && x > have ? "warn" : ""}">about ${plural(x, k)}${have === undefined ? "" : ` (you have ${n0(have)})`}</span>`; });
}
function valueRow(p, n = "") {
  const v = V.get(p.id), first = p.after && S.report.value[p.after - 1], [g, c] = GRADE[p.grade] || [];
  return `<div class="panel plan"><span class="n">${n}</span>${pic(p.role.form, v)}<div><div class="row"><button class="link" data-open="${v.id}">${esc(valueName(p))}</button>${g ? `<span class="v ${c}">${g}</span>` : '<span class="tag">Full build</span>'}${rareTags(p)}<span class="tag">${useText(p.role)}</span></div>
    <p class="small muted">Your ${esc(v.name)}${sex(v)} CP ${n0(v.cp)}, ${v.a}/${v.d}/${v.s}${first ? `. Do this first: ${esc(valueName(first))}` : ""}</p><p>${esc(p.gain)}.</p>
    <p class="small">${canText(p)}</p>${rareWhy(p)}${partText(p)}${p.keep ? `<p class="small muted">${n0(p.keep)} candy of this family is kept back for Community Day.</p>` : ""}${tmText(p)}
    ${p.rather ? `<p class="small muted">${esc(p.rather)}.</p>` : ""}${p.stop ? `<p class="small stopat">${esc(p.stop)}.</p>` : ""}
    <details><summary>Steps</summary><ol>${p.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol></details></div>
    <div class="num small"><b>${p.dust ? n0(p.dust) : "No"}</b> stardust${p.dust && v.lucky ? " (lucky)" : ""}<br>${p.candy ? n0(p.candy) : "No"} candy${p.xl ? `<br>${n0(p.xl)} XL candy` : ""}${p.item ? `<br>${esc(p.item)}` : ""}${p.after || valueKind(p) === "moves" ? "" : `<br><button class="btn sm" style="margin-top:.4rem" data-act="did" data-id="${v.id}" data-form="${p.role.form}" data-level="${p.role.level || ""}">I did this</button>`}</div></div>`;
}
/* The line on a Pokémon's own card. */
function valueCard(v) {
  const l = S.report.value.filter(p => p.id === v.id), last = l[l.length - 1], skip = S.report.skip.find(x => x.id === v.id);
  if (skip) return `<div class="say wait"><b>Save your stardust here</b><p class="small">${esc(skip.why)}.</p></div>`;
  return last ? `<div class="say build"><b>${GRADE[l[0].grade][0]}: ${esc(valueName(l[0]))}</b><p class="small">${stepNo(l[0]) ? `Step ${stepNo(l[0])} on` : "Further down on"} your <a href="#build/best">best value list</a>. ${last.role.level ? `${last.role.level > v.level ? "Do not go past" : "Leave it at"} level ${last.role.level} for now.` : ""}</p><p class="small">${canText(l[0])}</p></div>` : "";
}
function valueTab() {
  const have = item("stardust") || 0, cap = valueCap(), all = valuePicks(cap), l = all.filter(p => !ui.vkind || valueKind(p) === ui.vkind), show = ui.vmore ? l : l.slice(0, 10);
  const sum = k => all.reduce((n, p) => n + p[k], 0), tms = tmCount(all), free = all.filter(p => !p.dust).length;
  const amounts = [[0, "None"], [50000, "50,000"], [100000, "100,000"], [250000, "250,000"], [500000, "500,000"]].filter(([n]) => n < have);
  return `<div class="panel" id="budget"><h2>How much stardust do you want to use?</h2><div class="row" style="margin-top:.7rem"><input type="number" inputmode="numeric" id="budgetin" min="0" step="10000" value="${cap}" aria-label="Stardust to use" style="width:11rem">${bigNote(cap)}${amounts.map(([n, t]) => `<button class="btn sm" data-act="budget" data-n="${n}" aria-pressed="${cap === n}">${t}</button>`).join("")}<button class="btn sm" data-act="budget" data-n="" aria-pressed="${cap === have}">All I have</button></div>
    <p style="margin-top:.9rem"><b>${all.length ? `You can do these ${plural(all.length, "step")}, best first.` : "Nothing can be done with this amount and the candy that is counted."}</b> ${all.length ? `Together they take ${n0(sum("dust"))} stardust, ${n0(sum("candy"))} candy${sum("xl") ? `, ${n0(sum("xl"))} XL candy` : ""}${tms.length ? ` and ${tms.join(", ")}` : ""}.${free ? ` ${n0(free)} of them need no stardust at all.` : ""}` : ""}</p>
    ${have - sum("dust") > 0 && cap === have ? `<p class="small muted">After that, ${n0(have - sum("dust"))} stardust is left. What else is worth it, and what it still needs, is further down.</p>` : ""}
    <p class="small muted">The list only uses TMs you have${tmsKept() ? `, and leaves ${tmsKept()} Charged TMs for the next Team Rocket takeover` : ""}. Win more in raids and it grows. Only the candy of each Pokémon itself counts here, never Rare Candy.</p></div>
  <div style="margin-top:1rem">${tabs("vkind", VALUEKINDS, ui.vkind || "")}</div>
  <div class="stack">${show.map(p => valueRow(p, all.indexOf(p) + 1)).join("") || empty(cap ? "Nothing of this kind is worth its price right now." : "Nothing of this kind is free.")}</div>
  ${l.length > show.length ? `<p style="text-align:center;margin-top:1rem"><button class="btn" data-act="vmore">Show ${n0(l.length - show.length)} more</button></p>` : ""}
  ${restGroups(S.report.value.filter(p => !ui.vkind || valueKind(p) === ui.vkind), p => valueRow(p))}
  <section><h2>Do not spend on these</h2><p class="muted" style="margin-bottom:.8rem">They look strong, but the stardust does more elsewhere. Keep them as they are.</p><div class="panel wrapline">${S.report.skip.map(x => { const v = V.get(x.id); return `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button><div class="small muted">${esc(x.why)}.</div></div><span class="small num">saves ${n0(x.dust)}<br>stardust</span></div>`; }).join("") || '<p class="muted">Nothing to warn about.</p>'}</div></section>
  ${eliteTMs()}
  <section><h2>Rules that save the most</h2><div class="two"><div class="panel"><ul class="rules"><li><b>Stop early.</b> Level 30 to 40 costs more than level 1 to 30, for only about 8% more damage. Go past 30 only for your best few.</li><li><b>Evolve first, then power up.</b> The moves are new after evolving, so look before you spend stardust.</li><li><b>Wait for Community Day</b> when the special move is much better. Those are held back here and listed under <a href="#build/wait">Worth waiting for</a>.</li></ul></div>
  <div class="panel"><ul class="rules"><li><b>Raids need level more than IVs.</b> A high-level one with fair IVs is as good as a perfect one that costs 100,000 stardust more.</li><li><b>Lucky Pokémon cost half</b> the stardust. Trade old ones with a friend for a better chance.</li><li><b>XL candy is mostly for the Master League</b>, and for a few low-CP Pokémon in the other leagues, like Medicham. For raids, level 40 is enough.</li><li><a href="#howto/dust">How to get more stardust</a></li></ul></div></div></section>
  <p class="small muted">Value is the raid strength or league rating a step adds, for its price in stardust, candy and TMs. Each step counts the ones above it. Rare candy families count for more.</p>`;
}
Object.assign(LATE, {
  budget: b => { ui.budget = b.dataset.n; ui.vmore = false; render(true); },
  vmore: () => { ui.vmore = true; render(true); }
});
document.addEventListener("change", e => { if (e.target.id === "budgetin") { ui.budget = String(Math.max(0, Math.round(+e.target.value || 0))); ui.vmore = false; render(true); } });
/* A link on a card to the page behind it changes nothing in the address, so close the card here. */
document.addEventListener("click", e => { if (e.target.closest("#drawer a[href^='#']")) drawer.close(); });
