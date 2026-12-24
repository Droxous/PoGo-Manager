"use strict";
/* Battle simulator: raids, Team Rocket, and one against one, with a replay. */
const LATE = {}; // actions of the pages that load before app.js
const fight = { tab: "raid", raid: { trainers: 1, dodge: false, built: false, mega: false, team: [], fast: "", charged: "" }, rocket: { lineup: "", foes: ["", "", ""], team: [], swap: false }, duel: { a: "", b: "", shields: 1 }, n: 0 };
const secs = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const mineList = () => `<datalist id="dl-fight">${active().filter(v => v.fast).sort((a, b) => a.name.localeCompare(b.name) || b.cp - a.cp).map(v => `<option value="${esc(monText(v))}">`).join("")}</datalist>`;
function battlePage() {
  const t = ui.sim || "raid";
  main.innerHTML = head("Battle simulator", "Fights the whole battle many times over and shows how it usually goes. Change anything and it runs again.") + tabs("sim", [["raid", "Raid"], ["rocket", "Team Rocket"], ["duel", "One on one"]], t) + '<div id="simform"></div><div id="simout" aria-live="polite" style="margin-top:1.2rem"></div>';
  ({ raid: raidForm, rocket: rocketForm, duel: duelForm })[t]();
}
const simPick = (l, cur, any) => `<option value="">${any}</option>` + l.map(([k, n]) => `<option value="${esc(k)}" ${k === cur ? "selected" : ""}>${esc(n)}</option>`).join("");
const slots = (n, ids) => `<div class="simteam">${Array.from({ length: n }, (_, i) => { const v = V.get(ids[i]); return `<label class="f"><span class="row" style="flex-wrap:nowrap;gap:.4rem">${v ? pic(v.species, v) : ""}${i + 1}</span><input type="text" list="dl-fight" data-slot-of="${i}" autocomplete="off" placeholder="Type a name" value="${v ? esc(monText(v)) : ""}"></label>`; }).join("")}</div>`;
async function simRun(body, draw) {
  const n = ++fight.n, box = $("#simout");
  clearInterval(replay.timer);
  box.innerHTML = '<p class="muted">Fighting…</p>';
  try { const r = await api("battle", body); if (n === fight.n && $("#simout")) draw(r); }
  catch (e) { if (n === fight.n && $("#simout")) $("#simout").innerHTML = `<div class="say wait"><b>${esc(e.message)}</b></div>`; }
}
const chance = w => w >= 95 ? ["build", "You should win this"] : w >= 70 ? ["build", "You will probably win"] : w >= 35 ? ["wait", "It could go either way"] : w > 0 ? ["wait", "You will probably lose"] : ["transfer", "You would lose this"];

