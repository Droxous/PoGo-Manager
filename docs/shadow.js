"use strict";
/* Shadow Raids: who is in them, who is coming, what a catch would do for the teams, and the gems. */
const gemLink = () => ext(HELP + "4055-what-are-purified-gems-and-how-do-i-collect-them/", "Purified Gems", "");
const shadowBosses = () => S.bosses.map((b, i) => [b, i]).filter(([b]) => b.shadow).sort((a, b) => parseInt(b[0].tier) - parseInt(a[0].tier));
const shadowEvents = () => (S.calendar || []).filter(e => /^shadow /i.test(e.name) && /^raid/.test(e.kind) && e.species?.length && new Date(e.end) > now()).sort((a, b) => a.start.localeCompare(b.start));
function toBoss(b) { ui.boss = b; ui.raid = b.shadow ? "shadow" : "boss"; if (page === "raid") raid(); else location.hash = "raid"; }
// What catching this boss would mean for the raid teams.
function usesText(p) {
  const c = p.catch, form = c?.form || p.boss, own = c?.mine && V.get(c.mine), u = (p.uses || [])[0], name = `${p.shadow ? "Shadow " : ""}${esc(sp(form).n)}`;
  if (!u) return `<p><b>Mostly for the collection.</b> ${name} is not a strong raid attacker.</p>`;
  const line = u => `${type(u.type)} ${Math.round(u.pct)}%${u.form !== form ? ` as ${esc(sp(u.form).n)}` : ""}, ${u.rank === 1 ? "better than any of yours" : u.rank <= 6 ? `your number ${u.rank}` : `you have ${u.rank - 1} stronger ones`}${u.best && u.rank > 1 ? ` (best ${Math.round(u.best)}%)` : ""}`;
  return `<p><b>${u.rank <= 2 && u.pct >= 85 ? "Worth going for." : u.rank <= 6 ? "Useful for your teams." : "You have better ones already."}</b> ${own ? `You have one with ${own.a}/${own.d}/${own.s}.` : "You have none yet."}</p><ul class="rules small">${p.uses.map(u => `<li>${line(u)}</li>`).join("")}</ul><p class="small muted">At level 40 with top IVs and the best moves. 100% is the best ordinary attacker of that type.</p>`;
}
function gemText(p) {
  if (/^1/.test(p.tier)) return "<p>A 1-star boss does not get enraged, so no gems are needed. One trainer with a good team can win.</p>";
  const n = item("purified gem");
  return `<p>Partway through it gets <b>enraged</b>: it hits harder and hardly takes damage. Then press the gem button. About <b>8 gems</b> from everyone together calm it down, and each trainer can use up to 5, so <b>bring at least one friend</b>.</p>${remote && n === undefined ? "" : `<div class="row" style="margin-top:.6rem"><b>Your Purified Gems</b>${remote ? n0(n) : `<input type="number" inputmode="numeric" min="0" max="99" class="cn" data-acc="Purified Gem" aria-label="Purified Gems" value="${n ?? ""}" placeholder="How many">`}${n === undefined ? "" : n >= 5 ? '<span class="good">Enough for one raid</span>' : `<span class="warn">${5 - n} more for a full share</span>`}</div>`}<p class="small muted" style="margin-top:.6rem">4 Shadow Shards make one gem. Team Rocket grunts, leaders and Shadow Raids give them. You can hold 10 gems. ${gemLink()}</p>`;
}
function shadowPanel(p) {
  return `<div class="two" style="margin:1.2rem 0"><div class="panel"><h2>Is it worth catching?</h2><div style="margin-top:.5rem">${usesText(p)}</div></div><div class="panel"><h2>Winning this raid</h2><div style="margin-top:.5rem">${gemText(p)}</div></div></div>`;
}
/* The shadows on the list that hit hardest, one line each with its best job. */
function myShadows() {
  const best = new Map();
  for (const [t, l] of Object.entries(S.report.raid)) for (const x of l) if (V.get(x.id)?.shadow && !(best.get(x.id)?.role.score >= x.role.score)) best.set(x.id, { ...x, t });
  return [...best.values()].sort((a, b) => b.role.score - a.role.score);
}
function shadowMore() {
  const next = shadowEvents().filter(e => new Date(e.start) > now()), wish = S.report.wishes.filter(w => w.shadow && w.where?.length).slice(0, 6), mine = myShadows();
  return `<div class="two" style="margin-top:1.2rem"><div class="panel"><h2>Coming Shadow Raids</h2>${next.slice(0, 6).map(e => e.species.map(s => `<div class="line">${pic(s, { shadow: true })}<div class="grow"><b>${esc(e.name)}</b><div class="small muted">${when(e.start)} to ${when(e.end)}</div><div class="row small" style="gap:.3rem;margin-top:.3rem">${sp(s).t.map(type).join("")}</div></div><button class="btn sm" data-next="${s}" data-shadow="1">My team</button></div>`).join("")).join("") || '<p class="muted">None announced yet. New ones appear here by themselves.</p>'}</div>
  <div class="panel"><h2>Shadows worth getting</h2><p class="small muted">You have none of these, and they would make your teams stronger.</p>${wish.map(w => `<div class="line">${pic(w.species, w)}<div class="grow"><b>Shadow ${esc(sp(w.species).n)}</b><div class="small muted">${w.where.map(esc).join(". ")}</div></div><span class="small">${w.uses.slice(0, 2).map(u => `${type(u.type)} ${Math.round(u.pct)}%`).join("<br>")}</span></div>`).join("") || '<p class="muted">Nothing you are missing can be had right now.</p>'}</div>
  <div class="panel"><h2>Your best shadow attackers</h2><p class="small muted">Solid bar: today. Faint bar: evolved, level 40, best moves.</p>${mine.slice(0, 10).map((x, i) => { const v = V.get(x.id), r = x.role; return `<div class="line"><span class="muted">${i + 1}</span>${pic(r.form, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}${r.form !== v.species ? " → " + esc(sp(r.form).n) : ""}</button><div class="small">${type(x.t)} <span class="muted">${r.moves.map(mv).map(esc).join(" + ")}</span></div>${frust(v) ? '<div class="small warn">Knows Frustration. Remove it with a Charged TM during a Team Rocket takeover</div>' : ""}</div><div style="width:6.5rem">${meter(r.now || 0, "var(--build)")}<div style="margin-top:3px">${meter(r.score, "color-mix(in srgb,var(--evolve) 55%,transparent)")}</div><span class="small">${Math.round(r.now || 0)}% → ${Math.round(r.score)}%</span></div></div>`; }).join("") || '<p class="muted">No strong shadows on your list yet.</p>'}</div>
  <div class="panel"><h2>After you catch one</h2><ul class="rules"><li><b>Keep it a shadow for raids.</b> Shadows do 20% more damage, which is worth more than better IVs.</li><li><b>It knows Frustration.</b> That move only comes off with a Charged TM during a Team Rocket takeover, so save a few TMs.</li><li><b>IVs start at 6/6/6</b> here, not at 10/10/10 as in ordinary raids. Do not expect a high one.</li><li><b>Purify only for a reason:</b> it adds 2 to each IV, so 13/13/13 or better becomes perfect. It also makes a Mega Evolution possible.</li><li>You can join from home with a Remote Raid Pass too.</li></ul><p class="small muted" style="margin-top:.6rem">${ext(SRC.shadow[0], "Shadow Pokémon in the Help Center", "")} · ${ext("https://mattsimplified.com/guide/shadow-raids/", "Shadow Raid guide", "")}</p></div></div>`;
}
