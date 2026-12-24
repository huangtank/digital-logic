// 繪圖：把電路、IC、波形、卡諾圖畫成 SVG 字串。
const C = {
  mat900: '#0A2A2E', mat850: '#0D3237', mat800: '#113C41', mat700: '#1B4D53', mat600: '#2F6A70', mat400: '#8DB3B4', white: '#F3F8F5', tile: '#E9F0EC', shade: '#B9C9C4', ink: '#10211F', dim: '#4C625E',
  paper: '#F5F8F5', line: '#C7D3CD', deep: '#E4ECE7', epoxy: '#17191B', edge: '#2C3033', etch: '#C9CFD1', pin: '#AEB9BC', pinShade: '#7D888B', hi: '#FFD43B', lo: '#7FA6A8', z: '#C9AEFF', pass: '#6FE3A5', passInk: '#0E7A48', fail: '#FF7A66', failInk: '#B93422',
};
const GROUP = ['#2474C4', '#C63B82', '#6B8500', '#B25A00', '#6A4BC4', '#0E7A78'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fx = s => esc(s).replace(/⊕/g, '<span class="xor"><span class="sr">⊕</span></span>');
const R = (x, y, w, h, a = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>`;
const T = (x, y, s, a = '') => `<text x="${x}" y="${y}" ${a}>${esc(s)}</text>`;
const LN = (d, s, w, a = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" ${a}/>`;

// ── 閘的符號，外框 54×40 ──
const BODY = { AND: 'M0 0H26A20 20 0 0 1 26 40H0Z', OR: 'M0 0H14C30 0 42 9 48 20C42 31 30 40 14 40H0C7 28 7 12 0 0Z', NOT: 'M2 1L40 20L2 39Z' };
const SYMR = { AND: 46, OR: 48, XOR: 48, NAND: 56, NOR: 58, XNOR: 58, NOT: 50, BOR: 48, BAND: 46, OR4: 48, TRI: 40 }; // 符號右緣
const BASEOF = { NAND: 'AND', NOR: 'OR', XNOR: 'XOR', BOR: 'OR', BAND: 'AND', OR4: 'OR', TRI: 'NOT' };
function sym(t, ink, fill = 'none', sw = 2.4) {
  const b = BASEOF[t] || t, bub = ['NAND', 'NOR', 'XNOR', 'NOT'].includes(t), x = { AND: 46, OR: 48, XOR: 48, NOT: 40 }[b], A = `stroke="${ink}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"`;
  const inb = t === 'BOR' || t === 'BAND' ? [8, 32].map(y => `<circle cx="${t === 'BOR' ? -1 : -5}" cy="${y}" r="4.6" fill="${C.paper}" stroke="${C.failInk}" stroke-width="${sw}"/>`).join('') : '';
  return `<path d="${BODY[b === 'XOR' ? 'OR' : b]}" fill="${fill}" ${A}/>` + (b === 'XOR' ? `<path d="M-8 0C-1 12 -1 28 -8 40" fill="none" ${A}/>` : '') + (bub ? `<circle cx="${x + 5}" cy="20" r="4.6" fill="${fill}" ${A}/>` : '') + inb;
}
const SHORT = { FA: 'FA', ADD4: 'ADD', DEC2: 'DEC', DEC3: 'DEC', MUX2: 'MUX', MUX4: 'MUX', MUX8: 'MUX', LAT: 'LAT', DFF: 'D', TFF: 'T', JKFF: 'JK', CNT4: 'CNT', CELL: 'BIT', ROM: 'ROM', PLA: 'PLA' };
// 零件列表用的小圖
function icon(t) {
  const D = PARTS[t]; if (D.kind === 'gate') return `<svg viewBox="-10 -3 70 46" width="60" height="40" aria-hidden="true">${sym(t, C.white, 'none', 2.2)}</svg>`;
  if (D.kind === 'const') return `<svg viewBox="0 0 60 40" width="60" height="40" aria-hidden="true">${R(16, 6, 28, 28, `rx="6" fill="${C.tile}"`)}${T(30, 26, D.v, `class="m" font-size="17" font-weight="600" text-anchor="middle" fill="${C.ink}"`)}</svg>`;
  if (t === 'IN' || t === 'CLK' || t === 'OUT') return `<svg viewBox="0 0 60 40" width="60" height="40" aria-hidden="true">${R(4, 7, 52, 26, `rx="7" fill="${C.tile}"`)}${t === 'OUT' ? `<circle cx="30" cy="20" r="8" fill="${C.hi}" stroke="${C.ink}" stroke-width="1.6"/>` : t === 'CLK' ? LN('M14 27V14H23V27H32V14H41V27H47', C.ink, 2) : R(18, 13, 26, 14, `rx="7" fill="${C.ink}"`) + `<circle cx="37" cy="20" r="5" fill="${C.hi}"/>`}</svg>`;
  return `<svg viewBox="0 0 60 40" width="60" height="40" aria-hidden="true">${[14, 26, 38].map(x => R(x, 2, 7, 5, `fill="${C.pin}"`) + R(x, 33, 7, 5, `fill="${C.pin}"`)).join('')}${R(6, 6, 48, 28, `rx="3" fill="${C.epoxy}" stroke="${C.mat600}"`)}${T(30, 25, SHORT[t] || '8', `class="m" font-size="13" font-weight="600" text-anchor="middle" fill="${C.etch}"`)}</svg>`;
}

// ── 接腳：顏色之外一定寫出數字 ──
function port(x, y, v) {
  const [f, c, s, e] = v === 1 ? [C.hi, C.ink, '1', C.ink] : v === 0 ? [C.mat900, C.white, '0', C.lo] : v === Z ? [C.mat900, C.z, 'Z', C.z] : v === X ? [C.mat900, C.mat400, '?', C.mat400] : [C.mat900, C.mat400, '', C.lo];
  return `<circle cx="${x}" cy="${y}" r="8.5" fill="${f}" stroke="${e}" stroke-width="1.6"/>` + (s ? T(x, y + 4, s, `class="m" font-size="11.5" font-weight="600" text-anchor="middle" fill="${c}"`) : '');
}
const tile = (w, h, f = C.tile) => R(0, 5, w, h, `rx="9" fill="${C.shade}"`) + R(0, 0, w, h, `rx="9" fill="${f}"`);
const label = p => p.label || p.id;

// get(接腳) → 訊號值；null 表示沒接。o：{ paper, sel, err, edit }
function drawPart(p, get, o = {}) {
  const D = PARTS[p.t], g = geo(p.t), W = g.w * GRID, H = g.h * GRID, xy = n => [g.pin[n].x * GRID, g.pin[n].y * GRID]; let s = '';
  const ports = o.paper && D.kind !== 'chip' && D.kind !== 'array' ? '' : [...D.ins, ...D.outs].map(n => port(...xy(n), get(n))).join('');
  if (o.sel) s += R(-6, -6, W + 12, H + 17, `rx="14" fill="none" stroke="${C.white}" stroke-width="2.4"`); if (o.err) s += R(-6, -6, W + 12, H + 17, `rx="14" fill="none" stroke="${C.fail}" stroke-width="2.6" stroke-dasharray="7 5"`);
  const stub = (d, n) => LN(d, C.ink, !o.paper ? 2 : get(n) === 1 ? 3.6 : 1.5, o.paper && get(n) > 1 ? 'stroke-dasharray="3 5"' : '');
  if (D.kind === 'io') {
    const v = p.t === 'OUT' ? get('a') : get('y'), n = label(p);
    if (o.paper) return s + (p.t === 'OUT' ? stub('M0 24H8', 'a') + T(14, 30, `${n}=${v > 1 || v === null ? '?' : v}`, `class="m" font-size="18" font-weight="600" fill="${C.ink}"`) : R(4, 4, 92, 40, 'fill="transparent"') + T(84, 30, `${n}=${v}`, `class="m" font-size="18" font-weight="600" text-anchor="end" fill="${C.ink}"`) + stub('M88 24H96', 'y'));
    s += tile(W, H); const z = n.length > 3 ? 14 : n.length > 2 ? 16 : 20;
    if (p.t === 'OUT') s += (v === 1 ? `<circle cx="30" cy="24" r="17" fill="#FFE98F"/>` : '') + `<circle cx="30" cy="24" r="11.5" fill="${v === 1 ? C.hi : '#5C716D'}" stroke="${C.ink}" stroke-width="2"/>` + (v === 1 ? '<circle cx="26" cy="20" r="3.2" fill="#FFF6CF"/>' : '') + T(50, 31, n, `class="m" font-size="${z}" font-weight="600" fill="${C.ink}"`);
    else if (p.t === 'CLK') s += T(10, 20, n, `class="m" font-size="13" font-weight="600" fill="${C.ink}"`) + LN(v ? 'M12 38H26V27H46V38H60' : 'M12 27H26V38H46V27H60', C.ink, 2.4);
    else s += T(10, 31, n, `class="m" font-size="${z}" font-weight="600" fill="${C.ink}"`) + R(46, 14, 34, 20, `rx="10" fill="${v ? C.ink : '#A9BAB4'}"`) + `<circle cx="${v ? 70 : 56}" cy="24" r="7" fill="${v ? C.hi : C.tile}"/>`;
    return s + ports;
  }
  if (D.kind === 'const') return s + (o.paper ? T(24, 18, D.v, `class="m" font-size="17" font-weight="600" text-anchor="end" fill="${C.ink}"`) + stub('M28 12H36', 'y') : R(-4, 2, 32, H - 2, `rx="5" fill="${C.shade}"`) + R(-4, 0, 32, H - 2, `rx="5" fill="${C.tile}"`) + T(10, 17, D.v, `class="m" font-size="16" font-weight="600" text-anchor="middle" fill="${C.ink}"`) + ports);
  if (D.kind === 'gate') {
    const t = p.t, oy = H / 2 + 6 - 20 - (t === 'OR4' ? 0 : 0), cy = xy('y')[1], ink = C.ink, end = 27 + SYMR[t];
    if (!o.paper) s += tile(W, H) + T(10, 18, t, `class="m" font-size="12" font-weight="600" fill="${ink}"`);
    if (t === 'TRI') s += stub(`M0 36H18V${cy}H28`, 'A') + stub(`M0 60H18V76H46V${cy + 10}`, 'C');
    else if (t === 'OR4') s += D.ins.map(n => stub(`M0 ${xy(n)[1]}H${[60, 84].includes(xy(n)[1]) ? 31 : 27}`, n)).join('') + LN(`M27 32V${cy - 20}M27 ${cy + 20}V112`, ink, 2.4);
    else s += D.ins.map(n => { const y = xy(n)[1]; return stub(`M0 ${y}H${t === 'NOT' ? 29 : t === 'BOR' ? 22 : t === 'BAND' ? 18 : ['OR', 'NOR', 'XOR', 'XNOR'].includes(t) ? 31 : 27}`, n); }).join('');
    s += stub(`M${end} ${cy}H${W}`, 'y') + `<g transform="translate(27 ${cy - 20})">${sym(t, ink, o.paper ? C.paper : '#FFFFFF')}</g>`; return s + ports;
  }
  if (p.t === 'HEX') {
    const v = num(['D3', 'D2', 'D1', 'D0'].map(n => { const q = get(n); return q === null || q > 1 ? 2 : q; })), seg = v === null ? 0 : [0x77, 0x24, 0x5D, 0x6D, 0x2E, 0x6B, 0x7B, 0x25, 0x7F, 0x6F, 0x3F, 0x7A, 0x53, 0x7C, 0x5B, 0x1B][v];
    const SEG = ['M28 26H60', 'M24 30V58', 'M64 30V58', 'M28 62H60', 'M24 66V94', 'M64 66V94', 'M28 98H60'];
    return s + tile(W, H) + R(14, 14, 62, 96, `rx="6" fill="${C.epoxy}"`) + SEG.map((d, i) => LN(d, seg >> i & 1 ? C.hi : '#33383B', 7, 'stroke-linecap="round"')).join('') + ports;
  }
  if (p.t === 'ROM') {
    const a = num(D.ins.map(n => { const q = get(n); return q === null || q > 1 ? 2 : q; })); s += tile(W, H) + T(12, 20, D.name, `class="m" font-size="13" font-weight="600" fill="${C.ink}"`) + D.ins.map(n => T(16, xy(n)[1] + 5, n, `class="m" font-size="13" fill="${C.dim}"`)).join('') + [0, 1, 2, 3].map(k => LN(`M${96 + k * 24} 48V${H}`, C.ink, 1.2, 'opacity=".55"') + T(96 + k * 24, 42, 'B' + (3 - k), `class="m" font-size="12" text-anchor="middle" fill="${C.dim}"`)).join('');
    for (let r = 0; r < 8; r++) { const y = 60 + r * 24, on = a === r; s += (on ? R(44, y - 11, W - 54, 22, `rx="5" fill="${C.hi}"`) : '') + T(50, y + 5, bits(r, 3).join(''), `class="m" font-size="13" font-weight="${on ? 600 : 400}" fill="${C.ink}"`) + LN(`M84 ${y}H${W - 12}`, C.ink, on ? 2.4 : 1.2);
      for (let k = 0; k < 4; k++) s += cross(96 + k * 24, y, p.prog[r * 4 + k], r * 4 + k, o); }
    return s + ports;
  }
  if (p.t === 'PLA') {
    const v = D.ins.map(n => { const q = get(n); return q === null ? X : q; }), lit = v.flatMap(q => [q, not3(q)]); s += tile(W, H) + T(12, 20, 'PLA', `class="m" font-size="13" font-weight="600" fill="${C.ink}"`) + D.ins.map(n => T(14, xy(n)[1] + 5, n, `class="m" font-size="13" fill="${C.dim}"`)).join('');
    ["A", "A'", "B", "B'", "C", "C'"].forEach((q, k) => { s += T(48 + k * 24, 42, q, `class="m" font-size="12" text-anchor="middle" fill="${C.dim}"`) + LN(`M${48 + k * 24} 48V144`, C.ink, 1.2, 'opacity=".55"'); });
    [0, 1].forEach(k => { s += T(204 + k * 24, 42, 'F' + (k + 1), `class="m" font-size="12" text-anchor="middle" fill="${C.dim}"`) + LN(`M${204 + k * 24} 48V${H}`, C.ink, 1.2, 'opacity=".55"'); });
    for (let r = 0; r < 4; r++) { const y = 60 + r * 24, use = lit.filter((_, k) => p.prog[r * 8 + k]), on = use.length && and3(...use) === 1; s += (on ? R(36, y - 11, W - 48, 22, `rx="5" fill="${C.hi}"`) : '') + LN(`M36 ${y}H${W - 14}`, C.ink, on ? 2.4 : 1.2); for (let k = 0; k < 8; k++) s += cross(k < 6 ? 48 + k * 24 : 204 + (k - 6) * 24, y, p.prog[r * 8 + k], r * 8 + k, o); }
    s += T(186, 175, '輸出反相', `font-size="12" text-anchor="end" fill="${C.dim}"`); [0, 1].forEach(k => { const x = 204 + k * 24, on = p.prog[32 + k]; s += `<g ${o.edit ? `data-x="${32 + k}" class="xp"` : ''}>${R(x - 11, 159, 22, 22, `rx="5" fill="${on ? C.ink : C.white}" stroke="${C.ink}" stroke-width="1.6"`)}${on ? `<circle cx="${x}" cy="170" r="4.4" fill="none" stroke="${C.white}" stroke-width="2.2"/>` : ''}</g>`; });
    return s + ports;
  }
  // 較大的零件：黑色晶片
  s += R(0, 0, W, H, `rx="5" fill="${C.epoxy}"`) + R(0, 0, W, 5, `rx="2.5" fill="${C.edge}"`) + T(W / 2, 21, D.name, `class="m" font-size="13" font-weight="600" text-anchor="middle" fill="${C.etch}"`);
  s += D.ins.map(n => T(17, xy(n)[1] + 5, n, `class="m" font-size="14" fill="${C.etch}"`)).join('') + D.outs.map(n => T(W - 17, xy(n)[1] + 5, n, `class="m" font-size="14" text-anchor="end" fill="${C.etch}"`)).join('');
  return s + ports;
}
const cross = (x, y, on, i, o) => `<g ${o.edit ? `data-x="${i}" class="xp"` : ''}><rect x="${x - 11}" y="${y - 11}" width="22" height="22" rx="5" fill="transparent"/>${on ? LN(`M${x - 5.5} ${y - 5.5}l11 11M${x + 5.5} ${y - 5.5}l-11 11`, C.failInk, 3.2, 'stroke-linecap="round"') : `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.ink}" opacity=".5"/>`}</g>`;

// ── 接線 ──
function drawWire(d, v, o = {}) {
  if (o.paper) return LN(d, C.ink, v === 1 ? 3.6 : 1.5, v > 1 ? 'stroke-dasharray="3 5"' : '');
  const sel = o.sel ? LN(d, C.white, v === 1 ? 11 : 8, 'opacity=".55"') : '';
  if (v === 1) return sel + LN(d, C.hi, 11, 'opacity=".2"') + LN(d, C.hi, 4.2); if (v === Z) return sel + LN(d, C.z, 2.6, 'stroke-dasharray="3 7" stroke-linecap="round"');
  return sel + LN(d, C.lo, 2.4, v === X ? 'stroke-dasharray="4 5"' : '');
}
// 整張電路，由下往上分成四層：線、分岔的點、點線用的透明粗線、零件。每一項是 [代號, 內容, 位置]。
// val 是要顯示的那一格訊號，預設用模擬器目前的值。memo 給工作墊用：零件的值沒變，就沿用上次畫好的內容
function layersOf(c, sim, o = {}) {
  const val = o.val || sim.val, rt = o.routes || route(c), pv = {}, wires = [], dots = [], hits = [];
  for (const u of sim.u) { u.D.outs.forEach((n, k) => { pv[u.id + '.' + n] = val[u.at + k]; }); u.D.ins.forEach((n, k) => { pv[u.id + '.' + n] = u.src[k].length ? sim.read(u.src[k], val) : null; }); }
  const get = p => n => { const v = pv[p.id + '.' + n]; return v === undefined ? null : v; }, order = c.wires.map((_, i) => i).sort((a, b) => (pv[c.wires[a].from] === 1) - (pv[c.wires[b].from] === 1));
  for (const i of order) {
    const r = rt[i]; if (!r) continue; const path = pathOf(r.pts), v = pv[c.wires[i].from]; wires.push([i, drawWire(path, v, { paper: o.paper, sel: o.selWire === i })]);
    if (r.hub) dots.push([i, `<circle cx="${r.hub[0]}" cy="${r.hub[1]}" r="${o.paper ? (v === 1 ? 5 : 3.4) : 5.5}" fill="${o.paper ? C.ink : v === 1 ? C.hi : C.lo}"/>`]);
    if (o.edit) hits.push([i, `<path d="${path}" data-w="${i}" fill="none" stroke="transparent" stroke-width="16"/>`]);
  }
  const parts = c.parts.map(p => {
    const sel = o.sel && o.sel.has(p.id), err = o.err && o.err.has(p.id), D = PARTS[p.t], at = `translate(${p.x * GRID} ${p.y * GRID})`, key = o.memo && [p.t, p.label, p.v, sel, err, p.prog && p.prog.join(''), ...[...D.ins, ...D.outs].map(get(p))].join(), old = o.memo && o.memo.get(p.id);
    if (old && old.key === key) return [p.id, old.html, at];
    const html = drawPart(p, get(p), { paper: o.paper, sel, err, edit: o.edit }); if (o.memo) o.memo.set(p.id, { key, html }); return [p.id, html, at];
  });
  return { wires, dots, hits, parts };
}
// 畫成一整段 SVG，給不會變的圖用
function drawCircuit(c, sim, o = {}) {
  const { wires, dots, hits, parts } = layersOf(c, sim, o), cls = o.cls ? Object.fromEntries(c.parts.map(p => [p.id, o.cls(p)])) : null;
  return [wires, dots, hits].map(l => l.map(e => e[1]).join('')).join('') + parts.map(([id, html, at]) => `<g data-p="${esc(id)}" transform="${at}"${cls ? ` class="${cls[id]}"` : ''}>${html}</g>`).join('');
}
// 畫進工作墊：和上次比，只動有變的那幾項。拖零件時多半只要改位置，不必把整張圖拆掉重做
function paintCircuit(body, c, sim, o) {
  const now = layersOf(c, sim, o); if (!body.kept) { body.kept = {}; body.replaceChildren(); for (const k in now) { const g = document.createElementNS(NS, 'g'); body.append(g); body.kept[k] = { g, map: new Map() }; } }
  for (const k in now) {
    const { g, map } = body.kept[k], next = new Map(); let at = g.firstChild;
    for (const [id, html, pos] of now[k]) {
      const e = map.get(id) || { n: document.createElementNS(NS, 'g') }; map.delete(id); next.set(id, e);
      if (e.html !== html) { e.html = html; e.n.innerHTML = html; } if (pos && e.pos !== pos) { if (!e.pos) e.n.dataset.p = id; e.pos = pos; e.n.setAttribute('transform', pos); }
      if (e.n === at) at = at.nextSibling; else g.insertBefore(e.n, at);
    }
    for (const e of map.values()) e.n.remove(); body.kept[k].map = next;
  }
}
const NS = 'http://www.w3.org/2000/svg';
// 把折線的起點拉開 (dx, dy)，每一段還是橫平豎直
function pull(pts, dx, dy) {
  const [a, b] = pts, flat = a[1] === b[1], s = [a[0] + dx, a[1] + dy];
  if (pts.length > 2) return [s, flat ? [b[0], b[1] + dy] : [b[0] + dx, b[1]], ...pts.slice(2)];
  const m = flat ? (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2; return flat ? [s, [m, s[1]], [m, b[1]], b] : [s, [s[0], m], [b[0], m], b];
}
// 拖零件時每一格畫面都跑：零件緊跟著游標，接在上面的線跟著伸縮。這裡不重新找路，所以很快。
// at 是正在拖的零件和上次找路時的位置（像素），(dx, dy) 是現在離那裡多遠
function nudge(body, c, rt, at, dx, dy) {
  const { wires, dots, parts } = body.kept, on = s => at.has(splitPin(s)[0]);
  for (const [id, [x, y]] of at) { const e = parts.map.get(id); e.pos = `translate(${x + dx} ${y + dy})`; e.n.setAttribute('transform', e.pos); }
  // 從同一支輸出腳分出去的線，分岔點可能就在被拉開的那一段上，要一起移
  const lead = {}; c.wires.forEach((w, i) => { const r = rt[i]; if (r && !r.hub && on(w.from)) lead[w.from] = r.pts; });
  c.wires.forEach((w, i) => {
    const r = rt[i], e = wires.map.get(i), a = on(w.from), b = on(w.to); if (!e || !(a || b)) return; let p = r.pts, hub = r.hub;
    if (a && b) { p = p.map(([x, y]) => [x + dx, y + dy]); if (hub) hub = p[0]; }
    else {
      if (a && !hub) p = pull(p, dx, dy);
      else if (a && lead[w.from]) {
        const [[x0, y0], [x1, y1]] = lead[w.from], [x, y] = p[0];
        if (y0 === y1 && y === y0 && (x - x0) * (x - x1) <= 0) { p = pull(p, 0, dy); hub = p[0]; } else if (x0 === x1 && x === x0 && (y - y0) * (y - y1) <= 0) { p = pull(p, dx, 0); hub = p[0]; }
      }
      if (b) p = pull(p.slice().reverse(), dx, dy).reverse();
    }
    const d = pathOf(p); e.html = null; for (const q of e.n.children) q.setAttribute('d', d);
    const h = hub && dots.map.get(i); if (h) { h.html = null; h.n.firstChild.setAttribute('cx', hub[0]); h.n.firstChild.setAttribute('cy', hub[1]); }
  });
}
function bounds(c, m = 1) { const b = c.parts.map(p => [p.x, p.y, p.x + geo(p.t).w, p.y + geo(p.t).h]), x = Math.min(...b.map(q => q[0])) - m, y = Math.min(...b.map(q => q[1])) - m; return { x: x * GRID, y: y * GRID, w: (Math.max(...b.map(q => q[2])) + m - x) * GRID, h: (Math.max(...b.map(q => q[3])) + m - y) * GRID }; }

// 概念圖實際畫到的範圍，包含繞出去的線
function figBounds(c, rt) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const p of c.parts) {
    const g = geo(p.t), k = PARTS[p.t].kind, x = p.x * GRID, y = p.y * GRID, w = g.w * GRID, h = g.h * GRID, n = (label(p).length + 2) * 11;
    if (p.t === 'OUT') { add(x, y + 12); add(x + 14 + n, y + 36); } else if (k === 'io') { add(x + 84 - n, y + 12); add(x + w, y + 36); }
    else if (k === 'const') { add(x + 8, y); add(x + w, y + h); } else if (k === 'gate') { add(x, y + 24); add(x + w, y + h - 6); } else { add(x - 10, y); add(x + w + 10, y + h + 8); }
  }
  rt.forEach(r => r && r.pts.forEach(q => add(...q))); return { x: x0 - 8, y: y0 - 8, w: x1 - x0 + 16, h: y1 - y0 + 16 };
}