/* raid */
function raidForm() {
  const q = fight.raid;
  if (!ui.boss || ui.boss.tier === "Super Mega") { const i = Math.max(0, S.bosses.findIndex(b => /^5/.test(b.tier) && !b.shadow)); if (S.bosses[i]) ui.boss = { ...S.bosses[i], i }; }
  const b = ui.boss; if (!b) return $("#simform").innerHTML = empty("No raid bosses are listed right now.");
  const s = sp(b.species), ck = (k, t) => `<label class="c"><input type="checkbox" data-sim="${k}" ${q[k] ? "checked" : ""}> ${t}</label>`, plain = l => l.filter(m => !s.e?.includes(m)).map(m => [m, mv(m)]);
  $("#simform").innerHTML = `<div class="panel"><div class="grid simgrid"><label class="f">Boss<select id="simboss">${bossAt(bossKey(b)) < 0 ? `<option value="" selected>${b.shadow ? "Shadow " : ""}${esc(s.n)}</option>` : ""}${S.bosses.map((x, i) => x.tier === "Super Mega" ? "" : `<option value="${esc(bossKey(x))}" ${bossKey(x) === bossKey(b) ? "selected" : ""}>${esc(x.name)} · ${esc(x.tier)}</option>`).join("")}</select></label>
    <label class="f">Or any other<input type="text" id="simany" list="dl-species" autocomplete="off" placeholder="Type a name"></label>
    <label class="f">Trainers<input type="number" inputmode="numeric" data-sim="trainers" min="1" max="20" value="${q.trainers}"></label>
    <label class="f">Weather<select id="simsky">${simPick(WEATHER.map(w => [w, cap(w)]), ui.weather, "Any weather")}</select></label>
    <label class="f">Friends<select id="simfriend">${FRIENDS.map((f, i) => `<option value="${i}" ${i === ui.friend ? "selected" : ""}>${f[0]}${i ? ` (+${f[1] * (ui.dbl ? 2 : 1)}%)` : ""}</option>`).join("")}</select></label>
    <label class="f">Boss fast move<select data-sim="fast">${simPick(plain(s.f), q.fast, "Not sure")}</select></label>
    <label class="f">Boss charged move<select data-sim="charged">${simPick(plain(s.c), q.charged, "Not sure")}</select></label></div>
    <div class="row" style="gap:1.2rem;margin-top:1rem">${ck("dodge", "I dodge the big attacks")}${ck("mega", "Start with my best Mega")}${ck("built", "As if my team were fully built")}</div></div>
    <div class="panel" style="margin-top:1rem"><div class="row between"><h2>Your team</h2><button class="btn sm" data-act="simbest">Pick my best six</button></div><div id="simteam"></div></div>${mineList()}`;
  raidFightRun();
}
// One that he let go in the meantime no longer fights.
const onTeam = id => V.get(id) && !V.get(id).status;
function raidFightRun() {
  const b = ui.boss, q = fight.raid; if (!b) { q.fast = q.charged = ""; return raidForm(); }
  q.team = q.team.filter(onTeam);
  $("#simteam").innerHTML = slots(6, q.team);
  return simRun({ kind: "raid", raid: { ...q, boss: b.species, tier: b.tier, shadow: !!b.shadow, weather: ui.weather, friend: ui.friend, double: ui.dbl } }, r => {
    q.team = r.team.map(t => t.id); $("#simteam").innerHTML = slots(6, q.team);
    const boss = sp(b.species).n, [c, t] = chance(r.win), who = q.trainers === 1 ? "on your own" : `with ${q.trainers} trainers`;
    $("#simout").innerHTML = `<div class="say ${c}"><b>${t}, ${who}</b><p>${r.win ? `${r.win}% of the fights are won, in about ${secs(r.time)} of the ${secs(r.limit)} you have.` : `${esc(boss)} still has about ${Math.round(r.left)}% of its HP when time is up.`} ${r.group ? `${r.group === 1 ? "One trainer" : `A group of ${r.group}`} with this team nearly always wins.` : "Even 20 trainers with this team would not be sure to win."}${r.rejoins >= .5 ? ` Your whole team faints ${Math.round(r.rejoins) === 1 ? "about once" : `about ${Math.round(r.rejoins)} times`}, so have revives ready.` : ""}</p></div>
    <div class="two" style="margin-top:1rem"><div class="panel"><h2>What each one does</h2>${r.team.map((m, i) => { const v = V.get(m.id); return `<div class="line"><span class="muted">${i + 1}</span>${pic(m.form, v)}<div class="grow"><button class="link" data-open="${m.id}">${m.shadow ? "Shadow " : ""}${esc(sp(m.form).n)}</button><div class="small muted">Level ${m.level} · ${esc(mv(m.fast))} + ${esc(mv(m.charged))}</div></div><span class="small num"><b>${m.share}%</b> of the boss<br><span class="muted">${m.lasts ? `lasts ${Math.round(m.lasts)} s` : "not needed"}</span></span></div>`; }).join("")}</div>
    <div class="panel"><h2>It depends on its move</h2><p class="small muted">You see the charged move when the boss first uses it. If it is a bad one, bring a team that resists it.</p>${r.moves.slice().sort((x, y) => y.win - x.win || x.time - y.time).map(m => `<div class="line">${type(D.moves[m.move].t)}<div class="grow">${esc(mv(m.move))}</div><span class="small num">${m.win ? `${m.win}% won<br><span class="muted">${secs(m.time)}</span>` : '<span class="warn">lost</span>'}</span></div>`).join("")}</div></div>
    ${replayBox(b.shadow ? "The boss" : boss)}
    <p class="small muted" style="margin-top:.8rem">An estimate. All trainers bring this same team, heal and come back 20 seconds after it faints. ${b.shadow ? "It leaves out the enraged phase of shadow bosses, so use Purified Gems. " : ""}The game does not publish how often bosses attack, so real fights differ a little.</p>`;
    replay.set(r.log, r.team.map(m => ({ form: m.form, shadow: m.shadow, hp: m.hp, name: sp(m.form).n })), [{ form: b.species, shadow: b.shadow, hp: r.bossHP, name: boss }]);
  });
}

