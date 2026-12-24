// 過場：進關卡、退出來、換步驟、測試的掃光。
// 整個遊戲只有一支鏡頭：往裡走是推進，往外走是拉遠。按下去的那一塊會一直放大，裡面就是下一頁。
const root = document.documentElement;
// 進出場的聲音：起步時的風聲，和鏡頭同時最快；最後輕輕扣上。大小用 sndtest 量過
SFX.enter = (s = .54) => { hiss({ f: 240, to: 1900, q: .8, d: s * .9, g: .2, a: s * .35 }); tone(95, { to: 210, d: s * .8, g: .16, a: s * .3 }); hiss({ f: 1300, q: 1.2, d: .03, g: .16, at: s * .86 }); tone(230, { to: 150, d: .09, g: .16, at: s * .86 }); };
SFX.leave = (s = .4) => { hiss({ f: 1700, to: 260, q: .8, d: s * .9, g: .18, a: s * .12 }); tone(210, { to: 95, d: s * .8, g: .14, a: s * .1 }); };
let moving = 0, later = null; // 進關卡或退出來的過場進行中是 1，結束一定要回到 0：連點、返回鍵和測試程式都看它；later 是過場中按了別的步驟，等落地再做
// 換到網址 h 並畫好新畫面
const swap = h => new Promise(r => { if (location.hash === h) { render(); r(); } else { addEventListener('hashchange', r, { once: true }); location.hash = h; } });

// ── 鏡頭 ──
// 板子（或整頁地圖）是一個平面。鏡頭把平面上的 (x, y) 對到畫面上，用 3×3 矩陣表示，一列一列排成 9 個數
const at = (M, x, y) => { const w = M[6] * x + M[7] * y + M[8]; return [(M[0] * x + M[1] * y + M[2]) / w, (M[3] * x + M[4] * y + M[5]) / w]; };
const mul = (A, B) => [0, 3, 6].flatMap(r => [0, 1, 2].map(c => A[r] * B[c] + A[r + 1] * B[c + 3] + A[r + 2] * B[c + 6]));
function inverse([a, b, c, d, e, f, g, h, i]) {
  const A = e * i - f * h, B = f * g - d * i, D = d * h - e * g, q = a * A + b * B + c * D;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, D, b * g - a * h, a * e - b * d].map(v => v / q);
}
// 把寬高 [w, h] 的東西鋪滿平面上的 [x, y, W, H] 那一塊
const onto = ([w, h], [x, y, W, H]) => [W / w, 0, x, 0, H / h, y, 0, 0, 1];
const css3 = M => { const m = M.map(v => v / M[8]); return `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, 1].map(v => +v.toFixed(7)).join()})`; };
// 一個鏡位。看著平面上的點 (x, y)，它出現在畫面的 (px, py)，那裡 1 單位等於 k 像素；
// tilt 是往後仰幾度（0 是正上方），turn 是轉幾度，(cx, cy) 是鏡頭正中央，f 是焦距
function lens({ x, y, px, py, k, tilt = 0, turn = 0, cx, cy, f }) {
  const D = f / k, r = Math.PI / 180, st = Math.sin(tilt * r), ct = Math.cos(tilt * r), s = Math.sin(turn * r), c = Math.cos(turn * r);
  const w = [-st * s, -st * c, D + st * (s * x + c * y)], u = [f * c, -f * s, -f * (c * x - s * y) + (px - cx) * D], v = [f * ct * s, f * ct * c, -f * ct * (s * x + c * y) + (py - cy) * D];
  return [...w.map((q, i) => cx * q + u[i]), ...w.map((q, i) => cy * q + v[i]), ...w].map(q => q / D);
}
// 鏡頭本身在平面上方的哪裡：[x, y, 高度]。畫零件的側面要用
function eye({ x, y, px, py, k, tilt = 0, turn = 0, cx, cy, f }) {
  const D = f / k, r = Math.PI / 180, st = Math.sin(tilt * r), ct = Math.cos(tilt * r), s = Math.sin(turn * r), c = Math.cos(turn * r);
  const u = -(px - cx) * D / f, v0 = -(py - cy) * D / (f * ct), far = D - v0 * st, v = v0 + far * st;
  return [x + u * c + v * s, y - u * s + v * c, far * ct];
}

