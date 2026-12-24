"use strict";
/* ---------- a list from Poke Genie ---------- */
// ui.genie: what the program found in the file. A row has "on" when it is ticked.
const GENIE = { // in the order they are shown
  update: ["Changed since", "On your list as they were before. Powered up, evolved or purified since then.", 1],
  pick: ["Which one is it?", "Changed since, but it is not certain which one on your list it is. Choose the right one, or leave it at “Not sure”.", 0],
  fix: ["Numbers put right", "The numbers on your list are not possible. The scan shows what they should be.", 1],
  fill: ["Missing details", "Already on your list, but without something that the scan shows.", 1],
  new: ["Not on your list", "Poke Genie also remembers Pokémon that you have transferred since. Untick those, or use the date above.", 1],
};
const LEFT = {
  noiv: ["Scanned without IVs", "Poke Genie could not tell the IVs of these, so they are left out and not guessed. Open the appraisal in the game, scan them again and export a new file."],
  odd: ["CP and IVs do not fit together", "Something was read wrong here, so these are left out. Scan them again."],
  name: ["Not recognised", "The name and number of these mean nothing to the program. They may be too new. Update the game data in Settings and try again."],
};
function genieTab() {
  return `<div class="panel stack drop" id="gdrop"><h2>Add from Poke Genie</h2><p class="muted" style="max-width:72ch">Poke Genie is an app that reads the Pokémon on the phone while you swipe through them. It can export everything it has scanned as one file, a CSV. Choose that file here${remote ? "" : " or drag it in"}. It is compared with your list first, and nothing is saved until you say so.</p>
    <details class="small muted" style="max-width:72ch"><summary>How to get the file</summary><ol style="margin:.6rem 0 0 1.2rem"><li>In Poke Genie, scan your Pokémon with the appraisal open. Only then does it know the exact IVs.</li><li>Open its list of scans and look for Export or Share. Where that is changes from version to version, and it may ask for the paid upgrade. PoGo Manager does not need it: “From screenshots” does the same for free.</li><li>${remote ? "Choose Save to Files, then come back here and choose the file." : "Send the CSV file to this computer, for example by email to yourself, or open the phone app of PoGo Manager and choose it there."}</li></ol></details>
    <div class="row"><label class="btn main" tabindex="0">Choose the file<input type="file" id="genie" accept=".csv,.txt,.tsv,text/csv,text/plain,text/comma-separated-values" hidden></label><span id="geniestat" class="muted" role="status"></span></div></div><div id="genielist" style="margin-top:1.2rem"></div>`;
}
async function readGenie(file) {
  if (!file) return;
  if (file.size > 20e6) throw new Error("This file is too big for a list from Poke Genie");
  const st = $("#geniestat"); if (st) st.textContent = "Reading…";
  try {
    const r = await api("scans", { text: await file.text() || " " });
    ui.genie = { count: r.count, all: r.all, file: file.name, from: "", more: {}, rows: r.rows.map((x, i) => ({ ...x, key: i, on: !!GENIE[x.kind]?.[2] })) };
  } finally { if (st) st.textContent = ""; }
  genieList();
}
// What the date lets through. A row without a date is always shown.
const genieRows = k => ui.genie.rows.filter(x => x.kind === k && (!ui.genie.from || !x.day || x.day >= ui.genie.from));
const genieOn = () => Object.keys(GENIE).flatMap(genieRows).filter(x => x.on && (x.kind !== "pick" || x.mine));
function genieRow(x) {
  const m = x.mon, v = V.get(x.ids?.[0]), extra = [];
  if (x.kind === "update" && v) extra.push(v.species !== m.species ? `was ${esc(v.name)} CP ${n0(v.cp)}` : `was CP ${n0(v.cp)}`, x.purified && v.shadow ? "purified" : "");
  if (x.kind === "fix" && v) extra.push(v.cp !== m.cp ? `your list says CP ${n0(v.cp)}` : `your list says ${v.a}/${v.d}/${v.s}`);
  if (x.kind === "fill") extra.push(`adds ${x.adds.map(a => ({ moves: [m.fast, m.charged, m.charged2].filter(Boolean).map(k => esc(D.moves[k].n)).join(", "), "second move": `the second move, ${esc(D.moves[m.charged2]?.n || "")}`, gender: "whether it is male or female", lucky: "that it is lucky", shadow: "that it is a shadow" })[a]).join(", and ")}`);
  if (x.form) extra.push(`${esc(x.form)}: this look is not told apart here`);
  if (x.day) extra.push(`scanned ${when(x.day + "T12:00")}`);
  const what = `<b>${m.shadow ? "Shadow " : ""}${esc(sp(m.species).n)}</b>${sex(m)} CP ${n0(m.cp)} <span class="muted">${m.a}/${m.d}/${m.s}</span>${m.lucky ? ' <span class="tag">Lucky</span>' : ""}${x.purified ? ' <span class="tag">Purified</span>' : ""}<div class="small muted">${extra.filter(Boolean).join(" · ")}</div>`;
  if (x.kind === "pick") return `<div class="line">${pic(m.species, m)}<div class="grow">${what}<select data-gpick="${x.key}" style="margin-top:.4rem;width:auto;max-width:100%" aria-label="Which one is it?"><option value="">Not sure, leave it out</option>${x.ids.map(i => V.get(i)).filter(Boolean).map(v => `<option value="${v.id}" ${x.mine === v.id ? "selected" : ""}>It was my ${v.shadow ? "Shadow " : ""}${esc(v.name)}${{ M: " ♂", F: " ♀" }[v.gender] || ""} CP ${v.cp}${v.row ? `, sheet row ${v.row}` : ""}</option>`).join("")}<option value="new" ${x.mine === "new" ? "selected" : ""}>Another one, add it</option></select></div></div>`;
  return `<label class="line pickline"><input type="checkbox" data-gon="${x.key}" ${x.on ? "checked" : ""}>${pic(m.species, m)}<span class="grow">${what}</span></label>`;
}
function genieList() {
  const el = $("#genielist"), g = ui.genie; if (!el) return;
  if (!g) { el.innerHTML = ""; return; }
  const c = g.count, n = genieOn().length, dated = g.rows.some(x => GENIE[x.kind] && x.day), known = (c.same || 0) + (c.fill || 0) + (c.fix || 0) + (c.update || 0) + (c.pick || 0);
  const sum = [[known, "on your list already"], [c.new, "not on your list"], [c.old, "older scans of the same ones"], [c.gone, "you have taken off your list"], [(c.noiv || 0) + (c.odd || 0) + (c.name || 0), "that could not be used"]].filter(x => x[0]);
  const box = k => {
    const l = genieRows(k); if (!l.length) return "";
    const top = g.more[k] ? l : l.slice(0, 40), all = l.every(x => x.on);
    return `<div class="panel" data-gkind="${k}"><div class="row between"><h2>${GENIE[k][0]} <span class="muted num">${n0(l.length)}</span></h2>${k === "pick" ? "" : `<button class="btn sm" data-gall="${k}">${all ? "Untick all" : "Tick all"}</button>`}</div><p class="small muted" style="max-width:72ch">${GENIE[k][1]}</p>${top.map(genieRow).join("")}${l.length > top.length ? `<button class="btn sm" data-gmore="${k}" style="margin-top:.6rem">Show the other ${n0(l.length - top.length)}</button>` : ""}</div>`;
  };
  const left = k => {
    const l = genieRows(k); if (!l.length) return "";
    const names = l.slice(0, 60).map(x => `${esc(x.mon ? sp(x.mon.species).n : x.name || "No name")}${x.mon?.cp ? ` CP ${n0(x.mon.cp)}` : ""}`);
    return `<div class="panel"><h2>${LEFT[k][0]} <span class="muted num">${n0(l.length)}</span></h2><p class="small muted" style="max-width:72ch">${LEFT[k][1]}</p><p class="small" style="margin-top:.5rem">${names.join(", ")}${l.length > 60 ? ` and ${n0(l.length - 60)} more` : ""}</p></div>`;
  };
  const body = Object.keys(GENIE).map(box).join("");
  el.innerHTML = `<div class="stack"><div class="panel"><h2>${plural(g.all, "scan", "scans")} in ${esc(g.file)}</h2><p>${sum.map(([a, b]) => `<b class="num">${n0(a)}</b> ${b}`).join(", ")}.</p>${dated ? `<label class="f" style="max-width:16rem;margin-top:.8rem">Only what was scanned on or after<input type="date" id="geniefrom" value="${g.from}"></label>` : ""}</div>${body || `<div class="panel"><p>${g.from ? "Nothing to save from that day on." : "Nothing to save. Your list has everything that is in this file."}</p></div>`}${Object.keys(LEFT).map(left).join("")}<div class="panel sticky row between"><b id="geniesum">${genieSum(n)}</b><div class="row"><button class="btn" data-act="cleargenie">Close the file</button><button class="btn main" data-act="savegenie" ${n ? "" : "disabled"}>Save them</button></div></div></div>`;
}
const genieSum = n => { const add = genieOn().filter(x => x.kind === "new" || x.mine === "new").length; return n ? [add && `${n0(add)} to add`, n - add && `${n0(n - add)} to update`].filter(Boolean).join(", ") : "Nothing chosen"; };
// A single tick must not rebuild a list of hundreds.
function genieTick() {
  const n = genieOn().length; $("#geniesum").textContent = genieSum(n); $('[data-act="savegenie"]').disabled = !n;
  document.querySelectorAll("[data-gall]").forEach(b => { b.textContent = genieRows(b.dataset.gall).every(x => x.on) ? "Untick all" : "Tick all"; });
}
function genieEdit(t) {
  const row = k => ui.genie.rows[+k];
  if (t.dataset.gon) { row(t.dataset.gon).on = t.checked; return genieTick(); }
  if (t.dataset.gpick) {
    const x = row(t.dataset.gpick), was = x.mine; x.mine = t.value; x.on = !!t.value;
    const twin = x.mine && x.mine !== "new" && ui.genie.rows.find(o => o !== x && o.kind === "pick" && o.mine === x.mine);
    if (twin) { x.mine = was; genieList(); return toast("That one is already chosen for another scan"); }
    return genieTick();
  }
  if (t.id === "geniefrom") { ui.genie.from = t.value; genieList(); $("#geniefrom")?.focus(); }
}
function genieClick(d) {
  if (d.gall) { const l = genieRows(d.gall), on = !l.every(x => x.on); l.forEach(x => { x.on = on; }); }
  else ui.genie.more[d.gmore] = true;
  genieList();
}
async function saveGenie() {
  const l = genieOn(), before = new Set(S.report.views.map(v => v.id));
  setState(await api("scans", { rows: l.map(x => ({ ...x.mon, purified: !!x.purified, do: x.kind === "new" || x.mine === "new" ? "add" : x.kind === "pick" ? "update" : x.kind, mine: x.kind === "pick" ? x.mine : x.ids?.[0] || "" })) }));
  const ids = new Set(l.map(x => x.kind === "pick" ? x.mine : x.ids?.[0]).filter(Boolean)), done = S.report.views.filter(v => !before.has(v.id) || ids.has(v.id));
  ui.genie = null; render(true);
  $("#genielist").innerHTML = `<div class="panel"><h2>Saved. Here is the verdict</h2>${done.slice(0, 60).map(v => `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button><div class="small muted">${esc(v.head)}</div></div>${badge(v)}</div>`).join("")}${done.length > 60 ? `<p class="small muted" style="margin-top:.6rem">And ${n0(done.length - 60)} more. They are all marked as new under My Pokémon.</p>` : ""}</div>`;
  toast(S.undo, true);
}
