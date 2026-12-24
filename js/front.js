// 首頁和設定。
// 首頁是一塊板子：36 關各有一個零件，合起來是一台真的會算的小電腦。過了哪一關，那個零件就裝上去、通電。
// 這個檔比 app.js 早載入，所以載入當下不能用 $、app、save、nextUp 這些；寫在函式裡面用沒問題。

// ── 板子上的電腦 ──
// 一行一個零件：名稱、種類、位置（格）、每支輸入腳接到誰（- 是接地）、燒好的內容。名稱是關卡編號的，就是那一關裝上去的零件。
// 怎麼算：CLK 除頻之後推動計數器 5-6。計數器每拍換一個位址，MUX 3-9 挑出第 1 章的其中一個閘，ROM 6-3 讀出一個數；
// 那個閘是 1，就把這個數從總和減掉。總和存在 5-2 到 5-5，顯示在七段。最開頭的 NAND 是總開關：A、B 都是 1，除頻器就不動，整台停住。
const PCB = `
A IN 2,82
B IN 2,101
n NAND 18,73 A B
1-1 NOT 18,87 B
1-2 NOT 36,82 A
1-3 AND 36,92 A B
1-4 OR 18,97 A B
1-5 NOR 36,102 A B
1-6 XOR 18,107 A B
1-7 XNOR 36,112 A B
2-1 NAND 62,58 6-3.B3 3-9
2-2 NAND 78,53 6-3.B2 3-9
2-3 NAND 62,68 6-3.B1 3-9
2-4 NAND 78,63 6-3.B0 3-9
3-9 MUX8 98,88 n 1-1 1-2 1-3 1-4 1-5 1-6 1-7 5-6.Q2 5-6.Q1 5-6.Q0
3-2 FA 118,92 5-5 2-4 n
3-3 FA 118,80 5-4 2-3 3-2.Cout
3-4 FA 118,68 5-3 2-1 3-3.Cout
3-6 FA 118,56 5-2 2-2 3-4.Cout
3-5 DEC3 140,88 5-6.Q2 5-6.Q1 5-6.Q0
3-1 XOR 140,56 5-2 5-3
3-7 XOR 140,66 5-4 5-5
3-8 MUX2 158,72 5-1 3-6.Cout 6-4.F1
CLK CLK 2,16
4-3 DFF 16,6 n CLK
4-4 TFF 16,20 4-3 CLK
4-1 LAT 34,6 4-2.Q' 4-4.Q'
4-2 LAT 50,6 4-1 4-4
4-5 JKFF 34,22 4-3 4-2.Q' 4-3
4-6 DFF 50,22 4-6.Q' 4-5.Q'
5-6 CNT4 78,6 4-4 - - - - -
5-1 DFF 78,28 3-8 4-4
5-2 DFF 98,2 3-6.S 4-4
5-3 DFF 98,12 3-4.S 4-4
5-4 DFF 98,22 3-3.S 4-4
5-5 DFF 98,32 3-2.S 4-4
SUM HEX 118,14 5-2 5-3 5-4 5-5
6-3 ROM 144,4 5-6.Q2 5-6.Q1 5-6.Q0 #00010010001101000101011001111000
6-4 PLA 170,6 5-6.Q2 5-6.Q1 5-6.Q0 #1010101101010110000000000000000001
6-1 CELL 176,32 3-1 3-5.D7 6-4.F2
6-2 CELL 176,44 3-7 3-5.D7 6-4.F2`;
// 每條線的轉折點（格），順序和上面的輸入腳相同，* 是從同一個來源的別條線分出來的。
// 這是用 route() 算好的：在首頁當場算要 0.2 秒。改了上面的位置就要重算
const TRACK = `
10,84 16,84 16,76 18,76 / *17,91 17,78 18,78 / *16,103 16,91 18,91 / *15,86 36,86 / *35,86 35,95 36,95 / *34,106 34,97 36,97 / *15,84 15,100 18,100 /
10,103 17,103 17,102 18,102 / *15,105 36,105 / *16,106 35,106 35,107 36,107 / *15,100 15,110 18,110 / *16,103 16,112 18,112 / *33,105 33,115 36,115 /
*34,106 34,117 36,117 / 152,27 152,50 61,50 61,61 62,61 / *61,67 61,63 62,63 / 154,27 154,52 77,52 77,56 78,56 / *77,68 76,68 76,58 78,58 /
156,27 156,28 155,28 155,49 59,49 59,71 62,71 / *76,67 60,67 60,73 62,73 / 158,27 158,51 75,51 75,66 78,66 / 109,91 110,91 110,71 77,71 77,68 78,68 /
27,77 97,77 97,91 98,91 / 27,91 92,91 92,93 98,93 / 45,86 96,86 96,95 98,95 / 45,96 96,96 96,97 98,97 / 27,101 92,101 92,99 98,99 /
45,106 96,106 96,101 98,101 / 27,111 91,111 91,103 98,103 / 45,116 92,116 92,105 98,105 / *95,11 95,107 98,107 / *94,13 94,109 98,109 / *93,20 93,111 98,111 /
*137,71 137,91 117,91 117,95 118,95 / 87,67 111,67 111,97 118,97 / *97,87 116,87 116,99 118,99 / *115,25 115,83 118,83 / 71,72 112,72 112,85 118,85 /
129,97 131,97 131,90 117,90 117,87 118,87 / *116,18 116,71 118,71 / 71,62 113,62 113,73 118,73 / 129,85 131,85 131,78 117,78 117,75 118,75 / *117,16 114,16 114,59 118,59 /
87,57 113,57 113,61 118,61 / 129,73 130,73 130,79 114,79 114,63 118,63 / *96,107 96,114 138,114 138,91 140,91 / *95,109 95,115 137,115 137,93 140,93 /
*94,111 94,116 139,116 139,95 140,95 / *117,59 117,55 138,55 138,59 140,59 / *116,66 139,66 139,61 140,61 / *115,67 138,67 138,69 140,69 / *117,35 137,35 137,71 140,71 /
89,31 92,31 92,54 155,54 155,75 158,75 / 129,61 136,61 136,77 158,77 / 187,23 187,30 156,30 156,79 158,79 / 27,77 28,77 28,28 13,28 13,9 16,9 / 10,18 15,18 15,11 16,11 /
*31,19 15,19 15,23 16,23 / *14,18 14,25 16,25 / 61,11 62,11 62,5 33,5 33,9 34,9 / 27,25 32,25 32,11 34,11 / 45,9 50,9 / 27,23 33,23 33,14 49,14 49,11 50,11 /
27,9 31,9 31,24 33,24 33,25 34,25 / *33,8 30,8 30,27 34,27 / *31,24 31,29 34,29 / 61,27 62,27 62,21 49,21 49,25 50,25 / 45,27 50,27 / *76,33 76,9 78,9 /
169,75 170,75 170,40 75,40 75,31 78,31 / *48,14 48,33 78,33 / 129,59 130,59 130,1 97,1 97,5 98,5 / *96,17 96,7 98,7 / 129,71 131,71 131,36 111,36 111,21 97,21 97,15 98,15 /
*96,27 96,17 98,17 / 129,83 132,83 132,30 97,30 97,25 98,25 / *76,27 98,27 / 129,95 133,95 133,31 97,31 97,35 98,35 / *96,27 96,37 98,37 / 109,5 117,5 117,16 118,16 /
109,15 116,15 116,18 118,18 / 109,25 115,25 115,20 118,20 / 109,35 117,35 117,22 118,22 / 89,11 142,11 142,12 144,12 / 89,13 94,13 94,10 141,10 141,16 144,16 /
89,15 93,15 93,20 113,20 113,13 140,13 140,20 144,20 / *143,12 143,3 169,3 169,12 170,12 / *141,10 141,2 168,2 168,14 170,14 / *143,20 143,29 168,29 168,16 170,16 /
149,60 172,60 172,35 176,35 / *171,49 171,37 176,37 / 189,23 189,31 174,31 174,39 176,39 / 149,70 173,70 173,47 176,47 / 151,105 171,105 171,49 176,49 /
*174,39 174,51 176,51`;
// 六章各佔哪一塊：左上角、寬高，最後兩個數是章名印在哪裡（格）
const ZONE = [[-1, 69, 50, 52, -1, 65], [57, 48, 34, 29, 57, 44], [93, 53, 81, 65, 143, 110], [-1, -1, 66, 39, -1, -5], [73, -2, 56, 45, 73, -6], [139, -1, 56, 55, 139, -5]];
const EDGE = [-6, -7, 205, 133], SPARE = [25, 49, 20, 14]; // 整塊板子、中間空著的那一塊
const cells = z => z.map(v => v * GRID);