// ── 推進和拉遠 ──
// 過場時新舊兩頁同時都在，疊成幾層，都由同一支鏡頭帶著走：
//   world  外面那一頁（首頁或地圖）
//   near   同一個地方靠近重畫一次。圖層放大會糊，推近以後就換成它
//   pad    按下去的那一塊，顏色是裡面那一頁的底色
//   page   裡面那一頁。一開始縮得很小，躺在 pad 上；鏡頭推到底時剛好等於整個畫面
// 往外走是同一段路倒著放。每一層的動畫都交給顯示卡，所以準備下一頁時程式再忙，鏡頭也不會停。
const mix = (a, b, t) => a + (b - a) * t;
const IN = 540, OUT = 400; // 動多久（毫秒）
const speedUp = p => 1 - (1 - p ** 1.7) ** 2.8, letGo = p => 1 - (1 - p ** 1.5) ** 2.6; // 推進：起步、加速、慢慢停；拉遠：起步快一點
// 路程走到 e 的時候是第幾毫秒
const timeIn = e => { let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (speedUp(m) < e) a = m; else b = m; } return a * IN; }, timeOut = e => { let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (1 - letGo(m) > e) a = m; else b = m; } return a * OUT; };

// 放在 [x, y, w, h] 正中央、和畫面同比例的一塊，裡面那一頁就鋪在這裡
function cardIn([x, y, w, h], W, H) { const a = Math.min(w, h * W / H), b = a * H / W; return [x + (w - a) / 2, y + (h - b) / 2, a, b]; }
const make = (cls, css, html = '') => { const e = document.createElement('div'); e.className = cls; e.style.cssText = css; e.innerHTML = html; e.inert = true; e.ariaHidden = 'true'; return e; };
const NEAR = .45, WIDE = 1.6; // near 是在路程的哪裡重畫的、比畫面大幾倍（剛換上去時才蓋得滿）

