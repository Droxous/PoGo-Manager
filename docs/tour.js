"use strict";
/* What is new, and a short tour of the pages used every week. Loaded before app.js. */

// Newest first. Give a new entry the next number, and it is shown once after the update.
const NEWS = [
  { id: 11, date: "December 24, 2026", items: [
    ["Is this raid worth a pass?", "Every boss now says so for your own teams, and the most useful one opens first. Bosses in costume are listed too.", "raid"],
    ["Megas, worked out again", "The extra attack that many Megas have by themselves now counts, so your best ones have a new order. Super Mega Raids say how many trainers it takes.", "raid/mega"],
    ["Take over a list from Poke Genie", "If you scan with that app, choose its file. New ones are added, changed ones are updated, and you see it all before anything is saved.", "add/genie"],
    ["On Community Day itself", "The plan says evolve now while the move can be learned, and asks afterwards which ones you evolved. It also names the Mega that brings extra candy.", "cd"],
    ["What did the grunt say?", "Tap the sentence, and see the team to use against that grunt.", "rocket"],
    ["Events and research", "What an event has that is new for your Pokédex, what a research pays, and which tasks give Mega Energy or Rare Candy.", "events"],
    ["Tags for whole groups", "The game can put a tag on many Pokémon at once. Each group comes with a search text, so your raid team is tagged in a minute.", "nick"],
    ["Phone and computer", "When both changed something, it is put together, or you are asked. The phone app can save a full copy, and Home says when your second copy has stopped.", "app"],
    ["Easier to use", "Back closes a card and keeps your place in the list, Undo stays in the menu, and on a phone your raid team comes first.", "list"]] },
  { id: 10, date: "December 23, 2026", items: [
    ["Your list on the iPhone", "A free app for the Home Screen, with your whole list, your raid teams and all the advice. It works anywhere, also without internet.", "app"],
    ["Changes come back to the computer", "What you catch, transfer or count while you are out is put on this list with two taps. When both sides changed the same thing, you are asked which is right.", "app"]] },
  { id: 9, date: "December 23, 2026", items: [
    ["Should you purify it?", "Every shadow now answers that, with its strength as a shadow next to its strength purified, the price, and what you lose.", "list/shadow"],
    ["Who to walk with", "A Buddy page: first the ones with a task before they can evolve, then the ones whose candy is hard to get.", "build/walk"],
    ["Many evolutions with one Lucky Egg", "What it comes to in XP, which event to wait for, and search texts that show only the ones you can evolve right now.", "build/evo"],
    ["New guides", "Search words that save time, Bottle Caps, and walking with a buddy.", "howto/candy"]] },
  { id: 8, date: "December 23, 2026", items: [
    ["Should you evolve it?", "Every card now answers that, with the reasons, what it takes, and what to look out for before you press the button.", "list/evoyes"],
    ["All evolutions in one list", "What to evolve now, what to hold and until when, and which ones are only worth it for the Pokédex.", "build/evo"],
    ["The exact conditions", "Buddy tasks, day or night, the full moon and items are now told exactly as the game has them.", "howto/evolve"],
    ["Fewer steps for the same strength", "When two of yours are equally good, the plan now takes the one that needs less stardust and candy.", "build/best"]] },
  { id: 7, date: "December 23, 2026", items: [
    ["Can do today, for real", "Only steps you can pay for with each Pokémon's own candy and your stardust. Counts that are missing can be filled in right there.", "build/now"],
    ["Rare Candy is marked", "Steps that need it stand apart, with the exact amount. Rare Pokémon and the very best ones that deserve it come first, and the program asks before it takes any off.", "build/now"],
    ["Shadow Raids", "Your best team, what a catch would do for you, which ones are coming, Purified Gems, and your best shadow attackers.", "raid/shadow"],
    ["Mega Energy", "Keep it next to the candy. The Megas page then says when you have enough.", "build/candy"],
    ["Star Pieces and Lucky Eggs", "Count them under your items, with the next event that is worth one.", "settings", "app"],
    ["The whole family", "Search for Gible in My Pokémon, and one button shows Gabite and Garchomp too.", "list"]] },
  { id: 6, date: "December 22, 2026", items: [
    ["New versions come by themselves", "The program fetches its own updates, tries each on a copy of your list first, and starts it the next time you open it.", "settings"],
    ["It keeps itself current", "Raids, events, moves, rankings and new Pokémon come in by themselves. When a source stops, another one takes over, and the settings show how each is doing.", "settings"],
    ["Raids change on the right day", "The big raids now follow the calendar, also on the morning they switch and without internet.", "raid"],
    ["This season", "What the season pays extra for, in the guide for event days.", "howto/event"]] },
  { id: 4, date: "December 22, 2026", items: [
    ["Pocket guide", "All your raid and Team Rocket teams on one page for your phone or on paper. It works without internet.", "raid"],
    ["The CP of a perfect raid catch", "Every raid boss now shows it, with and without a weather boost, next to the best one you have.", "raid"],
    ["Progress", "A line that shows how your raid teams grow from day to day.", "me/progress"]] },
  { id: 3, date: "December 22, 2026", items: [
    ["Better advice", "All of it was checked again. The best female stays when only females evolve, prices for purified Pokémon are right, and Gigantamax attacks count as the type they really are.", "clean/spare"],
    ["Shadows with Frustration", "They are listed apart now, with the Charged TMs to save for the next Team Rocket takeover.", "tips"],
    ["Importing a newer sheet", "Your keep and transfer choices and nicknames stay, also on Pokémon that were powered up in between.", "settings"]] },
  { id: 2, date: "December 22, 2026", items: [
    ["My tips", "Looks over your whole collection and tells you what to do first, which mistakes to avoid and what suits you.", "tips"]] },
  { id: 1, date: "December 22, 2026", items: [
    ["Friends & trades", "Counts your guaranteed lucky trades, and tells you when a friendship level is due.", "friends/lucky"],
    ["Nicknames", "Short names that say what each Pokémon is for. The 25 you use most come first.", "nick"],
    ["Max Battles", "Which Max Moves to pay for, and who to bring to the next battles.", "raid/max"],
    ["Trainer", "Your road to level 80, with every medal and level task.", "me"],
    ["Shiny, lucky and perfect", "Three new checklists on the Pokédex page.", "dex/shiny"],
    ["Reminders", "Community Days and raid days are announced while the program is open. Change it in Sheet & settings."]] }
];
const TOUR = [
  ["home", "Home", "Start here. It shows what is on today, what to build next and which raids are running."],
  ["todo", "This week", "One list of what to play, build and tidy up. Tick things off as you go. It fills itself again."],
  ["tips", "My tips", "Your whole collection in one report: what to do first, what to leave alone, and which events and raids help you most."],
  ["add", "Add Pokémon", "Type in a catch and it says keep or transfer before you add it. Or give it screenshots of the appraisal, and it reads the numbers itself."],
  ["clean/spare", "Clean up", "Spares you can let go, each with the better one you are keeping. Nothing here touches the game: you transfer there, then mark it done here."],
  ["build/best", "Build plan", "Where your stardust and candy do the most good. The best buys are at the top, with the level to stop at."],
  ["raid/boss", "Raids", "Pick a boss and see your six best against it. Set the weather and your friendship level too."],
  ["howto", "How to", "Short guides on stardust, XP, candy and trades. This tour and What's new are here as well."]
];
const TOURTIP = "Select any Pokémon, anywhere, to see what it can become and why. And if you press something by mistake, Undo takes it back.";

