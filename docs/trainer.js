"use strict";
/* Friends and lucky trades, nicknames, trainer level and medals, collections, Max Moves and reminders. Loaded before app.js. */

/* ---------- lucky trades and friends ---------- */
// The rule changes on December 29, 2026 at 10:00 a.m. Pacific (pokemongo.com/news/new-years-2027).
// It has changed around New Year before, so it can be typed in when it does again.
const luckyKnown = () => now() < new Date("2026-12-29T18:00:00Z") ? { n: 45, year: 2020 } : { n: 55, year: 2021 };
const luckyRule = () => S.trainer.luckyMax ? { n: S.trainer.luckyMax, year: S.trainer.luckyYear } : luckyKnown();
const oldYears = () => Array.from({ length: luckyRule().year - 2015 }, (_, i) => "year" + (2016 + i)).join(",");
const copyBox = (t, small) => `<div class="row" style="flex-wrap:nowrap;margin-top:.4rem"><div class="code ${small ? "small" : ""}" style="flex:1">${esc(t)}</div><button class="btn sm" data-copy="${esc(t)}">Copy</button></div>`;
const FLEVEL = ["New", "Good", "Great", "Ultra", "Best", "Forever"];
const gameName = id => sp(id).n.replace(/ \(.+/, "").toLowerCase();
// From Kalos on, and Larvesta, most came to the game too late to be caught in the years that count.
const tooNew = id => sp(id).d > 649 || [636, 637].includes(sp(id).d);
const localDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysTo = day => Math.round((new Date(day + "T12:00") - new Date(localDay(now()) + "T12:00")) / 864e5);

function friendsPage() {
  const tab = ui.friends || "lucky", due = (S.friends || []).filter(f => f.due && daysTo(f.due) <= 0).length;
  main.innerHTML = head("Friends & trades", "Plan the trades that save the most stardust, and never miss a friendship level.", tab === "list" ? '<button class="btn main" data-act="friendbox">Add a friend</button>' : "") +
    tabs("friends", [["lucky", "Lucky trades"], ["list", `Friends (${(S.friends || []).length})${due ? " •" : ""}`]], tab) + (tab === "list" ? friendList() : luckyTab());
}
function luckyTab() {
  const r = luckyRule(), used = S.trainer.oldLucky || 0, left = Math.max(0, r.n - used), l = S.report.luckyPicks, free = l.filter(x => !x.hold).sort((a, b) => tooNew(a.species) - tooNew(b.species)), hold = l.filter(x => x.hold);
  const row = x => { const v = V.get(x.id); return `<div class="line">${pic(x.form, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button><div class="small">${esc(x.use)}. A lucky one saves about <b>${n0(x.save)} stardust</b>.</div>${x.hold ? `<div class="small muted">Do not trade this one away: ${esc(x.hold)}. Offer something else for a lucky ${esc(gameName(x.species)).replace(/^./, c => c.toUpperCase())}.</div>` : ""}${tooNew(x.species) ? '<div class="small warn">Came to the game late, so there may be none old enough for a guaranteed lucky trade. With a Lucky Friend it always works.</div>' : ""}${x.special ? '<div class="small muted">Counts as a Special Trade: usually one a day, and more stardust.</div>' : ""}</div><button class="btn sm" data-copy="${esc(`${tooNew(x.species) ? "" : oldYears() + "&"}!traded&+${gameName(x.species)}`)}" title="Your friend can paste this too">Copy search</button></div>`; };
  return `<div class="two"><div class="panel stack"><h2>Guaranteed lucky trades left: ${left}</h2>${meter(used / r.n * 100, "var(--build)")}<p>A Pokémon caught in <b>${r.year} or earlier</b> is sure to turn lucky when traded, up to ${r.n} times.${r.n === 45 && r.year === 2020 ? " From December 29, 2026 this goes up to 55, and 2021 counts too." : ""}</p><form id="luckyform" class="row"><label class="c">Already used <input type="number" inputmode="numeric" name="n" min="0" max="999" value="${used}" style="width:6rem"></label><button class="btn sm">Save</button><button type="button" class="btn sm" data-act="luckyplus">One more used</button></form>
  <details ${luckyOld() ? "open" : ""}><summary class="small">${luckyOld() ? "Did the game change this at New Year?" : "The game shows other numbers?"}</summary><form id="luckyrule" class="row" style="margin-top:.5rem"><label class="c">Trades <input type="number" inputmode="numeric" name="n" min="1" max="999" required value="${r.n}" style="width:5.5rem"></label><label class="c">Caught up to <input type="number" inputmode="numeric" name="year" min="2016" max="${now().getFullYear()}" required value="${r.year}" style="width:6.5rem"></label><button class="btn sm">Use these</button>${S.trainer.luckyMax ? '<button type="button" class="btn sm" data-act="luckyreset">Back to the usual</button>' : ""}</form><p class="small muted" style="margin-top:.4rem">The help page on <a href="https://niantic.helpshift.com/hc/en/6-pokemon-go/faq/38-lucky-pokemon/" target="_blank" rel="noopener">Lucky Pokémon</a> has the current ones.</p></details></div>
  <div class="panel stack"><h2>Find your old ones in the game</h2><p class="muted">Paste this into the search box of your Pokémon storage. Everything it shows can be a guaranteed lucky trade.</p>${copyBox(oldYears() + "&!traded")}<p class="small muted">Shadow and most mythical Pokémon cannot be traded. Your <a href="#clean/trade">trade list</a> shows which spares are good to swap.</p></div></div>
  <section><h2>Where being lucky saves the most</h2><p class="muted" style="max-width:75ch;margin:.3rem 0 .8rem">These are on your build plan. A lucky Pokémon costs half the stardust and has at least 12 in every IV, so before you power one up, ask a friend to swap an old one for an old one. “Copy search” finds the ones of that kind that can be traded, for you or for your friend.</p>${free.length ? `<div class="panel">${free.map(row).join("")}</div>` : empty("Nothing on your plan needs enough stardust to be worth a swap.")}</section>
  ${hold.length ? `<section><h2>Good to get lucky, but keep yours</h2><div class="panel">${hold.map(row).join("")}</div></section>` : ""}
  <p class="small muted" style="margin-top:1rem">Little, Great and Ultra League picks are left out on purpose: they want a low attack, and a lucky Pokémon never has that. More in <a href="#howto/friends">How to: Friends &amp; trades</a>.</p>`;
}
function friendList() {
  const l = [...(S.friends || [])].sort((a, b) => (a.due || "9").localeCompare(b.due || "9") || a.name.localeCompare(b.name));
  if (!l.length) return empty("No friends here yet. Add the ones you trade or raid with. The game shows how many days are left to the next friendship level; enter that and you are told when it is time for a Lucky Egg.");
  return `<div class="grid wide">${l.map(f => { const n = f.due ? daysTo(f.due) : null, next = FLEVEL[f.level + 1]; return `<div class="panel stack"><div class="row between"><h2>${esc(f.name)}</h2><button class="btn sm" data-friend="${esc(f.id)}">Change</button></div><div class="row"><span class="tag">${f.level ? FLEVEL[f.level] + " Friend" : "New friend"}</span>${f.lucky ? '<span class="tag lucky">Lucky Friend: next trade is lucky</span>' : ""}</div>
    ${n === null ? "" : n <= 0 ? `<div class="say build" style="--c:var(--build)"><b>${esc(next)} Friends can be reached now.</b><p class="small">Agree on a time, both turn on a Lucky Egg, then open a gift, trade or battle.</p><button class="btn sm" data-friend="${esc(f.id)}" data-up="1" style="margin-top:.5rem">We reached it</button></div>` : `<p>${plural(n, "day")} to ${esc(next)} Friends <span class="muted small">(${when(f.due + "T12:00")})</span></p>`}
    ${f.trade?.length ? `<div><b class="small">Kept for a trade</b>${f.trade.map(i => V.get(i)).filter(v => v && !v.status).map(v => `<div class="row" style="margin-top:.4rem">${chip(v)}${looking() ? "" : `<button class="btn sm" data-gone="${v.id}">Traded</button>`}</div>`).join("") || '<p class="small muted">Those are no longer on your list.</p>'}</div>` : ""}${f.notes ? `<p class="small muted">${esc(f.notes)}</p>` : ""}</div>`; }).join("")}</div>`;
}
function friendBox(id, up) {
  const f = { name: "", level: 0, due: "", notes: "", trade: [], ...(S.friends || []).find(x => x.id === id) }, lv = up ? Math.min(5, f.level + 1) : f.level, left = !up && f.due ? Math.max(0, daysTo(f.due)) : "";
  modal.innerHTML = `<form id="friendform" data-id="${esc(f.id || "")}"><h2>${f.id ? esc(f.name) : "Add a friend"}</h2><div class="grid" style="margin:1rem 0"><label class="f">Name<input type="text" name="name" maxlength="50" required value="${esc(f.name)}"></label><label class="f">Friendship<select name="level">${FLEVEL.map((n, i) => `<option value="${i}" ${i === lv ? "selected" : ""}>${i ? n + " Friend" : "New friend"}</option>`).join("")}</select></label><label class="f">Days left to the next level<input type="number" inputmode="numeric" name="days" min="0" max="400" value="${left}" placeholder="shown in the game"></label></div>
    <label class="c"><input type="checkbox" name="lucky" ${f.lucky && !up ? "checked" : ""}> We are Lucky Friends</label><label class="f" style="margin-top:.8rem">Pokémon kept for a trade with this friend<input type="text" id="tradeadd" list="dl-mons" placeholder="Type a name and choose one"></label><datalist id="dl-mons">${active().filter(v => !v.shadow).map(v => `<option value="${esc(monText(v))}">`).join("")}</datalist><div id="tradechips" class="chips" style="margin:.5rem 0"></div><label class="f">Notes<input type="text" name="notes" maxlength="300" value="${esc(f.notes || "")}"></label>
    <div class="row" style="margin-top:1rem"><button class="btn main">Save</button><button type="button" class="btn" data-act="closemodal">Cancel</button>${f.id && (!remote || onApp) ? `<button type="button" class="btn danger" data-act="unfriend" data-id="${esc(f.id)}">Take off the list</button>` : ""}</div></form>`;
  modal.trade = (f.trade || []).filter(i => V.get(i) && !V.get(i).status); tradeChips(); modal.showModal();
  $("#tradeadd").onchange = e => { const v = active().find(v => monText(v) === e.target.value); if (v && !modal.trade.includes(v.id)) modal.trade.push(v.id); if (v) e.target.value = ""; tradeChips(); };
}
const tradeChips = () => $("#tradechips").innerHTML = modal.trade.map(i => { const v = V.get(i); return `<button type="button" class="chip" data-untrade="${i}" title="Take off">${pic(v.species, v)}<span>${esc(nm(v))} CP ${n0(v.cp)} ✕</span></button>`; }).join("");
async function friendSave(f) {
  const d = new FormData(f), n = d.get("days"), x = new Date(now());
  if (n !== "") x.setDate(x.getDate() + +n);
  setState(await api("friend", { id: f.dataset.id, name: d.get("name"), level: +d.get("level"), lucky: d.get("lucky") === "on", notes: d.get("notes"), trade: modal.trade, due: n === "" ? "" : localDay(x) }));
  modal.close(); ui.friends = "list"; render(true); toast(S.undo, true);
}
async function xpSave(x) {
  try { setState(await api("trainer", x)); } catch (e) {
    if (!/less XP/.test(e.message)) throw e;
    ui.xpnew = x; modal.innerHTML = `<h2>Is that right?</h2><p style="margin:.8rem 0">That is less XP than you entered on several days before, and XP never goes down. Check the level and the number in the game.</p><div class="row"><button class="btn main" data-act="closemodal">Check again</button><button class="btn" data-act="xpsure">It is right, drop the old numbers</button></div>`;
    return modal.showModal();
  }
  if (modal.open) modal.close();
  render(true); toast("Saved");
}
// A New Year has passed since the numbers were known to be right.
const luckyOld = () => now().getFullYear() > 2027 && (S.trainer.luckyYear || 0) < now().getFullYear() - 6;
async function luckyRuleSave(n, year) { setState(await api("trainer", { rule: [n, year] })); render(true); toast("Saved"); }
async function luckySave(n) { setState(await api("trainer", { lucky: n })); render(true); toast("Saved"); }

/* ---------- tags ---------- */
// The game's own way to mark many at once. The steps are those of its help pages. What was tagged is remembered, so later only the difference is left to do.
const TAGS = { raid: "your raid attackers", great: "your Great League picks", ultra: "your Ultra League picks", master: "your Master League picks", little: "your Little Cup picks", rocket: "your team against Team Rocket", max: "your Max Battle picks", wait: "to be left alone until a Community Day, an item or a Rocket takeover", trade: "spares that are better traded than transferred" };
const count = l => l.reduce((n, b) => n + b.ids.length, 0);
function tagHTML() {
  const l = ui.tagjobs?.l; if (!l) return '<p class="muted small">One moment…</p>';
  return l.map(j => {
    const add = count(j.add), out = count(j.out), on = ui.tag === j.tag, s = !add && !out ? `All ${n0(j.n)} have it.` : !j.has && !out ? "" : cap([add && `add ${n0(add)}`, out && `take ${n0(out)} out`].filter(Boolean).join(", ")) + ".";
    return `<div class="line"><div class="grow"><b>#${j.tag}</b> <span class="small muted">${plural(j.n, "Pokémon", "Pokémon")}: ${TAGS[j.tag]}</span>${s ? `<div class="small ${add || out ? "warn" : "ok"}">${s}</div>` : ""}</div>${add || out || on ? `<button class="btn sm" data-tagjob="${j.tag}" aria-expanded="${on}">${on ? "Close" : j.has ? "Update it" : "Make this tag"}</button>` : `<button class="btn sm" data-copy="#${j.tag}">Copy #${j.tag}</button>`}</div>${on ? tagSteps(j, add, out) : ""}`;
  }).join("");
}
function tagSteps(j, add, out) {
  const b = j.add[0] || j.out[0], more = (add || out) - (b?.ids.length || 0), take = !add;
  if (!b) return `<div class="panel" style="margin:.6rem 0 1rem"><p><b>This tag is complete.</b> Type <b>#${j.tag}</b> into the search box of your Pokémon storage to see them.${j.tag === "raid" ? " With <b>#raid&amp;@ground</b> you see only those that know a Ground move." : ""}</p></div>`;
  const steps = take ? [`Type the text below into the search box of your Pokémon storage.`, `Open each one it shows, tap the tag <b>${j.tag}</b> below its HP bar, and remove it there.`, "Press Done here."]
    : ["In the game, open the Main Menu, tap Pokémon, then Tags at the upper left.", j.has ? `Tap your tag <b>${j.tag}</b>.` : `Tap the plus button, type <b>${j.tag}</b> as the name, choose a color and tap Done.`, "Tap the Add Pokémon button, tap the Pokémon shown below, then tap Select.", `Press Done here${more ? ", and the next group comes" : ""}.`];
  return `<div class="panel" style="margin:.6rem 0 1rem"><ol style="margin:0 0 .8rem;padding-left:1.3rem">${steps.map(s => `<li>${s}</li>`).join("")}</ol>
  <div class="row between" style="margin-bottom:.6rem"><h3>${take ? "Take out" : j.has ? "Add" : "Start with"} ${n0(b.ids.length)}${more ? ` <span class="small muted">and then ${n0(more)} more</span>` : ""}</h3><div class="row"><button class="btn sm" data-copy="${esc(b.text)}">Copy text</button><button class="btn sm main" data-tagged="${j.tag}" data-have="${take ? "" : 1}">Done${take ? ", I took them out" : ", they have the tag"}</button></div></div>
  <div class="code">${esc(b.text)}</div><div class="chips" style="margin-top:.7rem">${b.ids.map(id => V.get(id)).filter(Boolean).map(chip).join("")}</div>${b.extra?.length ? `<p class="small warn" style="margin-top:.6rem">It also shows ${b.extra.map(id => V.get(id)).filter(Boolean).map(v => `${esc(nm(v))} CP ${n0(v.cp)} (${v.a}/${v.d}/${v.s})`).join(", ")}. Leave ${b.extra.length === 1 ? "it" : "them"} out.</p>` : ""}
  ${take ? "" : `<p class="small muted" style="margin-top:.7rem">The text finds these in a search box of the game. If you see no search box where you add Pokémon to the tag, search in your Pokémon storage instead, open them one by one, and add the tag with Tags in the menu.</p>`}<p class="small muted" data-easier></p></div>`;
}
async function tagDraw() { if (ui.tagjobs?.rev !== S.rev) ui.tagjobs = { rev: S.rev, l: await api("tags") }; if ($("#tags")) { $("#tags").innerHTML = tagHTML(); phoneHint("Nicknames"); } }
async function tagDone(b) {
  const j = ui.tagjobs.l.find(x => x.tag === b.dataset.tagged);
  setState(await api("tags", { tag: j.tag, ids: (j.add[0] || j.out[0]).ids, have: !!b.dataset.have })); render.at = performance.now(); await tagDraw(); render(true); toast(S.undo, true);
}

/* ---------- nicknames ---------- */
function nickPage() {
  const tab = ui.nicks || "todo", all = active().filter(v => v.nick || v.named), done = v => v.named && v.named === v.nick, todo = all.filter(v => !done(v)), n = ui.nickn || 60, first = new Map(S.report.nickFirst.map((id, i) => [id, i])), at = v => first.get(v.id) ?? 99;
  const l = (tab === "todo" ? todo : all.filter(done)).sort((a, b) => at(a) - at(b) || (a.nick || "~").localeCompare(b.nick || "~", undefined, { numeric: true }) || b.cp - a.cp), top = tab === "todo" ? l.filter(v => first.has(v.id)).length : 0;
  run(tagDraw);
  main.innerHTML = head("Nicknames and tags", "Mark your best ones with their job. Then the game's search box shows them all at once.", remote ? "" : `<label class="f">Style<select data-set="nick"><option value="">Raid Ground, Great #12</option><option value="iv" ${S.settings.nick === "iv" ? "selected" : ""}>R Ground 96, GL #12</option></select></label>`) +
    (all.length ? `<div class="panel"><h2>Faster: tags</h2><p class="muted small" style="margin:.3rem 0 .6rem;max-width:80ch">In the game a whole group gets a tag at a time, and one Pokémon can have several. Typing <b>#raid</b> into the search box then shows your raid team.</p><div id="tags">${tagHTML()}</div></div><h2 style="margin:1.8rem 0 .3rem">Or name them one by one</h2>` : "") +
    `<p class="muted small" style="max-width:80ch;margin-bottom:1rem">A nickname also says the type or the IV rank, and typing <b>raid</b>, <b>great</b> or <b>wait</b> into the search box shows all with that name. Copy a name, open that Pokémon in the game, tap the pencil next to its name and paste. The names fit the game's limit of 12 letters. In a Great or Ultra name the number after # is the IV rank, where 1 is best. In a Master name it is the IV percentage, where 100 is best.</p>` +
    tabs("nicks", [["todo", `To name (${todo.length})`], ["done", `Named (${all.length - todo.length})`]], tab) +
    (l.length ? `${top ? `<h2 style="margin-bottom:.7rem">Name these first (${top})</h2>` : ""}<div class="panel">${l.slice(0, n).map((v, i) => `${top && i === top ? '</div><h2 style="margin:1.6rem 0 .7rem">The rest</h2><div class="panel">' : ""}<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button> <span class="small muted">${v.a}/${v.d}/${v.s}</span>${v.named && !done(v) ? `<div class="small warn">${v.nick ? `Its job changed. In the game it is still called ${esc(v.named)}` : `No special job any more. In the game it is called ${esc(v.named)}`}</div>` : ""}</div>${v.nick ? `<b class="code" style="padding:.25rem .6rem">${esc(v.nick)}</b><button class="btn sm" data-copy="${esc(v.nick)}" data-say="Copied. Paste it as the nickname in the game.">Copy</button>` : ""}<label class="c small"><input type="checkbox" data-named="${v.id}" ${done(v) ? "checked" : ""}> ${v.nick ? "Done" : "Name removed"}</label></div>`).join("")}</div>${l.length > n ? '<div class="row" style="justify-content:center;margin-top:1rem"><button class="btn" data-act="morenick">Show more</button></div>' : ""}` : empty(tab === "todo" ? "Everything with a job has its name." : "None yet. Tick “Done” after naming one in the game."));
}

/* ---------- trainer level and medals ---------- */
const MEDAL = {
  CHECK_INS: ["Community Member", "days at Community Ambassador meetups"],
  TRAVEL_KM: ["Jogger", "km walked"], CAPTURE_TOTAL: ["Collector", "Pokémon caught"], EVOLVED_TOTAL: ["Scientist", "Pokémon evolved"], HATCHED_TOTAL: ["Breeder", "Eggs hatched"], POKESTOPS_VISITED: ["Backpacker", "PokéStops visited"], UNIQUE_POKESTOPS: ["Sightseer", "different PokéStops visited"],
  BIG_MAGIKARP: ["Fisher", "big Magikarp caught"], SMALL_RATTATA: ["Youngster", "tiny Rattata caught"], PIKACHU: ["Pikachu Fan", "Pikachu caught"], UNOWN: ["Unown", "different Unown"], BATTLE_ATTACK_WON: ["Battle Girl", "Gym battles won"], BATTLE_TRAINING_WON: ["Ace Trainer", "training battles won"],
  BERRIES_FED: ["Berry Master", "Berries fed at Gyms"], HOURS_DEFENDED: ["Gym Leader", "hours defending Gyms"], RAID_BATTLE_WON: ["Champion", "raids won"], LEGENDARY_BATTLE_WON: ["Battle Legend", "Legendary raids won"], CHALLENGE_QUESTS: ["Pokémon Ranger", "Field Research tasks"], MAX_LEVEL_FRIENDS: ["Idol", "Best Friends"],
  TRADING: ["Gentleman", "trades"], TRADING_DISTANCE: ["Pilot", "km between traded Pokémon"], GREAT_LEAGUE: ["Great League Veteran", "Great League battles won"], ULTRA_LEAGUE: ["Ultra League Veteran", "Ultra League battles won"], MASTER_LEAGUE: ["Master League Veteran", "Master League battles won"], PHOTOBOMB: ["Cameraman", "surprises in snapshots"],
  ROCKET_GRUNTS_DEFEATED: ["Hero", "Rocket Grunts defeated"], ROCKET_GIOVANNI_DEFEATED: ["Ultra Hero", "wins over Giovanni"], POKEMON_PURIFIED: ["Purifier", "Shadow Pokémon purified"], BUDDY_BEST: ["Best Buddy", "Best Buddies"], "7_DAY_STREAKS": ["Triathlete", "seven-day streaks"], UNIQUE_RAID_BOSSES_DEFEATED: ["Rising Star", "different raid bosses"],
  RAIDS_WITH_FRIENDS: ["Rising Star Duo", "raids won with a friend"], TOTAL_MEGA_EVOS: ["Successor", "Mega Evolutions"], UNIQUE_MEGA_EVOS: ["Mega Evolution Guru", "different Mega Evolutions"], POKEMON_CAUGHT_AT_YOUR_LURES: ["Picnicker", "caught by others at your lures"], WAYFARER: ["Wayfarer", "Wayfarer agreements"], TRAINERS_REFERRED: ["Friend Finder", "friends referred"],
  CAPTURE_SMALL_POKEMON: ["Tiny Pokémon Collector", "XXS Pokémon caught"], CAPTURE_LARGE_POKEMON: ["Jumbo Pokémon Collector", "XXL Pokémon caught"], BUTTERFLY_COLLECTOR: ["Vivillon Collector", "Vivillon patterns"], TOTAL_ROUTE_PLAY: ["Expert Navigator", "Routes completed"], PARTY_CHALLENGES_COMPLETED: ["Life of the Party", "Party Challenges"], MAX_SIZE_FIRST_PLACE_WIN: ["Showcase Star", "Showcases won"], RAID_BATTLE_STAT: ["Raid Expert", "raid achievements"],
  POKEDEX_ENTRIES: ["Kanto", "in the Pokédex"], POKEDEX_ENTRIES_GEN2: ["Johto", "in the Pokédex"], POKEDEX_ENTRIES_GEN3: ["Hoenn", "in the Pokédex"], POKEDEX_ENTRIES_GEN4: ["Sinnoh", "in the Pokédex"], POKEDEX_ENTRIES_GEN5: ["Unova", "in the Pokédex"], POKEDEX_ENTRIES_GEN6: ["Kalos", "in the Pokédex"], POKEDEX_ENTRIES_GEN7: ["Alola", "in the Pokédex"], POKEDEX_ENTRIES_GEN8: ["Galar", "in the Pokédex"], POKEDEX_ENTRIES_GEN8A: ["Hisui", "in the Pokédex"], POKEDEX_ENTRIES_GEN9: ["Paldea", "in the Pokédex"]
};
const TYPEMEDAL = { normal: "Schoolkid", fighting: "Black Belt", flying: "Bird Keeper", poison: "Punk Girl", ground: "Ruin Maniac", rock: "Hiker", bug: "Bug Catcher", ghost: "Hex Maniac", steel: "Rail Staff", fire: "Kindler", water: "Swimmer", grass: "Gardener", electric: "Rocker", psychic: "Psychic", ice: "Skier", dragon: "Dragon Tamer", dark: "Delinquent", fairy: "Fairy Tale Girl" };
const TIER = ["", "Bronze", "Silver", "Gold", "Platinum"];
// A medal the game added later, by the name the game's own data gives it.
const newMedal = id => id === "7_DAY_STREAKS" ? ["", ""] : [id.toLowerCase().replace(/_/g, " ").replace(/^./, c => c.toUpperCase()), "on the medal"];
const medalInfo = m => { const ty = m.id.startsWith("TYPE_") ? m.id.slice(5).toLowerCase() : "", [name, what] = ty ? [TYPEMEDAL[ty], cap(ty) + "-type caught"] : MEDAL[m.id] || newMedal(m.id), n = S.trainer.medals?.[m.id] || 0, tier = m.goals.filter(g => n >= g).length; return { ...m, ty, name, what, n, tier, goal: m.goals[Math.min(3, tier)], full: n / m.goals[3] }; };
const medals = () => (D.medals || []).map(medalInfo).filter(m => m.name);
const platinum = () => medals().filter(m => m.tier === 4).length;
// What the list proves at least, for the region medals.
function dexCount(id) {
  const g = { "": 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 9: 8 }[id.replace(/^POKEDEX_ENTRIES(_GEN)?/, "")]; if (g === undefined) return 0;
  return [...owned()].filter(d => d >= REGIONS[g][1] && d <= REGIONS[g][2]).length;
}
function xpNow() { const l = S.trainer.xp || [], x = l[l.length - 1]; if (!x) return null; let lv = 1; while (lv < D.xp.length && D.xp[lv] <= x.xp) lv++; return { total: x.xp, lv, into: x.xp - D.xp[lv - 1], need: lv < D.xp.length ? D.xp[lv] - D.xp[lv - 1] : 0, day: x.day }; }
// XP a day over the last weeks, or null when the notes are too close together to say.
function xpRate() {
  const l = S.trainer.xp || [], z = l[l.length - 1]; if (!z) return null;
  const d = (a, b) => (new Date(b) - new Date(a)) / 864e5, a = l.find(x => d(x.day, z.day) <= 60) || l[0], n = d(a.day, z.day);
  return n >= 3 ? (z.xp - a.xp) / n : null;
}
const longDate = d => d.toLocaleDateString("en-US", { month: "long", year: "numeric", ...(d - now() < 90 * 864e5 ? { day: "numeric" } : {}) });
function trainerPage() {
  const tab = ui.me || "level";
  main.innerHTML = head("Trainer", "Your road to level 80, and the medals that lead there.") + tabs("me", [["level", "Level"], ["medals", `Medals (${platinum()} platinum)`], ["progress", "Progress"]], tab) + (tab === "medals" ? medalTab() : tab === "progress" ? progressTab() : levelTab());
  if (tab === "progress") drawProgress();
}
// How the collection got stronger. One point for each day the program was open.
function progressTab() {
  const h = S.history || [], a = h[0], b = h[h.length - 1];
  if (!b) return empty("Nothing noted yet.");
  const since = when(a.day + "T12:00"), sign = (n, d = 0) => n === 0 ? "No change" : `${n > 0 ? "Up" : "Down"} ${d ? Math.abs(n).toFixed(d) : n0(Math.abs(n))}`, dust = b.dust && a.dust ? h.slice(1).reduce((n, x, i) => n + (h[i].dust && x.dust ? Math.max(0, h[i].dust - x.dust) : 0), 0) : 0;
  const tile = (t, v, s) => `<div class="panel bigsum"><span>${t}</span><b>${v}</b><p class="small muted" style="margin-top:.3rem">${s}</p></div>`, more = h.length > 1;
  const weak = Object.entries(S.report.strength).map(([t, s]) => [t, s.now, s.built - s.now]).sort((x, y) => y[2] - x[2])[0];
  return `<div class="three" style="margin:0">${tile("Raid strength", b.power.toFixed(1), more ? `${sign(b.power - a.power, 1)} since ${since}` : "100 is six of the best attackers of every type")}${tile("Pokémon", n0(b.count), more ? `${sign(b.count - a.count)} since ${since}` : "On your list")}${b.dust ? tile("Stardust", n0(b.dust), more && dust ? `${n0(dust)} spent since ${since}` : "From your items list") : ""}</div>
  ${more ? `<section><div class="panel"><h2>Raid strength</h2><p class="small muted">Average of your best six in each type. 100 is six of the best ordinary attackers in the game.</p><div id="prog" class="chart"></div><details style="margin-top:.6rem"><summary>Show the numbers</summary><div class="tablewrap flat"><table class="small"><thead><tr><th>Day</th><th class="num">Raid strength</th><th class="num">Pokémon</th><th class="num">Stardust</th></tr></thead><tbody>${[...h].reverse().map(x => `<tr><td>${longDate(new Date(x.day + "T12:00"))}</td><td class="num">${x.power.toFixed(1)}</td><td class="num">${n0(x.count)}</td><td class="num">${x.dust ? n0(x.dust) : ""}</td></tr>`).join("")}</tbody></table></div></details></div></section>`
    : `<p class="muted" style="margin-top:1rem">The first day is noted. From tomorrow on, a line here shows how your raid teams grow.</p>`}
  ${weak && weak[2] > 5 ? `<section><div class="panel row between"><p>The most to gain now is in <b>${cap(weak[0])}</b>: from ${Math.round(weak[1])}% to ${Math.round(weak[1] + weak[2])}% once everything is built.</p><a class="btn sm" href="#build/best">See the build plan</a></div></section>` : ""}`;
}
function drawProgress() {
  const el = $("#prog"), h = S?.history; if (!el || !h) return;
  const w = Math.max(280, el.clientWidth), H = 230, L = 34, R = 46, T = 14, B = 26, t = h.map(x => +new Date(x.day + "T12:00")), v = h.map(x => x.power);
  let lo = Math.floor(Math.min(...v) / 5) * 5, hi = Math.ceil(Math.max(...v) / 5) * 5; if (hi - lo < 10) { hi = lo + 10; }
  const step = hi - lo > 40 ? 20 : hi - lo > 15 ? 10 : 5, X = i => L + (t[i] - t[0]) / (t[t.length - 1] - t[0]) * (w - L - R), Y = n => T + (hi - n) / (hi - lo) * (H - T - B), z = h.length - 1;
  const grid = []; for (let n = lo; n <= hi; n += step) grid.push(`<line x1="${L}" x2="${w - R}" y1="${Y(n)}" y2="${Y(n)}" class="g"/><text x="${L - 8}" y="${Y(n) + 4}" text-anchor="end">${n}</text>`);
  const d = x => when(x.day + "T12:00");
  el.innerHTML = `<svg width="${w}" height="${H}" role="img" tabindex="0" aria-label="Raid strength from ${v[0]} on ${d(h[0])} to ${v[z]} on ${d(h[z])}">${grid.join("")}<text x="${L}" y="${H - 6}">${d(h[0])}</text><text x="${w - R}" y="${H - 6}" text-anchor="end">${d(h[z])}</text><polyline points="${h.map((x, i) => `${X(i).toFixed(1)},${Y(v[i]).toFixed(1)}`).join(" ")}"/><line class="x" y1="${T}" y2="${H - B}" hidden/><circle cx="${X(z)}" cy="${Y(v[z])}" r="5"/><text class="end" x="${X(z) + 10}" y="${Y(v[z]) + 5}">${v[z].toFixed(1)}</text></svg><div class="tip2" hidden></div>`;
  const svg = el.firstChild, tip = el.lastChild, cross = svg.querySelector(".x"), dot = svg.querySelector("circle"); let at = z;
  const show = i => { at = i; cross.removeAttribute("hidden"); cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(v[i])); tip.hidden = false; tip.innerHTML = `<b>${v[i].toFixed(1)}</b><br>${d(h[i])}<br><span class="muted">${n0(h[i].count)} Pokémon</span>`; tip.style.left = Math.min(w - tip.offsetWidth, Math.max(0, X(i) + 12 + tip.offsetWidth > w ? X(i) - 12 - tip.offsetWidth : X(i) + 12)) + "px"; };
  const hide = () => { at = z; cross.setAttribute("hidden", ""); tip.hidden = true; dot.setAttribute("cx", X(z)); dot.setAttribute("cy", Y(v[z])); };
  svg.onpointermove = e => { const x = e.clientX - svg.getBoundingClientRect().left; show(t.reduce((b, _, i) => Math.abs(X(i) - x) < Math.abs(X(b) - x) ? i : b, 0)); };
  svg.onpointerleave = svg.onblur = hide;
  svg.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); show(Math.max(0, Math.min(z, at + k))); } };
}
let progW; addEventListener("resize", () => { clearTimeout(progW); progW = setTimeout(drawProgress, 150); });
function levelTab() {
  const x = xpNow(), sheet = item("trainer level") || 1, lv = x ? x.lv : Math.max(1, Math.min(80, sheet)), rate = xpRate(), top = D.xp.length, plat = platinum();
  const eta = goal => { if (!x || !rate) return ""; const t = (D.xp[goal - 1] - x.total) / rate; return t > 0 && t < 36500 ? longDate(new Date(+now() + t * 864e5)) : ""; };
  const task = (l, t, i) => { const med = /^Platinum medals/.test(t.text), k = `${l}:${i}`, n = med ? plat : S.trainer.tasks?.[k] || 0, ok = n >= t.goal; return `<div class="line">${ok ? '<b class="good" style="width:1.4rem">✓</b>' : '<span style="width:1.4rem"></span>'}<div class="grow"><b>${esc(t.text)}</b> <span class="muted small">${n0(t.goal)}</span>${meter(n / t.goal * 100, "var(--build)")}</div>${med ? `<a class="btn sm" href="#me/medals">${plat} of ${t.goal}</a>` : `<input type="number" inputmode="numeric" min="0" data-task="${k}" value="${n || ""}" placeholder="0" aria-label="${esc(t.text)}, done so far" style="width:7.5rem">`}</div>`; };
  const need = Object.keys(D.levelTasks || {}).map(Number).sort((a, b) => a - b).filter(l => l > lv);
  return `<div class="two"><div class="panel stack"><h2>${x ? `Level ${x.lv}` : "Where are you now?"}</h2>${x ? `${x.need ? `${meter(x.into / x.need * 100, "var(--build)")}<p><b>${n0(x.need - x.into)} XP</b> to level ${x.lv + 1}${eta(x.lv + 1) ? `, around <b>${eta(x.lv + 1)}</b> at your pace` : ""}.</p>` : "<p><b>The highest level. Well done!</b></p>"}<p class="small muted">${n0(x.total)} XP in all. Last entered ${when(x.day + "T12:00")}.${rate ? ` You earn about ${n0(Math.round(rate))} XP a day.` : " Enter it again in a few days, and the date for the next level is worked out."}</p>` : `<p class="muted">Your sheet says level ${sheet}. Check your profile in the game, because the levels were changed in October 2025.</p>`}
    <form id="xpform" class="row"><label class="f" style="width:6rem">Level<input type="number" inputmode="numeric" name="level" min="1" max="${top}" required value="${lv}"></label><label class="f" style="width:14rem">XP in this level<input type="number" inputmode="numeric" name="into" min="0" value="${x ? x.into : ""}" placeholder="left number on the bar"></label><button class="btn main" style="align-self:end">Save</button></form></div>
  <div class="panel stack"><h2>All the way to level ${top}</h2>${x ? `${meter(x.total / D.xp[top - 1] * 100, "var(--accent)")}<p>${n0(D.xp[top - 1] - x.total)} XP to go, ${(x.total / D.xp[top - 1] * 100).toFixed(1)}% done${eta(top) ? `. At your pace that is ${eta(top)}` : ""}.</p>` : `<p>Level ${top} needs ${n0(D.xp[top - 1])} XP in all.</p>`}<table class="small"><thead><tr><th>Level</th><th class="num">XP in all</th><th class="num">Still to go</th></tr></thead><tbody>${[lv + 1, ...[50, 60, 70, 75, 80].filter(l => l > lv + 1)].filter(l => l <= top).map(l => `<tr><td>${l}</td><td class="num">${n0(D.xp[l - 1])}</td><td class="num">${x ? n0(D.xp[l - 1] - x.total) : ""}</td></tr>`).join("")}</tbody></table><p class="small muted">Fastest XP: <a href="#howto/xp">How to: XP</a>, and Lucky Eggs when a <a href="#friends/list">friendship level</a> goes up.</p></div></div>
  ${need.length ? `<section><h2>Tasks for levels ${need[0]} to ${top}</h2><p class="muted" style="margin:.3rem 0 .8rem;max-width:75ch">From level 71 on, XP is not enough: each level also has four tasks. The platinum medals can be worked on now. The game counts the other tasks once you get there.</p>${need.map((l, i) => `<details class="panel" style="margin-bottom:.6rem" ${i === 0 ? "open" : ""}><summary><b>Level ${l}</b> <span class="muted small">${D.levelTasks[l].map(t => `${esc(t.text)} ${n0(t.goal)}`).join(" · ")}</span></summary>${D.levelTasks[l].map((t, j) => task(l, t, j)).join("")}</details>`).join("")}</section>` : ""}`;
}
const medalCell = m => `<b class="${m.tier === 4 ? "good" : ""}">${TIER[m.tier] || (m.n ? "Not yet" : "")}</b>`;
const medalLeft = m => m.tier === 4 ? "Complete" : `${m.n ? n0(m.goal - m.n) + " more for " : n0(m.goal) + " for "}${TIER[m.tier + 1].toLowerCase()}${m.tier < 3 ? ` <span class="muted">(platinum: ${n0(m.goals[3])})</span>` : ""}`;
function medalTab() {
  const l = medals(), known = l.filter(m => m.n), near = known.filter(m => m.tier < 4).sort((a, b) => b.full - a.full).slice(0, 6), next = Object.entries(D.levelTasks || {}).map(([k, t]) => [+k, t[0].goal]).sort((a, b) => a[0] - b[0]).find(x => x[1] > platinum());
  const rowOf = m => { const at = !m.n && /^POKEDEX/.test(m.id) ? dexCount(m.id) : 0; return `<tr data-medal="${m.id}"><td><b>${esc(m.name)}</b><div class="small muted">${esc(m.what)}</div></td><td><input type="number" inputmode="numeric" min="0" class="cn" data-medaln="${m.id}" value="${m.n || ""}" placeholder="${at ? `${at} or more` : ""}" aria-label="${esc(m.name)}, number on the medal"></td><td>${medalCell(m)}</td><td class="small">${medalLeft(m)}</td></tr>`; };
  const table = (t, x) => `<section><h2>${t}</h2><div class="tablewrap"><table><thead><tr><th>Medal</th><th>Your number</th><th>Now</th><th>Still needed</th></tr></thead><tbody>${x.map(rowOf).join("")}</tbody></table></div></section>`;
  return `<div class="two"><div class="panel bigsum"><b>${platinum()}</b>platinum medals${next ? `<p class="small muted" style="margin-top:.4rem">Level ${next[0]} needs ${next[1]}.</p>` : ""}</div><div class="panel"><h2>Closest to platinum</h2>${near.length ? near.map(m => `<div class="line"><div class="grow"><b>${esc(m.name)}</b> <span class="small muted">${n0(m.goals[3] - m.n)} more ${esc(m.what)}</span>${meter(m.full * 100, "var(--build)")}</div><span class="small">${Math.floor(m.full * 100)}%</span></div>`).join("") : '<p class="muted">Enter the numbers from the medals on your profile below. Tap a medal in the game to see its number.</p>'}</div></div>
  ${table("Playing", [...Object.keys(MEDAL).filter(k => !/^POKEDEX/.test(k)).map(k => l.find(m => m.id === k)).filter(Boolean), ...l.filter(m => !m.ty && !MEDAL[m.id] && !/^POKEDEX/.test(m.id))])}${table("Types", l.filter(m => m.ty))}<p class="small muted" style="margin-top:.5rem">A higher type medal also makes that type a little easier to catch.</p>${table("Regions", l.filter(m => /^POKEDEX/.test(m.id)))}`;
}
async function medalSave(t) {
  setState(await api("trainer", { medals: { [t.dataset.medaln]: Math.max(0, Math.round(+t.value || 0)) } }));
  const m = medalInfo(D.medals.find(x => x.id === t.dataset.medaln)), r = document.querySelector(`tr[data-medal="${m.id}"]`); // only this row, so typing can go on in the next one
  if (r) { r.cells[2].innerHTML = medalCell(m); r.cells[3].innerHTML = medalLeft(m); }
}