// 靠近看時只看得到入口旁邊那一小塊。看不到的換成一樣大的空盒子，省下排版的時間
function thin(page, copy, [x, y, w, h]) {
  const q = '.chip,.chip b,.chip small,.chips>h2,.side>*,.home>h1,.home>nav>*,.scene>svg>*', to = $$(q, copy);
  $$(q, page).map(e => [e, e.getBoundingClientRect()]).forEach(([e, r], i) => {
    if (r.x < x + w && r.right > x && r.y < y + h && r.bottom > y) return;
    if (e.ownerSVGElement) to[i].remove(); else { to[i].replaceChildren(); to[i].style.cssText += `;width:${r.width}px;height:${r.height}px;visibility:hidden${e.localName === 'small' ? ';display:inline-block' : ''}`; }
  });
}
// 平的一頁（地圖、首頁的選單、回顧）：鏡頭正對著它，朝 b 那一塊推進去。b 的外圍留一圈原來的顏色，像穿過一個窗框
function flatShot(page, b, r) {
  const W = innerWidth, H = innerHeight, top = page.getBoundingClientRect().top, pad = grow([b.x, b.y, b.width, b.height], -Math.min(1.2, b.height * .03)), card = cardIn(pad, W, H), S = W / card[2];
  const x = card[0] + card[2] / 2, y = card[1] + card[3] / 2, spot = k => { const go = (k - 1) / (S - 1); return [mix(x, W / 2, go), mix(y, H / 2, go)]; };
  const path = e => { const [px, py] = spot(S ** e); return lens({ x, y, px, py, k: S ** e, tilt: 10 * Math.sin(Math.PI * e), cx: W / 2, cy: H / 2, f: 1.15 * Math.max(W, H) }); };
  const z = S ** NEAR, [px, py] = spot(z), left = px - x * z + W * (WIDE - 1) / 2, up = py - y * z + H * (WIDE - 1) / 2;
  // 把這一頁複製一份，用 zoom 重新排版：字和線都會重畫，不是把圖拉大
  const draw = () => {
    const copy = page.cloneNode(true); $$('[id]', copy).forEach(q => q.removeAttribute('id')); thin(page, copy, [-left / z, -up / z, W * WIDE / z, H * WIDE / z]);
    const e = make('near', `width:${W * WIDE}px;height:${H * WIDE}px`, `<div style="position:absolute;left:${left}px;top:${up + top * z}px"><div style="width:${W}px;zoom:${z}"></div></div>`); e.firstChild.firstChild.append(copy); return e;
  };
  return { path, S, pad, card, r, draw, world: page.parentNode, ground: [1, 0, 0, 0, 1, 0, 0, 0, 1], hud: [], nearBy: [z, 0, left, 0, z, up, 0, 0, 1], W, H };
}
// 首頁的板子：鏡頭本來斜斜地看，一邊推進一邊擺正，最後正對著按下去的那個零件。id 是板子上哪個零件，沒寫就是主按鈕那一塊
function boardShot({ q, S: state, box: next, W, H }, id) {
  const box = id ? board.by[id].box : next;
  const M = lens(q), card = cardIn(box, W, H), x = box[0] + box[2] / 2, y = box[1] + box[3] / 2, [px, py] = at(M, x, y), k0 = q.k / (M[6] * x + M[7] * y + M[8]), S = W / card[2] / k0;
  const pose = e => { const go = mix(e, (S ** e - 1) / (S - 1), .4), lean = 1 - e ** 1.3; return { ...q, x, y, px: mix(px, W / 2, go), py: mix(py, H / 2, go), k: k0 * S ** e, tilt: q.tilt * lean, turn: q.turn * lean }; };
  const n = pose(NEAR), dx = W * (WIDE - 1) / 2, dy = H * (WIDE - 1) / 2; for (const k of ['px', 'cx']) n[k] += dx; for (const k of ['py', 'cy']) n[k] += dy;
  const draw = () => make('near', `width:${W * WIDE}px;height:${H * WIDE}px`, `<svg width="${W * WIDE}" height="${H * WIDE}">${drawBoard(n, { ...state, block: !id && box }, W * WIDE, H * WIDE).join('')}</svg>`);
  // 近照可能是一兩秒前先畫好的，板子上的訊號又變了，補成現在的樣子
  const fresh = e => { for (const g of $$('[data-n]', e)) g.classList.toggle('on', state.sim.val[state.sim.ports[g.dataset.n]] === 1); for (const g of $$('[data-p]', e)) { const h = $(`.up [data-p="${g.dataset.p}"]`)?.innerHTML; if (h && h !== g.innerHTML) g.innerHTML = h; } };
  return { path: e => lens(pose(e)), S, pad: box, card, r: 9, draw, fresh, world: $('.scene'), ground: inverse(M), hud: [$('.home>h1'), $('.home>nav')], nearBy: lens(n), W, H };
}
// 一個元素的頂面：[範圍, 圓角]。地圖的接腳用內陰影畫出底下那條側邊，那條不算
function topFace(e) {
  const { x, y, width, height } = e.getBoundingClientRect(), s = getComputedStyle(e), side = +(/0px -(\d+)px 0px 0px inset/.exec(s.boxShadow)?.[1] || 0);
  return [{ x, y, width, height: height - side }, parseFloat(s.borderTopLeftRadius) || 0];
}
const shotFor = el => (stage && (el.id === 'go' || el.dataset.lv) ? boardShot(stage, el.dataset.lv) : flatShot(app.firstElementChild, ...topFace(el)));
// 裡面那一頁的底色
const tintOf = page => { const c = getComputedStyle(page).backgroundColor; return c === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.body).backgroundColor : c; };
const shift = y => [1, 0, 0, 0, 1, y, 0, 0, 1];

// 一次過場。dir 是 1（往裡）或 -1（往外）。每一層準備好了再各自加進來，都對齊同一個起點；
// 晚到的那一層，位置直接接上鏡頭現在的進度，只有淡入往後延
function flight(shot, dir) {
  const N = 36, ms = dir > 0 ? IN : OUT, when = dir > 0 ? timeIn : timeOut, path = [...Array(N + 1)].map((_, i) => dir > 0 ? speedUp(i / N) : 1 - letGo(i / N)), cams = path.map(shot.path), reels = []; let lead;
  const run = (e, keys, o) => { const a = e.animate(keys, { duration: ms, fill: 'both', ...o }); if (lead) { if (lead.startTime !== null) a.startTime = lead.startTime; } else lead = a; reels.push(a); return a; };
  // A 把這一層自己的座標換到平面上；top 是它在頁面裡本來的高度
  const move = (e, A, top = 0) => run(e, cams.map(M => ({ transform: css3(mul(shift(-top), mul(mul(M, A), shift(top)))) })), {});
  // 路程走到 a 開始出現，到 b 完全看得到；往外走時反過來，到 b 開始消失
  const fade = (e, a, b) => { const late = lead.startTime === null ? 0 : document.timeline.currentTime - lead.startTime, [s, t] = dir > 0 ? [when(a), when(b)] : [when(b), when(a)], from = dir > 0 && late > s ? late + 24 : s; run(e, dir > 0 ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { delay: from, duration: Math.max(30, t - s) }); };
  return {
    // 標題和選單浮在鏡頭前面，一推進就從兩旁退出畫面
    world() {
      const { world: e, hud } = shot; e.style.transformOrigin = '0 0'; move(e, shot.ground, e.getBoundingClientRect().top);
      for (const q of hud) { const { x, y } = q.getBoundingClientRect(), X = shot.W / 2, Y = shot.H / 2; q.style.cssText += ';transform-origin:0 0;z-index:14'; run(q, path.map(v => { const s = 1 + v * 1.6; return { transform: `translate(${(X - x) * (1 - s)}px,${(Y - y) * (1 - s)}px) scale(${s})`, opacity: Math.max(0, 1 - v / .16) }; }), {}); }
    },
    near(e) { const k = Math.log(shot.S); if (!e.isConnected) document.body.append(e); move(e, inverse(shot.nearBy)); fade(e, NEAR + Math.log(1 / WIDE) / k, NEAR + Math.log(.85) / k); },
    page(e, tint) {
      const [, , w, h] = shot.pad, k = Math.min(shot.W / shot.card[2], 1800 / Math.max(w, h)), pad = make('pad', `width:${w * k}px;height:${h * k}px;border-radius:${shot.r * k}px;background:${tint}`); document.body.append(pad);
      move(pad, onto([w * k, h * k], shot.pad)); fade(pad, .02, .14); move(e, onto([shot.W, shot.H], shot.card)); fade(e, .1, .28); return pad;
    },
    get over() { return Promise.all(reels.map(a => a.finished)); },
    stop() { reels.forEach(a => a.cancel()); }
  };
}

