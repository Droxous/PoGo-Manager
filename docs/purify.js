"use strict";
/* Should a shadow be purified? The answer comes from the engine (v.pure); this shows it on the card.
   Below that: who to walk with as buddy (report.walks). */
const PURES = { yes: "build", one: "evolve", no: "keep", check: "wait" };
const pureIs = (v, ...k) => !!v.pure && k.includes(v.pure.answer);
function pureCard(v) {
  const x = v.pure; if (!x) return "";
  const go = pureIs(v, "yes", "one"), takes = x.takes?.length ? `<h3>What it takes</h3><ul class="takes">${x.takes.map(t => { const [i, c, say] = TAKEN[t.have]; return `<li><span class="${c}" role="img" aria-label="${say}">${i}</span><span>${esc(t.text)}${/ candy$/.test(t.text) ? ` · ${candyBtn(sp(v.species).y)}` : t.note ? ` · <span class="muted">${esc(t.note)}</span>` : ""}</span></li>`; }).join("")}</ul>` : "";
  return `<div class="say ${PURES[x.answer]} evobox purebox"><h3>Should you purify it?</h3><b class="evohead">${esc(x.head)}</b>
    ${x.cp ? `<p class="small muted">Purified it would be ${x.a}/${x.d}/${x.s} with CP ${n0(x.cp)}, at level ${x.level}. Price: ${n0(x.dust)} stardust and ${n0(x.candy)} candy.</p>` : ""}
    <ul>${x.why.map(w => `<li>${esc(w)}.</li>`).join("")}</ul>${takes}
    ${x.care?.length ? `<h3>${go ? "Before you press Purify" : "Also"}</h3><ul>${x.care.map(w => `<li class="${go && /exclusive|cannot become/.test(w) ? "warn" : ""}">${esc(w)}${/\?$/.test(w) ? "" : "."}</li>`).join("")}</ul>` : ""}
    ${go && V.get(v.id) === v ? `<p style="margin-top:.8rem"><button class="btn sm" data-act="purify" data-id="${v.id}">I purified it</button></p>` : ""}</div>`;
}
function pureBox(id) {
  const v = V.get(id), x = v.pure; if (!x) return;
  modal.innerHTML = `<form id="pureform" data-id="${id}"><h2>Purified ${esc(nm(v))} CP ${n0(v.cp)}</h2>${pureIs(v, "yes", "one") ? "" : `<div class="say wait" style="margin:.8rem 0"><b>Not purified yet? Then look at this first.</b><ul><li>The advice for this one: ${esc(x.head)}.</li>${x.answer === "no" ? "<li>It cannot become a shadow again.</li>" : ""}</ul></div>`}
    <p class="muted">This changes it here to a normal Pokémon with 2 more on each IV, knowing Return. ${x.cp ? "Leave CP empty to have it worked out." : "Type in the CP that the game shows now."}</p><label class="f" style="margin:1rem 0">New CP<input type="number" inputmode="numeric" name="cp" min="10" max="9999" ${x.cp ? `placeholder="${x.cp}"` : "required"}></label><div class="row"><button class="btn main">Save</button><button type="button" class="btn" data-act="closemodal">Cancel</button></div></form>`;
  modal.showModal();
}
async function pureSave(f) { await act("purify", [f.dataset.id], { cp: +new FormData(f).get("cp") || 0 }); modal.close(); if (drawer.open) open(f.dataset.id); }

/* ---------- who to walk with ---------- */
const walkEnergy = km => ({ 1: 5, 3: 15, 5: 25, 20: 100 })[km];
const walkTask = w => cap(w.task.split("; ").join(", then ")) + ".";
const walkFor = (w, v) => w.form !== v.species ? ` → ${esc(sp(w.form).n)}` : "";
function walkKm(w) {
  const v = V.get(w.id);
  return `1 candy every <b>${w.km} km</b>. ${w.ask ? `Its next steps take ${n0(w.need)} candy, and yours is not counted yet` : `${n0(w.need)} candy still missing, which is ${n0(w.lasts)} km`} · ${candyBtn(sp(v.species).y)}`;
}
const walkRow = (w, i) => { const v = V.get(w.id); return v ? `<div class="panel plan"><span class="n">${i + 1}</span>${pic(w.form, v)}<div><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}${walkFor(w, v)}</button>${w.task ? `<p><b>${esc(walkTask(w))}</b></p>` : ""}<p>${esc(w.why)}.</p>${w.task ? "" : `<p class="small">${walkKm(w)}</p>`}${w.mega ? `<p class="small muted">Once one of its kind has been Mega Evolved, walking also gives ${walkEnergy(w.km)} Mega Energy with every candy.</p>` : ""}</div><div class="num small">${w.task ? "" : `<b>${w.km}</b> km`}</div></div>` : ""; };
function walkTab() {
  const l = S.report.walks || [], of = k => l.filter(w => w.kind === k), task = of("task"), rare = of("rare"), other = of("candy"), dex = of("dex"), top = l[0] && V.get(l[0].id);
  if (!top) return empty("Nothing needs a walk right now. Walk with the one you like best.");
  const sec = (t, h, x) => x.length ? `<section><h2>${t} (${n0(x.length)})</h2><p class="muted" style="margin:.3rem 0 .8rem;max-width:70ch">${h}</p><div class="stack">${x.map(walkRow).join("")}</div></section>` : "";
  return `<div class="two"><div class="panel"><h2>Walk with this one first</h2><div class="who" style="margin-top:.7rem">${pic(top.species, top)}<div><button class="link" data-open="${top.id}">${esc(nm(top))} CP ${n0(top.cp)}</button><p class="small">${l[0].task ? esc(walkTask(l[0])) : walkKm(l[0])}</p></div></div></div>
  <div class="panel"><h2>How to get more out of it</h2><ul class="rules small"><li>Feed it until it is <b>on the map with you</b>. It then finds candy in less distance.</li><li>An <b>Excited</b> buddy needs only half the distance. A Poffin does it at once.</li><li>You can change your buddy 20 times a day.</li><li>Candy is shared by the whole family, so walk with the one you will use. Its hearts count for that one alone.</li></ul><p class="small muted" style="margin-top:.5rem">${[ext(HELP + "2155-buddy-adventure/", "Buddy Adventure", "")].join("")} in the Help Center</p></div></div>
  ${sec("A task before it can evolve", "These are soon done, and then the evolution makes one of your teams better.", task)}
  ${sec("Candy that is hard to get", "Legendary, Mythical and Ultra Beast Pokémon. You cannot simply go out and catch more of them, so walking is worth it here. Raids and Rare Candy are faster.", rare)}
  ${sec("Candy for your next steps", "You can also catch these. Walking helps when none are around.", other)}
  ${sec("A task for the Pokédex", "They become something that is missing in your Pokédex, but only after a task with it as your buddy.", dex)}`;
}
function walkTodo() {
  const w = (S.report.walks || [])[0], v = w && V.get(w.id); if (!v) return null;
  return { pic: pic(v.species, v), t: `Walk with ${nm(v)} CP ${n0(v.cp)}`, s: w.task ? `${walkTask(w)} ${w.why}.` : `1 candy every ${w.km} km. ${w.why}.`, b: '<a class="btn sm" href="#build/walk">Show more</a>' };
}
Object.assign(LATE, { purify: b => pureBox(b.dataset.id) });
