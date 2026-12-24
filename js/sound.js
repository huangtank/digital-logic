// 設定值與聲音。聲音全部用 Web Audio 當場合成，沒有音檔。

// ── 設定：和進度分開存，清除進度不會動到它 ──
const PKEY = 'digital-logic-pref';
const pref = { sfx: 70, music: 40, mute: 0, motion: null, speed: 1 }; // motion：null 跟著系統；speed：0 慢、1 一般、2 快
try {
  const d = JSON.parse(localStorage.getItem(PKEY)) || {};
  for (const k of ['sfx', 'music']) if (Number.isFinite(d[k])) pref[k] = Math.max(0, Math.min(100, Math.round(d[k])));
  for (const [k, ok] of [['mute', [0, 1]], ['motion', [0, 1]], ['speed', [0, 1, 2]]]) if (ok.includes(d[k])) pref[k] = d[k];
} catch { /* 沒有設定就用預設 */ }
const still = matchMedia('(prefers-reduced-motion:reduce)');
const calm = { get matches() { return pref.motion === null ? still.matches : !pref.motion; } }; // 要不要省略動畫
const pace = () => [2, 1, .5][pref.speed]; // 訊號播放時間的倍數
// 改一項設定：馬上生效、存起來，並通知畫面：addEventListener('pref', …)
function setPref(k, v) {
  pref[k] = v; try { localStorage.setItem(PKEY, JSON.stringify(pref)); } catch { /* 存不進去就只留在這次 */ }
  applyPref(); dispatchEvent(new Event('pref'));
}
const loud = v => (v / 100) ** 1.7; // 滑桿走一格，聽起來也差不多是一格
function applyPref() {
  document.documentElement.classList.toggle('calm', calm.matches); if (!rig) return;
  const to = (node, v) => node.gain.setTargetAtTime(v, rig.ac.currentTime, .03);
  to(rig.sfx, loud(pref.sfx)); to(rig.music, loud(pref.music)); to(rig.main, pref.mute ? 0 : 1); tune(pref.music > 0 && !pref.mute && !document.hidden);
}

// ── 混音台：音效和音樂各一條，合起來經過總音量、防爆音、電表，再到喇叭 ──
let rig = null;
function mixer(ac) {
  const G = v => { const g = ac.createGain(); g.gain.value = v; return g; }, r = { ac, sfx: G(1), music: G(1), main: G(1), echo: G(.42), meter: ac.createAnalyser() }, lim = ac.createDynamicsCompressor();
  lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .12; r.meter.fftSize = 1024;
  r.sfx.connect(r.main); r.music.connect(r.main); r.main.connect(lim); lim.connect(r.meter); r.meter.connect(ac.destination);
  const d = ac.createDelay(1), back = G(.34), f = ac.createBiquadFilter(); d.delayTime.value = STEP * 1.5; f.type = 'lowpass'; f.frequency.value = 1700; // 音樂用的回聲
  r.echo.connect(d); d.connect(f); f.connect(back); back.connect(d); f.connect(r.music);
  r.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = r.noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  return r;
}
// 瀏覽器要等玩家點過或按過鍵，才准網頁出聲
function wake() {
  if (!rig) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { rig = mixer(new A({ latencyHint: 'interactive' })); } catch { return; } applyPref(); }
  if (rig.ac.state !== 'running' && !document.hidden) rig.ac.resume().catch(() => { /* 還沒准，下次點擊再試 */ });
}
for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(e, wake, true);
document.addEventListener('visibilitychange', () => { if (!rig) return; (document.hidden ? rig.ac.suspend() : rig.ac.resume()).catch(() => { /* 不要緊 */ }); applyPref(); });