/* ---------- shiny, lucky and perfect collections ---------- */
const COLLECT = { shiny: ["Shiny", v => v.shiny], lucky: ["Lucky", v => v.lucky], perfect: ["Perfect", v => v.a + v.d + v.s === 45] };
const dexTabs = () => tabs("dextab", [["dex", "Pokédex"], ...Object.entries(COLLECT).map(([k, x]) => [k, x[0]])], ui.dextab || "dex");
function collectBase(kind) { return kind === "shiny" ? D.shinies || [] : [...dexBase().values()].filter(k => kind !== "lucky" || sp(k).x || /^mel(tan|metal)$/.test(k)); }
function collectHave(kind, base) {
  const all = new Set(base), plain = new Map(); for (const k of base) if (!plain.has(sp(k).d)) plain.set(sp(k).d, k);
  const mine = new Set(); for (const v of S.report.views) if (D.species[v.species] && COLLECT[kind][1](v)) mine.add(all.has(v.species) ? v.species : plain.get(sp(v.species).d));
  return { mine, have: new Set([...mine, ...(S.ticks?.[kind] || [])].filter(k => all.has(k))) };
}
function collectPage(kind) {
  const base = collectBase(kind), { mine, have } = collectHave(kind, base), i = +(ui.dexreg ?? -1), q = (ui.colq || "").trim().toLowerCase(), { w } = howTo(), inR = k => i < 0 || sp(k).d >= REGIONS[i][1] && sp(k).d <= REGIONS[i][2];
  const list = base.filter(inR).sort((a, b) => sp(a).d - sp(b).d), miss = list.filter(k => !have.has(k)), soon = miss.filter(k => w.has(sp(k).d)), show = ui.colshow || (kind === "shiny" ? "soon" : "have"), n = ui.dexn || 90;
  const L = (show === "have" ? list.filter(k => have.has(k)) : show === "soon" ? soon : miss).filter(k => !q || sp(k).n.toLowerCase().includes(q));
  const about = { shiny: "Every Pokémon that can be shiny in the game right now, with regional forms. Costumes are not counted.", lucky: "Your Lucky Dex. Each kind counts once, when you get it lucky in a trade.", perfect: "Each kind you have had with 15/15/15." }[kind];
  main.innerHTML = head(`${COLLECT[kind][0]} collection`, `${n0(have.size)} of ${n0(base.length)} found. ${about} Filled from your list, plus the ones you tick.`) + dexTabs() +
    `<div class="panel strength">${[["All", 1, 9999], ...regions()].map(([t, a, b], j) => { const x = base.filter(k => sp(k).d >= a && sp(k).d <= b), h = x.filter(k => have.has(k)).length; return `<button class="line" data-dexreg="${j - 1}" ${j - 1 === i ? 'aria-current="true"' : ""}><span style="width:9rem;text-align:left">${t}</span><span class="grow">${meter(x.length ? h / x.length * 100 : 0, "var(--build)")}</span><span class="small num" style="width:6.5rem">${n0(h)} / ${n0(x.length)}</span></button>`; }).join("")}</div>
  <section><div class="row between" style="margin-bottom:.8rem"><h2>${i < 0 ? "All regions" : REGIONS[i][0]}</h2><input type="search" id="colq" placeholder="Find a Pokémon" aria-label="Find a Pokémon" value="${esc(ui.colq || "")}" style="width:15rem"></div>${tabs("colshow", [["soon", `Around now (${soon.length})`], ["miss", `All missing (${miss.length})`], ["have", `Found (${list.length - miss.length})`]], show)}
  ${L.length ? `<div class="grid wide dexgrid">${L.slice(0, n).map(k => `<div class="line">${pic(k, { shiny: kind === "shiny" })}<div class="grow"><b>${esc(kind === "shiny" ? sp(k).n : sp(k).n.replace(/ \(.+/, ""))}</b> <span class="muted small">#${sp(k).d}</span>${have.has(k) ? mine.has(k) ? "" : '<div class="small muted">Ticked by you</div>' : (w.get(sp(k).d) || []).map(t => `<div class="small muted">${esc(t)}</div>`).join("")}</div>${!have.has(k) ? `<button class="btn sm" data-tickid="${k}" data-kind="${kind}">I have it</button>` : mine.has(k) ? "" : `<button class="btn sm" data-tickid="${k}" data-kind="${kind}" data-off="1">Undo</button>`}</div>`).join("")}</div>${L.length > n ? '<div class="row" style="justify-content:center;margin-top:1rem"><button class="btn" data-act="moredex">Show more</button></div>' : ""}` : empty(q ? "Nothing here with that name." : show === "have" ? "None found here yet." : show === "soon" ? "Nothing missing here is around right now." : "Complete. Nothing is missing here!")}</section>`;
}