// 過場期間新舊兩頁都在。舊的先留著，新的畫進另一個 #app；它排在前面，$() 會先找到新的
function second(cls = '') { const old = app; app = document.createElement('div'); app.id = 'app'; app.className = cls; old.removeAttribute('id'); old.inert = true; old.before(app); return old; }
// 把一頁固定在現在的樣子：裝進和畫面一樣大的框，捲到哪裡就停在哪裡
function hold(e, z) { const y = scrollY; e.classList.add('hold'); e.style.zIndex = z; if (y) e.scrollTop = y; }
function land(old) { old.remove(); app.className = ''; app.removeAttribute('style'); }
const frames = n => new Promise(r => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });

// 近照要花一點時間畫。手在入口上停一下，或手指、鍵盤碰到時，就先畫好墊在最上面（幾乎全透明），按下去馬上能用
let ready = null, hover = 0;
function drop() { if (ready && !moving) { ready.near.remove(); ready = null; } }
function warm(el) {
  if (!el || el.disabled || moving || calm.matches || !el.isConnected || ready?.el === el) return; drop();
  const shot = shotFor(el), near = shot.draw(); near.style.transform = css3(mul(shot.path(0), inverse(shot.nearBy))); document.body.append(near); ready = { el, shot, near, size: innerWidth + 'x' + innerHeight + '+' + scrollY };
}
function take(el) {
  const r = ready; ready = null; if (r && r.el === el && r.size === innerWidth + 'x' + innerHeight + '+' + scrollY) { r.shot.fresh?.(r.near); return r; }
  r?.near.remove(); return { shot: shotFor(el) };
}
const DOOR = '[data-l],[data-go],[data-lv],#go,#next', doorOf = e => e.target.closest?.(DOOR);
addEventListener('pointerover', e => { clearTimeout(hover); const el = doorOf(e); if (el && e.pointerType === 'mouse') hover = setTimeout(() => warm(el), 90); }, true);
for (const k of ['pointerdown', 'focusin']) addEventListener(k, e => { const el = doorOf(e); if (el) { clearTimeout(hover); hover = setTimeout(() => warm(el)); } }, true);
addEventListener('hashchange', drop);