// 折線有沒有經過這一點；有的話回傳是第幾段
const passes = (pts, [x, y]) => pts.findIndex(([c, d], i) => i > 0 && Math.min(c, pts[i - 1][0]) <= x && x <= Math.max(c, pts[i - 1][0]) && Math.min(d, pts[i - 1][1]) <= y && y <= Math.max(d, pts[i - 1][1]));
const board = (() => {
  const parts = [], wires = [], by = {}, nets = {}, track = TRACK.trim().split(/\s*\/\s*/);
  for (const row of PCB.trim().split('\n')) {
    const [id, t, xy, ...src] = row.split(' '), [x, y] = xy.split(',').map(Number), p = { id, t, x, y }, g = geo(t);
    if (src.at(-1)?.[0] === '#') p.prog = [...src.pop().slice(1)].map(Number);
    p.box = cells([x, y, g.w, g.h]);
    parts.push(by[id] = p);
    src.forEach((from, i) => wires.push({ from, to: id + '.' + PARTS[t].ins[i] }));
  }
  for (const w of wires) {
    if (w.from === '-') continue;
    if (!w.from.includes('.')) w.from += '.' + PARTS[by[w.from].t].outs[0];
    const s = track.shift();
    w.hub = s[0] === '*';
    w.pts = s.replace('*', '').split(' ').map(q => q.split(',').map(v => v * GRID));
    (nets[w.from] = nets[w.from] || []).push(w);
  }
  // 分出來的線，從源頭開始的完整走法。同一組線只裝了一條時要用
  const whole = (w, net) => {
    if (!w.hub) return w.pts;
    const o = net.find(o => o !== w && passes(o.pts, w.pts[0]) > 0), a = whole(o, net);
    return [...a.slice(0, passes(a, w.pts[0])), ...w.pts];
  };
  for (const k in nets) for (const w of nets[k]) w.full = whole(w, nets[k]);
  return { parts, wires, nets, by };
})();