/* Team Rocket */
function rocketForm() {
  const q = fight.rocket, l = S.report.rocket; if (!l.length) return $("#simform").innerHTML = empty("No lineups are known right now.");
  const x = l.find(x => x.lineup.name === q.lineup) || l[0]; q.lineup = x.lineup.name;
  q.team = q.team.filter(onTeam);
  if (!q.team.length) q.team = (x.team || []).map(p => p.id);
  $("#simform").innerHTML = `<div class="panel"><div class="grid simgrid"><label class="f">Opponent<select id="simlineup">${l.map(y => `<option ${y === x ? "selected" : ""}>${esc(y.lineup.name)}</option>`).join("")}</select></label>${x.lineup.slots.map(s => s || []).map((s, i) => `<label class="f">Their ${["first", "second", "third"][i]}<select data-foe="${i}">${s.length > 1 ? simPick(s.map(m => [m.species, m.name]), q.foes[i], "Not sure") : `<option value="">${esc(s[0]?.name || "")}</option>`}</select></label>`).join("")}</div>
    <label class="c" style="margin-top:1rem"><input type="checkbox" data-rocket="swap" ${q.swap ? "checked" : ""}> I change Pokémon right at the start, so theirs stands still for a moment</label></div>
    <div class="panel" style="margin-top:1rem"><div class="row between"><h2>Your three, in order</h2><button class="btn sm" data-act="simbest">Suggest a team</button></div><div id="simteam">${slots(3, q.team)}</div></div>${mineList()}`;
  rocketFightRun();
}
function rocketFightRun() {
  const q = fight.rocket;
  return simRun({ kind: "rocket", rocket: q }, r => {
    const [c, t] = chance(r.win), names = ids => ids.map(i => `${esc(nm(V.get(i)))} CP ${n0(V.get(i).cp)}`).join(", "), same = r.better && r.better.every(i => q.team.includes(i));
    $("#simout").innerHTML = `<div class="say ${c}"><b>${t}</b><p>${r.win}% of the battles are won${r.left ? `, with ${r.left} of your three still standing` : ""}. ${r.shields ? "They block your first two charged attacks, so open with quick ones." : "Grunts do not use shields."}</p></div>
    ${r.better ? `<div class="say build" style="margin-top:.8rem"><b>${same ? "Another order" : "Another team"} wins ${r.bestWin}%</b><p>${names(r.better)}</p><button class="btn sm main" data-act="simbetter" data-ids="${r.better.join()}" style="margin-top:.5rem">Use it</button></div>` : ""}
    <div class="panel" style="margin-top:1rem"><h2>Who gives you trouble</h2><div class="three">${[0, 1, 2].map(k => `<div><h3>${["First", "Second", "Third"][k]}</h3>${r.foes.filter(f => f.slot === k).sort((x, y) => x.win - y.win).map(f => `<div class="line">${pic(f.species, { shadow: true })}<div class="grow">${esc(sp(f.species).n)}</div><span class="small ${f.win < 50 ? "warn" : ""}">${f.win}% won</span></div>`).join("")}</div>`).join("")}</div></div>
    ${replayBox("Rocket")}<div class="row" style="margin-top:.8rem">${findBtn(q.team.filter(Boolean))}</div>
    <p class="small muted" style="margin-top:.8rem">An estimate. The game does not publish how strong Rocket Pokémon are; this uses the figures players measured in 2021 for your trainer level. You use both shields on their first charged attacks.</p>`;
    const side = l => l.map(m => ({ form: m.form, shadow: m.shadow, hp: m.hp, name: sp(m.form).n }));
    replay.set(r.log, side(r.team), side(r.theirs));
  });
}

