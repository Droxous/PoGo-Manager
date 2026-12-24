"use strict";
/* The phone app and the computer: giving the list to the phone, and bringing back what was changed
   there. The same page is used by the program, by the phone view and by the app itself. */

let onApp = false; // this is the app on a phone, with its own copy of the list
const APPURL = "https://droxous.github.io/PoGo-Manager/";
const phoneTime = s => s ? new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

/* ---------- what changed, in words ---------- */
function factText(f) {
  const [kind, ...r] = f.k.split("/"), id = r.join("/"), w = f.w ?? null, n = f.n ?? null, was = (a, b) => `${a === null ? "not counted" : a} → ${b === null ? "not counted" : b}`;
  if (kind === "mon") {
    const m = n || w, name = `${m.shadow ? "Shadow " : ""}${sp(m.species).n} CP ${n0(m.cp)}`, o = { shadow: m.shadow, shiny: m.shiny };
    const t = text => ({ pic: pic(m.species, o), name, text });
    if (!n) return t("Taken off the list");
    if (!w) return t(n.status === "gone" ? "Caught and transferred" : `New, ${n.a}/${n.d}/${n.s}`);
    if (n.status === "gone" && w.status !== "gone") return t(n.goneWhy === "transferred" ? "Transferred" : "Removed");
    if (n.status !== "gone" && w.status === "gone") return t("Put back on the list");
    const l = [];
    if (n.species !== w.species) l.push(`Evolved from ${sp(w.species).n}`);
    if (w.shadow && !n.shadow) l.push("Purified");
    if (n.cp !== w.cp) l.push(`CP ${n0(w.cp)} → ${n0(n.cp)}`);
    if (n.species === w.species && (n.fast !== w.fast || n.charged !== w.charged || n.charged2 !== w.charged2)) l.push([n.fast, n.charged, n.charged2].filter(Boolean).map(mv).join(", ") || "Moves");
    if (n.a !== w.a || n.d !== w.d || n.s !== w.s) l.push(`IVs ${n.a}/${n.d}/${n.s}`);
    if (!n.lucky !== !w.lucky) l.push(n.lucky ? "Lucky" : "Not lucky");
    if ((n.lock || "") !== (w.lock || "")) l.push({ keep: "Your choice: keep", transfer: "Your choice: transfer" }[n.lock] || "Your choice taken back");
    if ((n.named || "") !== (w.named || "")) l.push(n.named ? `Named ${n.named}` : "Nickname taken off");
    if ((n.maxMoves || "") !== (w.maxMoves || "")) l.push("Max Moves");
    if ((n.notes || "") !== (w.notes || "") && n.species === w.species && !!w.shadow === !!n.shadow) l.push("Note");
    return t(l.join(", ") || (w.new && !n.new ? "Looked at" : "Edited"));
  }
  if (kind === "candy") { const c = x => x && `${n0(x.n)}${x.xl ? ` and ${n0(x.xl)} XL` : ""}`; return { pic: pic(famPic(id)), name: `${famName(id)} Candy`, text: was(c(w), c(n)) }; }
  if (kind === "energy") return { pic: pic(id), name: `${sp(id).n} Energy`, text: was(w === null ? null : n0(w), n === null ? null : n0(n)) };
  if (kind === "item") return { name: (n || w).name, text: was(w && n0(w.value), n && n0(n.value)) };
  if (kind === "friend") return { name: (n || w).name, text: !w ? "New friend" : !n ? "Taken off the list" : "Friendship" };
  return null;
}
const FACTS = { dex: "Pokédex tick", tick: "collection tick", done: "tick on the weekly list", xp: "XP number", medal: "medal", task: "level task", trainer: "lucky trade count" };
function factList(l, id) {
  const rows = [], small = {};
  for (const f of l) { const t = factText(f); if (t) rows.push(t); else { const k = f.k.startsWith("tick/tag-") ? "tag" : /^done\/evo(no)?:/.test(f.k) ? "Community Day answer" : FACTS[f.k.split("/")[0]] || "other thing"; small[k] = (small[k] || 0) + 1; } }
  const more = ui[id] ? rows.length : 8, rest = Object.entries(small).map(([k, n]) => plural(n, k, k === "tick on the weekly list" ? "ticks on the weekly list" : undefined)).join(", ");
  return `<div class="facts">${rows.slice(0, more).map(t => `<div class="line">${t.pic || '<span class="pic off" aria-hidden="true"></span>'}<div class="grow"><b>${esc(t.name)}</b><div class="small muted">${esc(t.text)}</div></div></div>`).join("")}${rest ? `<p class="small muted" style="padding:.5rem 0">${rows.length ? "Also: " : ""}${esc(rest)}</p>` : ""}</div>${rows.length > more ? `<button class="btn sm" data-act="factsall" data-id="${id}">Show ${n0(rows.length - more)} more</button>` : ""}`;
}
// Where both sides changed the same thing, only the owner knows which is right.
function monSide(x, o) {
  const l = [], differ = (...f) => f.some(k => (x[k] || "") !== (o[k] || ""));
  if (x.status === "gone") return x.goneWhy === "transferred" ? "transferred" : "removed";
  if (differ("species", "shadow")) l.push(`${x.shadow ? "Shadow " : ""}${sp(x.species).n}`);
  if (differ("cp") || o.status === "gone") l.push(`CP ${n0(x.cp)}`);
  if (differ("a", "d", "s")) l.push(`IVs ${x.a}/${x.d}/${x.s}`);
  if (differ("fast", "charged", "charged2")) l.push([x.fast, x.charged, x.charged2].filter(Boolean).map(mv).join(", ") || "moves not known");
  if (differ("lock")) l.push({ keep: "your choice: keep", transfer: "your choice: transfer" }[x.lock] || "no choice of your own");
  if (differ("lucky")) l.push(x.lucky ? "lucky" : "not lucky");
  if (differ("shiny")) l.push(x.shiny ? "shiny" : "not shiny");
  if (differ("bestBuddy")) l.push(x.bestBuddy ? "best buddy" : "not best buddy");
  if (differ("named")) l.push(x.named ? `named ${x.named}` : "no nickname");
  if (differ("notes")) l.push(x.notes ? `note: ${x.notes}` : "no note");
  return l.join(", ") || `CP ${n0(x.cp)}, edited`;
}
function clashBox(l) {
  if (!l.length) return "";
  const say = (k, x, o) => { if (x === undefined || x === null) return "Not on the list"; if (k === "mon") return monSide(x, o || {}); if (k === "item") return n0(x.value); if (k === "candy") return `${n0(x.n)}${x.xl ? ` and ${n0(x.xl)} XL` : ""}`; if (k === "friend") return `${x.name}, level ${x.level}`; return n0(x); };
  return `<div class="say wait stack"><b>${l.length === 1 ? "One thing needs" : `${n0(l.length)} things need`} your answer</b>${l.map(c => {
    const k = c.k.split("/")[0], t = factText({ k: c.k, w: null, n: c.theirs ?? c.ours });
    const opt = (v, on, a, b) => `<label class="c"><input type="radio" name="clash:${esc(c.k)}" value="${v}" ${on ? "checked" : ""}> <span><b>${a}</b> <span class="muted">${esc(b)}</span></span></label>`;
    if (c.twin) return `<fieldset class="clash"><legend>${esc(t.name)}</legend><p class="small">${c.ours.cp === c.theirs.cp && c.ours.species === c.theirs.species && c.ours.status === c.theirs.status ? "The same one is on both lists." : `Phone: ${esc(monSide(c.theirs, c.ours))}. Computer: ${esc(monSide(c.ours, c.theirs))}. The IVs are the same.`} Is it one Pokémon, typed in twice?</p>${opt("ours", true, "Yes, it is the same one", "")}${opt("theirs", false, "No, there are two", "")}</fieldset>`;
    return `<fieldset class="clash"><legend>${esc(k === "mon" ? t.name.replace(/ CP .*/, "") : t.name)}</legend><p class="small">Changed on both. Which is right?</p>${opt("theirs", true, "Phone:", say(k, c.theirs, c.ours))}${opt("ours", false, "Computer:", say(k, c.ours, c.theirs))}</fieldset>`;
  }).join("")}</div>`;
}
const onceMore = e => /Look at it once more/.test(e.message); // the list has changed since the question was asked
const clashPick = box => Object.fromEntries([...box.querySelectorAll("input[type=radio]:checked")].map(x => [x.name.slice(6), x.value === "theirs"]));