/* ---------- Max Moves ---------- */
const MAXPART = ["attack", "guard", "spirit"], MAXNAME = { attack: "Max attack", guard: "Max Guard", spirit: "Max Spirit" };
const maxWord = n => n ? "level " + n : "locked";
const maxText = m => MAXPART.map(k => `${MAXNAME[k]} ${maxWord(m[k])}`).join(" · ");
const maxCost = c => [c.mp && n0(c.mp) + " Max Particles", c.dust && n0(c.dust) + " stardust", c.candy && n0(c.candy) + " candy", c.xl && n0(c.xl) + " XL candy"].filter(Boolean).join(", ");
function maxPlanBox() {
  const l = S.report.maxPlan, foes = S.report.maxFoes;
  const row = p => { const v = V.get(p.id), f = sp(v.species).y, h = S.candy?.[f], lack = h ? [p.cost.candy > h.n && `${n0(p.cost.candy - h.n)} candy`, p.cost.xl > h.xl && `${n0(p.cost.xl - h.xl)} XL candy`].filter(Boolean) : []; return `<div class="line">${pic(v.species, v)}<div class="grow"><button class="link" data-open="${v.id}">${esc(nm(v))} CP ${n0(v.cp)}</button><div class="small"><b>${p.from ? `${MAXNAME[p.move]} to level ${p.to}` : `Unlock ${MAXNAME[p.move]}`}</b> · ${maxCost(p.cost)}</div><div class="small muted">${esc(p.why)}.${p.form !== v.species ? ` Best as ${esc(sp(p.form).n)}.` : ""}</div>${lack.length ? `<div class="small warn">You need ${lack.join(" and ")} more.</div>` : h ? '<div class="small good">You have the candy.</div>' : ""}</div><button class="btn sm" data-maxup="${v.id}" data-slot="${MAXPART.indexOf(p.move)}" data-to="${p.to}">Done</button></div>`; };
  return `<div class="two"><div class="panel"><h2>Spend Max Particles on</h2><p class="small muted" style="margin:.3rem 0 .6rem">A good team is a few attackers, one with Max Guard and one with Max Spirit. You can collect up to 800 particles a day and hold 1,500.</p>${l.length ? l.map(row).join("") : '<p class="muted">Nothing worth paying for right now.</p>'}</div>
  <div class="panel"><h2>Coming Max Battles</h2>${foes.map(f => `<div class="line" style="align-items:flex-start">${pic(f.species)}<div class="grow"><b>${esc(f.name)}</b><div class="small muted">${new Date(f.start).toLocaleDateString("en-US", { weekday: "long" })} ${when(f.start)}, ${hour(f.start)} to ${hour(f.end)}</div><div class="row" style="gap:.3rem;margin:.3rem 0">${f.weak.map(type).join("")}</div>${f.ids.length ? `<div class="chips">${f.ids.map((i, j) => V.get(i) && `<button class="chip" data-open="${i}">${pic(V.get(i).species, V.get(i))}<span><b>${esc(nm(V.get(i)))}</b> ${esc(mv(f.moves[j]))}</span></button>`).filter(Boolean).join("")}</div>` : ""}</div></div>`).join("") || '<p class="muted">None announced.</p>'}<p class="small muted" style="margin-top:.6rem">The colors are its weaknesses. The Pokémon are your strongest against it as they are today.</p></div></div>`;
}
function maxBox(id) {
  const v = V.get(id), m = v.max;
  modal.innerHTML = `<form id="maxform" data-id="${id}"><h2>Max Moves of ${esc(nm(v))} CP ${n0(v.cp)}</h2><div class="grid" style="margin:1rem 0">${MAXPART.map((k, i) => `<label class="f">${MAXNAME[k]}<select name="${k}">${[0, 1, 2, 3].filter(n => n || i).map(n => `<option value="${n}" ${n === m[k] ? "selected" : ""}>${n ? "Level " + n : "Locked"}</option>`).join("")}</select></label>`).join("")}</div><label class="c"><input type="checkbox" name="pay"> I paid for this just now: take the candy off my counts</label><div class="row" style="margin-top:1rem"><button class="btn main">Save</button><button type="button" class="btn" data-act="closemodal">Cancel</button></div></form>`;
  modal.showModal();
}
async function maxSave(f) {
  const d = new FormData(f), id = f.dataset.id, was = { ...V.get(id).max };
  for (const [i, k] of MAXPART.entries()) if (+d.get(k) !== was[k]) setState(await api("action", { type: "max", ids: [id], slot: i, count: +d.get(k), value: d.get("pay") ? "" : "fix" }));
  modal.close(); render(true); if (drawer.open) await open(id); toast("Saved");
}

