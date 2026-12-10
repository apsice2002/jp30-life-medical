/**
 * Web Audio API 遊戲手感音效引擎（Animal Crossing 療癒木琴／鈴錢＋RPG 打擊感）
 * 零外部音檔、離線可用、溫和不蓋過日語 TTS 語音
 */

let audioCtx = null;
let sfxEnabled = true;
let lastFootstepAt = 0;

// 連擊升調音階（五聲音階＋高八度，愈連擊愈清脆愉悅）
const COMBO_FREQS = [
  523.25, // 1: C5
  587.33, // 2: D5
  659.25, // 3: E5
  783.99, // 4: G5
  880.0,  // 5: A5
  1046.5, // 6: C6
  1174.66, // 7: D6
  1318.51, // 8: E6
  1567.98, // 9: G6
  1760.0,  // 10+: A6
];

export function setSfxEnabled(enabled) {
  sfxEnabled = Boolean(enabled);
}

export function isSfxEnabled() {
  return sfxEnabled;
}

function getCtx() {
  if (!sfxEnabled || typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) {
    try {
      audioCtx = new AC();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({
  freq = 440,
  endFreq = null,
  type = 'sine',
  gain = 0.1,
  duration = 0.14,
  delay = 0,
}) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.linearRampToValueAtTime(gain, now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * 連擊升調清脆木琴音（1 Combo = Do, 2 = Re, 3 = Mi...）
 */
export function playComboChime(combo = 1) {
  const idx = Math.max(0, Math.min(COMBO_FREQS.length - 1, combo - 1));
  const baseFreq = COMBO_FREQS[idx];
  playTone({ freq: baseFreq, type: 'triangle', gain: 0.12, duration: 0.18 });
  if (combo >= 3) {
    playTone({ freq: baseFreq * 1.5, type: 'sine', gain: 0.06, duration: 0.2, delay: 0.04 });
  }
}

/**
 * 秒答「会心の一撃」暴擊特效音
 */
export function playCritHit() {
  playTone({ freq: 240, endFreq: 90, type: 'triangle', gain: 0.14, duration: 0.1 });
  playTone({ freq: 783.99, type: 'triangle', gain: 0.11, duration: 0.14, delay: 0.03 });
  playTone({ freq: 1046.5, type: 'sine', gain: 0.12, duration: 0.16, delay: 0.08 });
  playTone({ freq: 1567.98, type: 'sine', gain: 0.1, duration: 0.24, delay: 0.13 });
}

/**
 * 答錯或受擊低沉悶響
 */
export function playWrongThud() {
  playTone({ freq: 185, endFreq: 110, type: 'sawtooth', gain: 0.07, duration: 0.18 });
  playTone({ freq: 140, endFreq: 85, type: 'triangle', gain: 0.1, duration: 0.22, delay: 0.06 });
}

/**
 * 必殺技滿格提示音
 */
export function playUltimateReady() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    playTone({ freq: f, type: 'sine', gain: 0.08, duration: 0.16, delay: i * 0.045 });
  });
}

/**
 * 施放必殺技音效
 */
export function playUltimateCast() {
  const notes = [587.33, 783.99, 987.77, 1174.66, 1567.98];
  notes.forEach((f, i) => {
    playTone({ freq: f, type: 'triangle', gain: 0.1, duration: 0.22, delay: i * 0.05 });
  });
}

/**
 * 動森風輕巧腳步波波聲（自動節流避免過密）
 */
export function playFootstep(zone = 'clinic') {
  const nowMs = Date.now();
  if (nowMs - lastFootstepAt < 210) return;
  lastFootstepAt = nowMs;

  if (zone === 'clinic') {
    // 溫暖木地板輕響
    playTone({ freq: 310, endFreq: 190, type: 'sine', gain: 0.045, duration: 0.055 });
  } else {
    // 小鎮草地石板輕踏
    playTone({ freq: 420, endFreq: 260, type: 'triangle', gain: 0.04, duration: 0.05 });
  }
}

/**
 * 擺放／翻轉傢俱的木頭波音
 */
export function playFurniturePlace() {
  playTone({ freq: 340, endFreq: 520, type: 'sine', gain: 0.1, duration: 0.09 });
  playTone({ freq: 680, type: 'triangle', gain: 0.07, duration: 0.12, delay: 0.06 });
}

/**
 * 獲得日幣（鈴錢）清脆叮噹聲
 */
export function playCoinJingle() {
  playTone({ freq: 987.77, type: 'sine', gain: 0.09, duration: 0.11 });
  playTone({ freq: 1318.51, type: 'sine', gain: 0.11, duration: 0.22, delay: 0.075 });
}

/**
 * 戰鬥勝利／升級溫暖號角
 */
export function playVictoryFanfare() {
  const seq = [
    { f: 523.25, d: 0.13, t: 0 },
    { f: 659.25, d: 0.13, t: 0.11 },
    { f: 783.99, d: 0.13, t: 0.22 },
    { f: 1046.5, d: 0.34, t: 0.34 },
  ];
  seq.forEach((n) => {
    playTone({ freq: n.f, type: 'triangle', gain: 0.11, duration: n.d, delay: n.t });
  });
}

/**
 * 輕快互動氣泡波音
 */
export function playBubblePop() {
  playTone({ freq: 480, endFreq: 760, type: 'sine', gain: 0.07, duration: 0.08 });
}

/**
 * 在指定容器內噴發飄浮傷害／獎勵文字
 */
export function spawnFloatingText(container, text, variant = 'damage', xPct = 50, yPct = 40) {
  if (!container) return;
  const el = document.createElement('div');
  el.className = `juice-float juice-${variant}`;
  el.textContent = text;
  el.style.left = `${xPct}%`;
  el.style.top = `${yPct}%`;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 950);
}

/**
 * 在指定容器內噴發勝利彩紙粒子
 */
export function spawnConfetti(container, count = 24) {
  if (!container) return;
  const colors = ['#F59E0B', '#10B981', '#38BDF8', '#F472B6', '#A78BFA', '#FBBF24'];
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'juice-confetti';
    const color = colors[i % colors.length];
    const left = 15 + Math.random() * 70;
    const dx = (Math.random() - 0.5) * 160;
    const dy = -60 - Math.random() * 110;
    const rot = Math.round(Math.random() * 540 - 270);
    dot.style.left = `${left}%`;
    dot.style.top = '52%';
    dot.style.background = color;
    dot.style.setProperty('--dx', `${dx}px`);
    dot.style.setProperty('--dy', `${dy}px`);
    dot.style.setProperty('--rot', `${rot}deg`);
    container.appendChild(dot);
    setTimeout(() => dot.remove(), 1150);
  }
}