// ── 兩種發聲的方法，音效和音樂都用它們組成 ──
const hz = m => 440 * 2 ** ((m - 69) / 12); // MIDI 音高 → 頻率
const fades = (g, t, { a, d, peak, even }) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + a); if (even) g.linearRampToValueAtTime(0, t + d); else g.exponentialRampToValueAtTime(.0001, t + Math.max(d, a + .01)); };
// 一個音。f 頻率、to 滑到多少、d 幾秒、g 大小、at 幾秒後開始、a 起音、lp 低通、pan 左右、even 平均淡出
function tone(f, { to = f, d = .12, g = .2, type = 'sine', at = 0, a = .003, lp, pan, even, out = rig.sfx, time = rig.ac.currentTime } = {}) {
  const { ac } = rig, t = time + at, o = ac.createOscillator(), e = ac.createGain(); let last = e; o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d);
  fades(e.gain, t, { a, d, peak: g, even }); o.connect(e);
  if (lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; last.connect(q); last = q; }
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; last.connect(p); last = p; }
  for (const q of [].concat(out)) last.connect(q); o.start(t); o.stop(t + d + .05); o.onended = () => last.disconnect();
}
// 一段沙沙聲。f 是濾波的中心頻率，可以滑到 to；q 愈大愈像一個音
function hiss({ f = 1200, to = f, q = .8, d = .08, g = .2, at = 0, a = .002, type = 'bandpass', out = rig.sfx, time = rig.ac.currentTime } = {}) {
  const { ac } = rig, t = time + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), e = ac.createGain(); s.buffer = rig.noise; s.loop = true;
  b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + d);
  fades(e.gain, t, { a, d, peak: g }); s.connect(b); b.connect(e); e.connect(out); s.start(t, Math.random() * .8); s.stop(t + d + .05); s.onended = () => e.disconnect();
}

// ── 音效 ──
const SFX = {
  tap() { hiss({ f: 2800, q: 1.4, d: .02, g: .3 }); tone(560, { to: 400, d: .05, g: .13, type: 'triangle' }); }, // 按鈕
  on() { hiss({ f: 3400, q: 1.6, d: .018, g: .34 }); tone(620, { to: 930, d: .07, g: .2, type: 'triangle' }); }, // 0 變 1
  off() { hiss({ f: 2000, q: 1.6, d: .022, g: .34 }); tone(620, { to: 400, d: .08, g: .2, type: 'triangle' }); }, // 1 變 0
  drop() { hiss({ f: 900, q: .7, d: .035, g: .36 }); tone(210, { to: 130, d: .09, g: .32 }); }, // 零件放到墊子上
  wire() { hiss({ f: 4200, q: 2, d: .014, g: .24 }); tone(hz(76), { d: .16, g: .2, type: 'triangle', lp: 3000 }); tone(hz(83), { d: .2, g: .15, type: 'triangle', lp: 3000, at: .045 }); }, // 接上一條線
  cut() { hiss({ f: 1500, q: 1, d: .03, g: .36 }); tone(500, { to: 230, d: .1, g: .19, type: 'triangle' }); }, // 拆掉
  undo() { tone(430, { d: .05, g: .15, type: 'triangle' }); tone(360, { d: .07, g: .15, type: 'triangle', at: .05 }); },
  tick(i = 0) { const k = i % 18, j = k > 9 ? 18 - k : k; hiss({ f: 3000, q: 3, d: .012, g: .22 }); tone(hz(69 + [0, 2, 5, 7, 9][j % 5] + (j > 4 ? 12 : 0)), { d: .06, g: .09, type: 'triangle', lp: 2600 }); }, // 測完第 i 列
  clock() { hiss({ f: 1900, q: 3, d: .012, g: .2 }); }, // 時脈
  pass(n = 3) { [62, 66, 69, 74].forEach((m, i) => { tone(hz(m), { d: .5, g: .17, type: 'triangle', lp: 2600, at: i * .075 }); }); [81, 86, 90].slice(0, n).forEach((m, i) => { tone(hz(m), { d: .7, g: .13, at: .42 + i * .15 }); tone(hz(m) * 2.01, { d: .25, g: .035, at: .42 + i * .15 }); }); }, // 過關；幾顆星就叮幾下
  fail() { tone(hz(55), { d: .22, g: .25, type: 'triangle', lp: 900 }); tone(hz(50), { d: .34, g: .27, type: 'triangle', lp: 800, at: .13 }); },
  yes() { tone(hz(74), { d: .2, g: .18, type: 'triangle', lp: 3000 }); tone(hz(81), { d: .34, g: .18, type: 'triangle', lp: 3000, at: .08 }); }, // 答對
  no() { tone(hz(57), { d: .16, g: .22, type: 'triangle', lp: 900 }); tone(hz(53), { d: .24, g: .22, type: 'triangle', lp: 900, at: .1 }); }, // 答錯
  ring() { tone(340, { to: 720, d: .09, g: .2 }); hiss({ f: 2600, q: 2, d: .016, g: .16, at: .06 }); }, // 卡諾圖圈好一組
  slide(s = .3) { hiss({ f: 900, to: 2600, q: .6, d: s, g: .16, a: s * .35 }); }, // 換步驟，s 是秒數
  enter(s = .6) { hiss({ f: 260, to: 2400, q: .9, d: s, g: .24, a: s * .5 }); tone(110, { to: 330, d: s, g: .2, a: s * .4 }); }, // 進關卡
  leave(s = .45) { hiss({ f: 2200, to: 260, q: .9, d: s, g: .22, a: s * .15 }); tone(330, { to: 120, d: s, g: .17, a: s * .15 }); }, // 退出來
};
let sndLast = '', sndAt = 0;
function snd(name, x) {
  const now = performance.now(); if (!rig || pref.mute || !pref.sfx || document.hidden || !SFX[name] || (name === sndLast && now - sndAt < 25)) return;
  sndLast = name; sndAt = now; SFX[name](x);
}

