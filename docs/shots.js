"use strict";
/* Reads appraisal screenshots inside this page. The pictures are not sent anywhere.
   The three IV bars are measured by colour; the CP and name are read as text. */
const Shots = (() => {
  let worker, loading;
  const load = () => loading ||= (async () => {
    if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "ocr/tesseract.min.js"; s.onload = ok; s.onerror = () => no(new Error("The text reader could not start")); document.head.append(s); });
    const base = new URL("ocr/", location.href).href;
    worker = await Tesseract.createWorker("eng", 1, { workerPath: base + "worker.min.js", corePath: base + "tesseract-core-simd-lstm.wasm.js", langPath: base.slice(0, -1), workerBlobURL: false, cacheMethod: "none", gzip: true });
  })().catch(e => { loading = null; throw e instanceof Error ? e : new Error("The text reader could not start"); });

  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  async function picture(file) {
    try { return await createImageBitmap(file); } catch { throw new Error("not a picture this program can open"); }
  }

  /* ---- IV bars ---- */
  const TRACK = 1, FILL = 2;
  function kind(r, g, b) {
    if (r > 180 && r - b > 70 && r - g > 28 && g > 90 && g < 190) return FILL;         // orange
    if (r > 185 && g < 150 && b < 165 && r - g > 60 && r - b > 45) return FILL;        // pink, for a full bar
    if (r > 196 && r < 240 && Math.abs(r - g) < 9 && Math.abs(g - b) < 9) return TRACK; // empty part
    return 0;
  }
  function bars(img) {
    const { width: W, height: H, data } = img, gap = Math.max(2, W * .014), rows = [];
    for (let y = Math.floor(H * .25); y < H; y++) {
      let x0 = -1, last = -1, fill = -1, first = 0, n = 0;
      const end = () => {
        const len = last - x0 + 1;
        if (x0 >= 0 && len > W * .16 && len < W * .6 && n > len * .85) rows.push({ y, x0, x1: last, fill: first === FILL ? fill : x0 - 1, len });
        x0 = -1;
      };
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, k = kind(data[i], data[i + 1], data[i + 2]);
        if (!k) { if (x0 >= 0 && x - last > gap) end(); continue; }
        if (x0 < 0) { x0 = x; first = k; n = 0; fill = -1; }
        // Colour only counts while it runs on from the left end.
        if (k === FILL && (fill < 0 ? x - x0 < gap : x - fill <= gap + 1)) fill = x;
        last = x; n++;
      }
      end();
    }
    // Stack rows that line up into bars.
    const tol = W * .014, list = [];
    for (const r of rows) {
      const b = list.find(b => r.y - b.y1 <= 2 && Math.abs(r.x0 - b.x0) <= tol * 1.5 && Math.abs(r.x1 - b.x1) <= tol * 1.5);
      if (b) { b.y1 = r.y; b.rows.push(r); b.x0 = Math.min(b.x0, r.x0); b.x1 = Math.max(b.x1, r.x1); } else list.push({ y0: r.y, y1: r.y, x0: r.x0, x1: r.x1, rows: [r] });
    }
    const ok = list.filter(b => { const h = b.y1 - b.y0 + 1; return h >= Math.max(3, W * .006) && h < W * .05 && b.rows.length > h * .7; });
    let best = null;
    for (const a of ok) for (const b of ok) for (const c of ok) {
      if (!(a.y0 < b.y0 && b.y0 < c.y0)) continue;
      const m = o => (o.y0 + o.y1) / 2, d1 = m(b) - m(a), d2 = m(c) - m(b), len = a.x1 - a.x0;
      if (d1 < W * .03 || d1 > W * .2 || Math.abs(d1 - d2) > d1 * .2) continue;
      const off = Math.max(...[b, c].flatMap(o => [Math.abs(o.x0 - a.x0), Math.abs(o.x1 - a.x1)]));
      if (off > tol) continue;
      const score = off + Math.abs(d1 - d2) - len * .02;
      if (!best || score < best.score) best = { score, b: [a, b, c] };
    }
    if (!best) return null;
    const x0 = Math.min(...best.b.map(b => b.x0)), x1 = Math.max(...best.b.map(b => b.x1));
    const iv = best.b.map(b => {
      // The middle rows are widest, away from the rounded ends.
      const mid = b.rows.filter(r => Math.abs(r.y - (b.y0 + b.y1) / 2) <= Math.max(1, (b.y1 - b.y0) * .2)).map(r => r.fill - x0 + 1).sort((p, q) => p - q);
      return Math.max(0, Math.min(15, Math.round(mid[mid.length >> 1] / (x1 - x0 + 1) * 15)));
    });
    return { iv, top: best.b[0].y0, x0, x1 };
  }

  /* ---- text ---- */
  function mono(src, x, y, w, h, scale, dark) {
    const c = canvas(w * scale, h * scale), g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high"; g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { const v = dark(d.data[i], d.data[i + 1], d.data[i + 2]); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    return c;
  }
  const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
  async function lines(c, psm, white) {
    await worker.setParameters({ tessedit_pageseg_mode: String(psm), tessedit_char_whitelist: white || "" });
    const { data } = await worker.recognize(c, {}, { blocks: true, text: true });
    const out = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) out.push({ words: (l.words || []).map(w => ({ t: w.text, x0: w.bbox.x0, x1: w.bbox.x1, y: (w.bbox.y0 + w.bbox.y1) / 2, h: w.bbox.y1 - w.bbox.y0 })), text: l.text.trim(), h: l.bbox.y1 - l.bbox.y0, x: (l.bbox.x0 + l.bbox.x1) / 2 / c.width, y: l.bbox.y0 / c.height, conf: l.confidence });
    return out;
  }
  async function readCP(src, W, H) {
    const found = new Map(), k = Math.min(3, Math.max(1, 1100 / W));
    // The number is white on a changing background, so try several cut-offs and let the maths decide.
    for (const cut of [232, 205, 247]) {
      const c = mono(src, W * .24, H * .025, W * .52, H * .13, k, (r, g, b) => clamp(255 - (Math.min(r, g, b) - cut + 12) * 12));
      for (const l of await lines(c, 11, "CPcp0123456789")) {
        const m = l.text.replace(/\s+/g, "").match(/^(.*?)(\d{2,5})$/); if (!m) continue;
        const cp = /p/i.test(m[1]);
        const add = (n, s) => { if (n >= 10 && n <= 9999) found.set(n, (found.get(n) || 0) + s); };
        add(+m[2], (cp ? 3 : 1) + l.h / 200);
        if (m[2].length > 2) add(+m[2].slice(1), .4); // a letter read as an extra first digit
      }
      if ([...found.values()].some(v => v > 6)) break;
    }
    return [...found].sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 6);
  }
  const NOISE = /^(weight|height|power ?up|evolve|new attack|stardust|attack|defen[cs]e|hp|normal|gyms?|raids?|trainer|battles?|mega|energy|appraise|kg|m)$/i;
  async function readName(src, W, H, bottom) {
    const y = H * .3, h = Math.max(H * .12, bottom - y), k = Math.min(2.5, Math.max(1, 1200 / W));
    const c = mono(src, W * .06, y, W * .88, h, k, (r, g, b) => clamp((.3 * r + .59 * g + .11 * b - 95) * 2.2));
    const out = { names: [], hp: 0, types: "", candy: "", lucky: false }, tall = [];
    for (const l of await lines(c, 11)) {
      const t = l.text;
      const hp = t.match(/(\d{2,3})\s*[\/|Il1]?\s*(\d{2,3})\s*HP/i); if (hp) { out.hp = +hp[2]; continue; }
      const candy = t.match(/([A-Za-z.' -]{3,})\s+CANDY/i); if (candy) { out.candy ||= candy[1].trim(); continue; }
      if (/^[A-Z]{3,8}\s*\/\s*[A-Z]{3,8}$/.test(t)) { out.types = t; continue; }
      if (/^\W*lucky\s+pok/i.test(t)) { out.lucky = true; continue; }
      const n = t.replace(/[^\p{L}\d.'’:♀♂ -]/gu, " ").replace(/\s+/g, " ").trim().replace(/\s+\S{1,2}$/, "");
      if (n.replace(/[^\p{L}]/gu, "").length < 3 || NOISE.test(n)) continue;
      tall.push({ n, s: l.h * (1 - Math.abs(l.x - .5)) });
    }
    out.names = tall.sort((a, b) => b.s - a.s).slice(0, 8).map(x => x.n);
    return out;
  }

  // Candy, XL candy and stardust: each is a number with its name right below it.
  function stock(ws) {
    const mid = w => (w.x0 + w.x1) / 2, out = { name: "" };
    const above = (x0, x1, y, h) => { // anywhere over the label counts, centred or not
      const x = (x0 + x1) / 2;
      const l = ws.filter(w => /\d/.test(w.t) && !/[A-Za-z/:]/.test(w.t.replace(/[Oo]/g, "")) && y - w.y > h * .6 && y - w.y < h * 4 && mid(w) > x0 - h * 2 && mid(w) < x1 + h * 2).sort((a, b) => (y - a.y) - (y - b.y) || Math.abs(mid(a) - x) - Math.abs(mid(b) - x));
      if (!l.length) return null;
      // Long numbers can be split: "45, 210".
      const row = ws.filter(w => Math.abs(w.y - l[0].y) < h * .5 && /^[\d.,]+$/.test(w.t) && Math.abs(mid(w) - mid(l[0])) < h * 5).sort((a, b) => a.x0 - b.x0); let run = [l[0]];
      for (const w of row) if (w !== l[0]) { if (/,$/.test(w.t) && w.x1 <= run[0].x0 && run[0].x0 - w.x1 < h) run = [w, ...run]; else if (/,$/.test(run[run.length - 1].t) && w.x0 >= run[run.length - 1].x1 && w.x0 - run[run.length - 1].x1 < h) run.push(w); }
      const n = run.map(w => w.t).join("").replace(/\D/g, ""); return n && n.length < 10 ? +n : null;
    };
    for (const w of ws) {
      const t = w.t.replace(/[^A-Za-z]/g, "").toUpperCase();
      if (t === "STARDUST" && out.dust === undefined) { const n = above(w.x0, w.x1, w.y, w.h); if (n !== null) out.dust = n; }
      if (t !== "CANDY") continue;
      const near = (a, b) => Math.abs(a.y - b.y) < w.h * .6, xl = ws.some(o => /^XL$/i.test(o.t.trim()) && near(o, w) && o.x0 >= w.x1 - 2 && o.x0 - w.x1 < w.h * 1.5);
      const name = []; let left = w.x0;
      for (const o of ws.filter(o => o !== w && near(o, w) && o.x1 <= w.x0 + 2).sort((a, b) => b.x1 - a.x1)) { if (left - o.x1 > w.h * 2 || /^(XL|CANDY)$/i.test(o.t)) break; name.unshift(o.t); left = o.x0; }
      const n = above(left, w.x1, w.y, w.h); if (n === null) continue;
      if (xl) out.xl ??= n; else if (out.n === undefined) out.n = n;
      out.name ||= name.join(" ");
    }
    return out;
  }

  // The page with the moves has no bars. Its text is dark on white, so read all of it, top to bottom.
  async function readAll(src, W, H) {
    const k = Math.min(2, Math.max(.6, 1100 / W)), c = mono(src, 0, H * .08, W, H * .92, k, (r, g, b) => clamp((.3 * r + .59 * g + .11 * b - 95) * 2.2));
    const l = (await lines(c, 11)).sort((a, b) => a.y - b.y).slice(0, 120);
    return { lines: l.map(l => l.text), stock: stock(l.flatMap(l => l.words)) };
  }

  async function read(file) {
    const src = await picture(file), W = src.width, H = src.height;
    try {
      const s = Math.min(1, 1080 / W), small = canvas(W * s, H * s), g = small.getContext("2d", { willReadFrequently: true });
      g.drawImage(src, 0, 0, small.width, small.height);
      const b = bars(g.getImageData(0, 0, small.width, small.height));
      await load();
      const n = await readName(src, W, H, b ? b.top / s - W * .13 : H * .75), cps = await readCP(src, W, H);
      const page = b ? { lines: [], stock: {} } : await readAll(src, W, H);
      const t = canvas(150, 150 * H / W); t.getContext("2d").drawImage(src, 0, 0, t.width, t.height);
      return { ...n, cps, page, bars: !!b, a: b?.iv[0] ?? 0, d: b?.iv[1] ?? 0, s: b?.iv[2] ?? 0, thumb: t.toDataURL("image/jpeg", .8), file: file.name };
    } finally { src.close?.(); }
  }
  return { read, bars, load };
})();