/* ---------- on the computer, and in the phone view ---------- */
function handPage() {
  if (onApp) return appPage();
  const step = (n, t, x) => `<div class="panel stack"><h2><span class="stepno">${n}</span> ${t}</h2>${x}</div>`;
  const back = `<p class="muted">After a day out, open the app and tap <b>changes on this phone</b> at the top. ${remote ? "<b>Send, I am at home</b> opens them on this page by itself. You can also paste them here, or choose the file." : "At home, with the phone view on, <b>Send, I am at home</b> is all it takes. From anywhere else, send the file by email and open it here."} You see what changes before anything is saved, and Undo takes it back.</p>
    <div class="row">${remote ? "" : '<label class="btn main" tabindex="0">Open the file from the phone<input type="file" id="handfile" accept=".txt,text/plain" hidden></label>'}</div>
    <textarea id="handtext" rows="2" placeholder="${remote ? "Press here and choose Paste" : "Or paste it here"}" aria-label="What the phone app copied" autocomplete="off" spellcheck="false"></textarea>
    ${remote ? '<div class="row"><label class="btn" tabindex="0">Choose the file<input type="file" id="handfile" hidden></label></div>' : ""}<div id="handbox"></div>`;
  // After the changes are in, the phone still has the old list. This stays until it has been given the new one.
  const next = !ui.handnext ? "" : `<div class="say build stack" id="handnext"><div><b>Step 2 of 2: take the fresh list with you</b><p>The changes from the phone are on this list now. The app on the phone still has the list from before.</p></div>${ui.handnext === 2 ? `<p class="good"><b>✓ ${remote ? "Copied" : "Saved"}.</b> Now open the app, tap the line about your list and ${remote ? "tap <b>Paste my list</b>" : "choose the file"}.</p>` : remote ? '<p>Tap Copy. Then open the app, tap the line about your list and tap <b>Paste my list</b>.</p>' : "<p>Open the phone view on the iPhone, tap <b>Phone app</b> and then <b>Copy</b>. Or save the file here and get it onto the iPhone by email or iCloud.</p>"}<div class="row">${remote ? '<button class="btn main" data-act="handcopy" disabled>Copy my list</button>' : '<button class="btn main" data-act="handsave">Save the file for the phone</button>'}<button class="btn" data-act="handdone">${ui.handnext === 2 ? "Done" : "Later"}</button></div></div>`;
  if (remote) {
    main.innerHTML = head("Phone app", "The app has its own copy of your list and works anywhere, also without internet.") + `<div class="stack" style="gap:1rem">${next}
    <div class="panel stack"><h2>Give the app your list</h2><p class="muted">Tap Copy. Then open the PoGo Manager app from your Home Screen and tap <b>Paste my list</b>.</p><div class="row"><button class="btn main" id="handcopy" data-act="handcopy" disabled>Getting it ready…</button><button class="btn" data-act="handsave" disabled>Save as a file</button></div></div>
    <div class="panel stack"><h2>Bring changes back</h2>${back}</div>
    <p class="small muted">No app yet? <a href="${APPURL}" target="_blank">Open its page</a>, then add it to your Home Screen.</p></div>`;
    run(handReady);
  } else {
    main.innerHTML = head("Phone app", "Your whole list in an app on the iPhone. It works anywhere, also without internet, and costs nothing.") + `${next && `<div style="margin-bottom:1rem">${next}</div>`}<div class="two">
    ${step(1, "Put the app on the iPhone", `<div class="row" style="align-items:flex-start;gap:1.2rem"><div id="appqr"></div><ol class="rules" style="flex:1 1 14rem"><li>Point the iPhone's camera at this code and open the page. It has to open in Safari.</li><li>Tap the <b>Share</b> button. On newer iPhones it is behind the <b>•••</b> button.</li><li>Choose <b>Add to Home Screen</b> and tap <b>Add</b>. If there is a switch <b>Open as Web App</b>, leave it on.</li><li>Open PoGo Manager from the Home Screen once while you have internet.</li></ol></div><p class="small muted">The address is ${esc(APPURL.replace("https://", ""))}</p>`)}
    ${step(2, "Give it your list", `<p class="muted"><b>At home, the quick way:</b> turn on the phone view and point the iPhone at that code. There, tap <b>Phone app</b> and then <b>Copy</b>. Now open the app and tap <b>Paste my list</b>.</p><div id="phonebox" class="stack"></div><p class="muted"><b>Or with a file:</b> save it here, and get it onto the iPhone by email or iCloud. In the app, tap <b>Choose the file</b>.</p><div class="row"><button class="btn" data-act="handsave">Save the file for the phone</button></div>`)}
    ${step(3, "Bring changes back", back)}
    <div class="panel stack"><h2>Good to know</h2><ul class="rules"><li>The app and the computer each have their own list. They meet only when you do step 2 or 3.</li><li>Do both now and then: first bring the changes back, then give the app a fresh list.</li><li>The app keeps your list on the phone, not online. Only the empty app comes from the internet.</li><li>Delete the app, and its copy of the list is gone. The one here stays.</li></ul></div></div>`;
    run(phoneBox); run(async () => { const q = await api("phoneapp/qr"), b = $("#appqr"); if (b) b.innerHTML = q.missing ? '<p class="warn" style="max-width:14rem">The page of the app is not switched on yet. Look here again later.</p>' : `<svg class="qr" viewBox="0 0 ${q.size} ${q.size}" role="img" aria-label="QR code that opens the page of the phone app"><rect width="100%" height="100%" fill="#fff"/><path d="${q.qr}" fill="#000"/></svg>`; });
  }
  if (ui.handin) { const t = ui.handin; ui.handin = ""; run(() => handPreview(t)); }
}
// The text has to be there before the tap: a phone only lets a page copy in the moment of the tap.
let handParcel;
async function handReady() {
  handParcel = await api("phoneapp/list");
  document.querySelectorAll("[data-act=handcopy],[data-act=handsave]").forEach(b => b.disabled = false);
  const b = $("#handcopy"); if (b) b.textContent = `Copy my list (${n0(handParcel.count)} Pokémon)`;
}
const handGiven = () => { if (ui.handnext) { ui.handnext = 2; render(true); } };
function saveText(name, text) {
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.href = u; a.download = name.replace(/[^\w ,.-]/g, "-"); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
}
let handText = "";
async function reading(id, f) {
  const say = $(id); if (say) say.innerHTML = '<p class="muted" role="status">Reading it. This takes a few seconds…</p>';
  try { return await f(); } finally { const x = $(id); if (x?.querySelector("[role=status]")) x.innerHTML = ""; }
}
async function handPreview(text) {
  handText = text;
  const p = await reading("#handbox", () => api("phoneapp/changes", { text, mode: "preview" })), box = $("#handbox"); if (!box) return;
  const ta = $("#handtext"); if (ta) ta.value = "";
  ui.facts1 = handDraw.anyway = false; handPreview.p = p; handDraw(); box.scrollIntoView({ block: "nearest" });
}
function handDraw() {
  const p = handPreview.p, box = $("#handbox"); if (!box || !p) return;
  if (!p.used.length && !p.clashes.length) { box.innerHTML = `<div class="say keep"><b>Nothing new</b><p>${p.sent ? "These changes are on this list already." : "Nothing was changed on the phone."}</p></div>`; return; }
  if (p.older && !handDraw.anyway) { box.innerHTML = `<div class="say wait stack"><div><b>Newer changes from the phone are here already</b><p>These were sent ${phoneTime(p.made)}, and the ones from ${phoneTime(p.have)} are on this list. Copy them in the app once more, so that you have the newest ones.</p></div><div class="row"><button class="btn main" data-act="handno">Leave these out</button><button class="btn" data-act="handanyway">Look at them anyway</button></div></div>`; return; }
  const ask = new Set(p.clashes.map(c => c.k)), sure = p.used.filter(f => !ask.has(f.k));
  box.innerHTML = `<div class="stack">${sure.length ? `<div class="say build stack"><b>${plural(sure.length, "change")} from the phone${p.made ? `, sent ${phoneTime(p.made)}` : ""}</b>${factList(sure, "facts1")}</div>` : ""}${clashBox(p.clashes)}<div class="row"><button class="btn main" data-act="handtake">Put them on this list</button><button class="btn" data-act="handno">Cancel</button></div></div>`;
}

/* ---------- in the app ---------- */
let appNow, appIn;
async function appInfo() { appNow = await api("app/info"); return appNow; }
const appCount = () => (appNow?.news || []).length;
const appKey = () => [appCount(), !!appNow.text, appNow.passed, appNow.made].join();
// One line on the first page: how old the list is, and what waits to go home.
function appLine() {
  if (!onApp || !appNow) return "";
  const n = appCount(), back = !n && appNow.text, sent = appNow.passed, from = appNow.made ? `Your list is from ${phoneTime(appNow.made)}.` : appNow.empty ? "No list from the computer yet." : "";
  clearTimeout(appLine.t); appLine.t = setTimeout(() => run(async () => { const was = appLine.at; await appInfo(); const el = $(".applink"); if (el && was !== appKey()) el.outerHTML = appLine(); }), 400);
  appLine.at = appKey();
  return `<a class="panel line applink" href="#app"><div class="grow"><b>${n ? `${plural(n, "change")} on this phone${sent ? ", sent" : ""}` : back ? sent ? "Everything was sent" : "You took something back here" : "Nothing changed here since then"}</b><div class="small muted">${sent ? `Sent ${phoneTime(appNow.sentAt)}. When ${n === 1 ? "it is" : "they are"} on the computer, copy the fresh list there and paste it here.` : `${from} ${n ? "Send them to the computer when you are home." : back ? "It was sent before, so send that as well." : ""}`}</div></div><span aria-hidden="true">›</span></a>`;
}
function appGet(first) {
  return `<p class="muted">${first ? "On the computer, open <b>Phone app</b> in PoGo Manager and follow step 2." : "On the computer or in the phone view, open <b>Phone app</b>."} Then:</p><div class="row"><button class="btn main" data-act="apppaste">Paste my list</button><label class="btn" tabindex="0">Choose the file<input type="file" id="appfile" hidden></label></div><textarea id="apptext" rows="2" placeholder="Press here and choose Paste" aria-label="The list from the computer" autocomplete="off" spellcheck="false" hidden></textarea><div id="appbox"></div>`;
}
const appWelcome = () => `<div class="hero"><h1>Welcome to PoGo Manager</h1><p>Your list, your raid teams and all the advice, wherever you are.</p></div><section class="stack" style="gap:1rem"><div class="panel stack"><h2>Get your list from the computer</h2>${appGet(true)}</div><div class="panel stack"><h2>No list yet?</h2><p class="muted">Start here, with a catch or with screenshots.</p><a class="btn" href="#add">Add Pokémon</a></div></section>`;
function appPage() {
  main.innerHTML = head("Phone and computer", "The two lists meet here.") + `<div class="stack" id="appbody" style="gap:1rem"></div>`;
  appIn = ""; appDraw(); run(async () => { await appInfo(); if (page === "app" && !appIn) appDraw(); }); // a question that is open already stays
}
function appDraw() {
  const el = $("#appbody"), a = appNow; if (!el || !a) return;
  appDraw.text = a.text;
  const n = appCount(), back = !n && a.text, far = a.home && a.text && a.text.length < 6e4, link = far ? a.home + (a.home.includes("#") ? "&" : "#") + "changes=" + encodeURIComponent(a.text) : "";
  el.innerHTML = `<div class="panel stack"><h2>Send to the computer</h2>${a.old ? '<p class="muted">Looking for what was changed…</p>' : a.lost ? '<p class="warn">What was changed on this phone cannot be worked out any more. Get your list from the computer again.</p>'
    : n || back ? `${n ? `<p><b>${plural(n, "change")} since you got the list</b></p>${factList(a.news, "facts2")}` : "<p>You took back something that was sent before. Send that as well.</p>"}${a.sentAt ? `<p class="small ${a.passed ? "good" : "muted"}">${a.passed ? `✓ Sent ${phoneTime(a.sentAt)}. They stay here until you get a fresh list, so nothing is lost if they did not arrive. Sending them twice does no harm.` : `Last sent ${phoneTime(a.sentAt)}. There is something new since then.`}</p>` : ""}
      <div class="row">${link ? `<a class="btn main" href="${esc(link)}" target="_blank" rel="noopener" data-sent="1">Send, I am at home</a>` : ""}<button class="btn ${link ? "" : "main"}" data-act="appcopy">Copy</button>${navigator.share ? '<button class="btn" data-act="appshare">Send as a file</button>' : '<button class="btn" data-act="appsave">Save as a file</button>'}</div>
      <p class="small muted">${link ? "At home, PoGo Manager has to be open on the computer with the phone view on. It shows you the changes, and you tap once more there. Away from home, send yourself the file by email." : "Paste it on the computer under Phone app, or send yourself the file by email and open it there."}</p>`
    : `<p class="muted">Nothing was changed on this phone${a.empty ? "" : " since you got the list"}.</p>`}</div>
  <div class="panel stack"><h2>${a.empty ? "Get your list" : a.passed ? "Now get the fresh list" : "Get a fresh list"}</h2>${a.made ? `<p>The list here is from <b>${phoneTime(a.made)}</b>.</p>` : ""}${appGet()}${n ? '<p class="small muted">Your changes here are kept, also when they are not on the computer yet.</p>' : ""}</div>
  <div class="panel stack" id="town-panel"><h2>Weather near you</h2><p class="muted">Shows which types are boosted and sets the weather for raids. Only the town's position, to within a few miles, is sent to the free service Open-Meteo.</p><div id="townbox" class="stack"></div><div id="copybox" hidden></div></div>
  ${itemsPanel()}
  ${a.empty && !n ? "" : `<div class="panel stack"><h2>A full copy</h2><p class="muted">Everything on this phone in one file, for safekeeping. If the list on the computer is ever lost, PoGo Manager there opens this file under Sheet &amp; settings, with <b>Open a backup file</b>.</p><div class="row"><a class="btn" href="/api/backup">Save a full copy</a></div></div>`}
  <div class="panel stack"><h2>This app</h2><p class="muted">${liveText()} <span id="appoff"></span></p><div class="row"><button class="btn" data-act="applive">Look for new raids and events</button>${n && !a.empty ? '<button class="btn danger" data-act="appdrop">Drop my changes here</button>' : ""}</div><p class="small muted" id="appver">Version ${n0(a.build || onApp)}. ${FANMADE} <a href="LICENSES.txt" target="_blank">Licenses</a></p></div>`;
  run(pcBoxes); globalThis.appState?.($("#appoff"));
}
const loadFew = p => p.now > 0 && p.count < p.now / 2;
const loadSay = p => `${!p.now || p.made && !loadFew(p) ? "" : `<p class="warn">This list has ${n0(p.count)} Pokémon, and the one on this phone has ${n0(p.now)}.${p.made ? "" : " The file does not say how old it is."}</p>`}${p.older ? `<p class="warn">This list is older than the one here (${phoneTime(p.made)}, and here ${phoneTime(p.have)}). Copy a fresh one on the computer.</p>` : ""}${p.lost ? '<p class="warn">What was changed on this phone since the last time cannot be worked out any more, so it would be lost.</p>' : ""}${p.unknown ? `<p class="warn">${plural(p.unknown, "entry is", "entries are")} not known to this app yet. A newer version will know ${p.unknown === 1 ? "it" : "them"}.</p>` : ""}`;
async function appPreview(text, look) {
  appIn = text;
  const p = await reading("#appbox", () => api("app/load", { text, mode: "preview" })), box = $("#appbox"); if (!box) return;
  const ta = $("#apptext"); if (ta) { ta.value = ""; ta.hidden = true; }
  // The usual case needs no question: the list is newer and nothing is in doubt.
  const doubt = p.older || p.now > 0 && !p.made || loadFew(p);
  if (!look && !doubt && !p.lost && !p.unknown && !p.clashes.length) return reading("#appbox", appTake);
  box.innerHTML = `<div class="stack"><div class="say keep stack"><b>${n0(p.count)} Pokémon${p.made ? `, from ${phoneTime(p.made)}` : ""}</b>${loadSay(p)}${p.kept.length ? `<p>${plural(p.kept.length, "change")} from this phone ${p.kept.length === 1 ? "is" : "are"} kept.</p>` : ""}</div>${clashBox(p.clashes)}<div class="row">${doubt ? '<button class="btn main" data-act="appno">Keep the list that is here</button><button class="btn" data-act="apptake">Use this one</button>' : '<button class="btn main" data-act="apptake">Use this list</button><button class="btn" data-act="appno">Cancel</button>'}</div></div>`;
  box.scrollIntoView({ block: "nearest" });
}
async function appTake() {
  const box = $("#appbox");
  S = await api("app/load", { text: appIn, mode: "apply", pick: box ? clashPick(box) : {} });
  appIn = ""; D = await api("dict"); names(); setState(S); await appInfo();
  ui.boss = null; location.hash = "home"; render();
  toast(`${n0(active().length)} Pokémon are on this phone now`);
  globalThis.appPictures?.();
}
Object.assign(LATE, {
  factsall: b => { ui[b.dataset.id] = true; if (b.dataset.id === "facts1") handDraw(); else appDraw(); },
  handcopy: async () => { await copyText(handParcel.text); toast("Copied. Now open the app and tap Paste my list"); handGiven(); },
  handsave: async () => { const p = remote ? handParcel : await api("phoneapp/list"); saveText(p.name, p.text); handGiven(); },
  handdone: () => { ui.handnext = 0; render(true); },
  handtake: async b => { b.disabled = true; try { setState(await api("phoneapp/changes", { text: handText, mode: "apply", pick: clashPick($("#handbox")) })); } catch (e) { if (onceMore(e)) await handPreview(handText); throw e; } finally { b.disabled = false; } handPreview.p = null; ui.handnext = 1; render(true); scrollTo({ top: 0 }); toast("Your list has the changes from the phone", !remote); },
  handanyway: () => { handDraw.anyway = true; handDraw(); },
  handno: () => { handPreview.p = null; $("#handbox").innerHTML = ""; },
  apppaste: async () => {
    let t = ""; try { t = await navigator.clipboard.readText(); } catch { /* not allowed, or an old iPhone: paste by hand */ }
    if (t) return appPreview(t);
    const x = $("#apptext"); x.hidden = false; x.focus(); toast("Press into the box and choose Paste");
  },
  apptake: async b => { b.disabled = true; b.textContent = "Taking it over…"; try { await appTake(); } catch (e) { if (onceMore(e)) await appPreview(appIn, true); throw e; } finally { b.disabled = false; } },
  appno: () => { appIn = ""; $("#appbox").innerHTML = ""; },
  appcopy: async () => { const t = appDraw.text; await copyText(t); await appSent(t); toast("Copied. Paste it on the computer, under Phone app"); },
  appsave: async () => { const t = appDraw.text; saveText(appNow.name, t); await appSent(t); },
  appshare: async () => {
    const t = appDraw.text, f = new File([t], appNow.name.replace(/[^\w ,.-]/g, "-"), { type: "text/plain" });
    if (!navigator.canShare?.({ files: [f] })) { saveText(appNow.name, t); return appSent(t); }
    try { await navigator.share({ files: [f] }); } catch (e) { if (e.name === "AbortError") return; throw new Error("The phone could not share it. Use Copy."); }
    await appSent(t);
  },
  appdrop: () => { modal.innerHTML = `<h2>Drop your changes on this phone?</h2><p style="margin:.8rem 0">${plural(appCount(), "change")} go away, and the list is as it came from the computer.${appNow.passed ? "" : " <b>They were not sent yet.</b>"}</p><div class="row"><button class="btn danger" data-act="appdropyes">Drop them</button><button class="btn" data-act="closemodal">Keep them</button></div>`; modal.showModal(); },
  appdropyes: async () => { setState(await api("app/drop", {})); modal.close(); await appInfo(); render(true); toast(S.undo, true); },
  applive: async b => { b.disabled = true; b.textContent = "Looking…"; try { setState(await api("update?live=1", {})); ui.boss = null; toast("Raids and events are up to date"); } finally { render(true); } }
});
// What the app does by itself: look for new raids and events now and then, and fetch missing pictures.
function appRun() {
  const live = async () => {
    if (refresh.busy || document.hidden || !navigator.onLine || Date.now() - new Date(S.live || 0) < 3 * 36e5) return;
    refresh.busy = true;
    try { const s = await api("update?live=1", {}).catch(() => null); if (s) { setState(s); quiet(); } } finally { refresh.busy = false; }
  };
  setTimeout(live, 1500); setInterval(live, 10 * 6e4); document.addEventListener("visibilitychange", live);
  globalThis.appPictures?.();
}
async function appSent(text) { appNow = await api("app/sent", { text }); if (page === "app") appDraw(); nav(); }
document.addEventListener("click", e => { if (e.target.closest("[data-sent]")) { const t = appDraw.text; setTimeout(() => run(() => appSent(t)), 300); } });
document.addEventListener("change", e => {
  const t = e.target, f = t.files?.[0]; if (!f || !["handfile", "appfile"].includes(t.id)) return;
  t.value = ""; run(async () => { const s = await f.text(); await (t.id === "appfile" ? appPreview(s) : handPreview(s)); });
});
document.addEventListener("input", e => { // pasted by hand
  const t = e.target; if (!["handtext", "apptext"].includes(t.id) || t.value.trim().length < 40) return;
  const s = t.value; clearTimeout(handDraw.t); handDraw.t = setTimeout(() => run(() => t.id === "apptext" ? appPreview(s) : handPreview(s)), 150);
});
// The app opens the phone view with its changes behind "#", which stays on the phone.
function handArrived() {
  let t = /changes=([^&]+)/.exec(location.hash)?.[1]; if (t) t = decodeURIComponent(t);
  try { t ||= sessionStorage.changes; delete sessionStorage.changes; } catch { /* no storage */ }
  if (t && !onApp) { ui.handin = t; history.replaceState(null, "", location.pathname + "#app"); }
  else if (/(^#|&)(pin|changes)=/.test(location.hash)) history.replaceState(null, "", location.pathname);
}