// 往裡走：首頁 → 地圖、關卡；地圖 → 關卡；回顧 → 下一關。h 是目的地，el 是按下去的那個元素
async function enter(h, el) {
  if (moving) return; clearTimeout(hover); if (calm.matches) { go(h); return; }
  settle(); moving = 1; snd('enter', IN / 1000); let old, cam, near, pad;
  try {
    // 零件先插到底，鏡頭才動。用滑鼠或手指按的，放開時多半已經到底了；鍵盤按的要等它落下
    const lift = parseFloat(getComputedStyle(el).translate.split(' ')[1]) || 0; el.classList.add('hit'); if (lift < -2) await new Promise(r => setTimeout(r, 60));
    const got = take(el), { shot } = got; near = got.near; cam = flight(shot, 1); if (scrollY) hold(app, 0);
    cam.world(); if (near) cam.near(near); await frames(2); // 先讓鏡頭動起來，再去準備下一頁
    old = second('fly'); await swap(h); if (innerWidth > root.clientWidth && app.scrollHeight <= innerHeight) app.style.width = '100vw'; // 舊的那一頁有捲軸、新的沒有
    pad = cam.page(app, tintOf(app.firstElementChild)); if (!near) { await frames(1); near = shot.draw(); cam.near(near); }
    await cam.over;
  } catch (e) { console.error(e); if (location.hash !== h || !app.firstElementChild) go(h); // 過場出了差錯也一定要換得了頁
  } finally { cam?.stop(); near?.remove(); pad?.remove(); if (old) land(old); moving = 0; const f = later; later = null; f?.(); }
}
// 往外走：回到 h。q 是目的地畫面上「剛才進來的那個入口」的 CSS 選擇器；可能不存在，也可能在畫面外（手機的地圖很長，要先捲過去）
async function leave(q, h = '#map') {
  if (moving) return; const show = () => swap(h).then(() => { const e = $(q, app); if (e) e.scrollIntoView({ block: 'nearest' }); return e; });
  clearTimeout(hover); if (calm.matches) { show(); return; }
  settle(); moving = 1; snd('leave', OUT / 1000); drop(); let old, cam, near, pad; const tint = tintOf(app.firstElementChild);
  try {
    hold(app, 13); old = second(); const e = await show(), middle = { x: innerWidth * .4, y: innerHeight * .4, width: innerWidth * .2, height: innerHeight * .2 }; // 找不到入口就縮到正中央
    const shot = flatShot(app.firstElementChild, ...(e ? topFace(e) : [middle, 8])); near = shot.draw(); cam = flight(shot, -1); cam.world(); cam.near(near); pad = cam.page(old, tint);
    await cam.over;
  } catch (e) { console.error(e); if (location.hash !== h || !app.firstElementChild) go(h);
  } finally { cam?.stop(); near?.remove(); pad?.remove(); if (old) land(old); moving = 0; const f = later; later = null; f?.(); }
}

// ── 換步驟的過場 ──
// 概念和回顧是紙，動手和測試是工作墊：紙從墊子上滑走，或滑回來蓋住墊子。步驟列留在原位
let settle = () => {}; // 換步驟還沒演完就要做別的事時，先直接跳到演完的樣子
function turn(L, i) {
  if (moving) { const h = location.hash; later = () => { if (location.hash === h) turn(L, i); }; return; } settle(); const sheet = k => k === 0 || k === 3, a = sheet(step), b = sheet(i), test = i === 2, key = document.activeElement?.matches('[data-s]:focus-visible');
  const dir = i < step ? -1 : 1, away = a ? 1 : .3, come = b ? 1 : .3;
  const show = () => { step = test ? 1 : i; stopBoard(); showLevel(L); scrollTo(0, 0); mark(i); if (key) $(`[data-s="${i}"]`).focus(); }, then = () => { if (test && B && B.L === L) runTest(1); };
  if (calm.matches) { show(); then(); return; } snd('slide');
  // 新的一頁整頁滑進來，它的步驟列往反方向移一樣多，看起來就停在原位；舊的只留步驟列以下的部分
  hold(app, 11); const old = second(a && !b ? 'under' : 'above'); show();
  const W = innerWidth, top = $('.top', app), o = { duration: 380, easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'both' }, x = v => ({ transform: `translateX(${v}px)` }); old.style.clipPath = `inset(${old.scrollTop ? 0 : top.offsetHeight}px 0 0)`;
  const reels = [old.animate([x(0), x(-dir * away * W)], o), app.animate([x(dir * come * W), x(0)], o), top.animate([x(-dir * come * W), x(0)], o)];
  let done = false; const end = settle = () => { if (done) return; done = true; settle = () => {}; reels.forEach(r => r.cancel()); land(old); }; reels[0].finished.then(() => { if (!done) { end(); then(); } }, () => {});
}
// 工作墊上掃過一道光：往右是開始測試，往左是回到動手。回傳要等多久才開始測
function sweep(dir) {
  if (calm.matches) return 0; const at = x => ({ transform: `translateX(${x}%) scaleX(${dir})`, opacity: 1 });
  $('.cvw').animate(dir > 0 ? [at(-100), at(400)] : [at(400), at(-100)], { duration: 480, easing: 'ease-in-out', pseudoElement: '::after' }); return 420;
}
