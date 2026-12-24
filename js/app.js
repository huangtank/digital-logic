// 畫面與操作
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
let app = $('#app'); const modal = $('#modal'); // 過場時 app 會換成新的那一頁，見 motion.js
const say = s => { $('#live').textContent = s; };
const clone = o => JSON.parse(JSON.stringify(o));

// ── 進度：存在這個瀏覽器 ──
const KEY = 'digital-logic-v1';
let save = { v: 1, lv: {}, free: null, ch: 0 };
try { const s = localStorage.getItem(KEY); if (s) save = readSave(s); } catch { /* 沒有存檔也能玩 */ }
let canSave = true; try { localStorage.setItem(KEY + '-test', '1'); localStorage.removeItem(KEY + '-test'); } catch { canSave = false; }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 存不進去就只留在這次 */ } };
const rec = L => save.lv[L.id] || {};
const setRec = (L, o) => { save.lv[L.id] = { ...rec(L), ...o }; store(); };
const stars = L => rec(L).stars || 0;
const open = L => L.i === 0 || LV[L.i - 1].ch !== L.ch || stars(LV[L.i - 1]) > 0 || stars(L) > 0;
const named = (L, c) => { c.parts.forEach(p => { if (L.lab && L.lab[p.id]) p.label = L.lab[p.id]; }); return c; };
const inCh = n => LV.filter(L => L.ch === n);
const nextOf = n => inCh(n).find(L => !stars(L));
// 接下來該玩哪一關：先看上次那一章，再看其他章。36 關都過了就是 undefined
const nextUp = () => nextOf(save.ch || 1) || LV.find(L => !stars(L) && open(L));

// ── 換頁 ──
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const lvHash = L => '#l-' + L.id;
let step = null, tab = null; // tab：步驟列的底色目前停在哪一格
let hub = '#home', offHome = null; // hub：剛才從首頁還是地圖出來的，自由工作台和零件圖鑑要回到那裡
function render() {
  if (offHome) { offHome(); offHome = null; } stopBoard(); closeModal(); tab = null; const h = location.hash.slice(1), m = h.match(/^l-(\d-\d)$/), L = m && LV.find(q => q.id === m[1]);
  if (L && open(L)) { if (step === null) step = rec(L).c || stars(L) ? 1 : 0; showLevel(L); }
  else { step = null; if (h === 'parts') showParts(); else if (h === 'free') showBoard(FREE); else if (h === 'map' || m) { hub = '#map'; showMap(); } else { hub = '#home'; offHome = showHome() || null; } }
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { if (!keep) step = null; keep = false; render(); }); let keep = false;
// 按鈕的聲音。data-snd 可以指定別的音，空字串就不出聲
addEventListener('click', e => { const b = e.target.closest?.('button,[role=button]'); if (b && !b.disabled) snd(b.dataset.snd ?? 'tap'); }, true);

// ── 關卡地圖 ──
const LOCK = '<svg width="16" height="20" viewBox="0 0 16 20" aria-label="還沒解鎖"><path d="M4 9V6a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="1" y="9" width="14" height="10" rx="2" fill="currentColor"/></svg>';
const st3 = (n, s = 7, col) => `<span class="st" aria-label="${n} 顆星">${[0, 1, 2].map(i => starSVG(i < n, s, col)).join('')}</span>`;
function showMap() {
  let ch = save.ch || (CH.find(c => nextOf(c.n)) || CH[0]).n;
  const draw = () => {
    const nx = nextOf(ch), list = inCh(ch), tot = LV.reduce((a, L) => a + stars(L), 0), started = Object.keys(save.lv).length;
    app.innerHTML = `<div class="map"><aside class="side"><h1><button id="home" aria-label="回首頁">${BACK}學習數位邏輯</button></h1><p class="now">第 ${ch} 章</p><h2>${CH[ch - 1].name}</h2>
      ${list.map(L => `<button class="lvrow ${L === nx ? 'next' : ''}" data-l="${L.id}" ${open(L) ? '' : 'disabled'}><span class="m">${L.id}</span><span>${L.name}</span>${stars(L) ? st3(stars(L)) : L === nx ? '<small>下一關</small>' : open(L) ? '' : LOCK}</button>`).join('')}
      <button class="btn main" id="go">${nx ? (started ? '繼續 ' : '開始 ') + nx.id : ch < 6 ? '前往第 ' + (ch + 1) + ' 章' : '自由工作台'}</button><hr>
      <p class="now">總星數</p><div class="total">${starSVG(1, 11)}${tot} / ${LV.length * 3}</div>
      <nav class="links"><button data-go="#free">自由工作台</button><button data-go="#parts">零件圖鑑</button><button id="set">設定</button>${canSave ? '' : '<p>這個瀏覽器存不了進度，離開前請到設定匯出。</p>'}</nav></aside>
      <main class="chips"><h2>關卡</h2><div class="grid">${CH.map(c => { const l = inCh(c.n), n = nextOf(c.n); return `<section class="chip ${c.n === ch ? 'on' : ''}"><div class="legs"></div><button data-c="${c.n}" aria-pressed="${c.n === ch}"><b>${c.n}<span>${c.name}</span><i>${l.filter(stars).length} / ${l.length}</i></b><small>${c.d}</small></button><div class="pins">${l.map((L, i) => `<button data-l="${L.id}" class="${stars(L) ? 'ok' : L === n ? 'now' : ''}" ${open(L) ? '' : 'disabled'} title="${L.name}" aria-label="${L.id} ${L.name}">${i + 1}</button>`).join('')}</div></section>`; }).join('')}</div></main></div>`;
    $$('[data-c]').forEach(b => { b.onclick = () => { ch = save.ch = +b.dataset.c; store(); draw(); $(`[data-c="${ch}"]`).focus(); }; });
    $$('[data-l]').forEach(b => { b.onclick = () => { const L = LV.find(q => q.id === b.dataset.l); save.ch = L.ch; store(); enter(lvHash(L), b); }; });
    $$('[data-go]').forEach(b => { b.onclick = () => enter(b.dataset.go, b); }); $('#set').onclick = showSettings; $('#home').onclick = () => leave('[data-go="#map"]', '#home');
    $('#go').onclick = e => { if (nx) { save.ch = nx.ch; store(); enter(lvHash(nx), e.currentTarget); } else if (ch < 6) { ch = save.ch = ch + 1; store(); draw(); } else enter('#free', e.currentTarget); };
  }; draw();
}

// ── 視窗 ──
let onClose = null, onGone = null;
// 開一個視窗。gone：這個視窗消失時要收拾的事（停掉動畫、拿掉全域事件）。從視窗裡再開一個，關掉後焦點回到最早的那個按鈕
function openModal(html, gone) {
  if (onGone) onGone(); onGone = gone || null; const back = document.activeElement; onClose ||= () => { if (back && back.isConnected) back.focus(); };
  modal.innerHTML = html; app.inert = true; const v = $('.veil', modal); if (v) v.onpointerdown = e => { if (e.target === v) closeModal(); };
}
function closeModal() { modal.innerHTML = ''; app.inert = false; const f = onClose, g = onGone; onClose = onGone = null; if (g) g(); if (f) f(); }
function dialog(title, body, wide) { openModal(`<div class="veil"><div class="dlg ${wide ? 'wide' : 'paper'}" role="dialog" aria-modal="true" aria-label="${title}"><header><h2>${title}</h2><button class="btn" id="x">關閉</button></header>${body}</div></div>`); $('#x').onclick = closeModal; $('#x').focus(); }
function ioDialog() {
  dialog('匯出或匯入進度', `<p>複製這段文字存起來。到另一台電腦貼上，再按「匯入」。</p><textarea id="iot" spellcheck="false" aria-label="進度文字"></textarea><p class="note" id="ion" role="status"></p><div class="acts"><button class="btn main" id="iocopy">複製</button><button class="btn" id="ioin">匯入</button><button class="btn" id="iodel">清除全部進度</button></div>`);
  const t = $('#iot'), n = $('#ion'); t.value = JSON.stringify(save);
  $('#iocopy').onclick = async () => { t.select(); try { await navigator.clipboard.writeText(t.value); n.textContent = '已複製。'; } catch { n.textContent = '瀏覽器不讓網頁複製。文字已經選好，請按 Ctrl+C。'; } };
  $('#ioin').onclick = () => { try { save = readSave(t.value.trim()); store(); render(); say('已匯入進度'); } catch { n.textContent = '這段文字不完整，沒有匯入。目前的進度沒有變。'; } };
  let sure = 0; $('#iodel').onclick = e => { if (!sure) { sure = 1; e.target.textContent = '再按一次就清除'; n.textContent = '清除後無法復原。'; return; } save = { v: 1, lv: {}, free: null, ch: 0 }; store(); render(); };
}