// ── 音樂：一個 4-bit 計數器在彈琴 ──
// 每數一次只有一個位元由 0 變 1，就由那個位元彈一個音：Q0 最高、最常響，Q3 最低、16 拍一次。數完一輪換一個和弦
const STEP = .36;
const CHORDS = [
  { bass: 38, pad: [57, 61, 66], q: [[81, 78], [76, 74], [73, 69]] }, { bass: 35, pad: [57, 62, 66], q: [[78, 81], [76, 73], [74, 69]] },
  { bass: 43, pad: [59, 62, 66], q: [[81, 83], [78, 74], [71, 74]] }, { bass: 45, pad: [55, 62, 64], q: [[76, 81], [74, 76], [69, 71]] },
];
let tuneN = 0, tuneAt = 0, tuneTimer = 0;
function tune(on) {
  if (!on) { clearInterval(tuneTimer); tuneTimer = 0; return; } if (tuneTimer) return;
  const ahead = () => { const t = rig.ac.currentTime; if (tuneAt < t) tuneAt = t + .05; for (; tuneAt < t + .6; tuneAt += STEP) count(tuneN++, tuneAt); };
  tuneTimer = setInterval(ahead, 150); ahead();
}
function count(n, time) {
  const s = n % 16, c = CHORDS[(n >> 4) % 4], bit = s ? Math.log2(s & -s) : 4, pan = [.35, -.3, .1][bit];
  if (bit === 4) { tone(hz(c.bass), { d: 3.4, g: .3, a: .03, out: rig.music, time }); c.pad.forEach((m, i) => { tone(hz(m), { d: 7.6, g: .055, a: 2.2, even: 1, type: 'triangle', lp: 760, pan: (i - 1) * .5, out: rig.music, time }); }); }
  else if (bit === 3) tone(hz(c.bass + 12), { d: 2, g: .13, a: .02, out: rig.music, time });
  else if (bit || Math.random() < .62) { const m = c.q[bit][n >> bit + 1 & 1], g = [.05, .085, .1][bit], out = [rig.music, rig.echo]; tone(hz(m), { d: 1.15, g, type: 'triangle', lp: 2200, pan, out, time }); tone(hz(m + 12), { d: .4, g: g * .18, pan, out, time }); }
}

// 目前喇叭輸出的大小，0 到 1。給設定畫面的電表用
const vuBuf = new Uint8Array(1024);
function vu() { if (!rig) return 0; rig.meter.getByteTimeDomainData(vuBuf); let m = 0; for (const v of vuBuf) m = Math.max(m, Math.abs(v - 128)); return Math.min(1, m / 90); }

still.addEventListener('change', applyPref); applyPref();
