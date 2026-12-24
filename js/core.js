// 核心：零件定義、模擬器、IC 計價、延遲、Verilog、排版、走線。不碰 DOM，測試程式可以直接載入。

// ── 訊號值：0、1、Z（高阻抗）、X（還不知道）──
const Z = 2, X = 3;
const not3 = a => (a === 0 ? 1 : a === 1 ? 0 : X);
const and3 = (...v) => (v.includes(0) ? 0 : v.every(q => q === 1) ? 1 : X);
const or3 = (...v) => (v.includes(1) ? 1 : v.every(q => q === 0) ? 0 : X);
const xor3 = (a, b) => (a > 1 || b > 1 ? X : a ^ b);
// sel 由高位到低位
const pick3 = (sel, data) => {
  if (sel.every(s => s < 2)) return data[parseInt(sel.join(''), 2)];
  return data.every(d => d === data[0]) ? data[0] : X;
};
const num = bits => (bits.some(b => b > 1) ? null : parseInt(bits.join(''), 2));
const bits = (v, n) => [...Array(n)].map((_, i) => v >> (n - 1 - i) & 1);
const onehot = (n, sel) => { const v = num(sel); return [...Array(n)].map((_, i) => (v === null ? X : +(i === v))); };

// ── 零件 ──
// per：一顆 IC 裝幾個；d：延遲幾級；ev(輸入, 記憶, 零件) → 輸出
const G2 = (name, zh, ev) => ({ name, zh, kind: 'gate', per: 4, d: 1, ins: ['a', 'b'], outs: ['y'], ev });
const edge = (s, clk) => { const up = s.c === 0 && clk === 1; s.c = clk; return up; };
const PARTS = {
  NAND: G2('NAND', 'AND 之後反相', i => [not3(and3(...i))]),
  NOR: G2('NOR', 'OR 之後反相', i => [not3(or3(...i))]),
  NOT: { name: 'NOT', zh: '反相', kind: 'gate', per: 6, d: 1, ins: ['a'], outs: ['y'], ev: i => [not3(i[0])] },
  AND: G2('AND', '全部是 1 才輸出 1', i => [and3(...i)]),
  OR: G2('OR', '有一個 1 就輸出 1', i => [or3(...i)]),
  XOR: G2('XOR', '兩個不同才輸出 1', i => [xor3(...i)]),
  XNOR: G2('XNOR', '兩個相同才輸出 1', i => [not3(xor3(...i))]),
  BOR: G2('OR', '輸入先反相的 OR', i => [or3(...i.map(not3))]),
  BAND: G2('AND', '輸入先反相的 AND', i => [and3(...i.map(not3))]),
  OR4: { name: 'OR4', zh: '四個輸入的 OR', kind: 'gate', per: 2, d: 1, ins: ['a', 'b', 'c', 'd'], outs: ['y'], ev: i => [or3(...i)] },
  TRI: { name: 'TRI', zh: 'C = 0 時輸出斷開（Z），多個可以接在同一條線上', kind: 'gate', per: 4, d: 1, ins: ['A', 'C'], outs: ['y'], ev: ([a, c]) => [c === 0 ? Z : c === 1 ? a : X] },
  FA: { name: 'FULL ADDER', zh: '三個 1-bit 相加，輸出和與進位', kind: 'chip', per: 2, d: 2, ins: ['A', 'B', 'Cin'], outs: ['S', 'Cout'], ev: ([a, b, c]) => [xor3(xor3(a, b), c), or3(and3(a, b), and3(b, c), and3(a, c))] },
  ADD4: { name: 'ADDER 4', zh: '兩個 4-bit 數相加', kind: 'chip', per: 1, d: 8, ins: ['A3', 'A2', 'A1', 'A0', 'B3', 'B2', 'B1', 'B0', 'Cin'], outs: ['S3', 'S2', 'S1', 'S0', 'Cout'],
    ev: i => { const s = Array(4); let c = i[8]; for (let k = 3; k >= 0; k--) { const a = i[k], b = i[k + 4]; s[k] = xor3(xor3(a, b), c); c = or3(and3(a, b), and3(b, c), and3(a, c)); } return [...s, c]; } },
  DEC2: { name: 'DECODER 2-4', zh: '2-bit 編號選出四條線中的一條', kind: 'chip', per: 2, d: 2, ins: ['A1', 'A0'], outs: ['D0', 'D1', 'D2', 'D3'], ev: i => onehot(4, i) },
  DEC3: { name: 'DECODER 3-8', zh: '3-bit 編號選出八條線中的一條', kind: 'chip', per: 1, d: 2, ins: ['A2', 'A1', 'A0'], outs: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'], ev: i => onehot(8, i) },
  MUX2: { name: 'MUX 2-1', zh: 'S 決定哪個輸入通過', kind: 'chip', per: 4, d: 2, ins: ['I0', 'I1', 'S'], outs: ['Y'], ev: i => [pick3([i[2]], i.slice(0, 2))] },
  MUX4: { name: 'MUX 4-1', zh: 'S1 S0 決定哪個輸入通過', kind: 'chip', per: 2, d: 2, ins: ['I0', 'I1', 'I2', 'I3', 'S1', 'S0'], outs: ['Y'], ev: i => [pick3(i.slice(4), i.slice(0, 4))] },
  MUX8: { name: 'MUX 8-1', zh: 'S2 S1 S0 決定哪個輸入通過', kind: 'chip', per: 1, d: 2, ins: ['I0', 'I1', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'S2', 'S1', 'S0'], outs: ['Y'], ev: i => [pick3(i.slice(8), i.slice(0, 8))] },
  LAT: { name: 'D LATCH', zh: 'En = 1 時 Q 跟著 D，En = 0 時保持', kind: 'chip', per: 4, d: 2, seq: 1, ins: ['D', 'En'], outs: ['Q', "Q'"], init: () => ({ q: X }), ev: ([d, en], s) => { if (en === 1) s.q = d; else if (en > 1 && s.q !== d) s.q = X; return [s.q, not3(s.q)]; } },
  DFF: { name: 'D FF', zh: 'CLK 由 0 變 1 的瞬間，把 D 存進 Q', kind: 'chip', per: 2, d: 2, seq: 1, ins: ['D', 'CLK'], outs: ['Q', "Q'"], init: () => ({ q: 0, c: X }), ev: ([d, c], s) => { if (edge(s, c)) s.q = d; return [s.q, not3(s.q)]; } },
  TFF: { name: 'T FF', zh: 'CLK 上升時，T = 1 就翻轉', kind: 'chip', per: 2, d: 2, seq: 1, ins: ['T', 'CLK'], outs: ['Q', "Q'"], init: () => ({ q: 0, c: X }), ev: ([t, c], s) => { if (edge(s, c)) s.q = xor3(s.q, t); return [s.q, not3(s.q)]; } },
  JKFF: { name: 'JK FF', zh: 'J 設定、K 清除、兩個都是 1 就翻轉', kind: 'chip', per: 2, d: 2, seq: 1, ins: ['J', 'CLK', 'K'], outs: ['Q', "Q'"], init: () => ({ q: 0, c: X }), ev: ([j, c, k], s) => { if (edge(s, c)) s.q = or3(and3(j, not3(s.q)), and3(not3(k), s.q)); return [s.q, not3(s.q)]; } },
  CNT4: { name: 'COUNTER 4', zh: 'CLK 上升時加 1；Load = 1 則改成載入 D', kind: 'chip', per: 1, d: 2, seq: 1, ins: ['CLK', 'Load', 'D3', 'D2', 'D1', 'D0'], outs: ['Q3', 'Q2', 'Q1', 'Q0'], init: () => ({ q: [0, 0, 0, 0], c: X }),
    ev: (i, s) => { if (edge(s, i[0])) { const v = num(s.q); s.q = i[1] === 1 ? i.slice(2) : i[1] === 0 && v !== null ? bits((v + 1) % 16, 4) : [X, X, X, X]; } return s.q; } },
  CELL: { name: 'RAM CELL', zh: 'Sel = 1 才能讀寫；RW = 0 寫入，RW = 1 讀出', kind: 'chip', per: 4, d: 2, seq: 1, ins: ['In', 'Sel', 'RW'], outs: ['Out'], init: () => ({ q: X }), ev: ([d, sel, rw], s) => { if (sel === 1 && rw === 0) s.q = d; return [and3(sel, s.q)]; } },
  ROM: { name: 'ROM 8×4', zh: '3-bit 位址選一列，讀出那一列燒好的 4 bit', kind: 'array', per: 1, d: 2, ins: ['A2', 'A1', 'A0'], outs: ['B3', 'B2', 'B1', 'B0'], prog: () => Array(32).fill(0), ev: (i, s, p) => { const v = num(i); return v === null ? [X, X, X, X] : p.prog.slice(v * 4, v * 4 + 4); } },
  PLA: { name: 'PLA 3×4×2', zh: '自己決定乘積項，再決定每個輸出用哪幾項', kind: 'array', per: 1, d: 3, ins: ['A', 'B', 'C'], outs: ['F1', 'F2'], prog: () => Array(34).fill(0),
    // prog：每個乘積項 6 個 AND 點（A A' B B' C C'）＋2 個 OR 點，共 4×8；最後兩格是輸出反相
    ev: (i, s, p) => { const lit = i.flatMap(v => [v, not3(v)]); const term = [0, 1, 2, 3].map(r => { const on = lit.filter((_, k) => p.prog[r * 8 + k]); return on.length ? and3(...on) : 0; });
      return [0, 1].map(o => { const v = or3(0, ...term.filter((_, r) => p.prog[r * 8 + 6 + o])); return p.prog[32 + o] ? not3(v) : v; }); } },
  HEX: { name: '七段顯示器', zh: '把 4 bit 顯示成 0–F', kind: 'show', per: 0, d: 0, ins: ['D3', 'D2', 'D1', 'D0'], outs: [] },
  HI: { name: '1', zh: '固定是 1', kind: 'const', per: 0, d: 0, ins: [], outs: ['y'], v: 1 },
  LO: { name: '0', zh: '固定是 0', kind: 'const', per: 0, d: 0, ins: [], outs: ['y'], v: 0 },
  IN: { name: '輸入', zh: '開關，點一下切換', kind: 'io', per: 0, d: 0, ins: [], outs: ['y'] },
  CLK: { name: '時脈', zh: '點一下切換，也可以連續跑', kind: 'io', per: 0, d: 0, ins: [], outs: ['y'] },
  OUT: { name: '輸出', zh: '1 的時候亮', kind: 'io', per: 0, d: 0, ins: ['a'], outs: [] },
};
for (const k in PARTS) PARTS[k].t = k;

// ── 幾何：單位是格，1 格 12px ──
const GRID = 12;
const geoCache = {};
function geo(t) {
  if (geoCache[t]) return geoCache[t];
  const D = PARTS[t], pin = {}; let w = 9, h = 7;
  const L = (n, x, y) => { pin[n] = { x, y, dx: -1, dy: 0, out: 0 }; }, R = (n, x, y) => { pin[n] = { x, y, dx: 1, dy: 0, out: 1 }; };
  if (t === 'IN' || t === 'CLK') { w = 8; h = 4; R('y', 8, 2); }
  else if (t === 'OUT') { w = 8; h = 4; L('a', 0, 2); }
  else if (D.kind === 'const') { w = 3; h = 2; R('y', 3, 1); }
  else if (t === 'NOT') { L('a', 0, 4); R('y', 9, 4); }
  else if (t === 'OR4') { h = 11; D.ins.forEach((n, i) => L(n, 0, 3 + i * 2)); R('y', 9, 6); }
  else if (D.kind === 'gate') { D.ins.forEach((n, i) => L(n, 0, 3 + i * 2)); R('y', 9, 4); }
  else if (t === 'ROM') { w = 17; h = 23; D.ins.forEach((n, i) => L(n, 0, 8 + i * 4)); D.outs.forEach((n, i) => { pin[n] = { x: 8 + i * 2, y: 23, dx: 0, dy: 1, out: 1 }; }); }
  else if (t === 'PLA') { w = 21; h = 17; D.ins.forEach((n, i) => L(n, 0, 6 + i * 2)); D.outs.forEach((n, i) => { pin[n] = { x: 17 + i * 2, y: 17, dx: 0, dy: 1, out: 1 }; }); }
  else if (t === 'HEX') { w = 8; h = 11; D.ins.forEach((n, i) => L(n, 0, 2 + i * 2)); }
  else { w = 11; const n = Math.max(D.ins.length, D.outs.length); h = 2 * n + 3; D.ins.forEach((q, i) => L(q, 0, 3 + i * 2)); D.outs.forEach((q, i) => R(q, 11, 3 + i * 2)); }
  return (geoCache[t] = { w, h, pin });
}
// 線接頭寫成「零件id.接腳」，接腳名可能含 '，所以只切第一個點
const splitPin = s => { const i = s.indexOf('.'); return [s.slice(0, i), s.slice(i + 1)]; };

// ── 模擬器：所有零件同時走一級延遲 ──
class Sim {
  constructor(c, prev) {
    this.u = c.parts.map(p => ({ p, D: PARTS[p.t], id: p.id })); this.ix = {}; this.ports = {};
    let n = 0;
    for (const u of this.u) {
      this.ix[u.id] = u; u.at = n; n += u.D.outs.length; u.D.outs.forEach((o, k) => { this.ports[u.id + '.' + o] = u.at + k; });
      const old = prev && prev.ix[u.id]; const keep = old && old.p.t === u.p.t;
      u.st = keep ? old.st : u.D.init ? u.D.init() : {};
      u.first = keep ? [...prev.val.slice(old.at, old.at + u.D.outs.length)] : u.D.kind === 'const' ? [u.D.v] : u.p.t === 'IN' || u.p.t === 'CLK' ? [u.p.v || 0] : u.D.seq ? u.D.ev(u.D.ins.map(() => X), { ...u.st }, u.p) : u.D.outs.map(() => X);
      u.pipe = keep ? old.pipe : [...Array(Math.max(0, u.D.d - 1))].map(() => u.first);
    }
    this.val = new Uint8Array(n).fill(X);
    for (const u of this.u) { u.first.forEach((v, k) => { this.val[u.at + k] = v; }); u.src = u.D.ins.map(q => c.wires.filter(w => w.to === u.id + '.' + q).map(w => this.ports[w.from]).filter(q => q !== undefined)); }
  }
  read(src, val = this.val) { // 一個輸入接多條線時（tri-state），忽略 Z；兩個輸出打架就是 X
    if (!src.length) return X; if (src.length === 1) return val[src[0]];
    const on = src.map(s => val[s]).filter(v => v !== Z); return !on.length ? Z : on.every(v => v === on[0]) ? on[0] : X;
  }
  set(id, v) { const u = this.ix[id]; if (u) { u.p.v = v; this.val = Uint8Array.from(this.val); this.val[u.at] = v; } }
  get(id) { const u = this.ix[id]; return u.D.outs.length ? this.val[u.at] : this.read(u.src[0]); }
  step() {
    const next = Uint8Array.from(this.val); let busy = false;
    for (const u of this.u) { if (!u.D.ev) continue;
      const i = u.src.map(s => { const v = this.read(s); return v === Z ? X : v; });
      u.pipe.push([...u.D.ev(i, u.st, u.p)]); const o = u.pipe.shift();
      o.forEach((v, k) => { if (next[u.at + k] !== v) { next[u.at + k] = v; busy = true; } if (u.pipe.some(q => q[k] !== v)) busy = true; });
    }
    this.val = next; return busy;
  }
  // 回傳走了幾級才穩定；-1 表示停不下來。frames 給畫面慢速播放用
  settle(frames, max = 240) { for (let n = 0; n < max; n++) { if (!this.step()) return n; if (frames) frames.push(this.val); } return -1; }
}

// ── 計價：同種零件共用 IC ──
function ics(parts) {
  const cnt = {}; for (const p of parts) if (PARTS[p.t].per) cnt[p.t] = (cnt[p.t] || 0) + 1;
  const list = []; let total = 0;
  for (const t of Object.keys(PARTS)) if (cnt[t]) { const per = PARTS[t].per, k = Math.ceil(cnt[t] / per); total += k; for (let i = 0; i < k; i++) list.push({ t, per, used: Math.min(per, cnt[t] - i * per), from: i * per }); }
  return { list, total, gates: Object.values(cnt).reduce((a, b) => a + b, 0), cnt };
}
// ── 延遲：最長路徑，遇到記憶元件就斷開。閘自己繞成回授時回傳 null ──
function delayOf(c) {
  const by = Object.fromEntries(c.parts.map(p => [p.id, p])), src = {}; c.wires.forEach(w => (src[w.to] = src[w.to] || []).push(splitPin(w.from)[0]));
  const memo = {}, on = new Set(); let loop = false;
  const arr = id => { // 輸出端的抵達時間
    const p = by[id], D = PARTS[p.t]; if (D.seq) return D.d; if (memo[id] !== undefined) return memo[id]; if (on.has(id)) { loop = true; return 0; }
    on.add(id); const v = inn(id) + D.d; on.delete(id); return (memo[id] = v); };
  const inn = id => Math.max(0, ...PARTS[by[id].t].ins.flatMap(q => (src[id + '.' + q] || []).map(arr)));
  const v = Math.max(0, ...c.parts.filter(p => p.t === 'OUT' || PARTS[p.t].seq).map(p => inn(p.id)));
  return loop ? null : v;
}

// ── 測試：把一關的檢查項目逐項跑過 ──
// 一項是 { set, clk, pulse, exp, note }；clk 表示設定好輸入後給一個時脈，pulse 是別的接腳的脈衝
// skip：只是重播到這一步，不檢查輸出有沒有提早變
function runCheck(sim, step, frames, skip) {
  // frames 給波形用。每一段補到一樣長，時脈看起來才規則；had 是這一段先前已經畫掉的長度
  let t = 0; const go = (had, last) => { const n = sim.settle(frames); if (n < 0) t = -1; else if (t >= 0) t = Math.max(t, n); if (!frames) return; const k = had + Math.max(0, n) + 1; sim.half = Math.min(40, Math.max(sim.half || 5, k)); for (let i = k - 1; i < (last ? k : sim.half); i++) frames.push(sim.val); sim.low = last ? k : 0; };
  for (const k in step.set || {}) sim.set(k, step.set[k]); go(sim.low || 0);
  const read = () => Object.fromEntries(Object.keys(step.exp).map(k => [k, sim.ix[k] ? sim.get(k) : X]));
  const was = sim.last; sim.last = step.exp; let got;
  // 有時脈的電路，換了輸入但 CLK 還沒上升時，輸出要停在上一拍的值 was
  if (step.clk && was && !skip && !same(got = read(), was)) return { got, ok: false, t, was };
  const P = step.clk ? ['CLK', 1, 0] : step.pulse;
  if (P) { sim.set(P[0], P[1]); go(0); got = read(); const ok1 = same(got, step.exp); sim.set(P[0], P[2]); go(0, 1); if (ok1) got = read(); } else got = read();
  return { got, ok: t >= 0 && same(got, step.exp), t };
}
const same = (g, e) => Object.keys(e).every(k => e[k] === null || g[k] === e[k]);
const fresh = c => ({ parts: c.parts.map(p => ({ ...p, v: p.t === 'CLK' || p.t === 'IN' ? 0 : p.v })), wires: c.wires });
function testAll(c, checks) {
  const sim = new Sim(fresh(c)); let worst = 0, bad = -1; const res = [];
  for (let i = 0; i < checks.length; i++) { const r = runCheck(sim, checks[i]); res.push(r); worst = Math.max(worst, r.t); if (!r.ok) { bad = i; break; } }
  return { ok: bad < 0, bad, res, settle: worst };
}

// ── 接線描述轉成電路 ──
// 'n NAND A B; m MUX2 n 1 S; F = m'。接腳依 PARTS 的順序；記憶元件可以先引用後面的零件
function parseNet(src, L = {}) {
  if (!L.outs) { const seg = src.split(/[;\n]/).map(q => q.replace(/[@#]\S+/g, '').trim()).filter(Boolean), def = seg.filter(q => !q.includes('=')).map(q => q.split(/\s+/)[0]), use = seg.flatMap(q => (q.includes('=') ? [q.split('=')[1].trim()] : q.split(/\s+/).slice(2))).map(q => q.split('.')[0]);
    const free = [...new Set(use)].filter(q => !def.includes(q) && !/^[01-]$/.test(q)), hint = L.ins || []; L = { ins: [...hint.filter(q => free.includes(q)), ...free.filter(q => !hint.includes(q))], outs: seg.filter(q => q.includes('=')).map(q => q.split('=')[0].trim()) }; }
  const ins = L.ins || [], outs = L.outs || [], parts = [], wires = [], pend = []; let k = 0;
  ins.forEach(n => parts.push({ id: n, t: n === 'CLK' ? 'CLK' : 'IN', v: 0 }));
  const ref = s => { if (s === '1' || s === '0') { const id = 'k' + k++; parts.push({ id, t: s === '1' ? 'HI' : 'LO' }); return id + '.y'; } return s; };
  for (const line of src.split(/[;\n]/).map(s => s.trim()).filter(Boolean)) {
    const m = line.match(/^(\S+)\s*=\s*(\S+)$/); if (m) { pend.push([ref(m[2]), m[1] + '.a']); continue; }
    const pos = line.match(/@(\d+),(\d+)/), prog = line.match(/#([01]+)/), w = line.replace(/[@#]\S+/g, '').trim().split(/\s+/);
    const p = { id: w[0], t: w[1] }; if (pos) p.at = [+pos[1], +pos[2]]; if (PARTS[w[1]].prog) p.prog = prog ? [...prog[1]].map(Number) : PARTS[w[1]].prog(); parts.push(p);
    w.slice(2).forEach((s, i) => { if (s !== '-') pend.push([ref(s), w[0] + '.' + PARTS[w[1]].ins[i]]); });
  }
  outs.forEach(n => parts.push({ id: n, t: 'OUT' }));
  const by = Object.fromEntries(parts.map(p => [p.id, p]));
  for (const [a, to] of pend) { const from = a.includes('.') ? a : a + '.' + PARTS[by[a].t].outs[0]; wires.push({ from, to }); }
  return { parts, wires };
}
// ── 自動排版：依深度分欄，每欄對齊來源的高度 ──
function autoLayout(c, o = {}) {
  const by = Object.fromEntries(c.parts.map(p => [p.id, p])), order = c.parts.map(p => p.id), src = {};
  c.wires.forEach(w => { const a = splitPin(w.from), b = splitPin(w.to); (src[b[0]] = src[b[0]] || []).push([a[0], a[1], b[1]]); });
  const col = {}; const deep = (id, seen) => { if (col[id] !== undefined) return col[id]; const p = by[id]; if (p.t === 'IN' || p.t === 'CLK') return (col[id] = 0); if (seen.has(id)) return 0; seen.add(id);
    const s = (src[id] || []).filter(q => order.indexOf(q[0]) < order.indexOf(id) || PARTS[by[q[0]].t].kind === 'const'); const v = Math.max(0, ...s.map(q => (PARTS[by[q[0]].t].kind === 'const' ? 0 : deep(q[0], seen)))) + 1; return (col[id] = v); };
  c.parts.forEach(p => { if (PARTS[p.t].kind !== 'const' && p.t !== 'OUT') deep(p.id, new Set()); });
  const last = Math.max(0, ...Object.values(col)) + 1; c.parts.forEach(p => { if (p.t === 'OUT') col[p.id] = last; });
  c.parts.forEach(p => { if (PARTS[p.t].kind === 'const') { const w = c.wires.find(q => q.from.startsWith(p.id + '.')); col[p.id] = w ? col[splitPin(w.to)[0]] - .5 : 0; } });
  const cols = [...new Set(Object.values(col))].sort((a, b) => a - b), gap = o.gap ?? 6; let x = o.x ?? 2;
  const nIn = c.parts.filter(p => col[p.id] === 0).length, step = o.step ?? 6;
  const tall = Math.max((nIn - 1) * step + 4, ...cols.map(k => c.parts.filter(p => col[p.id] === k).reduce((s, p) => s + geo(p.t).h + 2, -2)));
  for (const k of cols) {
    const ps = c.parts.filter(p => col[p.id] === k), W = Math.max(...ps.map(p => geo(p.t).w));
    ps.forEach((p, i) => { const g = geo(p.t);
      if (k === 0) { p.wy = (tall - ((nIn - 1) * step + 4)) / 2 + i * step; return; }
      if (PARTS[p.t].kind === 'const') { const w = c.wires.find(q => q.from.startsWith(p.id + '.')); const b = splitPin(w.to); p.wy = (by[b[0]].wy ?? 0) + geo(by[b[0]].t).pin[b[1]].y - 1; return; }
      const s = (src[p.id] || []).filter(q => by[q[0]].wy !== undefined && col[q[0]] < k); p.wy = s.length ? s.reduce((a, q) => a + by[q[0]].wy + geo(by[q[0]].t).pin[q[1]].y - g.pin[q[2]].y, 0) / s.length : tall / 2 - g.h / 2; });
    ps.sort((a, b) => a.wy - b.wy); let y = -99; ps.forEach(p => { p.wy = Math.max(p.wy, y); y = p.wy + geo(p.t).h + 2; });
    const over = Math.max(0, Math.min(y - 2 - tall, ps.length ? ps[0].wy : 0)); let up = over; for (const p of ps) { p.wy -= up; }
    ps.forEach(p => { p.x = Math.round(x); p.y = Math.max(0, Math.round(p.wy)) + (o.y ?? 2); }); x += W + gap - (k % 1 ? 4 : 0);
  }
  c.parts.forEach(p => { if (p.at) { [p.x, p.y] = p.at; delete p.at; } });
  // 輸入輸出照指定的零件重新對齊，常數放在它接的腳前面
  snapIO(c, by, o.out ?? 7);
  c.parts.forEach(p => { if (PARTS[p.t].kind === 'const') { const w = c.wires.find(q => q.from.startsWith(p.id + '.')); if (w) { const b = splitPin(w.to), T = by[b[0]]; p.x = T.x - 5; p.y = T.y + geo(T.t).pin[b[1]].y - 1; } } });
  c.parts.forEach(p => { delete p.wy; }); return c;
}

// 輸出欄放在最右邊，並對齊來源；直接接輸入或常數的輸出，跟在前一個輸出後面
function snapIO(c, by, gap) {
  const mid = c.parts.filter(p => PARTS[p.t].kind !== 'io' && PARTS[p.t].kind !== 'const'), outs = c.parts.filter(p => p.t === 'OUT'); if (!mid.length || !outs.length) return;
  const right = Math.max(...mid.map(p => p.x + geo(p.t).w)) + gap; let y = -99, last = null;
  const want = outs.map((p, i) => {
    const w = c.wires.find(q => q.to === p.id + '.a'); if (!w) return [p, p.y];
    const [a, b] = splitPin(w.from), q = geo(by[a].t).pin[b], direct = ['io', 'const'].includes(PARTS[by[a].t].kind);
    return [p, (last = direct && last !== null ? last + .1 : by[a].y + q.y - 2 + (q.dy ? 2 + i * 6 : 0))];
  });
  want.sort((a, b) => a[1] - b[1]).forEach(([p, v]) => { p.x = right; p.y = Math.max(0, Math.round(v), y); y = p.y + 6; });
}
// 概念圖的排版比較緊湊；只接到一支腳的輸入，直接放在那支腳旁邊
function figLayout(c, tight) {
  autoLayout(c, { gap: tight ? 2 : 5, step: tight ? 4 : 6, out: tight ? 2 : 4 });
  const by = Object.fromEntries(c.parts.map(p => [p.id, p])), mid = c.parts.filter(p => !['io', 'const'].includes(PARTS[p.t].kind)), left = Math.min(...mid.map(p => p.x)), ins = c.parts.filter(p => p.t === 'IN' || p.t === 'CLK');
  const one = ins.every(p => c.wires.filter(q => q.from === p.id + '.y').length === 1); for (const p of ins) p.x = left - (tight ? 9 : one ? 11 : 13);
  for (const p of ins) {
    const w = c.wires.filter(q => q.from === p.id + '.y'); if (w.length !== 1) continue;
    const [a, b] = splitPin(w[0].to), T = by[a]; if (PARTS[T.t].kind === 'io') continue;
    const y = T.y + geo(T.t).pin[b].y, wall = mid.some(q => q !== T && q.x < T.x && q.y <= y && q.y + geo(q.t).h >= y);
    if (!wall) p.y = y - 2;
  }
  // 還是疊在一起的標籤往下推開
  ins.sort((a, b) => a.y - b.y).forEach((p, i) => { if (i) p.y = Math.max(p.y, ins[i - 1].y + 2); });
  return c;
}

// ── 走線：A*，避開零件，盡量不和別條線重疊 ──
// 走線用的大陣列留著重複用。拖零件時一秒要重算上百次，每次都重新配置記憶體比找路本身還花時間。
// run 只加不減，所以 mark、done 裡的舊資料自然失效，不必清空
let mem = { n: 0 }, run = 0;
function scratch(n) {
  if (n <= mem.n) return mem; const A = k => new Int32Array(n * k);
  return (mem = { n, g: A(4), from: A(4), mark: A(4), done: A(4), hf: A(16), hs: A(16), costH: A(1), costV: A(1), corner: A(1) });
}
function route(c) {
  const box = c.parts.map(p => ({ p, g: geo(p.t) })); if (!box.length) return [];
  const M = 6, x0 = Math.min(...box.map(b => b.p.x)) - M, y0 = Math.min(...box.map(b => b.p.y)) - M, W = Math.max(...box.map(b => b.p.x + b.g.w)) + M - x0 + 1, H = Math.max(...box.map(b => b.p.y + b.g.h)) + M - y0 + 1, N = W * H;
  const block = new Uint8Array(N), hUse = new Int16Array(N), vUse = new Int16Array(N), bend = new Int16Array(N);
  for (const { p, g } of box) for (let y = 0; y <= g.h; y++) for (let x = 0; x <= g.w; x++) block[(p.y + y - y0) * W + p.x + x - x0] = 1;
  const by = Object.fromEntries(c.parts.map(p => [p.id, p]));
  const pinOf = s => { const [a, b] = splitPin(s), p = by[a]; if (!p) return null; const q = geo(p.t).pin[b]; if (!q) return null; return { x: p.x + q.x - x0, y: p.y + q.y - y0, dx: q.dx, dy: q.dy }; };
  // 接腳前一格留給自己的線
  const lane = new Int16Array(N); const nets = {}; c.wires.forEach((w, i) => (nets[w.from] = nets[w.from] || []).push(i));
  const names = Object.keys(nets); names.forEach((n, k) => { for (const i of nets[n]) { const q = pinOf(c.wires[i].to); if (q) lane[(q.y + q.dy) * W + q.x + q.dx] = k + 1; } const a = pinOf(n); if (a) lane[(a.y + a.dy) * W + a.x + a.dx] = k + 1; });
  const out = Array(c.wires.length).fill(null), DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  const { g, from, mark, done, hf, hs, costH, costV, corner } = scratch(N), STEP = [1, W, -1, -W];
  // 待走的格子，總是先拿最有希望的。拖零件時每一格畫面都要重算，所以用兩條平的整數陣列，不為每一筆開一個小陣列
  let size = 0;
  const push = (f, s) => { let n = size++; while (n) { const m = n - 1 >> 1; if (hf[m] <= f) break; hf[n] = hf[m]; hs[n] = hs[m]; n = m; } hf[n] = f; hs[n] = s; };
  const pop = () => { const r = hs[0], f = hf[--size], s = hs[size]; let n = 0; for (;;) { let m = 2 * n + 1; if (m >= size) break; if (m + 1 < size && hf[m + 1] < hf[m]) m++; if (f <= hf[m]) break; hf[n] = hf[m]; hs[n] = hs[m]; n = m; } hf[n] = f; hs[n] = s; return r; };
  const jobs = names.map((n, k) => ({ n, k: k + 1, a: pinOf(n), to: nets[n].map(i => ({ i, q: pinOf(c.wires[i].to) })) })).filter(j => j.a && j.to.every(t => t.q));
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y); jobs.forEach(j => j.to.sort((a, b) => dist(j.a, a.q) - dist(j.a, b.q))); jobs.sort((a, b) => dist(a.a, a.to[0].q) - dist(b.a, b.to[0].q));
  for (const j of jobs) {
    const tree = new Map(), start = (j.a.y + j.a.dy) * W + j.a.x + j.a.dx, d0 = DX.findIndex((v, i) => v === j.a.dx && DY[i] === j.a.dy);
    tree.set(start, d0);
    for (const { i, q } of j.to) {
      run++; const goal = (q.y + q.dy) * W + q.x + q.dx, gx = q.x + q.dx, gy = q.y + q.dy, dg = DX.findIndex((v, k) => v === -q.dx && DY[k] === -q.dy);
      size = 0;
      const h = s => Math.abs(s % W - gx) + Math.abs((s / W | 0) - gy);
      // 橫著或直著走進每一格要多少代價，以及在這一格轉彎多少代價。走一條線的途中不會變，先算成表
      for (let n = 0; n < N; n++) {
        const a = hUse[n], b = vUse[n], k = j.k, base = 1 + (block[n] && n !== goal ? 60 : 0) + (lane[n] && lane[n] !== k ? 14 : 0) + (bend[n] && bend[n] !== k ? 26 : 0), H1 = a && a !== k, V1 = b && b !== k;
        costH[n] = base + (H1 ? 26 : 0) + (V1 ? 3 : 0); costV[n] = base + (V1 ? 26 : 0) + (H1 ? 3 : 0); corner[n] = H1 || V1 ? 31 : 5;
      }
      for (const [s, d] of tree) for (let k = 0; k < 4; k++) { if (s === start && tree.size === 1 && k !== d) { const z = s * 4 + k; mark[z] = run; g[z] = 5; from[z] = -1; push(5 + h(s), z); continue; } const z = s * 4 + k; mark[z] = run; g[z] = s === start ? 0 : 2; from[z] = -1; push(g[z] + h(s), z); }
      let end = -1;
      while (size) { const z = pop(); if (done[z] === run) continue; done[z] = run; const s = z >> 2, d = z & 3; if (s === goal) { end = z; break; }
        const y = s / W | 0, x = s - y * W, back = d ^ 2, g0 = g[z];
        for (let k = 0; k < 4; k++) { if (k === back) continue; const nx = x + DX[k], ny = y + DY[k]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = s + STEP[k];
          const ng = g0 + (k & 1 ? costV[n] : costH[n]) + (k !== d ? corner[s] : 0) + (n === goal && k !== dg ? 5 : 0), m = n * 4 + k;
          if (mark[m] !== run || ng < g[m]) { mark[m] = run; g[m] = ng; from[m] = z; push(ng + Math.abs(nx - gx) + Math.abs(ny - gy), m); } } }
      if (end < 0) continue;
      const cells = []; for (let z = end; z >= 0; z = from[z]) cells.push(z >> 2); cells.reverse();
      const P = cells.map(s => [s % W, s / W | 0]), hub = tree.has(cells[0]) && cells[0] !== start; const full = hub ? [...P] : [[j.a.x, j.a.y], ...P]; full.push([q.x, q.y]);
      for (let m = 0; m < P.length; m++) { const s = cells[m], a = P[m - 1], b = P[m + 1]; const mv = [a, b].filter(Boolean); for (const e of mv) { if (e[1] === P[m][1]) hUse[s] = j.k; else vUse[s] = j.k; } if (a && b && a[0] !== b[0] && a[1] !== b[1]) bend[s] = j.k; if (!tree.has(s)) tree.set(s, 0); }
      const pts = full.filter((e, m) => m === 0 || m === full.length - 1 || !((full[m - 1][0] === e[0] && full[m + 1][0] === e[0]) || (full[m - 1][1] === e[1] && full[m + 1][1] === e[1])));
      out[i] = { pts: pts.map(e => [(e[0] + x0) * GRID, (e[1] + y0) * GRID]), hub: hub ? [(P[0][0] + x0) * GRID, (P[0][1] + y0) * GRID] : null };
    }
  }
  return out;
}
function pathOf(pts, R = 9) {
  let d = `M${pts[0]}`;
  for (let i = 1; i < pts.length - 1; i++) { const [a, b, e] = [pts[i - 1], pts[i], pts[i + 1]]; const u = (m, n) => { const L = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1, k = Math.min(R, L / 2) / L; return [m[0] + (n[0] - m[0]) * k, m[1] + (n[1] - m[1]) * k]; }; d += `L${u(b, a)}Q${b} ${u(b, e)}`; }
  return d + `L${pts.at(-1)}`;
}

// ── Verilog：每個零件一行 ──
function verilog(c, name) {
  const id = s => s.replace(/'/g, 'n').replace(/[^\w]/g, '_'), net = {}, lines = [], w = [], ins = c.parts.filter(p => p.t === 'IN' || p.t === 'CLK').map(p => id(p.label || p.id)), outs = c.parts.filter(p => p.t === 'OUT');
  const drv = {}; c.wires.forEach(q => (drv[q.to] = drv[q.to] || []).push(q.from)); const extra = [];
  c.parts.forEach(p => { if (p.t === 'IN' || p.t === 'CLK') net[p.id + '.y'] = id(p.label || p.id); if (PARTS[p.t].kind === 'const') net[p.id + '.y'] = "1'b" + PARTS[p.t].v; });
  outs.forEach(p => { const o = id(p.label || p.id), a = (drv[p.id + '.a'] || [])[0]; if (!a) return; if (net[a]) extra.push([o, a]); else net[a] = o; });
  let n = 0; c.parts.forEach(p => PARTS[p.t].kind !== 'io' && PARTS[p.t].outs.forEach(o => { const k = p.id + '.' + o; if (!net[k] && (PARTS[p.t].kind === 'gate' || c.wires.some(q => q.from === k))) { net[k] = 'n' + ++n; w.push(net[k]); } }));
  const inn = (p, q) => { const a = (drv[p.id + '.' + q] || [])[0]; return a ? net[a] : "1'bx"; }; let g = 0, u = 0;
  const M = { FA: 'full_adder', ADD4: 'adder4', DEC2: 'decoder_2to4', DEC3: 'decoder_3to8', MUX2: 'mux_2to1', MUX4: 'mux_4to1', MUX8: 'mux_8to1', LAT: 'd_latch', DFF: 'd_ff', TFF: 't_ff', JKFF: 'jk_ff', CNT4: 'counter4', CELL: 'ram_cell', ROM: 'rom_8x4', PLA: 'pla_3x4x2' };
  c.parts.forEach(p => { const D = PARTS[p.t]; if (D.kind === 'io' || D.kind === 'const' || D.kind === 'show') return;
    if (D.kind === 'gate') { const y = net[p.id + '.y'] || ''; lines.push([p.id, p.t === 'TRI' ? `bufif1 g${++g} (${y}, ${inn(p, 'A')}, ${inn(p, 'C')});` : `${p.t === 'OR4' ? 'or' : p.t.toLowerCase()} g${++g} (${[y, ...D.ins.map(q => inn(p, q))].join(', ')});`]); }
    else lines.push([p.id, `${M[p.t]} u${++u} (${[...D.outs.map(o => [o, net[p.id + '.' + o]]), ...D.ins.map(q => [q, inn(p, q)])].filter(e => e[1]).map(e => `.${id(e[0])}(${e[1]})`).join(', ')});`]); });
  extra.forEach(([o, a]) => lines.push([null, `assign ${o} = ${net[a]};`]));
  const io = [ins.length && `  input  ${ins.join(', ')}`, outs.length && `  output ${outs.map(p => id(p.label || p.id)).join(', ')}`].filter(Boolean);
  return [...(io.length ? [[null, `module ${name} (`], ...io.map((s, i) => [null, s + (i < io.length - 1 ? ',' : '')]), [null, ');']] : [[null, `module ${name};`]]), ...(w.length ? [[null, `  wire ${w.join(', ')};`]] : []), ...lines.map(([a, b]) => [a, '  ' + b]), [null, 'endmodule']];
}

// ── 卡諾圖用：最簡 SOP（Quine–McCluskey，變數 ≤ 4）──
function minSOP(n, on, dc) {
  const care = new Set([...on, ...dc]), cubes = []; // cube = { v, m }：m 是固定的位元
  for (let m = 0; m < 1 << n; m++) for (let v = 0; v < 1 << n; v++) if ((v & ~m) === 0) { let ok = true; for (let i = 0; i < 1 << n; i++) if ((i & m) === v && !care.has(i)) { ok = false; break; } if (ok) cubes.push({ v, m }); }
  const has = (a, i) => (i & a.m) === a.v, prime = cubes.filter(a => !cubes.some(b => b !== a && (b.m & a.m) === b.m && b.m !== a.m && (a.v & b.m) === b.v));
  const size = a => a.m.toString(2).split('1').length - 1; let best = null;
  const rec = (left, use) => { if (best && use.length > best.length) return; if (!left.length) { const s = use.reduce((q, a) => q + size(a), 0); if (!best || use.length < best.length || s < best.lit) { best = [...use]; best.lit = s; } return; } for (const a of prime) if (has(a, left[0])) rec(left.filter(i => !has(a, i)), [...use, a]); };
  rec([...on], []); return { cubes: best || [], prime };
}

// ── 存檔 ──
// 存檔可能是舊版留下的，也可能是手動貼上的。認不得的零件、接線和關卡略過，不讓一筆壞資料弄壞整個畫面
function tidy(c, L) {
  if (!c || !Array.isArray(c.parts) || !Array.isArray(c.wires)) return null;
  const by = new Map(), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), at = v => Number.isFinite(v) && Math.abs(v) < 2000;
  for (const p of c.parts) {
    if (!p || !own(PARTS, p.t) || typeof p.id !== 'string' || !/^\w{1,16}$/.test(p.id) || by.has(p.id) || !at(p.x) || !at(p.y)) continue;
    const q = { id: p.id, t: p.t, x: Math.round(p.x), y: Math.round(p.y) }, blank = PARTS[p.t].prog;
    if (own(p, 'v')) q.v = +(p.v === 1);
    if (typeof p.label === 'string') q.label = p.label.slice(0, 12);
    if (blank) q.prog = blank().map((_, i) => +(Array.isArray(p.prog) && p.prog[i] === 1));
    by.set(q.id, q);
  }
  if (L && !([...L.ins, ...L.outs].every(id => by.has(id) && by.get(id).t === (L.outs.includes(id) ? 'OUT' : id === 'CLK' ? 'CLK' : 'IN')))) return null;
  const ok = s => { if (typeof s !== 'string') return false; const [a, b] = splitPin(s), p = by.get(a); return !!p && own(geo(p.t).pin, b); };
  return { parts: [...by.values()], wires: c.wires.filter(w => w && ok(w.from) && ok(w.to)).map(w => ({ from: w.from, to: w.to })) };
}
function readSave(text) {
  const d = JSON.parse(text), n3 = x => Math.max(0, Math.min(3, x | 0)), lv = {};
  if (!d || typeof d !== 'object' || !d.lv || typeof d.lv !== 'object') throw new Error('bad save');
  for (const L of LV) {
    const r = d.lv[L.id]; if (!r || typeof r !== 'object') continue;
    const q = lv[L.id] = {}, c = tidy(r.c, L), pc = r.pass && tidy(r.pass.c, L), s = pc && score(L, pc);
    if (n3(r.stars)) q.stars = n3(r.stars);
    if (c) q.c = c;
    if (s && s.ok) q.pass = { c: pc, ic: s.ic, gates: s.gates, delay: s.delay };
    // 題目或星等規則改過：舊的過關電路（pass 裡還記著 stars）照現在的規則重算。過不了的留 1 顆星，後面的關卡才不會又鎖起來
    if (r.pass && q.stars) q.stars = !q.pass ? 1 : r.pass.stars === undefined ? q.stars : rate(L, q.pass);
    if (r.km && typeof r.km === 'object') q.km = Object.fromEntries(L.outs.filter(o => typeof r.km[o] === 'string').map(o => [o, r.km[o].slice(0, 200)]));
    if (Number.isInteger(r.quiz) && r.quiz in L.quiz.o) q.quiz = r.quiz;
  }
  return { v: 1, lv, free: tidy(d.free), ch: Number.isInteger(d.ch) && d.ch > 0 && d.ch <= CH.length ? d.ch : 0 };
}