// ── 關卡外框 ──
const BACK = '<svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true"><path d="M10 1l-8 8l8 8" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
const ARROW = d => `<svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true"><path d="${d > 0 ? 'M2 1l6 7l-6 7' : 'M8 1l-6 7l6 7'}" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>`;
const GEAR = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5h5M12 5h6M2 15h9M16 15h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="9.5" cy="5" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="13.5" cy="15" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const topBar = (L, on, tools = '') => `<header class="top"><button class="back" id="back" aria-label="${L.free && hub === '#home' ? '回首頁' : '回關卡地圖'}">${BACK}<span>${L.free ? L.name : L.id + '　' + L.name}</span></button>${L.free ? '<span></span>' : `<nav class="steps" aria-label="步驟" style="--at:${tab ??= on}">${['概念', '動手', '測試', '回顧'].map((s, i) => `<button data-s="${i}" ${i === on ? 'aria-current="step"' : ''} ${i === 3 && !rec(L).pass ? 'disabled' : ''}>${s}</button>`).join('')}</nav>`}<div class="tools">${tools}<button class="btn ic" id="set" aria-label="設定" title="設定">${GEAR}</button></div></header>`;
function bindTop(L) {
  $('#set').onclick = showSettings; $('#back').onclick = () => (L.free ? leave(`[data-go="${location.hash}"]`, hub) : leave(`.pins [data-l="${L.id}"]`));
  $$('[data-s]').forEach(b => { b.onclick = () => { const i = +b.dataset.s; if (B && i === 2) runTest(); else if (B && i === 1) { if (tab === 2) sweep(-1); stopTest(); mark(1); } else if (i !== step) turn(L, i); }; });
}
// 底色先停在上一格，再滑到這一格
function mark(i) { const n = $('.steps'); if (!n) return; tab = i; void n.offsetWidth; n.style.setProperty('--at', i); $$('[data-s]', n).forEach(b => { if (+b.dataset.s === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }
function showLevel(L) { if (step === 0) showConcept(L); else if (step === 3 && rec(L).pass) showReview(L); else showBoard(L); }

// ── 概念 ──
// 三個輸入以內的組合電路，順便列出真值表
function smallTable(c) {
  const ins = c.parts.filter(p => p.t === 'IN').map(p => p.id), outs = c.parts.filter(p => p.t === 'OUT').map(p => p.id);
  if (ins.length > 3 || delayOf(c) === null || c.parts.some(p => PARTS[p.t].seq || PARTS[p.t].kind === 'array' || p.t === 'CLK')) return null;
  const s = new Sim(fresh(c)); return { ins, outs, rows: [...Array(1 << ins.length)].map((_, n) => { const b = bits(n, ins.length); ins.forEach((k, i) => s.set(k, b[i])); s.settle(); return [...b, ...outs.map(k => s.get(k))]; }) };
}
function showConcept(L) {
  const K = L.card, many = (K.figs || []).length > 1, figs = (K.figs || []).map(f => { const c = named(L, figLayout(parseNet(f.alt ? L.alt.net : f.net, { ins: L.ins }), many)), rt = route(c); return { f, c, sim: new Sim(c), rt, b: figBounds(c, rt), k: ics(c.parts), tt: smallTable(c) }; }), side = !many && figs[0] && figs[0].tt;
  const ids = [...new Set(figs.flatMap(g => g.c.parts.filter(p => p.t === 'IN' || p.t === 'CLK').map(p => p.id)))], order = [...L.ins.filter(i => ids.includes(i)), ...ids.filter(i => !L.ins.includes(i))], val = Object.fromEntries(order.map(i => [i, (K.tg || {})[i] || 0]));
  app.innerHTML = `<div class="lv paper">${topBar(L, 0)}<div class="page"><main class="concept"><div class="txt"><h2>${fx(K.h)}</h2>${K.p.map(s => `<p>${fx(s)}</p>`).join('')}${K.box ? `<div class="box"><b>${esc(K.box[0])}</b><div class="m">${fx(K.box[1])}</div>${K.box[2] ? `<small>${fx(K.box[2])}</small>` : ''}</div>` : ''}</div>
    <div><div class="figs ${side ? 'beside' : ''}"style="--n:${Math.max(1, figs.length)}">${figs.map((g, i) => `<figure class="fig"><div class="pic" data-f="${i}"></div><figcaption><b>${esc(g.f.cap)}</b>${g.f.sub ? `<p>${esc(g.f.sub)}</p>` : ''}</figcaption><div class="tt">${g.tt ? `<table data-tt="${i}"><thead><tr>${g.tt.ins.map((n, j) => `<th class="${j === g.tt.ins.length - 1 ? 'sp' : ''}">${n}</th>`).join('')}${g.tt.outs.map(n => `<th>${n}</th>`).join('')}</tr></thead><tbody>${g.tt.rows.map((r, n) => `<tr data-n="${n}">${r.map((v, j) => cell(v, j === g.tt.ins.length - 1 ? 'sp' : '')).join('')}</tr>`).join('')}</tbody></table>` : ''}</div>${(L.ch === 2 && !g.f.cap.startsWith('2')) ? `<div class="cost">${g.k.total} 顆<small>${[...new Set(g.k.list.map(q => q.t))].join(' + ')}</small></div>` : '<div></div>'}</figure>`).join('')}${K.fsm ? '<figure class="fig"><div class="pic" id="fsm"></div><figcaption><b>狀態圖</b><p>每按一次，就是一個時脈</p></figcaption></figure>' : ''}</div>
    <div class="sw">${K.fsm ? '<button class="btn" id="x1">收到 1</button><button class="btn" id="x0">收到 0</button>' : order.map(i => `<button class="tg" data-snd="" data-t="${i}" aria-pressed="${!!val[i]}">${i}<i></i></button>`).join('')}<button class="btn main go" id="start">開始接線</button></div></div></main></div></div>`;
  bindTop(L); $('#start').onclick = () => turn(L, 1);
  const paint = () => figs.forEach((g, i) => { g.sim.settle(); $(`[data-f="${i}"]`).innerHTML = `<svg viewBox="${g.b.x} ${g.b.y} ${g.b.w} ${g.b.h}" style="max-width:${g.b.w * 1.3}px" role="img" aria-label="${esc(g.f.cap)}">${drawCircuit(g.c, g.sim, { paper: 1, routes: g.rt, cls: p => (p.t === 'IN' || p.t === 'CLK' ? 'tog' : '') })}</svg>`; if (g.tt) { const n = word(val, g.tt.ins); $$(`[data-tt="${i}"] tbody tr`).forEach((r, k) => r.classList.toggle('cur', k === n)); } });
  const flip = i => { val[i] ^= 1; snd(val[i] ? 'on' : 'off'); figs.forEach(g => g.sim.set(i, val[i])); const b = $(`[data-t="${i}"]`); if (b) b.setAttribute('aria-pressed', !!val[i]); paint(); };
  figs.forEach(g => { g.sim.settle(); order.forEach(i => { if (val[i]) g.sim.set(i, 1); }); }); paint();
  $$('[data-t]').forEach(b => { b.onclick = () => flip(b.dataset.t); }); $$('.pic').forEach(e => { e.onclick = q => { const g = q.target.closest('.tog'); if (g) flip(g.dataset.p); }; }); $$('[data-tt]').forEach(e => { e.onclick = q => { const r = q.target.closest('tbody tr'), g = figs[e.dataset.tt]; if (r) g.tt.ins.forEach((n, j) => { if (val[n] !== g.tt.rows[r.dataset.n][j]) flip(n); }); }; });
  if (K.fsm) { let s = 0; const N = [[70, 130], [220, 130], [370, 130], [520, 130]], lab = ['00', '01', '10', '11'], sub = ['0 個', '1 個', '2 個', '3 個以上'];
    const draw = () => { $('#fsm').innerHTML = `<svg viewBox="0 0 610 260" style="max-width:640px" role="img" aria-label="狀態圖，目前在 ${lab[s]}"><defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="${C.ink}"/></marker></defs>${[0, 1, 2].map(i => LN(`M${N[i][0] + 38} 130H${N[i + 1][0] - 40}`, C.ink, 2, 'marker-end="url(#ar)"') + T(N[i][0] + 75, 120, 'x=1', `class="m" font-size="15" text-anchor="middle" fill="${C.ink}"`)).join('')}
      ${LN('M540 96C590 40 600 110 562 118', C.ink, 2, 'marker-end="url(#ar)"')}${T(585, 62, 'x=1', `class="m" font-size="15" text-anchor="middle" fill="${C.ink}"`)}${[['M520 168C500 252 90 252 67 170'], ['M370 168C350 226 128 226 85 166'], ['M220 168C205 200 136 196 100 156']].map(([d]) => LN(d, C.ink, 1.6, 'marker-end="url(#ar)"')).join('')}${T(300, 252, 'x=0 都回到 00', `font-size="15" text-anchor="middle" fill="${C.dim}"`)}
      ${N.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="37" fill="${i === s ? C.hi : '#fff'}" stroke="${C.ink}" stroke-width="2.4"/>${T(x, y + 2, lab[i], `class="m" font-size="20" font-weight="600" text-anchor="middle" fill="${C.ink}"`)}${T(x, y + 20, 'y=' + +(i === 3), `class="m" font-size="13" text-anchor="middle" fill="${C.dim}"`)}${T(x, 78, sub[i], `font-size="15" text-anchor="middle" fill="${C.dim}"`)}`).join('')}</svg>`; };
    draw(); $('#x1').onclick = () => { s = Math.min(3, s + 1); draw(); }; $('#x0').onclick = () => { s = 0; draw(); }; }
}

// ── 回顧 ──
function showReview(L) {
  const r = rec(L), P = r.pass, ref = refOf(L), alt = altOf(L), code = verilog(P.c, L.v), nx = LV[L.i + 1], n = rate(L, P), plain = L.min === 0;
  const seat = {}; const seen = {}; P.c.parts.forEach(p => { if (PARTS[p.t].per) { const i = (seen[p.t] = (seen[p.t] ?? -1) + 1), per = PARTS[p.t].per; seat[p.id] = `${p.t}${Math.floor(i / per)}-${i % per}`; } });
  const dips = (list, id) => list.map(q => dip(q, { w: list.length > 2 ? 190 : 216, id: id ? q.t + q.from / q.per : '' })).join('');
  // 還不是最簡：和最簡的 IC 並排，請玩家想想再改。已經最簡：和另一種常見接法並排
  const side = (title, q, delay, id) => { const few = id || q.list.length < 5; return `<section><h3>${title}</h3><div class="rowx">${few ? dips(q.list, id) || '<p>沒有用到 IC</p>' : ''}<strong>${q.total} 顆</strong>${few ? '' : `<span>${Object.entries(q.cnt).map(([t, c]) => `${PARTS[t].name} ${c} 個`).join('、')}</span>`}<dl><dt>零件</dt><dd>${q.gates} 個</dd>${delay ? `<dt>延遲</dt><dd>${delay} 級</dd>` : ''}</dl></div></section>`; };
  app.innerHTML = `<div class="lv paper">${topBar(L, 3)}<div class="page"><main class="review"><div><h2>過關，${P.ic} 顆 IC</h2><ul class="goals">${['功能正確', `IC 不超過 ${ref.ic} 顆`, `而且零件不超過 ${ref.gates} 個、延遲不超過 ${ref.delay} 級`].map((t, i) => `<li class="${i < n ? '' : 'no'}">${starSVG(i < n, 12)}${i < n ? '' : '<span class="sr">還沒達到：</span>'}<span>${t}</span></li>`).join('')}</ul>
    <div class="cmp">${side('你的電路' + (n < 3 ? '' : P.ic < ref.ic || P.gates < ref.gates ? '，比參考解還省' : plain ? '' : '，已經最簡'), ics(P.c.parts), P.delay, 1)}${n < 3 ? side(plain ? '參考解' : '最簡', ics(ref.c.parts), ref.delay) : alt ? side(esc(alt.name), alt) : ''}</div>
    ${n < 3 ? `<section class="box"><b>想想看</b><p>${fx(L.hint[0])}</p></section>` : ''}
    <section class="quiz"><h3>猜猜看</h3><p>${fx(L.quiz.q)}</p><div class="opts">${L.quiz.o.map((o, i) => `<button data-q="${i}" data-snd="">${fx(o)}</button>`).join('')}</div><p class="exp" id="exp" role="status"></p></section></div>
    <div><section class="code"><header><h3>Verilog</h3><button id="cp">複製</button></header><ol>${code.map(([id, s]) => `<li ${id && seat[id] ? `data-g="${seat[id]}"` : ''}>${esc(s)}</li>`).join('')}</ol></section><div class="nav"><button class="btn ${n < 3 ? 'main' : ''}" id="again">再改一次</button><button class="btn ${n < 3 ? '' : 'main'}" id="next">${nx ? '下一關 ' + nx.id : '自由工作台'}</button></div></div></main></div></div>`;
  bindTop(L); $('#again').onclick = () => turn(L, 1); $('#next').onclick = e => { if (nx) { save.ch = nx.ch; store(); } enter(nx ? lvHash(nx) : '#free', e.currentTarget); };
  $('#cp').onclick = async e => { try { await navigator.clipboard.writeText(code.map(q => q[1]).join('\n')); e.target.textContent = '已複製'; } catch { e.target.textContent = '請手動選取'; } };
  $$('.code li[data-g]').forEach(li => { const g = () => $(`.dip [data-g="${li.dataset.g}"]`); li.onmouseenter = () => g()?.classList.add('lit'); li.onmouseleave = () => g()?.classList.remove('lit'); });
  const ans = i => { const ok = i === L.quiz.a; $$('[data-q]').forEach((b, k) => { b.className = k === L.quiz.a ? 'right' : k === i ? 'wrong' : ''; b.disabled = true; }); $('#exp').className = 'exp' + (ok ? '' : ' no'); $('#exp').textContent = (ok ? '答對了。' : '不是這個。') + L.quiz.e; };
  $$('[data-q]').forEach(b => { b.onclick = () => { setRec(L, { quiz: +b.dataset.q }); ans(+b.dataset.q); snd(+b.dataset.q === L.quiz.a ? 'yes' : 'no'); }; }); if (r.quiz !== undefined) ans(r.quiz);
}

// ── 零件圖鑑 ──
function showParts() {
  const S = [['基本閘', ['NAND', 'NOR', 'NOT', 'AND', 'OR', 'XOR', 'XNOR', 'OR4']], ['加法、選擇', ['FA', 'ADD4', 'DEC2', 'DEC3', 'MUX2', 'MUX4', 'MUX8', 'TRI']], ['記憶', ['LAT', 'DFF', 'TFF', 'JKFF', 'CNT4', 'CELL', 'ROM', 'PLA']], ['輸入與輸出', ['IN', 'CLK', 'OUT', 'HEX']]];
  app.innerHTML = `<div class="lib">${topBar({ free: 1, name: '零件圖鑑' })}<div class="page"><main class="parts"><p class="lead">點左邊的接腳切換 0 和 1，看輸出怎麼變。</p>${S.map(([h, l]) => `<h2>${h}</h2><ul>${l.map(t => { const D = PARTS[t]; return `<li><div class="pic" data-t="${t}"></div><b>${D.name}</b><p>${esc(D.zh)}</p><small>${D.per ? `一顆 IC 裝 ${D.per} 個，延遲 ${D.d} 級` : '不算 IC'}</small></li>`; }).join('')}</ul>`).join('')}</main></div></div>`; bindTop({ free: 1 });
  $$('[data-t]').forEach(el => {
    const t = el.dataset.t, D = PARTS[t], g = geo(t), p = { id: 'p', t, x: 0, y: 0, label: { IN: 'A', OUT: 'F', CLK: 'CLK' }[t], prog: t === 'ROM' ? [...'00010010001101000101011001111000'].map(Number) : t === 'PLA' ? [...'1010001100000101000000000000000001'].map(Number) : undefined };
    const src = D.kind === 'io' && D.outs.length ? D.outs : D.ins, i = src.map((_, k) => +(k === 0 && D.kind !== 'chip')), st = D.init ? D.init() : {}; if (t === 'LAT' || t === 'CELL') st.q = 0;
    const draw = () => { const out = D.ev ? [...D.ev(i, st, p)] : [], v = {}; src.forEach((n, k) => { v[n] = i[k]; }); if (D.ev) D.outs.forEach((n, k) => { v[n] = out[k]; });
      el.innerHTML = `<svg viewBox="-14 -6 ${g.w * GRID + 28} ${g.h * GRID + 24}" width="${g.w * GRID + 28}" height="${g.h * GRID + 24}" role="group" aria-label="${D.name}">${drawPart(p, n => v[n] ?? null)}${src.map((n, k) => { const q = g.pin[n]; return `<circle class="tp" data-snd="" data-i="${k}" cx="${q.x * GRID}" cy="${q.y * GRID}" r="12" fill="transparent" tabindex="0" role="button" aria-label="${n}，目前 ${i[k]}"/>`; }).join('')}</svg>`; };
    const flip = e => { const c = e.target.closest('.tp'); if (!c) return; const k = +c.dataset.i; i[k] ^= 1; snd(i[k] ? 'on' : 'off'); draw(); $(`.tp[data-i="${k}"]`, el).focus({ preventScroll: true }); }; el.onclick = flip; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(e); } }; draw();
  });
}

// ── 工作台 ──
const FREE = { id: 'free', name: '自由工作台', free: 1, v: 'my_circuit', ins: [], outs: [], wave: 1, parts: ['IN', 'CLK', 'OUT', 'HI', 'LO', ...BASE, 'XNOR', 'OR4', 'TRI', 'FA', 'ADD4', 'DEC2', 'DEC3', 'MUX2', 'MUX4', 'MUX8', 'LAT', 'DFF', 'TFF', 'JKFF', 'CNT4', 'CELL', 'ROM', 'PLA', 'HEX'] };
let B = null; // 目前的工作台
const LIVE = 45, SLOW = 450;
function starter(L) {
  if (L.free) return { parts: [{ id: 'A', t: 'IN', x: 4, y: 6, v: 0 }, { id: 'B', t: 'IN', x: 4, y: 12, v: 0 }, { id: 'F1', t: 'OUT', x: 44, y: 9 }], wires: [] };
  const s = L.step || (L.ins.length < 5 ? 8 : 6), ref = refOf(L).c, x = Math.max(44, ...ref.parts.filter(p => p.t === 'OUT').map(p => p.x)) + 2, so = L.outs.length < 4 ? 9 : 6, h = Math.max((L.ins.length - 1) * s, (L.outs.length - 1) * so);
  return { parts: [...L.ins.map((n, i) => ({ id: n, t: n === 'CLK' ? 'CLK' : 'IN', x: 2, y: Math.round(4 + (h - (L.ins.length - 1) * s) / 2 + i * s), v: 0 })), ...L.outs.map((n, i) => ({ id: n, t: 'OUT', x, y: Math.round(4 + (h - (L.outs.length - 1) * so) / 2 + i * so), ...(L.lab && L.lab[n] ? { label: L.lab[n] } : {}) }))], wires: [] };
}
function stopBoard() { if (!B) return; clearTimeout(B.tm); clearTimeout(B.tt); clearTimeout(B.clk); B.dead = 1; B.ro.disconnect(); B = null; }
const fixed = id => !B.L.free && (B.L.ins.includes(id) || B.L.outs.includes(id));

function showBoard(L) {
  const c = L.free ? clone(save.free || starter(L)) : clone(rec(L).c || starter(L)); const hasClk = L.free || L.ins.includes('CLK'), kmap = !L.free && !L.seq && L.ins.length > 2 && L.ins.length < 5;
  app.innerHTML = `<div class="lv b">${topBar(L, 1, `<button class="btn ic" id="undo" data-snd="" aria-label="復原" title="復原 Ctrl+Z"><svg width="20" height="16" viewBox="0 0 20 16"><path d="M6 1L1 6l5 5M1 6h12a5 5 0 0 1 0 9H9" fill="none" stroke="currentColor" stroke-width="2"/></svg></button><button class="btn ic" id="redo" data-snd="" aria-label="重做" title="重做 Ctrl+Y"><svg width="20" height="16" viewBox="0 0 20 16"><path d="M14 1l5 5l-5 5M19 6H7a5 5 0 0 0 0 9h4" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>${kmap ? '<button class="btn" id="km" title="卡諾圖（K）">卡諾圖</button>' : ''}${L.free ? '<button class="btn" id="clear">清空</button>' : '<button class="btn" id="hint" title="提示（H）" aria-expanded="false" aria-controls="hb">提示</button>'}`)}
    <div class="work"><aside class="bin" aria-label="零件"><h2>零件</h2>${L.parts.map((t, i) => { const nm = { TRI: 'TRI', FA: '全加器', ADD4: '加法器 4', DEC2: 'DEC 2-4', DEC3: 'DEC 3-8', MUX2: 'MUX 2-1', MUX4: 'MUX 4-1', MUX8: 'MUX 8-1', LAT: 'D latch', CNT4: '計數器', CELL: 'RAM 格', ROM: 'ROM', PLA: 'PLA', HEX: '七段', HI: '固定 1', LO: '固定 0' }[t] || PARTS[t].name; return `<button data-k="${t}" data-snd="" class="${nm.length > 5 ? 's' : ''}" title="${esc(PARTS[t].zh)}">${icon(t)}<span>${nm}</span>${i < 9 && !L.free ? `<kbd>${i + 1}</kbd>` : ''}</button>`; }).join('')}</aside>
    <section class="cvw" aria-label="工作墊"><svg id="cv"><defs><pattern id="gd" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M22 24h4M24 22v4" stroke="${C.mat600}" stroke-width="1"/></pattern></defs><g id="vp"><rect x="-9600" y="-9600" width="19200" height="19200" fill="url(#gd)"/><g id="body"></g><g id="over"></g></g></svg>
      <div class="bar"><div class="float play"><button id="slow" aria-pressed="false" title="一次走一級閘延遲">慢速</button><button id="pf" aria-label="上一級" title="上一級">${ARROW(-1)}</button><button id="nf" aria-label="下一級" title="下一級">${ARROW(1)}</button><span class="m" id="fc"></span>${hasClk ? '<button id="one" data-snd="" title="給一個時脈（空白鍵）">單步 CLK</button><button id="run" aria-pressed="false">連續</button>' : ''}</div><div id="sb"></div><div class="float zoom"><button id="zo" aria-label="縮小">−</button><button id="zf" title="全部顯示（F）">全部</button><button id="zi" aria-label="放大">＋</button></div></div><div id="fl"></div></section>
    ${L.wave ? '<section class="wave" aria-label="波形"><header><h2>波形</h2><small>一格是 5 級延遲</small></header><div id="wv"></div></section>' : ''}<aside class="panel" id="panel"></aside></div></div>`;
  B = { L, c, sim: null, sel: new Set(), selW: -1, undo: [], redo: [], frames: [], fi: 0, slow: false, wave: {}, res: null, cur: -1, err: new Set(), vp: { x: 0, y: 0, k: 1 }, keys: L.parts, list: L.free ? [] : checksOf(L), hasClk, fit: 1, half: 5, len: 0, hint: 0, memo: new Map() };
  bindTop(L); B.svg = $('#cv'); B.ro = new ResizeObserver(() => { if (B) { if (B.fit) fitView(); else view(); waveView(); } }); B.ro.observe($('.cvw'));
  rebuild(); panel(); fitView(); bindBoard(); undoState();
}
const undoState = () => { $('#undo').disabled = !B.undo.length; $('#redo').disabled = !B.redo.length; };
const snap = () => JSON.stringify({ parts: B.c.parts, wires: B.c.wires });
function commit(before) { if (before === snap()) { B.rt = route(B.c); draw(); return; } B.undo.push(before); if (B.undo.length > 200) B.undo.shift(); B.redo = []; changed(); }
function changed() { stopTest(); B.res = null; B.err.clear(); B.pass = null; B.msg = null; rebuild(); undoState(); keepSave(); panel(); mark(1); }
function keepSave() { const c = clone(B.c); if (B.L.free) { save.free = c; store(); } else setRec(B.L, { c }); }
function timeTravel(from, to) { if (!from.length) return; snd('undo'); to.push(snap()); const v = Object.fromEntries(B.c.parts.map(p => [p.id, p.v])); B.c = JSON.parse(from.pop()); B.c.parts.forEach(p => { if ((p.t === 'IN' || p.t === 'CLK') && v[p.id] !== undefined) p.v = v[p.id]; }); B.sel.clear(); B.selW = -1; changed(); }
function rebuild() { flush(); B.c.wires = B.c.wires.filter(w => [w.from, w.to].every(s => { const [a, b] = splitPin(s), p = B.c.parts.find(q => q.id === a); return p && geo(p.t).pin[b]; })); B.sim = new Sim(B.c, B.sim); B.rt = route(B.c); const f = [B.sim.val]; B.osc = B.sim.settle(f) < 0; play(f); }

// 訊號一級一級播放。模擬早就算完，這裡只是把每一級依序畫出來
// tag：每一格是這次變化的第幾級、共幾級
function play(f, tag) { flush(); B.frames = f.length > 120 ? f.slice(0, 120) : f; B.tag = tag; B.fi = 0; if (calm.matches && !B.slow) { wave(1); flush(); draw(); waveView(); return; } wave(); draw(); if (B.frames.length > 1) B.tm = setTimeout(tick, B.slow ? SLOW : LIVE * pace()); }
function tick() { if (!B || B.fi >= B.frames.length - 1) return; const v = B.frames[B.fi]; do { B.fi++; wave(); } while (B.slow && B.frames[B.fi] === v && B.fi < B.frames.length - 1); draw(); if (B.fi < B.frames.length - 1) B.tm = setTimeout(tick, B.slow ? SLOW : LIVE * pace()); }
function flush() { clearTimeout(B.tm); while (B.fi < B.frames.length - 1) { B.fi++; wave(1); } }
function wave(quiet) { if (!B.L.wave || !B.sim) return; const v = B.frames[B.fi]; for (const u of B.sim.u) if (u.p.t === 'IN' || u.p.t === 'CLK' || u.p.t === 'OUT') { const a = (B.wave[u.id] = B.wave[u.id] || []); a.push(u.D.outs.length ? v[u.at] : B.sim.read(u.src[0], v)); if (a.length > 600) a.splice(0, 300); } if (!quiet) waveView(); }
const idle = n => { if (!B.L.wave) return; for (const k in B.wave) { const a = B.wave[k]; for (let i = 0; i < n; i++) a.push(a.at(-1)); } };
// 波形的每一段至少畫這麼長，連續的時脈才會一樣寬
const rest = () => { flush(); idle(Math.max(0, B.half - B.len)); }, took = n => { B.len = n; B.half = Math.min(40, Math.max(B.half, n + 1)); };
function setIn(set) { stopTest(); rest(); for (const k in set) B.sim.set(k, set[k]); const f = [B.sim.val]; B.osc = B.sim.settle(f) < 0; took(f.length); B.err.clear(); play(f); live(); }
function pulse() {
  snd('clock'); stopTest(); rest(); const f = [], tag = []; let bad = false;
  for (const v of B.sim.get('CLK') === 1 ? [0, 1, 0] : [1, 0]) { while (f.length && B.len < B.half) { f.push(f.at(-1)); tag.push(tag.at(-1)); B.len++; } const a = f.length; B.sim.set('CLK', v); f.push(B.sim.val); if (B.sim.settle(f) < 0) bad = true; took(f.length - a); for (let i = a; i < f.length; i++) tag.push([i - a, f.length - a - 1]); }
  B.osc = bad; play(f, tag); live();
}

function view() { const { x, y, k } = B.vp; $('#vp').setAttribute('transform', `translate(${x} ${y}) scale(${k})`); }
function fitView() { const e = $('.cvw'), r = { width: e.clientWidth, height: e.clientHeight }; if (!r.width) return; if (!B.c.parts.length) { B.vp = { k: 1, x: 0, y: 0 }; B.fit = 1; view(); return; } const b = bounds(B.c, 2), h = r.height - $('.bar').offsetHeight - 16, k = Math.min(1.25, r.width / b.w, h / b.h); B.vp = { k, x: (r.width - b.w * k) / 2 - b.x * k, y: (h - b.h * k) / 2 - b.y * k + 4 }; B.fit = 1; view(); }
function zoom(f, cx, cy) { const r = $('.cvw').getBoundingClientRect(); cx ??= r.width / 2; cy ??= r.height / 2; const k = Math.max(.3, Math.min(2.4, B.vp.k * f)), q = k / B.vp.k; B.vp = { k, x: cx - (cx - B.vp.x) * q, y: cy - (cy - B.vp.y) * q }; B.fit = 0; view(); }
function draw() {
  if (!B) return; const [lv, n] = B.tag ? B.tag[B.fi] : [B.fi, B.frames.length - 1]; paintCircuit($('#body'), B.c, B.sim, { val: B.frames[B.fi], routes: B.rt, sel: B.sel, selWire: B.selW, err: B.err, edit: 1, memo: B.memo });
  $('#fc').textContent = B.osc ? `第 ${lv} 級` : n > 0 ? `${lv} / ${n} 級` : '穩定'; const s = B.sel.size || B.selW >= 0, own = [...B.sel].some(i => !fixed(i)) || B.selW >= 0, T1 = B.L.tips && !stars(B.L);
  const t = T1 ? [B.c.parts.some(p => PARTS[p.t].per), B.c.wires.length > 0, false] : null, ti = t ? t.indexOf(false) : 0;
  const bar = s && own ? `<div class="float"><button id="del" data-snd="" title="刪除（Del）">刪除</button>${B.sel.size ? '<button id="dup" data-snd="" title="複製（Ctrl+D）">複製</button>' : ''}</div>` : '', html = B.osc ? '<div class="float warn">訊號停不下來：回授在來回跳</div>' : t && !B.busy ? `<ol class="float tips">${B.L.tips.map((q, i) => `<li class="${t[i] ? 'ok' : i === ti ? 'on' : ''}"><span class="mono">${i + 1}</span>${q}</li>`).join('')}</ol>` : '';
  if (B.fh !== html) { B.fh = html; $('#fl').innerHTML = html; } if (B.bh !== bar) { B.bh = bar; $('#sb').innerHTML = bar; const d = $('#del'), u = $('#dup'); if (d) d.onclick = removeSel; if (u) u.onclick = dupSel; }
}
function over(s = '') { const o = $('#over'); if (o.was !== s) { o.was = s; o.innerHTML = s; } }

// ── 下方：波形 ──
function waveView() { const el = $('#wv'); if (!el) return; const io = B.c.parts.filter(p => p.t === 'IN' || p.t === 'CLK' || p.t === 'OUT').slice(0, 8); el.innerHTML = drawWave(io.map(p => ({ n: label(p), out: p.t === 'OUT', d: B.wave[p.id] || [] })), el.clientWidth); }

// ── 右欄 ──
const cell = (v, cls = '') => `<td class="${cls} ${v === 1 ? 'v1' : ''}">${v === null || v === undefined ? '' : v === X ? '?' : v}</td>`;
const strOf = (o, ns) => (ns.some(n => o[n] === null || o[n] === undefined) ? '–' : ns.map(n => (o[n] > 1 ? '?' : o[n])).join(''));
const decOf = (o, ns) => { const v = num(ns.map(n => (o[n] === undefined ? X : o[n]))); return v === null ? '?' : ns.length > 1 ? String(v) : v; };
function cols(L) { // 欄位：輸入、應為、你的
  const ins = L.groups ? Object.entries(L.groups).map(([n, g]) => [n, r => decOf(r, g), g.length > 1]) : L.ins.filter(n => !(L.seq && L.seq[0].clk && n === 'CLK')).map(n => [n, r => r[n]]);
  const nm = L.outs.map(n => (L.lab && L.lab[n]) || n), outs = L.og ? Object.entries(L.og).map(([n, g]) => [n, r => decOf(r, g), g.length > 1]) : L.outs.length > 3 ? [[nm.every(n => n.length === 1) ? nm.join('') : `${nm[0]}…${nm.at(-1)}`, r => strOf(r, L.outs), 1]] : L.outs.map((n, i) => [nm[i], r => (r[n] === null ? '–' : r[n])]); return { ins, outs };
}
function panel() {
  const L = B.L, el = $('#panel'); if (L.free) return freePanel(); const { ins, outs } = cols(L), hasNote = !!L.seq, zh = /[\u4e00-\u9fff]/.test(L.eq), eqs = rec(L).km ? Object.values(rec(L).km) : [], hidden = B.list.filter(k => k.hide).length;
  el.innerHTML = `<div class="gb"><div class="eq ${zh ? 'zh' : L.eq.length > 34 ? 'long' : ''}">${fx(L.eq)}</div>${L.goal ? `<p class="goal">${L.goal}</p>` : ''}${eqs.length ? `<p class="mine">${eqs.map(esc).join('<br>')}</p>` : ''}</div><div id="hb"></div><div id="msg"></div>
    <div class="hd"><h2>${L.seq ? '測試順序' : '真值表'}</h2><small id="cnt">${hidden ? `共測 ${B.list.length} 種輸入` : ''}</small></div>
    <div class="tb" style="min-height:${Math.min(180, 56 + 27 * (B.list.length - hidden))}px"><table><thead><tr>${hasNote ? `<th rowspan="2" class="sp">${L.seq[0].clk ? '時脈' : '步驟'}</th>` : ''}${ins.length ? `<th colspan="${ins.length}" class="sp">輸入</th>` : ''}<th colspan="${outs.length}" class="sp">應為</th><th colspan="${outs.length}">你的</th><th></th></tr><tr>${ins.map(([n], i) => `<th class="${i === ins.length - 1 ? 'sp' : ''}">${n}</th>`).join('')}${[0, 1].map(s => outs.map(([n], i) => `<th class="${i === outs.length - 1 && !s ? 'sp' : ''}">${n}</th>`).join('')).join('')}<th></th></tr></thead><tbody class="${L.seq || L.groups ? '' : 'g4'}" id="tb"></tbody></table></div>
    <div class="acts"><button class="btn main" id="test" title="測試（T）">測試</button></div>`;
  $('#test').onclick = () => (B.busy ? stopTest() : runTest()); $('#tb').onclick = e => { const r = e.target.closest('tr'); if (r) jump(+r.dataset.r); }; rows(); live(); message(); hintView();
}
function rows() {
  const L = B.L, { ins, outs } = cols(L), cur = {}; const all = B.list, show = all.map((k, i) => i).filter(i => !all[i].hide || (B.res && B.res[i] && !B.res[i].ok)); let last = {};
  $('#tb').innerHTML = all.map((k, i) => { last = L.seq ? { ...last, ...k.set } : k.set; if (!show.includes(i)) return ''; const r = B.res && B.res[i], s = { ...last, ...(k.pulse ? { [k.pulse[0]]: k.pulse[1] } : {}) };
    return `<tr data-r="${i}" class="${i === B.cur ? 'cur' : ''} ${r && !r.ok ? 'bad' : ''}">${L.seq ? `<td class="zh i sp">${k.note}</td>` : ''}${ins.map(([, f, w], j) => cell(f(s), 'i' + (w ? ' w' : '') + (j === ins.length - 1 ? ' sp' : ''))).join('')}${outs.map(([, f, w], j) => cell(f(k.exp), 'o' + (w ? ' w' : '') + (j === outs.length - 1 ? ' sp' : ''))).join('')}${outs.map(([, f, w]) => (r ? cell(f(r.got), 'o' + (w ? ' w' : '')) : '<td></td>')).join('')}<td>${r ? (r.ok ? `<span class="y">${CHECK}</span>` : `<span class="x">${CROSS}</span>`) : ''}</td></tr>`; }).join('');
}
// 平常就把目前輸入那一列標出來，並填上現在的輸出
function live() {
  if (!B || B.L.free) { if (B) freePanel(); return; } if (B.L.seq || B.busy) return; const L = B.L, now = Object.fromEntries(L.ins.map(n => [n, B.sim.get(n)])), i = B.list.findIndex(k => L.ins.every(n => k.set[n] === now[n])); B.cur = i;
  $$('#tb tr').forEach(r => { r.classList.toggle('cur', +r.dataset.r === i); }); const r = $('#tb tr.cur'); if (r && !(B.res && B.res[i])) { const { ins, outs } = cols(L), got = Object.fromEntries(L.outs.map(n => [n, B.c.wires.some(w => w.to === n + '.a') ? B.sim.get(n) : null])); outs.forEach(([, f], j) => { r.children[ins.length + outs.length + j].textContent = L.outs.every(n => got[n] === null) ? '' : (v => (v === X ? '?' : v))(f(got)); }); $$('#tb tr:not(.cur)').forEach(q => { if (!(B.res && B.res[+q.dataset.r])) outs.forEach((_, j) => { q.children[ins.length + outs.length + j].textContent = ''; }); }); } peek(r);
}
function message() { const el = $('#msg'); if (!el) return; const m = B.msg; el.innerHTML = !m ? '' : m.ok ? `<div class="msg ok"><b>過關，${m.ic} 顆 IC${st3(m.stars, 10, C.ink)}</b><p>${m.text}</p>${m.think ? `<p class="think"><strong>想想看</strong>${fx(m.think)}</p>` : ''}</div>` : `<div class="msg no">${m.text}</div>`; const t = $('#test'); if (t && !B.busy) { if (m && m.ok) { t.textContent = '看回顧'; t.onclick = () => turn(B.L, 3); } else { t.textContent = '測試'; t.onclick = () => (B.busy ? stopTest() : runTest()); } } if (m) say(el.textContent); }
const peek = r => { const t = r && r.closest('.tb'); if (!t) return; const top = r.offsetTop - $('thead', t).offsetHeight, end = r.offsetTop + r.offsetHeight - t.clientHeight; if (t.scrollTop > top) t.scrollTop = top; else if (t.scrollTop < end) t.scrollTop = end; };
function driver(o) { const w = B.c.wires.find(q => q.to === o + '.a'); return w ? splitPin(w.from)[0] : null; }
// 點一列：組合電路直接切到那組輸入；循序電路從頭重播到那一步
function jump(i) {
  if (B.busy) return; snd('tap'); const L = B.L; if (!L.seq) { B.cur = i; setIn(B.list[i].set); if (B.res && B.res[i] && !B.res[i].ok) flag(i); return; }
  const T0 = new Sim(fresh(B.c)); for (let k = 0; k <= i; k++) runCheck(T0, B.list[k], null, k < i); adopt(T0); B.cur = i; play([B.sim.val]); if (B.res && B.res[i] && !B.res[i].ok) flag(i); rows();
}
function adopt(T0) { flush(); T0.u.forEach(u => { if (u.p.t === 'IN' || u.p.t === 'CLK') { const p = B.c.parts.find(q => q.id === u.id); if (p) p.v = u.p.v; } }); B.sim = new Sim(B.c, T0); }
function flag(i) { const r = B.res[i], e = r.was || B.list[i].exp; B.err.clear(); for (const o in e) if (e[o] !== null && r.got[o] !== e[o]) { B.err.add(o); const d = driver(o); if (d && PARTS[B.c.parts.find(p => p.id === d).t].kind !== 'io') B.err.add(d); } draw(); }

// ── 測試 ──
function stopTest() { if (!B || !B.busy) return; B.busy = 0; clearTimeout(B.tt); $('#test').textContent = '測試'; mark(1); B.res = null; rows(); }
function runTest(quiet) { // quiet：剛換頁過來，不用再掃光
  if (!B || B.L.free) return; clearTimeout(B.tt); stopRun(); flush(); const L = B.L; B.err.clear(); B.pass = null;
  const stop = t => { B.msg = { text: t }; snd('fail'); mark(1); message(); draw(); };
  const open1 = L.outs.filter(o => !B.c.wires.some(w => w.to === o + '.a')); if (open1.length) { open1.forEach(o => B.err.add(o)); return stop(`${open1.map(o => (L.lab && L.lab[o]) || o).join('、')} 還沒接線。`); }
  if (L.sync && B.c.parts.some(p => PARTS[p.t].seq && !B.c.wires.some(w => w.to === p.id + '.CLK' && w.from === 'CLK.y'))) return stop('每個 flip-flop 的 CLK 都要直接接到 CLK。');
  B.msg = null; B.busy = 1; B.res = []; mark(2); message(); $('#test').textContent = '停止'; B.wave = {};
  const T0 = new Sim(fresh(B.c)); B.sim = T0; B.frames = [T0.val]; B.tag = null; B.fi = 0; let i = 0; const cnt = $('#cnt'); B.cur = -1; rows(); cnt.className = ''; cnt.textContent = `0 / ${B.list.length}`;
  const done = () => {
    B.busy = 0; const bad = B.res.findIndex(r => !r.ok); if (bad >= 0) snd('fail'); adopt(T0); B.frames = [B.sim.val]; B.fi = 0;
    if (bad >= 0) { const k = B.list[bad], r = B.res[bad], e = r.was || k.exp; B.cur = bad; const nm = o => (L.lab && L.lab[o]) || o, w = Object.keys(e).filter(o => e[o] !== null && r.got[o] !== e[o]), at = /^\d+$/.test(k.note) ? '第 ' + k.note + ' 個時脈' : k.note;
      B.osc = r.t < 0; B.msg = { text: r.t < 0 ? '訊號停不下來，回授一直在來回跳。' : r.was ? `「${at}」不對：CLK 還沒上升，${w.slice(0, 3).map(nm).join('、')} 就先變了。輸出要等 CLK 上升才能變。` : `${L.seq ? `「${at}」不對` : '這一列不對'}：${w.slice(0, 3).map(o => `${nm(o)} 應為 ${k.exp[o]}，你的是 ${r.got[o] > 1 ? '？（還沒決定）' : r.got[o]}`).join('；')}。從框起來的地方往回查。` }; mark(1); rows(); flag(bad); peek($('#tb .bad')); cnt.className = 'no'; cnt.textContent = `通過 ${bad} / ${B.list.length}`; message(); return; }
    const s = score(L, fresh(B.c)), P = { c: clone(B.c), ic: s.ic, gates: s.gates, delay: s.delay }, n = rate(L, P); snd('pass', n); setRec(L, { stars: Math.max(stars(L), n), pass: P }); B.cur = -1; cnt.className = 'ok'; cnt.textContent = `通過 ${B.list.length} / ${B.list.length}`;
    B.msg = { ok: 1, ic: s.ic, stars: n, text: gap(L, P), think: n < 3 && L.hint[0] }; $('[data-s="3"]').disabled = false; rows(); draw(); message();
  };
  const next = () => {
    if (!B || !B.busy || B.dead) return; const f = [], r = runCheck(T0, B.list[i], f); B.res[i] = r; if (!B.list[i].hide || !r.ok) B.cur = i; if (!f.length) f.push(T0.val);
    const end = () => { if (!B || !B.busy) return; if (!B.list[i].hide) { rows(); peek($('#tb .cur')); } cnt.className = ''; cnt.textContent = `${i + 1} / ${B.list.length}`; if (!r.ok || i === B.list.length - 1) return done(); if (!calm.matches) snd('tick', i); i++; next(); };
    if (B.list[i].hide) { let k = i; while (r.ok && k < B.list.length - 1) { const q = runCheck(T0, B.list[++k]); B.res[k] = q; if (!q.ok) break; } i = k; return done(); }
    if (calm.matches) { for (const v of f) { B.frames = [v]; B.fi = 0; wave(1); } waveView(); return (B.tt = setTimeout(end, 0)); }
    if (!L.seq) { B.frames = [T0.val]; B.fi = 0; draw(); B.tt = setTimeout(end, B.slow ? 500 : (L.ins.length < 3 ? 260 : 90) * pace()); return; }
    let k = 0; const fr = () => { if (!B || !B.busy) return; do { B.frames = [f[k]]; B.fi = 0; wave(f[k + 1] === f[k]); k++; } while (f[k] === f[k - 1]); draw(); B.tt = k < f.length ? setTimeout(fr, B.slow ? 160 : 26 * pace()) : setTimeout(end, B.slow ? 300 : 90 * pace()); }; fr();
  }; B.tt = setTimeout(next, quiet ? 0 : sweep(1));
}
// 過關後說一句：離最簡還差多少
function gap(L, s) {
  const r = refOf(L), best = L.min === 0 ? '參考解' : '最簡', two = (a, b) => [s.gates > r.gates && a, s.delay > r.delay && b].filter(Boolean).join('、');
  if (s.ic > r.ic) return `${best}只要 ${r.ic} 顆 IC。`;
  if (rate(L, s) < 3) return `IC ${L.min === 0 ? '和參考解一樣少' : '已經最少'}。${two(`零件 ${s.gates} 個`, `延遲 ${s.delay} 級`)}，${best}是 ${two(`${r.gates} 個`, `${r.delay} 級`)}。`;
  return s.ic < r.ic ? `比參考解少 ${r.ic - s.ic} 顆 IC。` : s.gates < r.gates ? `比參考解少 ${r.gates - s.gates} 個零件。` : L.win || (L.min === 0 ? '和參考解一樣省。' : `已經最簡，用了 ${s.gates} 個零件。`);
}

// ── 自由工作台的右欄 ──
function freePanel() {
  const el = $('#panel'), c = B.c, ins = c.parts.filter(p => p.t === 'IN'), outs = c.parts.filter(p => p.t === 'OUT'), k = ics(c.parts), d = delayOf(c), comb = !c.parts.some(p => PARTS[p.t].seq || p.t === 'CLK') && d !== null && ins.length > 0 && ins.length < 5 && outs.length > 0 && outs.length < 5; let tb = '';
  if (comb) { const s = new Sim(fresh(c)), now = ins.map(p => p.v || 0).join(''); tb = `<div class="hd"><h2>真值表</h2></div><div class="tb"><table><thead><tr><th colspan="${ins.length}" class="sp">輸入</th><th colspan="${outs.length}">輸出</th></tr><tr>${ins.map((p, i) => `<th class="${i === ins.length - 1 ? 'sp' : ''}">${label(p)}</th>`).join('')}${outs.map(p => `<th>${label(p)}</th>`).join('')}</tr></thead><tbody class="g4" id="tb">${[...Array(1 << ins.length)].map((_, n) => { const b = bits(n, ins.length); ins.forEach((p, i) => s.set(p.id, b[i])); s.settle(); return `<tr data-r="${n}" class="${b.join('') === now ? 'cur' : ''}">${b.map((v, i) => cell(v, i === b.length - 1 ? 'sp' : '')).join('')}${outs.map(p => { const v = s.get(p.id); return cell(v === Z ? 'Z' : c.wires.some(w => w.to === p.id + '.a') ? v : '', 'o'); }).join('')}</tr>`; }).join('')}</tbody></table></div>`; }
  el.innerHTML = `<div class="hd"><h2>${k.total} 顆 IC，${k.gates} 個零件</h2><small>${d === null ? '有回授' : `延遲 ${d} 級`}</small></div>${tb}<div class="hd"><h2>Verilog</h2></div><pre class="v" tabindex="0">${esc(verilog(c, 'my_circuit').map(q => q[1]).join('\n'))}</pre>`;
  const t = $('#tb'); if (t) t.onclick = e => { const r = e.target.closest('tr'); if (r) { const b = bits(+r.dataset.r, ins.length); setIn(Object.fromEntries(ins.map((p, i) => [p.id, b[i]]))); } };
}

// ── 提示：打開後留在右欄，邊看邊接 ──
function hintPop() { B.hintOn = !B.hintOn; B.hint = Math.max(1, B.hint); hintView(); if (B.hintOn) $('#hb').scrollIntoView({ block: 'nearest' }); }
function hintView() {
  const L = B.L, el = $('#hb'), n = B.hint; $('#hint').setAttribute('aria-expanded', !!B.hintOn); if (!B.hintOn) { el.innerHTML = ''; return; }
  el.innerHTML = `<section class="pop" aria-label="提示"><p>${fx(L.hint[0])}</p>${n > 1 ? `<p class="f">${fx(L.hint[1])}</p>` : ''}<div><button class="btn" id="h1">${n > 1 ? '看電路圖' : '看式子'}</button></div></section>`;
  $('#h1').onclick = () => { if (B.hint > 1) solution(L); else { B.hint = 2; hintView(); $('#h1').focus(); } };
}
function solution(L) { const c = named(L, clone(refOf(L).c)), r = refOf(L); const s = new Sim(c); s.settle(); const b = bounds(c, 1.5); dialog(`參考解：${r.ic} 顆 IC`, `<svg class="big" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" role="img" aria-label="參考電路">${drawCircuit(c, s, {})}</svg>`, 1); }

// ── 操作 ──
const world = e => { const r = B.svg.getBoundingClientRect(); return [(e.clientX - r.left - B.vp.x) / B.vp.k, (e.clientY - r.top - B.vp.y) / B.vp.k]; };
const partAt = (x, y) => { for (let i = B.c.parts.length - 1; i >= 0; i--) { const p = B.c.parts[i], g = geo(p.t); if (x >= p.x * GRID && x <= (p.x + g.w) * GRID && y >= p.y * GRID && y <= (p.y + g.h) * GRID + 5) return p; } return null; };
const pinXY = s => { const [a, b] = splitPin(s), p = B.c.parts.find(q => q.id === a), q = geo(p.t).pin[b]; return [(p.x + q.x) * GRID, (p.y + q.y) * GRID, q]; };
function pinAt(x, y, r = 15, ok = () => true) { let best = null, bd = r / Math.min(1, B.vp.k); for (const p of B.c.parts) { const g = geo(p.t); for (const n in g.pin) { const q = g.pin[n], d = Math.hypot((p.x + q.x) * GRID - x, (p.y + q.y) * GRID - y), id = p.id + '.' + n; if (d < bd && ok(id, q)) { bd = d; best = { id, out: q.out }; } } } return best; }
const isTri = s => { const p = B.c.parts.find(q => q.id === splitPin(s)[0]); return p && p.t === 'TRI'; };
function dropPin(x, y, from) { // 能接的接腳：靠近就吸上去；放在零件上就接到第一個空的腳
  const ok = (id, q) => q.out !== from.out; const a = pinAt(x, y, 26, ok); if (a) return a; const p = partAt(x, y); if (!p) return null; const g = geo(p.t), D = PARTS[p.t];
  if (from.out) { const free = D.ins.filter(n => !B.c.wires.some(w => w.to === p.id + '.' + n)); return free.length && D.kind !== 'array' ? { id: p.id + '.' + free[0], out: 0 } : null; } return D.outs.length ? { id: p.id + '.' + D.outs[0], out: 1 } : null;
}
function join(a, b) { const from = a.out ? a.id : b.id, to = a.out ? b.id : a.id; if (B.c.wires.some(w => w.from === from && w.to === to)) return; if (!(isTri(from) && B.c.wires.filter(w => w.to === to).every(w => isTri(w.from)))) B.c.wires = B.c.wires.filter(w => w.to !== to); B.c.wires.push({ from, to }); }
const clash = (t, x, y, skip) => { const a = geo(t); return B.c.parts.some(p => { if (skip.has(p.id)) return false; const b = geo(p.t); return x < p.x + b.w + 2 && p.x < x + a.w + 2 && y < p.y + b.h + 1 && p.y < y + a.h + 1; }); };
function freeSpot(t, x, y, skip = new Set()) { for (let r = 0; r < 60; r++) for (let dx = -r; dx <= r; dx++) for (const dy of Math.abs(dx) === r ? [...Array(2 * r + 1)].map((_, i) => i - r) : [-r, r]) if (!clash(t, x + dx, y + dy, skip)) return [x + dx, y + dy]; return [x, y]; }
function newId(t) { const has = i => B.c.parts.some(p => p.id === i); if (t === 'CLK' && !has('CLK')) return 'CLK'; if (t === 'IN') for (const c of 'ABCDEGHIJKLMNP') if (!has(c)) return c; const pre = t === 'OUT' ? 'F' : t === 'IN' ? 'I' : t === 'CLK' ? 'CLK' : 'u'; let n = 1; while (has(pre + n)) n++; return pre + n; }
function addPart(t, wx, wy) { const before = snap(), g = geo(t), [x, y] = freeSpot(t, Math.round(wx / GRID - g.w / 2), Math.round(wy / GRID - g.h / 2)), p = { id: newId(t), t, x, y }; if (t === 'IN' || t === 'CLK') p.v = 0; if (PARTS[t].prog) p.prog = PARTS[t].prog(); B.c.parts.push(p); snd('drop'); B.sel = new Set([p.id]); B.selW = -1; B.fit = 0; commit(before); }
function removeSel() { const before = snap(); if (B.selW >= 0) B.c.wires.splice(B.selW, 1); const gone = [...B.sel].filter(i => !fixed(i)); B.c.parts = B.c.parts.filter(p => !gone.includes(p.id)); if (before !== snap()) snd('cut'); B.sel.clear(); B.selW = -1; commit(before); }
function dupSel() { const src = B.c.parts.filter(p => B.sel.has(p.id) && !fixed(p.id)); if (!src.length) return; const before = snap(), map = {}, all = new Set(); for (const p of src) { const [x, y] = freeSpot(p.t, p.x + 2, p.y + geo(p.t).h + 2), q = { ...clone(p), id: newId(p.t), x, y }; delete q.label; map[p.id] = q.id; all.add(q.id); B.c.parts.push(q); } B.c.wires.push(...B.c.wires.filter(w => map[splitPin(w.from)[0]] && map[splitPin(w.to)[0]]).map(w => { const a = splitPin(w.from), b = splitPin(w.to); return { from: map[a[0]] + '.' + a[1], to: map[b[0]] + '.' + b[1] }; })); snd('drop'); B.sel = all; B.selW = -1; commit(before); }
function ghost(t, x, y) { const g = geo(t), gx = Math.round(x / GRID - g.w / 2) * GRID, gy = Math.round(y / GRID - g.h / 2) * GRID; over(`<g transform="translate(${gx} ${gy})" opacity=".75" pointer-events="none">${drawPart({ id: t, t, v: 0, prog: PARTS[t].prog && PARTS[t].prog() }, () => null)}</g>`); }
function setPlace(t) { B.place = t; $$('.bin button').forEach(b => b.classList.toggle('on', b.dataset.k === t)); if (!t) over(); else if (B.at) ghost(t, ...B.at); }
function wireGhost(a, x, y) { const [ax, ay, q] = pinXY(a.id), d = dropPin(x, y, a); let [bx, by] = [x, y], ex = 0, ey = 0; if (d) { const e = pinXY(d.id); [bx, by] = e; ex = e[2].dx; ey = e[2].dy; } const L = Math.max(30, Math.hypot(bx - ax, by - ay) * .35);
  let rings = ''; for (const p of B.c.parts) { const g = geo(p.t); for (const n in g.pin) if (g.pin[n].out !== a.out) { const id = p.id + '.' + n, on = d && d.id === id; rings += `<circle cx="${(p.x + g.pin[n].x) * GRID}" cy="${(p.y + g.pin[n].y) * GRID}" r="${on ? 15 : 11.5}" fill="none" stroke="${C.white}" stroke-width="${on ? 3 : 1.6}" opacity="${on ? 1 : .7}"/>`; } }
  over(`<g pointer-events="none"><path d="M${ax} ${ay}C${ax + q.dx * L} ${ay + q.dy * L} ${bx + ex * L} ${by + ey * L} ${bx} ${by}" fill="none" stroke="${C.hi}" stroke-width="4.2" stroke-linecap="round"/>${rings}</g>`); }
function stopRun() { clearTimeout(B.clk); B.clk = 0; const r = $('#run'); if (r) r.setAttribute('aria-pressed', 'false'); }

function bindBoard() {
  const s = B.svg; let D = null, pinch = null, finger = false; const pts = new Map();
  const begin = e => { s.setPointerCapture(e.pointerId); };
  // 拖零件的每一格畫面。換到新的格子才重新找路，而且上次花多久，就至少隔兩倍的時間再找，慢的電腦才跟得上。其餘時候線只是跟著伸縮
  const follow = () => {
    if (!D || !B || D.k !== 'part') return; D.raf = 0; const t = performance.now();
    if (D.stale && t - (D.last || 0) > 2 * (D.cost || 0)) { B.rt = route(B.c); draw(); D.stale = 0; D.last = performance.now(); D.cost = D.last - t; D.from = new Map(D.at.map(([p]) => [p.id, [p.x * GRID, p.y * GRID]])); D.fx = D.dx * GRID; D.fy = D.dy * GRID; }
    if (D.from) nudge($('#body'), B.c, B.rt, D.from, D.mx - D.fx, D.my - D.fy); if (D.stale) D.raf = requestAnimationFrame(follow);
  };
  s.onpointerdown = e => {
    finger = e.pointerType === 'touch'; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; if (D && D.k === 'part') { D.at.forEach(([p, x, y]) => { p.x = x; p.y = y; }); B.rt = route(B.c); draw(); } D = null; over(); return; }
    document.activeElement && document.activeElement !== document.body && document.activeElement.blur(); const [x, y] = world(e); B.at = [x, y];
    if (e.button === 1) { D = { k: 'pan', x: e.clientX, y: e.clientY, vx: B.vp.x, vy: B.vp.y }; begin(e); e.preventDefault(); return; }
    if (B.place && e.button === 0) { const t = B.place; if (!e.shiftKey) setPlace(null); addPart(t, x, y); D = null; return; }
    if (B.busy) stopTest(); const pin = pinAt(x, y, e.pointerType === 'touch' ? 22 : 15);
    if (e.button === 2) return;
    if (B.arm) { const a = B.arm, d = dropPin(x, y, a); B.arm = null; over(); if (d) { const before = snap(); snd('wire'); join(a, d); commit(before); return; } }
    if (pin) { const w = pin.out ? -1 : B.c.wires.findIndex(q => q.to === pin.id); D = { k: 'wire', pin, w, x: e.clientX, y: e.clientY, before: snap() }; begin(e); return; }
    const xp = e.target.closest('[data-x]'), p = partAt(x, y); if (xp && p && p.prog) { const before = snap(); p.prog = [...p.prog]; p.prog[+xp.dataset.x] ^= 1; snd(p.prog[+xp.dataset.x] ? 'on' : 'off'); commit(before); return; }
    if (p) { if (e.shiftKey) { if (B.sel.has(p.id)) B.sel.delete(p.id); else B.sel.add(p.id); draw(); return; } const many = B.sel.has(p.id) ? B.sel : new Set([p.id]); D = { k: 'part', p, many, x: e.clientX, y: e.clientY, wx: x, wy: y, before: snap(), at: B.c.parts.filter(q => many.has(q.id)).map(q => [q, q.x, q.y]) }; begin(e); return; }
    const w = e.target.closest('[data-w]'); if (w) { B.selW = +w.dataset.w; B.sel.clear(); draw(); return; }
    if (B.sel.size || B.selW >= 0) { B.sel.clear(); B.selW = -1; draw(); } D = e.shiftKey ? { k: 'box', wx: x, wy: y } : { k: 'pan', x: e.clientX, y: e.clientY, vx: B.vp.x, vy: B.vp.y }; begin(e); s.classList.add('move');
  };
  s.onpointermove = e => {
    if (!B) return; if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = s.getBoundingClientRect(); zoom(d / pinch.d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch.d = d; return; }
    const [x, y] = world(e); B.at = [x, y]; if (B.place) { ghost(B.place, x, y); return; } if (B.arm) { wireGhost(B.arm, x, y); return; }
    if (!D) { const pin = pinAt(x, y), p = pin ? null : partAt(x, y); s.classList.toggle('wire', !!pin); s.classList.toggle('hot', !!p && (p.t === 'IN' || p.t === 'CLK')); if (pin) { const [a, b] = pinXY(pin.id); over(`<circle cx="${a}" cy="${b}" r="13" fill="none" stroke="${C.white}" stroke-width="2.4" pointer-events="none"/>`); B.ring = 1; } else if (B.ring) { over(); B.ring = 0; } return; }
    const far = Math.hypot(e.clientX - D.x, e.clientY - D.y) > 5;
    if (D.k === 'pan') { B.vp.x = D.vx + e.clientX - D.x; B.vp.y = D.vy + e.clientY - D.y; if (far) B.fit = 0; view(); }
    else if (D.k === 'wire') { if (!D.on && !far) return; if (!D.on) { D.on = 1; if (D.w >= 0) { const w = B.c.wires[D.w]; B.c.wires.splice(D.w, 1); D.src = { id: w.from, out: 1 }; B.sim = new Sim(B.c, B.sim); B.rt = route(B.c); B.frames = [B.sim.val]; B.fi = 0; draw(); } else D.src = D.pin; } wireGhost(D.src, x, y); }
    else if (D.k === 'part') { if (!D.on && !far) return; D.on = 1; s.classList.add('move'); const dx = Math.round((x - D.wx) / GRID), dy = Math.round((y - D.wy) / GRID); D.mx = x - D.wx; D.my = y - D.wy; if (dx !== D.dx || dy !== D.dy) { D.dx = dx; D.dy = dy; D.stale = 1; D.at.forEach(([p, a, b]) => { p.x = a + dx; p.y = b + dy; }); } if (!D.raf) D.raf = requestAnimationFrame(follow); }
    else if (D.k === 'box') { const [a, b, c, d] = [Math.min(x, D.wx), Math.min(y, D.wy), Math.abs(x - D.wx), Math.abs(y - D.wy)]; over(R(a, b, c, d, `fill="${C.white}" fill-opacity=".08" stroke="${C.white}" stroke-dasharray="6 5"`)); B.sel = new Set(B.c.parts.filter(p => { const g = geo(p.t); return p.x * GRID < a + c && (p.x + g.w) * GRID > a && p.y * GRID < b + d && (p.y + g.h) * GRID > b; }).map(p => p.id)); draw(); }
  };
  const up = e => {
    pts.delete(e.pointerId); if (pinch) { if (!pts.size) pinch = null; return; } s.classList.remove('move'); const Q = D; D = null; if (!Q || !B) return; const [x, y] = world(e);
    if (Q.k === 'wire') { if (!Q.on) { if (Q.w >= 0) { B.selW = Q.w; B.sel.clear(); draw(); } else { B.arm = Q.pin; wireGhost(Q.pin, x, y); } return; } over(); const d = dropPin(x, y, Q.src); if (d) join(Q.src, d); if (d || Q.w >= 0) snd(d ? 'wire' : 'cut'); commit(Q.before); }
    else if (Q.k === 'part') { if (Q.raf) cancelAnimationFrame(Q.raf); if (!Q.on) { if (Q.p.t === 'IN' || Q.p.t === 'CLK') { B.sel.clear(); B.selW = -1; if (B.L.free) B.sel.add(Q.p.id); if (Q.p.t === 'CLK') stopRun(); snd(Q.p.v ? 'off' : 'on'); setIn({ [Q.p.id]: Q.p.v ? 0 : 1 }); } else { B.sel = new Set([Q.p.id]); B.selW = -1; draw(); } return; }
      const skip = new Set(Q.many); for (const [p] of Q.at) { [p.x, p.y] = freeSpot(p.t, p.x, p.y, skip); skip.delete(p.id); } snd('drop'); commit(Q.before); }
    else if (Q.k === 'box') { over(); draw(); }
  };
  s.onpointerup = up; s.onpointercancel = e => { pts.delete(e.pointerId); pinch = null; if (D && D.before) { B.c = JSON.parse(D.before); rebuild(); } D = null; over(); s.classList.remove('move'); };
  s.oncontextmenu = e => { e.preventDefault(); if (finger) return; if (B.place || B.arm) { setPlace(null); B.arm = null; over(); return; } const [x, y] = world(e), pin = pinAt(x, y), w = e.target.closest('[data-w]'), p = partAt(x, y); const i = pin && !pin.out ? B.c.wires.findIndex(q => q.to === pin.id) : w ? +w.dataset.w : -1; if (i >= 0) { B.selW = i; B.sel.clear(); removeSel(); } else if (p && !fixed(p.id)) { B.sel = new Set([p.id]); B.selW = -1; removeSel(); } };
  s.onwheel = e => { e.preventDefault(); const r = s.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0013)), e.clientX - r.left, e.clientY - r.top); };
  // 從零件列表拖出來；只點一下則改成跟著游標，再點一次放下
  $$('.bin button').forEach(b => { b.onpointerdown = e => { if (e.button) return; e.preventDefault(); const t = b.dataset.k, x0 = e.clientX, y0 = e.clientY; let far = false; b.setPointerCapture(e.pointerId);
    b.onpointermove = q => { if (!far && Math.hypot(q.clientX - x0, q.clientY - y0) < 6) return; far = true; const r = s.getBoundingClientRect(), inside = q.clientX > r.left && q.clientX < r.right && q.clientY > r.top && q.clientY < r.bottom; if (inside) ghost(t, ...world(q)); else over(); };
    b.onpointerup = b.onpointercancel = q => { b.onpointermove = b.onpointerup = b.onpointercancel = null; b.blur(); over(); if (q.type === 'pointercancel') return; if (!far) { b.dataset.done = 1; setPlace(B.place === t ? null : t); return; } b.dataset.done = 1; const r = s.getBoundingClientRect(); if (q.type === 'pointerup' && q.clientX > r.left && q.clientX < r.right && q.clientY > r.top && q.clientY < r.bottom) addPart(t, ...world(q)); }; };
    b.onclick = () => { if (b.dataset.done) { delete b.dataset.done; return; } const r = s.getBoundingClientRect(); addPart(b.dataset.k, (r.width / 2 - B.vp.x) / B.vp.k, (r.height / 2 - B.vp.y) / B.vp.k); }; });
  $('#undo').onclick = () => timeTravel(B.undo, B.redo); $('#redo').onclick = () => timeTravel(B.redo, B.undo);
  $('#zi').onclick = () => zoom(1.2); $('#zo').onclick = () => zoom(1 / 1.2); $('#zf').onclick = fitView;
  $('#slow').onclick = e => { B.slow = !B.slow; e.currentTarget.setAttribute('aria-pressed', B.slow); }; const at = d => { clearTimeout(B.tm); B.fi = Math.max(0, Math.min(B.frames.length - 1, B.fi + d)); draw(); }; $('#pf').onclick = () => at(-1); $('#nf').onclick = () => at(1);
  if (B.hasClk) { const has = () => B.c.parts.some(p => p.t === 'CLK' && p.id === 'CLK'); $('#one').onclick = () => { stopRun(); if (has()) pulse(); }; $('#run').onclick = e => { if (B.clk) return stopRun(); if (!has()) return; stopTest(); e.currentTarget.setAttribute('aria-pressed', 'true'); const beat = () => { if (!B || !has()) return B && stopRun(); if (B.fi >= B.frames.length - 1) { const v = B.sim.get('CLK') === 1 ? 0 : 1; if (v) snd('clock'); setIn({ CLK: v }); } B.clk = setTimeout(beat, B.slow ? 700 : 620 * pace()); }; beat(); }; }
  if ($('#hint')) $('#hint').onclick = hintPop; if ($('#km')) $('#km').onclick = () => kmapTool(B.L); if ($('#clear')) $('#clear').onclick = () => { const before = snap(); if (B.c.parts.length) snd('cut'); B.c = { parts: [], wires: [] }; B.sel.clear(); B.selW = -1; commit(before); };
}
addEventListener('keydown', e => {
  if (modal.innerHTML) { if (e.key === 'Escape') { closeModal(); e.preventDefault(); } else if (e.key === 'Tab') { const f = $$('button,textarea,input,select,[tabindex]', modal).filter(q => !q.disabled && q.tabIndex >= 0 && q.getClientRects().length); if (!f.length) return; const a = f[0], z = f.at(-1); if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } } return; }
  if (!B || /TEXTAREA|INPUT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, onBtn = e.target.tagName === 'BUTTON'; let hit = true;
  if (c && k === 'z' && !e.shiftKey) timeTravel(B.undo, B.redo); else if (c && (k === 'y' || (k === 'z' && e.shiftKey))) timeTravel(B.redo, B.undo); else if (c && k === 'd') dupSel(); else if (c && k === 'a') { B.sel = new Set(B.c.parts.map(p => p.id)); draw(); } else if (c || e.altKey) hit = false;
  else if (k === 'delete' || k === 'backspace') removeSel(); else if (k === 'escape') { setPlace(null); B.arm = null; over(); B.sel.clear(); B.selW = -1; if (B.hintOn) hintPop(); draw(); }
  else if (/^[1-9]$/.test(k) && !B.L.free && B.keys[k - 1]) setPlace(B.keys[k - 1]); else if (k === ' ' && !onBtn) { if (B.hasClk) $('#one').click(); else $('#nf').click(); } else if (k === 't' && !B.L.free) { if (!B.busy) runTest(); } else if (k === 'f') fitView(); else if (k === 'k' && $('#km')) $('#km').click(); else if (k === 'h' && $('#hint')) hintPop(); else hit = false;
  if (hit) e.preventDefault();
});

// ── 卡諾圖 ──
function kmapTool(L) {
  const n = L.ins.length, G = [0, 1, 3, 2], rb = n >> 1, cb = n - rb, RN = 1 << rb, CN = 1 << cb, gray = k => (k === 1 ? [0, 1] : G), cellOf = (r, c) => gray(rb)[r] << cb | gray(cb)[c], S = B.kms = B.kms || {}; let o = L.outs[0], a = null, b = null, hov = -1;
  const table = [...Array(1 << n)].map((_, i) => spread(L.ins, i)), legal = i => !L.rows || L.rows.some(r => L.ins.every(k => r[k] === table[i][k])), f = i => (legal(i) ? L.f(table[i])[o] : X), cz = n === 4 ? 100 : 112, ox = 66, oy = 60, W = ox + CN * cz + 20, H = oy + RN * cz + 20;
  const term = q => { const s = L.ins.filter((_, i) => q.m >> (n - 1 - i) & 1).map(v => v + (q.v >> (n - 1 - L.ins.indexOf(v)) & 1 ? '' : "'")).join(n > 2 && L.ins.some(v => v.length > 1) ? '·' : ''); return s || '1'; },  has = (q, i) => (i & q.m) === q.v, all = [...table.keys()];
  const runs = on => { const k = on.length, r = []; if (on.every(Boolean)) return [[0, k, 0, 0]]; for (let i = 0; i < k; i++) if (on[i] && !on[i - 1]) { let j = i; while (on[j]) j++; r.push([i, j, 0, 0]); } if (k === 4 && on[0] && on[3] && r.length === 2) { r[0][2] = 1; r[1][3] = 1; } return r; };
  const loop = (q, col, dash, gi) => { const R1 = runs([...Array(RN)].map((_, r) => [...Array(CN)].some((_, c) => has(q, cellOf(r, c))))), C1 = runs([...Array(CN)].map((_, c) => [...Array(RN)].some((_, r) => has(q, cellOf(r, c))))), i = 7 + gi % 3 * 5; return R1.flatMap(([a1, b1, u, d]) => C1.map(([a2, b2, l, r]) => { const x = ox + a2 * cz + (l ? -30 : i), y = oy + a1 * cz + (u ? -30 : i), x2 = ox + b2 * cz + (r ? 30 : -i), y2 = oy + b1 * cz + (d ? 30 : -i); return R(x, y, x2 - x, y2 - y, `rx="18" fill="${col}" fill-opacity=".07" stroke="${col}" stroke-width="3.4" ${dash ? 'stroke-dasharray="9 6"' : ''} clip-path="url(#kc)"`); })).join(''); };
  const verdict = gs => { const on = all.filter(i => f(i) === 1), dc = all.filter(i => f(i) === X); if (!gs.length) return [0, '']; const z = gs.find(q => all.some(i => has(q, i) && f(i) === 0)); if (z) return [0, `${term(z)} 這圈包到 0：第 ${all.filter(i => has(z, i) && f(i) === 0).join('、')} 格`]; const miss = on.filter(i => !gs.some(q => has(q, i))); if (miss.length) return [0, `還有 1 沒圈到：第 ${miss.join('、')} 格`];
    const best = minSOP(n, on, dc), big = gs.find(q => !best.prime.some(p => p.v === q.v && p.m === q.m)); if (big) return [0, `${term(big)} 這圈還能放大`]; if (gs.length > best.cubes.length) return [0, '少一圈也能蓋滿']; const lit = gs.reduce((s, q) => s + q.m.toString(2).split('1').length - 1, 0); return lit > best.cubes.lit ? [0, '換個圈法會更短'] : [1, '最簡 SOP']; };
  openModal(`<div class="full paper" role="dialog" aria-modal="true" aria-label="卡諾圖"><header class="top"><span class="back"><span>卡諾圖　${L.id} ${L.name}</span></span><span></span><div class="tools"><button class="btn main" id="kx">帶回工作墊</button></div></header><main class="km"><div class="tb" id="kt"></div><div><svg class="kmap" viewBox="0 0 ${W} ${H}" style="max-width:min(${W * 1.1}px,calc((100dvh - 190px)*${(W / H).toFixed(3)}))" id="kv"></svg><p class="tip">拖曳圈出 1、2、4、8 格，圈愈大，式子愈短。拖出邊界會從另一邊繞回來。${all.some(i => !legal(i)) ? '<br>X 是用不到的輸入，當 0 或 1 都行。' : ''}</p></div><div id="kr"></div></main></div>`);
  const paint = () => { const gs = S[o] = S[o] || [], gz = k => (k === 1 ? ['0', '1'] : ['00', '01', '11', '10']);
    $('#kt').innerHTML = `<table><thead><tr>${L.ins.map((q, i) => `<th class="${i === n - 1 ? 'sp' : ''}">${q}</th>`).join('')}<th>${(L.lab && L.lab[o]) || o}</th></tr></thead><tbody class="g4">${all.map(i => `<tr class="${i === hov ? 'cur' : ''}">${L.ins.map((q, j) => cell(table[i][q], j === n - 1 ? 'sp' : '')).join('')}<td class="o ${f(i) === 1 ? 'v1' : ''}">${f(i) === X ? 'X' : f(i)}</td></tr>`).join('')}</tbody></table>`;
    const big = L.ins.slice(0, rb).join(''), sm = L.ins.slice(rb).join(''), tx = (x, y, s, z, w = 400, c = C.ink, an = 'middle') => T(x, y, s, `class="m" font-size="${z}" font-weight="${w}" text-anchor="${an}" fill="${c}"`);
    $('#kv').innerHTML = `<defs><clipPath id="kc"><rect x="${ox - 12}" y="${oy - 12}" width="${CN * cz + 24}" height="${RN * cz + 24}"/></clipPath></defs>${LN(`M${ox - 44} ${oy - 44}L${ox} ${oy}`, C.ink, 1.6)}${tx(ox - 14, oy - 32, sm, 16, 600, C.ink, 'start')}${tx(ox - 26, oy - 4, big, 16, 600, C.ink, 'end')}${gz(cb).map((s, c) => tx(ox + (c + .5) * cz, oy - 12, s, 17, 600)).join('')}${gz(rb).map((s, r) => tx(ox - 26, oy + (r + .5) * cz + 6, s, 17, 600)).join('')}
      ${[...Array(RN)].flatMap((_, r) => [...Array(CN)].map((_, c) => { const i = cellOf(r, c), v = f(i); return R(ox + c * cz, oy + r * cz, cz, cz, `fill="${i === hov ? C.deep : '#fff'}" stroke="${C.line}" stroke-width="1.6"`) + tx(ox + c * cz + 31, oy + r * cz + 37, i, 12, 400, '#6B7F79') + tx(ox + (c + .5) * cz, oy + (r + .5) * cz + 11, v === X ? 'X' : v, 30, v === 1 ? 600 : 400, v === 1 ? C.ink : '#7C8F89'); })).join('')}${R(ox, oy, CN * cz, RN * cz, `fill="none" stroke="${C.ink}" stroke-width="2"`)}${gs.map((q, i) => loop(q, GROUP[i % 6], i % 6 > 2, i)).join('')}${a ? loop(cube(a, b), C.ink, 1, 0) : ''}`;
    const [ok, t] = verdict(gs), zero = all.every(i => f(i) !== 1), sop = `${(L.lab && L.lab[o]) || o} = ${gs.map(term).join(' + ') || (zero ? '0' : '…')}`; $('#kr').innerHTML = `${L.outs.length > 1 ? `<div class="pick" role="group" aria-label="輸出">${L.outs.map(q => `<button data-o="${q}" aria-pressed="${q === o}">${(L.lab && L.lab[q]) || q}</button>`).join('')}</div>` : ''}<h2 style="font-size:18px;margin-bottom:10px">你圈的組</h2>${gs.map((q, i) => `<div class="gr"><i style="border-color:${GROUP[i % 6]};${i % 6 > 2 ? 'border-style:dashed' : ''}"></i><div><b>${esc(term(q))}</b><small>${q.m ? L.ins.filter((_, j) => q.m >> (n - 1 - j) & 1).map(v => `${v} 固定是 ${q.v >> (n - 1 - L.ins.indexOf(v)) & 1}`).join('，') : '全部都包進來'}</small></div><button data-d="${i}" data-snd="cut" aria-label="刪掉 ${esc(term(q))}">${CROSS}</button></div>`).join('') || '<p class="tip">還沒有圈。</p>'}<div class="sop"><div class="m">${esc(sop)}</div><span class="${ok ? 'ok' : 'no'}">${esc(t)}</span></div>`;
    $$('[data-o]').forEach(q => { q.onclick = () => { o = q.dataset.o; paint(); }; }); $$('[data-d]').forEach(q => { q.onclick = () => { gs.splice(+q.dataset.d, 1); paint(); }; }); };
  // 游標在第幾列第幾欄；超出邊界一格以內，代表要繞到另一邊
  const hit = e => { const r = $('#kv').getBoundingClientRect(), k = W / r.width; return [Math.floor(((e.clientY - r.top) * k - oy) / cz), Math.floor(((e.clientX - r.left) * k - ox) / cz)]; }, inside = ([r, c]) => r >= 0 && r < RN && c >= 0 && c < CN, clip = ([r, c]) => [Math.max(-1, Math.min(RN, r)), Math.max(-1, Math.min(CN, c))], kv = $('#kv');
  // 包住起點到游標這塊範圍的最小一圈
  const cube = (p, q) => { let v = -1, m = (1 << n) - 1; for (let r = Math.min(p[0], q[0]); r <= Math.max(p[0], q[0]); r++) for (let c = Math.min(p[1], q[1]); c <= Math.max(p[1], q[1]); c++) { const i = cellOf((r + RN) % RN, (c + CN) % CN); if (v < 0) v = i; m &= ~(v ^ i); } return { v: v & m, m }; };
  kv.onpointerdown = e => { const h = hit(e); if (!inside(h)) return; kv.setPointerCapture(e.pointerId); a = b = h; paint(); }; kv.onpointermove = e => { const h = hit(e); if (a) { const q = clip(h); if (q[0] !== b[0] || q[1] !== b[1]) { b = q; paint(); } return; } const i = inside(h) ? cellOf(...h) : -1; if (i !== hov) { hov = i; paint(); } }; kv.onpointerleave = () => { if (!a && hov >= 0) { hov = -1; paint(); } };
  kv.onpointerup = () => { if (!a) return; const q = cube(a, b), gs = S[o], i = gs.findIndex(g => g.v === q.v && g.m === q.m); if (i >= 0) gs.splice(i, 1); else gs.push(q); snd(i >= 0 ? 'cut' : 'ring'); a = b = null; paint(); }; kv.onpointercancel = () => { a = b = null; paint(); };
  $('#kx').onclick = () => { const km = {}; for (const q of L.outs) if ((S[q] || []).length) km[q] = `${(L.lab && L.lab[q]) || q} = ${S[q].map(term).join(' + ')}`; setRec(L, { km }); closeModal(); if (B) panel(); }; paint(); $('#kx').focus();
}

// ── 開機。改版重新載入時，回到原來的畫面 ──
{
  const hot = window.claude?.hot, start = d => { if (d && typeof d.step === 'number') step = d.step; render(); };
  hot?.snapshot?.(() => ({ step })); if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
}