/* ---------- reminders ---------- */
const REMIND = { "community-day": 1, "raid-day": 1, "max-battles": 1, "raid-hour": 2, "pokemon-spotlight-hour": 2, "max-mondays": 2 }; // 2: only when one of these is on the list
const remindMin = () => S.settings.remind < 0 ? -1 : S.settings.remind || 60;
function remindDue() {
  const min = remindMin(), l = []; if (min < 0) return l;
  const mine = new Set(S.report.events.filter(e => e.yours?.length).map(e => e.name + e.start)), t = now(), seen = JSON.parse(localStorage.reminded || "[]");
  for (const e of S.calendar || []) { const k = REMIND[e.kind], a = new Date(e.start), b = new Date(e.end); if (!k || k === 2 && !S.settings.remindAll && !mine.has(e.name + e.start) || b <= t || a - t > min * 6e4) continue; l.push({ key: e.name + e.start, end: e.end, t: e.name, s: (a > t ? `Starts ${a.toDateString() === t.toDateString() ? "" : when(e.start) + " "}at ${hour(e.start)}` : `On now, until ${hour(e.end)}`) + (evHelp(e) ? `. ${evHelp(e)}` : ""), pic: e.species?.length ? pic(e.species[0]) : BALL, go: e.kind === "community-day" ? "cd" : /max/.test(e.kind) ? "raid/max" : "events" }); }
  for (const f of S.friends || []) if (f.due && daysTo(f.due) <= 0 && f.level < 5) l.push({ key: "friend" + f.id + f.due, t: `${f.name}: ${FLEVEL[f.level + 1]} Friends today`, s: "Turn on a Lucky Egg before you open the gift", pic: BALL, go: "friends/list" });
  return l.filter(x => !seen.includes(x.key));
}
function remindRun() {
  if (!S || remote) return;
  for (const d of document.querySelectorAll("#remind > *")) if (new Date(d.end) <= now()) d.remove(); // "On now, until 9 PM" goes at 9 PM
  const l = remindDue(); if (!l.length) return;
  localStorage.reminded = JSON.stringify([...JSON.parse(localStorage.reminded || "[]"), ...l.map(x => x.key)].slice(-200));
  let el = $("#remind"); if (!el) { el = document.createElement("div"); el.id = "remind"; el.setAttribute("role", "status"); document.body.append(el); }
  for (const x of l) {
    const d = document.createElement("div"); d.className = "panel line"; d.end = x.end; d.innerHTML = `${x.pic}<div class="grow"><b>${esc(x.t)}</b><div class="small muted">${esc(x.s)}</div></div><a class="btn sm main" href="#${x.go}">Show</a><button class="btn sm" aria-label="Close">✕</button>`;
    d.onclick = e => { if (e.target.closest("a,button")) d.remove(); }; el.append(d);
    if ("Notification" in window && Notification.permission === "granted") try { const n = new Notification(x.t, { body: x.s, tag: x.key }); n.onclick = () => { focus(); location.hash = x.go; n.close(); }; } catch { /* the note inside the window is enough */ }
  }
}
function remindPanel() {
  const p = "Notification" in window ? Notification.permission : "denied", m = remindMin();
  return `<div class="panel stack"><h2>Reminders</h2><p class="muted">For Community Days, raid days, Max Battle days, raid and spotlight hours, and friendship levels. They only come while PoGo Manager is open.</p><label class="f">Tell me<select data-set="remind">${[[-1, "Never"], [15, "15 minutes before"], [30, "30 minutes before"], [60, "1 hour before"], [180, "3 hours before"], [1440, "The day before"]].map(([k, n]) => `<option value="${k}" ${k === m ? "selected" : ""}>${n}</option>`).join("")}</select></label><label class="c"><input type="checkbox" data-set="remindAll" ${S.settings.remindAll ? "checked" : ""}> Also hours for Pokémon I do not have</label>${p === "granted" ? '<p class="small good">Windows notifications are on.</p>' : p === "default" ? '<div class="row"><button class="btn" data-act="asknotify">Also show Windows notifications</button></div>' : '<p class="small muted">Windows notifications are blocked for this window, so reminders show inside the program.</p>'}<p class="small muted">To be reminded when it is closed, put the events in a calendar on the <a href="#events">Events</a> page.</p></div>`;
}