// 只接裝好的零件，另一頭還空著的線當成接地，所以裝到一半也照樣算得對
function powerUp(has) {
  const parts = board.parts.filter(p => has(p.id)).map(p => ({ ...p })), live = s => s !== '-' && has(splitPin(s)[0]);
  const wires = board.wires.filter(w => live(w.to)).map(w => ({ from: live(w.from) ? w.from : 'gnd.y', to: w.to }));
  const sim = new Sim({ parts: [...parts, { id: 'gnd', t: 'LO' }], wires });
  for (const u of sim.u) if (u.st.q === X) { // 剛通電，記憶元件先清成 0
    const v = u.D.outs.map((_, k) => k);
    u.st.q = 0; u.pipe = u.pipe.map(() => v); v.forEach((q, k) => { sim.val[u.at + k] = q; });
  }
  sim.settle(); return sim;
}

// ── 畫板子 ──
// 零件頂面和飛線在同一個平面上，板面在它下方 TALL。鏡頭的矩陣把平面上的點換成畫面上的點，
// 所以不管鏡頭在哪裡，都能重畫一張一樣清楚的圖；過場推進時就靠這個補上近看的細節
const TALL = 16, SLAB = 40;
function sight(q) {
  const M = lens(q), E = eye(q), plane = h => { const s = E[2] / (E[2] + h); return mul(M, [s, 0, E[0] * (1 - s), 0, s, E[1] * (1 - s), 0, 0, 1]); };
  return { M, E, plane, low: plane(TALL) };
}
const shape = pts => 'M' + pts.map(p => `${Math.round(p[0] * 10) / 10} ${Math.round(p[1] * 10) / 10}`).join('L') + 'Z';
const grow = ([x, y, w, h], m) => [x - m, y - m, w + 2 * m, h + 2 * m];
// 圓角方塊的一圈點
const ringOf = ([x, y, w, h], r) => [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]].flatMap(([a, b, d]) => [0, 30, 60, 90].map(q => { const t = (d + q) * Math.PI / 180; return [a + r * Math.cos(t), b + r * Math.sin(t)]; }));
// 包住一群點的外框：方塊的頂面和底面合起來，就是看得到的輪廓
function hull(pts) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), inner = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0;
  const half = q => { const o = []; for (const p of q) { while (o.length > 1 && inner(o.at(-2), o.at(-1), p)) o.pop(); o.push(p); } o.pop(); return o; };
  return [...half(s), ...half(s.reverse())];
}
// 折線的轉角磨圓
function bendy(pts, R = 9) {
  const o = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const b = pts[i], pull = q => { const L = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, k = Math.min(R, L / 2) / L; return [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k]; }, a = pull(pts[i - 1]), c = pull(pts[i + 1]);
    for (const t of [0, .33, .67, 1]) o.push([0, 1].map(k => a[k] * (1 - t) ** 2 + 2 * b[k] * t * (1 - t) + c[k] * t * t));
  }
  return [...o, pts.at(-1)];
}
// 一條線：往兩邊推開變成長條再換到畫面上，遠的那一頭自然比較細
function ribbon(M, pts, w) {
  const L = [], Q = [], dir = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  pts.forEach((p, i) => {
    const a = i ? dir(pts[i - 1], p) : dir(p, pts[1]), b = i < pts.length - 1 ? dir(p, pts[i + 1]) : a, m = [-(a[1] + b[1]), a[0] + b[0]], k = w / 2 / (Math.hypot(...m) || 1);
    L.push(at(M, p[0] + m[0] * k, p[1] + m[1] * k)); Q.push(at(M, p[0] - m[0] * k, p[1] - m[1] * k));
  });
  return shape([...L, ...Q.reverse()]);
}
// 把東西貼到平面的某一塊上要用的 matrix()。零件不大，用它正中央的斜率當作整塊的斜率就夠準。
// k 是貼上去的東西自己每單位用幾像素畫
function slant(M, [x, y, w, h], k = 1) {
  const c = at(M, x + w / 2, y + h / 2), a = at(M, x + w / 2 + 1, y + h / 2), b = at(M, x + w / 2, y + h / 2 + 1), m = [a[0] - c[0], a[1] - c[1], b[0] - c[0], b[1] - c[1]];
  return `matrix(${[...m.map(v => v / k), c[0] - m[0] * w / 2 - m[2] * h / 2, c[1] - m[1] * w / 2 - m[3] * h / 2].map(v => +v.toFixed(4)).join()})`;
}
const lay = (M, box) => `transform="${slant(M, box)}"`;
// 一個零件目前的樣子，和工作墊上同一套畫法
const reads = (sim, u) => n => { const k = u.D.outs.indexOf(n); return k < 0 ? sim.read(u.src[u.D.ins.indexOf(n)]) : sim.val[u.at + k]; };
const face = (sim, id) => { const u = sim.ix[id]; return drawPart(u.p, reads(sim, u)); };