/* one on one */
async function duelForm() {
  const q = fight.duel, lg = ui.league, e = S.report.leagues[lg] || await api("league?league=" + encodeURIComponent(lg));
  if (!$("#simform") || (ui.sim || "raid") !== "duel") return;
  ui.entries = e;
  const o = teamOptions(), all = Object.values(D.species).filter(s => s.r).map(s => `<option value="${esc(s.n)}">`).join("");
  if (!q.a && e[0]) q.a = [...o.values()][0].text;
  if (!q.b) q.b = "Azumarill";
  $("#simform").innerHTML = `<div class="panel"><div class="grid simgrid"><label class="f">League<select data-ui="league">${[...Object.keys(S.report.leagues).map(k => [k, LEAGUE[k]]), ...realCups().map(c => [c.key, c.title])].map(([k, n]) => `<option value="${esc(k)}" ${String(k) === String(lg) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
    <label class="f">Yours<input type="text" list="dl-duela" data-duel="a" autocomplete="off" value="${esc(q.a)}"></label><label class="f">Against<input type="text" list="dl-duelb" data-duel="b" autocomplete="off" value="${esc(q.b)}"></label>
    <label class="f">Shields each, in the replay<select data-duel="shields">${[0, 1, 2].map(n => `<option ${n === q.shields ? "selected" : ""}>${n}</option>`).join("")}</select></label></div></div>
    <datalist id="dl-duela">${[...o.values()].map(x => `<option value="${esc(x.text)}">`).join("")}${all}</datalist><datalist id="dl-duelb">${all}</datalist>`;
  duelRun();
}
function duelRun() {
  const q = fight.duel, o = teamOptions(), find = t => { const x = o.get(t.trim().toLowerCase()); if (x) return { id: x.id, form: x.form }; const id = byName.get(t.trim().toLowerCase().replace(/^shadow /, "")); return id ? { form: id, shadow: /^shadow /i.test(t) } : null; }, a = find(q.a), b = find(q.b);
  if (!a || !b) return $("#simout").innerHTML = `<div class="say wait"><b>Pick ${a ? "the opponent" : "your Pokémon"} from the suggestions</b></div>`;
  return simRun({ kind: "duel", league: ui.league, pair: [a, b], shields: q.shields }, r => {
    const w = r.ratings.filter(x => x > 500).length, A = (r.a.shadow ? "Shadow " : "") + sp(r.a.form).n, B = (r.b.shadow ? "Shadow " : "") + sp(r.b.form).n;
    $("#simout").innerHTML = `<div class="say ${w === 3 ? "build" : w ? "wait" : "transfer"}"><b>${esc(A)} ${w === 3 ? "wins every time" : w ? `wins ${w} of 3` : "loses every time"}</b><p>${r.ratings.map((x, i) => `${plural(i, "shield")} each: <b class="${x > 500 ? "good" : "warn"}">${x > 500 ? "win" : x === 500 ? "draw" : "loss"}</b>`).join(" · ")}</p></div>
    <div class="two" style="margin-top:1rem">${[r.a, r.b].map(x => `<div class="panel line">${pic(x.form, x)}<div class="grow"><b>${x.shadow ? "Shadow " : ""}${esc(sp(x.form).n)}</b><div class="small muted">CP ${n0(x.cp)} at level ${x.level} · ${x.moves.filter(Boolean).map(mv).map(esc).join(", ")}</div></div></div>`).join("")}</div>${replayBox(B)}
    <p class="small muted" style="margin-top:.8rem">Both at the CP limit with the recommended moves. Checked against the matchups PvPoke publishes, the simulator picks the same winner in 86 to 91 of 100.</p>`;
    replay.set(r.log, [{ form: r.a.form, shadow: r.a.shadow, hp: r.hp[0], name: A }], [{ form: r.b.form, shadow: r.b.shadow, hp: r.hp[1], name: B }]);
  });
}

/* replay */
const replayBox = them => `<div class="panel" id="replay" style="margin-top:1rem"><div class="row between"><h2>Watch a typical fight</h2><div class="row"><button class="btn sm main" data-act="rplay">Play</button><select id="rspeed" aria-label="Speed" style="width:auto">${[[1, "Real time"], [4, "4 times faster"], [12, "12 times faster"]].map(([k, n]) => `<option value="${k}" ${k === replay.speed ? "selected" : ""}>${n}</option>`).join("")}</select><button class="btn sm" data-act="rend">Skip to the end</button></div></div>
  <div class="arena"><div class="fighter" data-side="0"></div><div class="clock" id="rclock">0:00</div><div class="fighter" data-side="1"></div></div><input type="range" id="rseek" min="0" value="0" aria-label="Moment in the fight"><ol id="rlog" class="small"></ol></div>`;
const replay = {
  speed: 4, timer: 0, t: 0, log: [], sides: [[], []], end: 0,
  set(log, a, b) { clearInterval(this.timer); this.timer = 0; Object.assign(this, { log, sides: [a, b], t: 0, end: log.length ? log[log.length - 1].t : 0 }); $("#rseek").max = this.end; $("#rseek").step = .1; this.draw(); },
  text(x) {
    const me = this.sides[x.s][x.on[x.s]], op = this.sides[1 - x.s][x.on[1 - x.s]], m = `<b>${esc(mv(x.m))}</b>`;
    return { fast: `${esc(me.name)} uses ${esc(mv(x.m))}: ${x.d}`, charged: `${esc(me.name)} uses ${m}: ${n0(x.d)} damage`, dodged: `${esc(me.name)} uses ${m}. Dodged, only ${n0(x.d)} damage`, shield: `${esc(me.name)} uses ${m}. Blocked by a shield`, faint: `<b>${esc(op.name)} faints</b>`, enter: `${esc(this.sides[0][x.on[0]].name)} against ${esc(this.sides[1][x.on[1]].name)}`, rejoin: "The whole team fainted. Healed and back in" }[x.k];
  },
  draw() {
    let i = -1; while (i + 1 < this.log.length && this.log[i + 1].t <= this.t + 1e-6) i++;
    const x = this.log[Math.max(0, i)]; if (!x || !$("#replay")) return;
    document.querySelectorAll(".fighter").forEach((el, k) => {
      const f = this.sides[k][x.on[k]], hp = Math.max(0, x.h[k]), key = k + ":" + x.on[k];
      if (el.dataset.on !== key) { el.dataset.on = key; el.innerHTML = `${pic(f.form, { ...f, size: "mid" })}<b>${f.shadow && !/^Shadow/.test(f.name) ? "Shadow " : ""}${esc(f.name)}</b><div class="hpbar"><i></i></div><span class="small num"></span>`; }
      el.classList.toggle("down", hp <= 0);
      const bar = el.querySelector(".hpbar i"), p = hp / f.hp * 100; bar.style.width = p + "%"; bar.className = p > 50 ? "" : p > 20 ? "mid" : "low";
      el.querySelector(".num").textContent = `${n0(hp)} of ${n0(f.hp)} HP`;
    });
    $("#rclock").textContent = secs(this.t); $("#rseek").value = this.t;
    $("#rlog").innerHTML = this.log.slice(0, i + 1).filter(y => y.k !== "fast").slice(-7).reverse().map(y => `<li class="s${y.s}"><span class="muted num">${secs(y.t)}</span> ${this.text(y)}</li>`).join("");
    const b = $("[data-act=rplay]"); b.textContent = this.timer ? "Pause" : this.t >= this.end ? "Play again" : "Play";
  },
  play() {
    if (this.timer) { clearInterval(this.timer); this.timer = 0; return this.draw(); }
    if (this.t >= this.end) this.t = 0;
    let last = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now(); this.t = Math.min(this.end, this.t + (now - last) / 1000 * this.speed); last = now;
      if (!$("#replay") || this.t >= this.end) { clearInterval(this.timer); this.timer = 0; }
      this.draw();
    }, 100);
    this.draw();
  },
  seek(t) { this.t = t; this.draw(); }
};
Object.assign(LATE, {
  simbest: () => { const q = fight[ui.sim || "raid"]; q.team = []; if ((ui.sim || "raid") === "rocket") return rocketForm(); return raidFightRun(); },
  simbetter: b => { fight.rocket.team = b.dataset.ids.split(","); $("#simteam").innerHTML = slots(3, fight.rocket.team); return rocketFightRun(); },
  rplay: () => replay.play(), rend: () => { clearInterval(replay.timer); replay.timer = 0; replay.seek(replay.end); },
  simraid: () => { ui.sim = "raid"; fight.raid.team = []; fight.raid.fast = fight.raid.charged = ""; location.hash = "battle"; },
  simrocket: b => { ui.sim = "rocket"; Object.assign(fight.rocket, { lineup: b.dataset.name, foes: ["", "", ""], team: [] }); location.hash = "battle"; }
});
document.addEventListener("input", e => { if (e.target.id === "rseek") { clearInterval(replay.timer); replay.timer = 0; replay.seek(+e.target.value); } });
document.addEventListener("change", e => {
  const t = e.target, d = t.dataset, R = fight.raid, K = fight.rocket, newBoss = b => { ui.boss = b; R.team = []; R.fast = R.charged = ""; raidForm(); };
  if (t.id === "rspeed") replay.speed = +t.value;
  else if (t.id === "simboss") { const i = bossAt(t.value); if (i >= 0) newBoss({ ...S.bosses[i], i }); else if (t.value) { toast("That one is no longer in raids"); newBoss(null); } }
  else if (t.id === "simany") { const id = byName.get(t.value.trim().toLowerCase()); if (!id) toast("Pick one from the suggestions"); else { const b = raidOf(id); b.tier === "Super Mega" ? toast(`This cannot be simulated. ${S.superMega}`) : newBoss(b); } }
  else if (t.id === "simsky") { ui.weather = t.value; ui.skytouched = true; run(raidFightRun); }
  else if (t.id === "simfriend") { ui.friend = +t.value; localStorage.friend = ui.friend; run(raidFightRun); }
  else if (d.sim) { R[d.sim] = t.type === "checkbox" ? t.checked : d.sim === "trainers" ? (t.value = Math.max(1, Math.min(20, Math.round(+t.value || 1))), +t.value) : t.value; if (d.sim === "mega" || d.sim === "built") R.team = []; run(raidFightRun); }
  else if (t.id === "simlineup") { Object.assign(K, { lineup: t.value, foes: ["", "", ""], team: [] }); rocketForm(); }
  else if (d.foe) { K.foes[+d.foe] = t.value; run(rocketFightRun); }
  else if (d.rocket) { K[d.rocket] = t.checked; run(rocketFightRun); }
  else if (d.duel) { fight.duel[d.duel] = d.duel === "shields" ? +t.value : t.value; run(duelRun); }
  else if (d.slotOf) {
    const q = fight[ui.sim || "raid"], i = +d.slotOf, v = active().find(v => monText(v) === t.value);
    if (!v && t.value) return toast("Pick one from the suggestions");
    if (v && q.team.includes(v.id) && q.team[i] !== v.id) { t.value = ""; return toast("That one is already on the team"); }
    const l = q.team.slice(); if (v) l[i] = v.id; else l.splice(i, 1); q.team = l.filter(Boolean);
    run(q === K ? () => { $("#simteam").innerHTML = slots(3, K.team); return rocketFightRun(); } : raidFightRun);
  }
});
