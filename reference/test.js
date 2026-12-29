const S = require('./engine.js'); let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = (a, b) => Math.floor(a + rnd() * (b - a + 1));
const K = ['tokcha', 'shtanga', 'tortma'];
const why = {}; let ok = 0, rejected = 0, box = 0, over = 0, ex = null, sheets = 0; const t0 = process.hrtime.bigint(), N = 10000, built = [];
for (let i = 0; i < N; i++) { const o = { W: ri(400, 2740), H: ri(600, 2700), D: ri(300, 800), doors: rnd() < .7, sec: Array.from({ length: ri(1, 6) }, () => K[ri(0, 2)]) }; built.push([o, S.build(o)]); }
const ms = Number(process.hrtime.bigint() - t0) / 1e6 / N;
for (const [o, r] of built) {
  if (r.err.length) { rejected++; const k=r.err[0].replace(/\d+/g,'#'); why[k]=(why[k]||0)+1; continue; } ok++;
  const mx = a => Math.max(...r.parts.map(p => p[a[0]] + p[a[1]])), mn = a => Math.min(...r.parts.map(p => p[a]));
  if (Math.abs(mx('xw') - o.W) > .01 || Math.abs(mx('yh') - o.H) > .01 || Math.abs(mx('zd') - o.D) > .01 || mn('x') < -.01 || mn('y') < -.01 || mn('z') < -.01) { box++; ex = ex || ['box', o, mx('zd')]; }
  let hit = false;
  for (let a = 0; a < r.parts.length && !hit; a++) for (let b = a + 1; b < r.parts.length; b++) { const p = r.parts[a], q = r.parts[b];
    const v = [['x', 'w'], ['y', 'h'], ['z', 'd']].map(([c, s]) => Math.min(p[c] + p[s], q[c] + q[s]) - Math.max(p[c], q[c]));
    if (v.every(z => z > .5)) { hit = true; over++; ex = ex || ['kesishma', o, p, q]; break; } }
}
console.log(why, 'HDF katta:', built.filter(([o,r])=>!r.err.length&&r.list.some(l=>l.kind==='back'&&(l.b>1830||l.a>2750))).length); console.log({ N, ok, rejected, box, over, 'ms/buyurtma': ms.toFixed(4) }); if (ex) console.log(JSON.stringify(ex));
const cur = { W: 1800, H: 2300, D: 600, doors: true, front: 'oq', sec: ['tokcha', 'tokcha'] };
for (const t of ["Eni 2.4 metr, bo'yi 2300, chuqurligi 60 sm, 3 bo'limli, kiyim, tortma va tokcha, eshikli, eman", "shkaf eni 180 boyi 240 chuqurligi 55 ikki bolim eshiksiz qora", "2 metrli shkaf kerak, bolalar xonasiga, o'yinchoqqa joy ko'p bo'lsin"]) console.log(t, '\n  ->', JSON.stringify(S.parse(t, cur)));
const d = S.build({ W: 2400, H: 2300, D: 600, doors: true, sec: ['shtanga', 'tortma', 'tokcha'] }); console.log(d.list, d.sheets, d.hinges, d.edge, d.hdf, d.err, d.warn);