// 從鏡位 q 看出去的板子，畫面大小 W × H。S 是板子的狀態：has 哪些零件裝好了，lit 每一章亮幾分，next 下一個要裝的，sim 目前的訊號。
// 回傳兩層：板面、板面上的東西
function drawBoard(q, S, W, H) {
  const { M, low, plane } = sight(q), top = p => at(M, ...p), flat = p => at(low, ...p), poly = (pts, color, more = '') => `<path d="${shape(pts)}" fill="${color}" ${more}/>`;
  // 畫面四個角落在板子的哪裡。再放寬一點，外面的就不用畫
  const back = inverse(low), far = [[0, 0], [W, 0], [0, H], [W, H]].map(p => at(back, ...p)), [x0, x1, y0, y1] = [0, 1].flatMap(k => { const v = far.map(p => p[k]), a = Math.min(...v), b = Math.max(...v), m = 60 + (b - a) * .08; return [a - m, b + m]; });
  const seen = ([x, y, w, h]) => x < x1 && x + w > x0 && y < y1 && y + h > y0, cut = ([x, y]) => [Math.max(x0, Math.min(x1, x)), Math.max(y0, Math.min(y1, y))];
  const span = pts => { const a = pts.map(p => p[0]), b = pts.map(p => p[1]), x = Math.min(...a), y = Math.min(...b); return grow([x, y, Math.max(...a) - x, Math.max(...b) - y], 8); };
  const mat = z => { const a = cut(z), b = cut([z[0] + z[2], z[1] + z[3]]); return [...a, b[0] - a[0], b[1] - a[1]]; }, path = pts => bendy(pts.map(cut));
  const has = p => S.has(splitPin(p)[0]), slab = mat(cells(EDGE));
  let base = '', up = '';

  // 板子本體、六塊區域、定位用的小十字
  base += poly(hull([...ringOf(slab, 40).map(flat), ...ringOf(slab, 40).map(p => at(plane(TALL + SLAB), ...p))]), '#0A2024') + poly(ringOf(slab, 40).map(flat), C.mat900, `stroke="${C.mat700}" stroke-width="1.5"`);
  ZONE.forEach((z, i) => { if (seen(cells(z))) base += poly(ringOf(mat(cells(z)), 22).map(flat), S.lit[i] ? C.mat800 : C.mat850, `opacity="${S.lit[i] ? .45 + .55 * S.lit[i] : .5}"`); });
  // 一盞燈照著下一個要裝的地方
  base += `<radialGradient id="lamp"><stop stop-color="${C.mat600}" stop-opacity=".55"/><stop offset=".5" stop-color="${C.mat600}" stop-opacity=".2"/><stop offset="1" stop-color="${C.mat600}" stop-opacity="0"/></radialGradient><g ${lay(low, [S.lamp[0] - 500, S.lamp[1] - 500, 1000, 1000])}><circle cx="500" cy="500" r="500" fill="url(#lamp)"/></g>`;
  let plus = '';
  for (let x = slab[0] + 60 - slab[0] % 48; x < slab[0] + slab[2] - 30; x += 48) for (let y = slab[1] + 60 - slab[1] % 48; y < slab[1] + slab[3] - 30; y += 48) plus += [[x - 3.5, y, x + 3.5, y], [x, y - 3.5, x, y + 3.5]].map(([a, b, c, d]) => shape([flat([a, b]), flat([c, d])])).join('');
  base += LN(plus, C.mat600, 1, 'opacity=".55"');

  // 印在板面上的章名
  CH.forEach((c, i) => { const [, , , , x, y] = cells(ZONE[i]), b = [x, y, 380, 40], ink = S.lit[i] ? C.mat400 : C.mat600; if (seen(b)) base += `<g ${lay(low, b)}>${T(2, 34, c.n, `class="m" font-size="36" font-weight="600" fill="${ink}"`)}${T(34, 33, c.name, `font-size="27" font-weight="700" fill="${ink}"`)}</g>`; });

  // 還沒裝的零件：板面上只有銅線、外框和接點
  const bare = board.wires.filter(w => w.pts && !has(w.from) && seen(span(w.pts)));
  if (bare.length) base += `<path d="${bare.map(w => ribbon(low, path(w.pts), 2.2)).join('')}" fill="${C.mat700}"/>`;
  for (const p of board.parts) if (!S.has(p.id) && seen(p.box)) {
    const [, , w, h] = p.box, D = PARTS[p.t], g = geo(p.t), ink = p.id === S.next ? C.white : C.mat600;
    base += `<g ${lay(low, p.box)}>${R(0, 0, w, h, `rx="${D.kind === 'chip' ? 5 : 9}" fill="${C.mat900}" stroke="${ink}" stroke-width="1.8"`)}${D.kind === 'gate' ? `<g transform="translate(27 ${g.pin.y.y * GRID - 20})">${sym(p.t, ink, 'none', 2)}</g>` : D.kind === 'show' ? '' : T(w / 2, h / 2 + 5, D.name, `class="m" font-size="13" font-weight="600" text-anchor="middle" fill="${ink}"`)}${Object.values(g.pin).map(n => `<circle cx="${n.x * GRID}" cy="${n.y * GRID}" r="5" fill="${C.mat900}" stroke="${ink}" stroke-width="1.8"/>`).join('')}</g>`;
  }

  // 通電的線。兩頭都裝好的是架高的飛線；另一頭還空著的，從接腳落到板面，沿著銅線走
  const wire = (P, pts, hub) => { const s = path(pts); return `<path class="hal" d="${ribbon(P, s, 11)}"/><path class="lo" d="${ribbon(P, s, 2.6)}"/><path class="hi" d="${ribbon(P, s, 4.4)}"/>${hub ? `<path class="dot" d="${shape(ringOf(grow([...pts[0], 0, 0], 5.5), 5.5).map(p => at(P, ...p)))}"/>` : ''}`; };
  const drop = ([x, y]) => `<path class="lead" d="${shape([top([x, y - 2]), top([x, y + 2]), flat([x, y + 2]), flat([x, y - 2])])}"/>`;
  let shade = '', high = '';
  for (const k in board.nets) {
    if (!has(k)) continue;
    const air = [], run = [], on = S.sim.val[S.sim.ports[k]] === 1 ? ' on' : '', part = [...board.nets[k]].sort((a, b) => a.hub - b.hub);
    for (const w of part) if (has(w.to)) air.push(!w.hub || air.some(o => passes(o.pts, w.pts[0]) > 0) ? w : { ...w, pts: w.full, hub: false });
    for (const w of part) if (!has(w.to)) run.push({ ...w, lead: !w.hub || air.some(o => passes(o.pts, w.pts[0]) > 0) });
    const a = air.filter(w => seen(span(w.pts))), b = run.filter(w => seen(span(w.pts)));
    if (b.length) up += `<g class="net run${on}" data-n="${esc(k)}">${b.map(w => wire(low, w.pts, w.hub) + (w.lead ? drop(w.pts[0]) : '')).join('')}</g>`;
    if (a.length) { shade += a.map(w => ribbon(low, path(w.pts.map(([x, y]) => [x + 7, y + 7])), 6)).join(''); high += `<g class="net${on}" data-n="${esc(k)}">${a.map(w => wire(M, w.pts, w.hub)).join('')}</g>`; }
  }

  // 影子、側面、飛線、頂面，由下往上疊
  const shown = board.parts.filter(p => S.has(p.id) && seen(p.box)).sort((a, b) => top(a.box)[1] - top(b.box)[1]);
  const under = ([x, y, w, h]) => [16, 10, 4].map(m => poly(ringOf(grow([x + 12, y + 12, w, h], m / 2), 14).map(flat), '#051416', 'opacity=".2"')).join('');
  const sides = ([x, y, w, h], chip) => { const r = chip ? 5 : 9, edge = ringOf([x, y, w, h], r); return poly(hull([...edge.map(top), ...edge.map(flat)]), chip ? '#0B0D0E' : C.shade) + poly([top([x, y + r]), top([x, y + h - r]), flat([x, y + h - r]), flat([x, y + r])], chip ? '#060708' : '#98ABA5'); };
  up += `<path d="${shade}" fill="#051416" opacity=".34"/>` + shown.map(p => under(p.box)).join('') + shown.map(p => sides(p.box, PARTS[p.t].kind === 'chip')).join('') + high;
  for (const p of shown) { const L = LV.find(q => q.id === p.id); up += `<g ${L ? `data-lv="${p.id}" ` : ''}${lay(M, p.box)}>${L ? `<title>${L.id} ${esc(L.name)}</title>` : ''}<g data-p="${p.id}">${face(S.sim, p.id)}</g></g>`; }
  if (S.block) up += under(S.block) + sides(S.block) + poly(ringOf(S.block, 9).map(top), C.tile); // 過場用：主按鈕那一塊已經插到底了
  return [base, up];
}

