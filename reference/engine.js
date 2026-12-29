// Shkaf dvigateli: o'lchamlardan aniq detallar ro'yxatini quradi. Barcha o'lchamlar mm.
// Koordinata: x chapdan o'ngga, y pastdan tepaga, z orqadan oldinga.
(function (root) {
  const T = 16, BACK = 3, GAP = 3, SHEET = [2750, 1830], TRIM = 10, KERF = 4;
  const LIM = { W: [400, 2740], H: [600, 2700], D: [300, 800], n: [1, 6] };

  function build(o) {
    const { W, H, D, doors } = o, n = o.sec.length, plinth = 80;
    const err = [], warn = [], parts = [];
    for (const [k, v] of [['W', W], ['H', H], ['D', D], ['n', n]])
      if (!(v >= LIM[k][0] && v <= LIM[k][1])) err.push(`${{ W: 'Eni', H: 'Bo‘yi', D: 'Chuqurligi', n: 'Bo‘limlar soni' }[k]} ${LIM[k][0]} dan ${LIM[k][1]} gacha bo‘lishi kerak`);
    const iw = (W - (n + 1) * T) / n;
    if (iw < 200) err.push(`Bo‘lim ichi ${Math.round(iw)} mm, 200 mm dan tor bo‘lmasin`);
    if (err.length) return { parts, err, warn, iw };

    const zf = D - (doors ? T + 2 : 0);          // korpus old cheti
    const zd = zf - BACK;                         // korpus paneli chuqurligi
    const add = (name, kind, x, y, z, w, h, d, extra) => parts.push({ name, kind, x, y, z, w, h, d, ...extra });

    add('Yon devor', 'body', 0, 0, BACK, T, H, zd);
    add('Yon devor', 'body', W - T, 0, BACK, T, H, zd);
    add('Tepa', 'body', T, H - T, BACK, W - 2 * T, T, zd);
    add('Past', 'body', T, plinth, BACK, W - 2 * T, T, zd);
    add('Sokol', 'body', T, 0, zf - 40, W - 2 * T, plinth, T);
    // Orqa devor bitta listga sig'masa, oraliq devor o'rtasidan bo'linadi
    const cuts = [0];
    if (Math.min(W, H - plinth) > 1810) for (let i = 1; i <= n; i++) {
      const c = j => j === n ? W : T / 2 + j * (iw + T);
      if (c(i) - cuts.at(-1) > 1810) { if (c(i - 1) > cuts.at(-1) && i > 1) cuts.push(c(i - 1)); if (c(i) - cuts.at(-1) > 1810) { err.push('Orqa devor listga sig‘maydi, bo‘lim qo‘shing'); break; } }
    }
    cuts.push(W);
    for (let i = 1; i < cuts.length; i++) add('Orqa devor (HDF)', 'back', cuts[i - 1], plinth, 0, cuts[i] - cuts[i - 1], H - plinth, BACK);

    const y0 = plinth + T, y1 = H - T, ih = y1 - y0;
    for (let i = 1; i < n; i++) add('Oraliq devor', 'body', i * (iw + T), y0, BACK, T, ih, zd);

    const sd = zd - 20; // tokcha oldidan 20 mm ichkari
    o.sec.forEach((s, i) => {
      const x = T + i * (iw + T), shelf = y => add('Tokcha', 'body', x, y, BACK, iw, T, sd, { sec: i });
      const even = (a, b, k) => { const g = (b - a - k * T) / (k + 1); for (let j = 1; j <= k; j++) shelf(a + j * g + (j - 1) * T); };
      if (s === 'tokcha') even(y0, y1, Math.max(1, Math.round(ih / 350) - 1));
      if (s === 'shtanga') {
        const top = ih > 1500 ? y1 - 300 : y1;
        if (ih > 1500) shelf(top - T);
        add('Shtanga', 'metal', x, (ih > 1500 ? top - T : top) - 65, BACK + zd / 2 - 12, iw, 25, 25, { sec: i });
      }
      if (s === 'tortma') {
        const k = Math.max(1, Math.min(4, Math.floor((ih - 200) / 200))), fh = 196, bw = iw - 26, bd = Math.floor((sd - 40) / 50) * 50;
        for (let j = 0; j < k; j++) {
          const y = y0 + j * 200 + 2, zfr = BACK + sd - T, zb = zfr - bd, m = { sec: i, draw: j };
          add('Tortma oldi', 'front', x + 2, y, zfr, iw - 4, fh, T, m);
          add('Tortma yoni', 'body', x + 13, y + 20, zb, T, 140, bd, m);
          add('Tortma yoni', 'body', x + 13 + bw - T, y + 20, zb, T, 140, bd, m);
          add('Tortma ichki oldi', 'body', x + 13 + T, y + 20, zfr - T, bw - 2 * T, 140, T, m);
          add('Tortma orqasi', 'body', x + 13 + T, y + 20, zb, bw - 2 * T, 140, T, m);
          add('Tortma tagi (HDF)', 'back', x + 13, y + 17, zb, bw, BACK, bd, m);
        }
        const yt = y0 + k * 200 + 2; shelf(yt);
        const rest = y1 - yt - T; if (rest > 500) even(yt + T, y1, Math.round(rest / 350) - 1 || 1);
        if (bd < 250) err.push('Tortma uchun chuqurlik yetmaydi');
      }
      if (s === 'shtanga' && zd < 480) warn.push(`${i + 1}-bo‘lim: kiyim ilgich sig‘ishi uchun chuqurlik kam`);
    });
    if (iw > 800 && o.sec.some(s => s !== 'shtanga')) warn.push(`Tokcha ${Math.round(iw)} mm: 800 mm dan uzuni egiladi, bo‘lim qo‘shing`);

    let nd = 0;
    if (doors) {
      nd = n * (W / n > 600 ? 2 : 1); const dw = (W - (nd + 1) * GAP) / nd;
      for (let i = 0; i < nd; i++) {
        const left = nd > n ? i % 2 === 0 : i < nd / 2;
        add('Eshik', 'front', GAP + i * (dw + GAP), plinth + 2, D - T, dw, H - plinth - 4, T, { door: true, left });
      }
      if (dw > 600) warn.push(`Eshik ${Math.round(dw)} mm: og‘ir bo‘ladi`);
    }
    const dh = H - plinth - 4, hinges = nd * (dh <= 900 ? 2 : dh <= 1600 ? 3 : dh <= 2000 ? 4 : 5);
    const drawers = parts.filter(p => p.name === 'Tortma oldi').length;
    const list = cutlist(parts), sheets = { body: pack(list, 'body'), front: pack(list, 'front') };
    for (const k in sheets) if (sheets[k].bad) err.push('Detal listga sig‘maydi');
    const edge = list.reduce((s, r) => s + (r.kind === 'front' ? 2 * (r.a + r.b) : r.kind === 'body' ? r.a : 0) * r.q, 0) / 1000;
    return { parts, err, warn, iw, list, hinges, drawers, rods: parts.filter(p => p.kind === 'metal').length, sheets: { body: sheets.body.n, front: sheets.front.n }, hdf: list.filter(r => r.kind === 'back').reduce((s, r) => s + r.a * r.b * r.q, 0) / 1e6, edge };
  }

  function cutlist(parts) {
    const m = new Map();
    for (const p of parts) {
      if (p.kind === 'metal') continue;
      const [, b, a] = [p.w, p.h, p.d].sort((x, y) => x - y).map(v => Math.round(v * 10) / 10);
      const k = [p.name, a, b].join('|');
      m.has(k) ? m.get(k).q++ : m.set(k, { name: p.name, kind: p.kind, a, b, q: 1 });
    }
    return [...m.values()];
  }

  // Oddiy qatorli joylash: natija kerakli listlar sonining yuqori bahosi.
  function pack(list, kind) {
    const L = SHEET[0] - 2 * TRIM, B = SHEET[1] - 2 * TRIM, it = [];
    for (const r of list) if (r.kind === kind) for (let i = 0; i < r.q; i++) it.push([r.a, r.b]);
    it.sort((x, y) => y[1] - x[1] || y[0] - x[0]);
    const sh = []; let bad = false;
    for (const [a, b] of it) {
      if (a > L || b > B) { bad = true; continue; }
      let ok = false;
      for (const s of sh) {
        const r = s.rows.find(r => r.h >= b && r.x + a <= L);
        if (r) { r.x += a + KERF; ok = true; break; }
        if (s.y + b <= B) { s.rows.push({ h: b, x: a + KERF }); s.y += b + KERF; ok = true; break; }
      }
      if (!ok) sh.push({ y: b + KERF, rows: [{ h: b, x: a + KERF }] });
    }
    return { n: sh.length, bad };
  }

  // Oddiy qoidalar bilan matndan parametr olish (haqiqiy tizimda buni til modeli qiladi).
  function parse(txt, cur) {
    const t = txt.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'"), o = JSON.parse(JSON.stringify(cur)), got = [];
    const num = re => { const m = t.match(re); if (!m) return; let v = parseFloat(m[1].replace(',', '.')); const u = m[2] || ''; if (/^m(etr)?$/.test(u) || (!u && v < 10)) v *= 1000; else if (/^(sm|santi)/.test(u) || (!u && v < 400)) v *= 10; return Math.round(v); };
    const N = "\\s*[:=-]?\\s*(\\d+(?:[.,]\\d+)?)\\s*(mm|sm|santi\\w*|metr|m)?\\b";
    for (const [k, w] of [['W', "(?:eni|kengligi|uzunligi)"], ['H', "(?:bo'yi|boyi|balandligi)"], ['D', "(?:chuqurligi|chuqur)"]]) { const v = num(new RegExp(w + N)); if (v) { o[k] = v; got.push(k); } }
    const num2 = { bir: 1, bitta: 1, ikki: 2, ikkita: 2, uch: 3, uchta: 3, "to'rt": 4, tort: 4, "to'rtta": 4, besh: 5, olti: 6 };
    const s = t.match(/([\w']+)(?:\s*ta)?\s*(?:bo'lim|bolim)/); if (s) { const c = +s[1] || num2[s[1]]; if (c) { o.sec = Array.from({ length: c }, (_, i) => o.sec[i] || 'tokcha'); got.push('n'); } }
    const kinds = [...t.matchAll(/(\d+|bir|bitta|ikki|ikkita|uch|uchta)?\s*(?:ta)?\s*(shtanga|kiyim|ilgich|tortma|tokcha|polka)/g)];
    const want = []; for (const m of kinds) { const k = /tortma/.test(m[2]) ? 'tortma' : /tokcha|polka/.test(m[2]) ? 'tokcha' : 'shtanga'; if (want.at(-1) !== k) want.push(k); }
    if (want.length) { o.sec = o.sec.map((_, i) => want[Math.min(i, want.length - 1)]); got.push('sec'); }
    if (/eshiksiz|ochiq/.test(t)) { o.doors = false; got.push('doors'); } else if (/eshik/.test(t)) { o.doors = true; got.push('doors'); }
    for (const [re, c] of [[/\boq\b/, 'oq'], [/\bqora\b/, 'qora'], [/eman|dub/, 'eman'], [/yong'oq|yongoq|jigar/, 'yongoq'], [/kulrang/, 'kulrang']]) if (re.test(t)) { o.front = c; got.push('front'); break; }
    return { o, got };
  }

  const api = { build, parse, LIM };
  if (typeof module !== 'undefined') module.exports = api; else root.Shkaf = api;
})(this);