// ── IC：一顆黑色封裝，格子裡是用掉的零件 ──
function dip({ t, per, used }, o = {}) {
  const PW = o.w || 216, H = o.h || 80, n = Math.round((PW - 6) / 30), cell = (PW - 34) / per, D = PARTS[t];
  const pins = [...Array(n)].map((_, i) => { const x = 3 + (PW - 6) / n * (i + .5) - 6; return R(x, 0, 12, 11, `rx="1.5" fill="${C.pin}"`) + R(x, H + 8, 12, 12, `rx="1.5" fill="${C.pin}"`) + R(x, H + 16, 12, 4, `fill="${C.pinShade}"`); }).join('');
  const cells = [...Array(per)].map((_, i) => { const x = 20 + i * cell, w = cell - 7, h = H - 42; if (i >= used) return R(x + .75, 39.75, w - 1.5, h - 1.5, `rx="4" fill="none" stroke="#565C60" stroke-width="1.5" stroke-dasharray="4 4"`);
    const l = t === 'XOR' || t === 'XNOR' ? -8 : 0, r = SYMR[t], k = Math.min(.47, (w - 6) / (r - l + 4)); return `<g ${o.id ? `data-g="${esc(o.id)}-${i}"` : ''}>${R(x, 39, w, h, `class="slot" rx="4" fill="${C.tile}"`)}${D.kind === 'gate' ? `<g transform="translate(${x + w / 2 - (l + r) / 2 * k} ${39 + h / 2 - 20 * k}) scale(${k})">${sym(t, C.ink, 'none', 3.6)}</g>` : T(x + w / 2, 39 + h / 2 + 5, SHORT[t], `class="m" font-size="${w < 40 ? 12 : 14}" font-weight="600" text-anchor="middle" fill="${C.ink}"`)}</g>`; }).join('');
  return `<svg class="dip" width="${PW}" height="${H + 20}" viewBox="0 0 ${PW} ${H + 20}" role="img" aria-label="${D.name}，用了 ${used} 個，共 ${per} 個">${pins}${R(0, 9, PW, H, `rx="5" fill="${C.epoxy}"`) + R(0, 9, PW, 5, `rx="2.5" fill="${C.edge}"`) + `<path d="M0 ${H / 2}A9 9 0 0 1 0 ${H / 2 + 18}Z" fill="#050607"/>`}${T(20, 30, D.name, `class="m" font-size="13" font-weight="600" fill="${C.etch}"`)}${cells}</svg>`;
}
const starSVG = (on, s = 13, col = 'currentColor') => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? s * .44 : s; d += `${i ? 'L' : 'M'}${(s + 1 + q * Math.cos(a)).toFixed(1)} ${(s + 1 + q * Math.sin(a)).toFixed(1)}`; } return `<svg width="${2 * s + 2}" height="${2 * s + 2}" aria-hidden="true"><path d="${d}Z" fill="${on ? col : 'none'}" stroke="${col}" stroke-width="1.8"/></svg>`; };
const CHECK = `<svg width="16" height="14" viewBox="0 0 16 14" aria-label="對"><path d="M2 7l4 5l8 -10" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>`;
const CROSS = `<svg width="14" height="14" viewBox="0 0 14 14" aria-label="不對"><path d="M2 2l10 10M12 2l-10 10" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>`;