// ── 首頁 ──
// 讓這些點剛好落在畫面空著的地方。裝好的零件越多，要放進來的越散，鏡頭自然退得越遠。
// go 是主按鈕在板子上的正中央，wide 是它在畫面上多寬，也要放得進來；title 是標題佔的那一塊
function frame(pts, go, wide, title, W, H) {
  const tall = H > W, short = H < 520, [l, t, r, b] = tall ? [.04, .2, .96, .87] : short ? [.36, .06, .98, .8] : [.16, .2, .95, .9];
  const mean = k => pts.reduce((a, p) => a + p[k], 0) / pts.length, near = tall ? W / 270 : Math.min(W, H * 1.5) / 600;
  const q = { x: mean(0), y: mean(1), px: W * (l + r) / 2, py: H * (t + b) / 2, k: near / 4, tilt: tall ? 46 : 52, turn: tall ? -40 : -28, cx: W / 2, cy: H / 2, f: 1.15 * Math.max(W, H) };
  for (let i = 0; i < 16; i++) {
    const M = lens(q), g = at(M, ...go), s = [...pts.map(p => at(M, ...p)), [g[0] - wide * .7, g[1] - wide * .45], [g[0] + wide * .7, g[1] + wide * .4]];
    const [x0, x1, y0, y1] = [0, 1].flatMap(k => [Math.min(...s.map(p => p[k])), Math.max(...s.map(p => p[k]))]);
    q.px += W * (l + r) / 2 - (x0 + x1) / 2; q.py += H * (t + b) / 2 - (y0 + y1) / 2;
    q.k = Math.min(near, q.k * Math.min(1.5, W * (r - l) / (x1 - x0), H * (b - t) / (y1 - y0)));
  }
  // 手機很窄，一直往後退的話零件會小到看不見。整塊板子放不下時，就對準正要裝的那個位置，看它旁邊這一帶
  if (tall && q.k < .5) return { ...q, x: go[0], y: go[1], px: W * .52, py: H * .37, k: .62 };
  // 主按鈕碰到標題的話，整塊板子往下或往右讓開，挑移得比較少的那邊
  const [x, y] = at(lens(q), ...go), down = title.bottom + 14 - (y - wide * .42 - 32), right = title.right + 14 - (x - wide * .64);
  if (down > 0 && right > 0) { if (down < right) q.py += down; else q.px += right; }
  return q;
}
// 平面上某一點，1 單位在畫面上大約幾像素
const scaleAt = (M, x, y) => { const a = at(M, x, y), b = at(M, x + 1, y); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
// 把一個元素貼到平面的某一塊上。k 是元素自己用多大的解析度排版，和畫面上的大小相近，字才會清楚
function pin(e, M, [x, y, w, h], k) {
  e.style.width = w * k + 'px'; e.style.height = h * k + 'px'; e.style.transform = slant(M, [x, y, w, h], k);
}

// 目前的首頁，過場要用：鏡位、板子的狀態、主按鈕那一塊在板子上的位置。不在首頁時是 null
let stage = null;
// 首頁。回傳收拾用的函式：停掉計時器和全域事件
function showHome() {
  const nx = nextUp(), begun = Object.keys(save.lv).length > 0, label = nx ? `${begun ? '繼續' : '開始'} ${nx.id}` : '自由工作台';
  app.innerHTML = `<main class="home"><h1>學習數位邏輯</h1>
    <div class="scene"><svg class="base" aria-hidden="true"></svg><i class="air"></i><svg class="up" aria-hidden="true"></svg><i class="haze"></i>
      <i class="gosh"></i><button class="plug" id="go">${label}</button><svg class="lid" aria-hidden="true"></svg>
      ${['A', 'B'].map(k => `<button class="flip" data-snd="" data-k="${k}" aria-label="開關 ${k}" aria-pressed="false"></button>`).join('')}</div>
    <nav><button class="btn" data-go="#map">關卡</button><button class="btn" data-go="#free">自由工作台</button><button class="btn" data-go="#parts">零件圖鑑</button><button class="btn" id="set">設定</button></nav></main>`;
  $('#go').onclick = e => { if (nx) { save.ch = nx.ch; store(); } enter(nx ? lvHash(nx) : '#free', e.currentTarget); };
  $$('[data-go]').forEach(b => { b.onclick = () => enter(b.dataset.go, b); });
  $('#set').onclick = showSettings;
  // 裝好的零件也點得進去，就是當初裝上它的那一關
  $('.up').onclick = e => { const g = e.target.closest('[data-lv]'), L = g && LV.find(q => q.id === g.dataset.lv); if (L) { save.ch = L.ch; store(); enter(lvHash(L), g); } };
  // 游標移動時，越高的東西挪得越多，看得出誰浮在上面
  const afloat = $$('.up,.flip,.plug,.lid'); // 只設在會動的這幾個上面。設在外層的話，板子上幾千個圖形都要跟著重算
  $('.home').onpointermove = e => { if (e.pointerType === 'mouse') for (const [k, v] of [['--mx', 1 - 2 * e.clientX / innerWidth], ['--my', 1 - 2 * e.clientY / innerHeight]]) for (const q of afloat) q.style.setProperty(k, calm.matches ? 0 : v.toFixed(3)); };

  // 板子的狀態。時脈要等第 4 章的零件，七段要等第 5 章的
  const has = id => (/^\d/.test(id) ? stars(LV.find(L => L.id === id)) > 0 : id === 'CLK' ? inCh(4).some(stars) : id === 'SUM' ? inCh(5).some(stars) : true);
  const [bx, by, bw, bh] = nx ? board.by[nx.id].box : cells(SPARE), mid = [bx + bw / 2, by + bh / 2];
  const S = { has, next: nx?.id, lamp: mid, sim: powerUp(has), lit: CH.map(c => inCh(c.n).filter(stars).length / inCh(c.n).length) }, faces = {}, lines = {}, old = {};
  S.lit[0] = Math.max(.2, S.lit[0]);

  // 照畫面大小擺好鏡頭，畫出整塊板子
  const place = () => {
    const W = innerWidth, H = Math.max(320, innerHeight), wide = H > W ? Math.min(W * .39, 230) : H < 520 ? 130 : Math.max(170, W * .125);
    const pts = board.parts.filter(p => has(p.id)).flatMap(({ box: [x, y, w, h] }) => [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]);
    const q = frame(pts, mid, wide, $('.home>h1').getBoundingClientRect(), W, H), { M, E, low } = sight(q), [base, up] = drawBoard(q, S, W, H);
    for (const [c, html] of [['.base', base], ['.up', up]]) { const e = $('.scene ' + c); e.setAttribute('width', W); e.setAttribute('height', H); e.innerHTML = html; }
    for (const u of S.sim.u) { faces[u.id] = $(`[data-p="${u.id}"]`); u.D.outs.forEach(n => { lines[u.id + '.' + n] = $$(`[data-n="${u.id}.${n}"]`); }); }
    // 主按鈕是一塊真的躺在板子上的零件，浮在下一個空位的正上方
    const k = scaleAt(M, ...mid), w = Math.max(136, wide / k), h = w * .62, box = [mid[0] - w / 2, mid[1] - h / 2, w, h];
    const s = E[2] / (E[2] + TALL), fall = p => [E[0] + (p[0] - E[0]) * s, E[1] + (p[1] - E[1]) * s], own = p => [(p[0] - box[0]) * k, (p[1] - box[1]) * k], ring = ringOf(box, 9), side = [[box[0], box[1] + 9], [box[0], box[1] + h - 9]];
    pin($('#go'), M, box, k); pin($('.gosh'), low, [box[0] + 14, box[1] + 10, w, h], k);
    // 傾斜寫在圖裡面，不寫在會動的那一層：字和邊直接照斜的樣子畫，不會有鋸齒
    const lid = $('.lid'); lid.setAttribute('width', W); lid.setAttribute('height', H);
    lid.innerHTML = `<g transform="${slant(M, box, k)}"><path d="${shape(hull([...ring, ...ring.map(fall)].map(own)))}" fill="${C.shade}"/><path d="${shape([...side, ...side.map(fall).reverse()].map(own))}" fill="#98ABA5"/><path d="${shape(ring.map(own))}" fill="${C.tile}"/>${T(w * k / 2, h * k / 2 + w * k * (nx ? .08 : .062), label, `font-size="${w * k * (nx ? .225 : .175)}" font-weight="700" text-anchor="middle" fill="${C.ink}"`)}</g>`;
    // 開關 A、B 要是在畫面外，按 Tab 也不要停在那裡
    for (const b of $$('.flip')) { const z = board.by[b.dataset.k].box, [x, y] = at(M, z[0] + z[2] / 2, z[1] + z[3] / 2); pin(b, M, z, k); b.style.visibility = x > 0 && x < W && y > 0 && y < H - 70 ? '' : 'hidden'; }
    stage = { q, S, box, W, H };
  };

  // 把有變的訊號畫上去：零件頂面和線的顏色
  const paint = () => {
    for (const u of S.sim.u) {
      const key = [...u.D.ins, ...u.D.outs].map(reads(S.sim, u)).join(''); if (old[u.id] === key) continue;
      old[u.id] = key; if (faces[u.id]) faces[u.id].innerHTML = face(S.sim, u.id);
      u.D.outs.forEach((n, k) => lines[u.id + '.' + n].forEach(e => e.classList.toggle('on', S.sim.val[u.at + k] === 1)));
    }
  };
  // 訊號一拍走一級，看得到它一個零件一個零件傳過去；都穩定了就停下來等
  const timer = {}, later = (k, f, ms) => { clearTimeout(timer[k]); timer[k] = setTimeout(f, ms * pace()); };
  const wave = () => { timer.wave = 0; const busy = S.sim.step(); paint(); if (busy) later('wave', wave, 70); };
  const poke = (id, v) => { S.sim.set(id, v); paint(); if (calm.matches) { S.sim.settle(); paint(); } else if (!timer.wave) later('wave', wave, 70); };
  const flip = k => { const v = S.sim.get(k) ? 0 : 1; poke(k, v); $(`[data-k="${k}"]`)?.setAttribute('aria-pressed', !!v); return v; };
  $$('.flip').forEach(b => { b.onclick = () => { clearTimeout(timer.demo); timer.demo = -1; snd(flip(b.dataset.k) ? 'on' : 'off'); }; });
  // 有時脈就一直跑；還沒有的時候，自己輪流撥 A、B，讓人看到這顆閘在做什麼。玩家撥過就不再自己撥
  const clock = () => { poke('CLK', S.sim.get('CLK') ? 0 : 1); later('clock', clock, 1000); };
  const demo = () => { flip(S.sim.get('A') === S.sim.get('B') ? 'A' : 'B'); later('demo', demo, 2400); };
  const start = () => {
    clearTimeout(timer.clock); if (timer.demo !== -1) clearTimeout(timer.demo); if (calm.matches) return;
    if (has('CLK')) later('clock', clock, 900); else if (timer.demo !== -1) later('demo', demo, 2400);
  };
  place(); paint(); start(); addEventListener('resize', place); addEventListener('pref', start);
  return () => { Object.values(timer).forEach(clearTimeout); removeEventListener('resize', place); removeEventListener('pref', start); stage = null; };
}

// 設定裡示範訊號速度的一小段電路：三顆 NOT 接成一串，訊號一顆一顆傳過去。零件、模擬、每一拍多久都和工作墊上一樣
function relay(svg) {
  const ids = ['N1', 'N2', 'N3'], far = 144, W = 108, Y = 48; let tm = 0, rest = 0, shown = '';
  const sim = new Sim({ parts: [{ id: 'A', t: 'IN' }, ...ids.map(id => ({ id, t: 'NOT' }))], wires: ids.map((id, i) => ({ from: `${ids[i - 1] || 'A'}.y`, to: `${id}.a` })) });
  const draw = () => {
    const v = ['A', ...ids].map(id => sim.get(id)); if (shown === v.join('')) return; shown = v.join('');
    svg.innerHTML = v.map((on, i) => LN(`M${i * far - far + W} ${Y}H${i * far}`, on ? C.hi : '#7FA6A8', on ? 7 : 4)).join('') + ids.map((id, i) => `<g transform="translate(${i * far} 0)">${face(sim, id)}</g>`).join('');
  };
  // 傳到底以後停幾拍，再換下一個值
  const tick = () => { if (sim.step()) rest = 0; else if (++rest > 9) { sim.set('A', sim.get('A') ? 0 : 1); rest = 0; } draw(); tm = setTimeout(tick, LIVE * pace()); };
  const stop = () => clearTimeout(tm), start = () => { stop(); if (!calm.matches) { rest = 9; tick(); } };
  sim.settle(); draw(); start(); return { start, stop };
}
// 設定。首頁、地圖、關卡裡都會打開它，蓋在目前的畫面上。工作墊在底下繼續跑，不能動到它。
// 用 openModal 開、closeModal 關：Esc、Tab 不外流、焦點還回去，都由這兩個處理
function showSettings() {
  const fader = (k, n) => `<div class="ch"><span class="fader"><input type="range" id="v-${k}" aria-label="${n}" min="0" max="100" step="5"></span><output class="m"></output><span>${n}</span></div>`;
  openModal(`<div class="veil"><div class="deck paper" role="dialog" aria-modal="true" aria-label="設定"><header><h2>設定</h2><button class="btn" id="x">關閉</button></header>
    <div class="mixer">${fader('sfx', '音效')}<div class="vu" aria-hidden="true"><i></i></div>${fader('music', '音樂')}</div>
    <div class="keys"><button class="tg" id="mute" data-snd="">靜音<i></i></button><button class="tg" id="motion">動畫<i></i></button>
      <div class="pace" role="group" aria-label="訊號速度"><p>訊號速度</p><svg class="relay" viewBox="-30 -8 456 104" aria-hidden="true"></svg>${['慢', '一般', '快'].map((t, i) => `<button data-sp="${i}">${t}</button>`).join('')}</div>
      <button class="btn" id="io">匯出或匯入進度</button></div></div></div>`, shut);
  const deck = $('.deck'), from = $('#set')?.getBoundingClientRect(), press = (b, on) => b.setAttribute('aria-pressed', !!on);
  // 畫面照目前的設定值更新
  const draw = () => {
    for (const k of ['sfx', 'music']) { const r = $('#v-' + k, deck); r.value = pref[k]; r.style.setProperty('--v', pref[k] + '%'); r.closest('.ch').children[1].textContent = pref[k]; }
    press($('#mute', deck), pref.mute); press($('#motion', deck), !calm.matches); $$('[data-sp]', deck).forEach(b => press(b, +b.dataset.sp === pref.speed));
    deck.classList.toggle('quiet', !!pref.mute);
  };
  const demo = relay($('.relay')); draw(); $('#x').onclick = closeModal; $('#x').focus(); $('#io').onclick = ioDialog;
  // 推桿每過一格就「嗒」一聲，用的就是新的音量；音樂則是直接變大變小
  for (const k of ['sfx', 'music']) $('#v-' + k).oninput = e => { setPref(k, +e.target.value); draw(); if (k === 'sfx') snd('tap'); };
  $('#mute').onclick = () => { setPref('mute', pref.mute ? 0 : 1); draw(); snd('on'); };
  $('#motion').onclick = () => { setPref('motion', calm.matches ? 1 : 0); draw(); demo.start(); };
  $$('[data-sp]').forEach(b => { b.onclick = () => { setPref('speed', +b.dataset.sp); draw(); demo.start(); }; });

  // 中間那條燈是現在真的放出來的音量。升得快、降得慢，才看得清楚
  let raf = 0, level = 0, lit = -1; const bar = $('.vu i');
  const meter = () => { level = Math.max(Math.sqrt(vu()), level - .03); const n = Math.round(level * 14); if (n !== lit) { lit = n; bar.style.clipPath = `inset(${100 - n / 14 * 100}% 0 0 0)`; } raf = requestAnimationFrame(meter); };
  meter();

  // 面板本來平躺在板子上「設定」那個位置，升起來轉正；關掉時躺回去。首頁的鏡頭也跟著靠過去一點
  const box = deck.getBoundingClientRect(), lying = from && { transform: `translate(${from.x + from.width / 2 - box.x - box.width / 2}px,${from.y + from.height / 2 - box.y - box.height / 2}px) perspective(1400px) rotateX(52deg) rotateZ(-24deg) scale(${Math.max(.08, from.width / box.width)})`, opacity: 0 };
  const near = $('.home'); if (near) near.classList.add('aside');
  if (lying && !calm.matches) { deck.animate([lying, { opacity: 1, offset: .35 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); deck.parentNode.animate([{ backgroundColor: 'transparent' }, {}], 220); }
  // 關掉以後的收拾。視窗已經拿掉了，躺回去的動畫用原來那塊面板演，演完就丟
  function shut() {
    cancelAnimationFrame(raf); demo.stop(); if (near) near.classList.remove('aside');
    if (modal.innerHTML || !lying || calm.matches || moving) return; // 換成別的視窗，或正要換頁，就不演
    const ghost = make('ghost', `left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px`); deck.removeAttribute('role'); $$('[id]', deck).forEach(e => e.removeAttribute('id')); ghost.append(deck); document.body.append(ghost);
    deck.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .5 }, lying], { duration: 190, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' }).onfinish = () => ghost.remove();
  }
}