function newsBox() {
  const seen = remote ? 0 : S.settings.news || 0, foot = no => `<div class="row stick"><button class="btn main" data-act="tour" autofocus>Show me around</button><button class="btn" data-act="closemodal">${no}</button></div>`;
  if (!remote && !seen) { // the first start: nothing is new to someone who has not seen the program
    modal.innerHTML = `<h2>Welcome to PoGo Manager</h2><p style="margin-top:.8rem">A short tour shows you the pages you will use every week. It takes about a minute, and you can start it later on the How to page as well.</p>${foot("Not now")}`;
    return modal.showModal();
  }
  const fresh = NEWS.filter(n => seen && n.id > seen), l = fresh.length ? fresh : NEWS.slice(0, 1), old = NEWS.slice(l.length);
  const list = l => l.map(n => `${n.date === NEWS[NEWS.indexOf(n) - 1]?.date ? "" : `<p class="small muted" style="margin-top:1rem">${n.date}</p>`}${n.items.map(([t, s, go, app]) => [t, s, remote && go === "settings" ? onApp && app : go]).map(([t, s, go]) => `<div class="line"><div class="grow"><b>${esc(t)}</b><div class="small muted">${esc(s)}</div></div>${go ? `<button class="btn sm" data-goto="${go}">Look</button>` : ""}</div>`).join("")}`).join("");
  modal.innerHTML = `<h2>What's new</h2>${list(l)}${old.length ? `<details class="morerows"><summary>Older changes</summary>${list(old)}</details>` : ""}${foot("Close")}`;
  modal.showModal(); modal.scrollTop = 0;
}
// Once after an update. It counts as seen as soon as it was on the screen.
async function newsOnce() {
  if (remote || (S.settings.news || 0) >= NEWS[0].id || modal.open || drawer.open) return;
  newsBox();
  await save(() => ({ settings: { ...S.settings, news: NEWS[0].id } }));
  ui.newsStep = S.undoStep; $("#undoline").innerHTML = undoLine(); // not a change of his, so there is nothing to offer
}
function tourShow(i) {
  let el = $("#tour");
  if (i === null || i >= TOUR.length) { el?.remove(); ui.tour = null; if (i !== null) location.hash = "home"; return; }
  ui.tour = i; if (modal.open) modal.close(); if (drawer.open) drawer.close();
  if (!el) { el = document.createElement("section"); el.id = "tour"; el.className = "panel stack"; el.setAttribute("aria-label", "Tour"); el.tabIndex = -1; document.body.append(el); }
  const [go, t, s] = TOUR[i], last = i === TOUR.length - 1;
  location.hash = go;
  el.innerHTML = `<div class="row between"><h2>${esc(t)}</h2><span class="small muted">${i + 1} of ${TOUR.length}</span></div><p>${esc(s)}</p>${last ? `<p class="small muted">${TOURTIP}</p>` : ""}<div class="row"><button class="btn main" data-tour="${i + 1}">${last ? "Finish" : "Next"}</button>${i ? `<button class="btn" data-tour="${i - 1}">Back</button>` : ""}${last ? "" : '<button class="btn" data-act="tourend">End the tour</button>'}</div>`;
  el.focus({ preventScroll: true });
}