// ── 波形 ──
function drawWave(rows, w) {
  const len = Math.max(0, ...rows.map(r => r.d.length)), px = Math.max(4, Math.min(9, (w - 96) / (len || 1))), n = Math.max(10, Math.floor((w - 96) / px)), from = Math.max(0, len - n), rh = Math.max(24, Math.min(44, 190 / rows.length)); let s = '';
  for (let i = 0; i <= n; i++) if ((from + i) % 5 === 0) s += `<path d="M${84 + i * px} 0V${rows.length * rh}" stroke="${C.mat700}" stroke-width="1"/>`;
  rows.forEach((r, k) => { const hi = k * rh + 5, lo = k * rh + rh - 6, seg = r.d.slice(from); let d = '', prev; seg.forEach((v, i) => { const x = 84 + i * px, y = v === 1 ? hi : v === 0 ? lo : (hi + lo) / 2; d += i ? (v !== prev ? `V${y}` : '') : `M${x} ${y}`; d += `H${x + px}`; prev = v; });
    s += T(8, k * rh + rh / 2 + 5, r.n, `class="m" font-size="14" font-weight="600" fill="${C.white}"`) + `<g transform="translate(66 ${k * rh + rh / 2})">${port(0, 0, seg.length ? seg.at(-1) : null)}</g>` + LN(d || 'M84 0', r.out ? C.hi : C.white, 2.4); });
  return `<svg width="${w}" height="${rows.length * rh}" role="img" aria-label="波形">${s}</svg>`;
}
