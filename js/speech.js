/**
 * Web Speech API 封裝模組
 * - 自動偵測並優先選用本機離線 ja-JP 語音（Kyoko / Otoya / Haruka 等），排除易無聲語音
 * - 避免無播放時誤呼叫 cancel()；若剛 cancel 過則延遲 60ms 避開 Chromium/WebKit 吞音 bug
 * - 保留 Utterance 參照防 GC 回收
 * - 1.5 秒無聲自動切換備用語音（必含「系統預設 ja-JP」備援）重試
 * - 支援單詞播放與連續盲聽播放（每詞 2 遍、間隔 1.5 秒）
 */

export const SYSTEM_DEFAULT_VOICE_URI = '__default__';

const PREFERRED_LOCAL_NAMES = [
  'kyoko',
  'otoya',
  'haruka',
  'hattori',
  'o-ren',
  'sayaka',
  'ayumi',
  'ichiro',
  'nanami',
  'keita',
  '日本語',
];

// iOS/macOS 內建容易在 Web Speech API 靜音或變聲的語音清單
const AVOID_VOICE_KEYWORDS = [
  'siri',
  'eddy',
  'flo',
  'grandma',
  'grandpa',
  'reed',
  'rocko',
  'sandy',
  'shelley',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'jester',
  'organ',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
  'albert',
  'bad news',
  'good news',
  'bahh',
];

const activeUtterances = new Set();
let cachedVoices = [];
let sequenceToken = 0;
let sequenceTimer = null;
let isSequenceRunning = false;
let lastSpeechDebug = {
  status: 'idle',
  voiceName: '-',
  reason: '',
  totalVoices: 0,
  jaVoices: 0,
};

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getLastSpeechDebug() {
  if (isSpeechSupported()) {
    const all = window.speechSynthesis.getVoices() || [];
    lastSpeechDebug.totalVoices = all.length;
    lastSpeechDebug.jaVoices = cachedVoices.length;
  }
  return { ...lastSpeechDebug };
}

function scoreVoice(voice) {
  let score = 0;
  const name = (voice.name || '').toLowerCase();
  const lang = (voice.lang || '').toLowerCase().replace('_', '-');

  if (lang === 'ja-jp') score += 50;
  else if (lang.startsWith('ja')) score += 30;
  else return -1;

  // 優先本機離線語音，避免雲端語音離線無聲
  if (voice.localService) score += 100;

  for (let i = 0; i < PREFERRED_LOCAL_NAMES.length; i++) {
    if (name.includes(PREFERRED_LOCAL_NAMES[i])) {
      score += 45 - i * 2;
      break;
    }
  }

  // 降權 Siri 與特效語音（iOS Safari 常無聲）
  for (const bad of AVOID_VOICE_KEYWORDS) {
    if (name.includes(bad)) {
      score -= 120;
      break;
    }
  }

  // 非本機 Google 雲端語音降權作為備用
  if (!voice.localService && name.includes('google')) {
    score -= 15;
  }

  return score;
}

export function getJapaneseVoices() {
  if (!isSpeechSupported()) return [];
  const all = window.speechSynthesis.getVoices() || [];
  const ja = all
    .map((v) => ({ voice: v, score: scoreVoice(v) }))
    .filter((item) => item.score >= -1000 && (item.voice.lang || '').toLowerCase().startsWith('ja'))
    .sort((a, b) => b.score - a.score)
    .map((item) => item.voice);

  cachedVoices = ja;
  lastSpeechDebug.totalVoices = all.length;
  lastSpeechDebug.jaVoices = ja.length;
  return ja;
}

export function initVoices(onVoicesReady) {
  if (!isSpeechSupported()) return;
  const refresh = () => {
    const voices = getJapaneseVoices();
    if (typeof onVoicesReady === 'function') {
      onVoicesReady(voices);
    }
  };
  refresh();
  if ('onvoiceschanged' in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = refresh;
  }
  // 部分手機瀏覽器初次開啟不會觸發 voiceschanged，補做一次延遲掃描
  setTimeout(refresh, 400);
}

let lastGoodJaState = { preferredURI: null, hasValue: false, voice: null };
let lastGoodZhState = { hasValue: false, voice: null };

function resolveVoiceCandidates(preferredURI) {
  const voices = getJapaneseVoices();
  const candidates = [];

  if (lastGoodJaState.hasValue && lastGoodJaState.preferredURI === preferredURI) {
    const cached = lastGoodJaState.voice;
    if (cached === null || voices.includes(cached)) {
      candidates.push(cached);
    }
  }

  if (preferredURI === SYSTEM_DEFAULT_VOICE_URI) {
    if (!candidates.includes(null)) candidates.push(null);
    if (voices[0] && !candidates.includes(voices[0])) candidates.push(voices[0]);
    if (voices[1] && !candidates.includes(voices[1])) candidates.push(voices[1]);
    return candidates;
  }

  if (preferredURI) {
    const manual = voices.find((v) => v.voiceURI === preferredURI);
    if (manual && !candidates.includes(manual)) candidates.push(manual);
  }

  if (voices[0] && !candidates.includes(voices[0])) {
    candidates.push(voices[0]);
  }

  // 把「系統預設 ja-JP（不指定 voice）」放在前段順位，確保在 3 次嘗試內一定會試到
  if (!candidates.includes(null)) {
    candidates.push(null);
  }

  for (const v of voices) {
    if (!candidates.includes(v)) {
      candidates.push(v);
    }
  }

  return candidates;
}

function safeCancel() {
  if (!isSpeechSupported()) return false;
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) {
    synth.cancel();
    return true;
  }
  return false;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function prepareTextForSpeech(rawText) {
  const text = String(rawText || '').trim();
  // 將禮貌問句結尾的「。」改為「？」，讓手機日語 TTS 語尾上揚更自然清楚
  return text.replace(/(ですか|ますか|ませんか|ましたか|でしたか|でしょうか|されますか|されましたか)。$/u, '$1？');
}

function isWebKitEngine() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/Chrome|Chromium|Edg|Android/i.test(ua);
  return isAppleMobile || isSafari;
}

/**
 * 針對 iOS Safari / Android Chrome / 桌面 TTS 的非線性語速曲線校正
 * 讓 0.6x（慢速拆解）、1.0x（正常）、1.3x（快速）在任何手機上都聽得出明顯差異
 */
function resolveEffectiveRate(logicalRate, lang = 'ja') {
  const r = Number(logicalRate) || 1.0;
  const webkit = isWebKitEngine();
  if (lang === 'zh') {
    if (r <= 0.7) return webkit ? 0.68 : 0.72;
    if (r < 0.95) return webkit ? 0.78 : 0.82;
    if (r >= 1.2) return webkit ? 1.3 : 1.28;
    return 1.0;
  }
  // ja-JP：WebKit (AVSpeechUtterance) 在 0.75~1.0 區間壓縮嚴重，慢速需壓至 0.52 才會有明顯慢讀體感
  if (r <= 0.7) return webkit ? 0.52 : 0.6;
  if (r < 0.95) return webkit ? 0.65 : 0.72;
  if (r >= 1.2) return webkit ? 1.38 : 1.32;
  return 1.0;
}

function speakOnceWithCandidate(text, rate, voice, timeoutMs = 1500, pitch = 1.0) {
  return new Promise((resolve) => {
    if (!isSpeechSupported()) {
      resolve({ ok: false, reason: 'unsupported' });
      return;
    }

    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(prepareTextForSpeech(text));
    utterance.lang = voice && voice.lang ? voice.lang : 'ja-JP';
    utterance.rate = resolveEffectiveRate(rate, 'ja');
    utterance.pitch = pitch || 1.0;
    utterance.volume = 1.0;
    if (voice) {
      utterance.voice = voice;
    }

    const voiceLabel = voice ? `${voice.name} (${voice.lang})` : '系統預設 ja-JP';

    // 保留參照防 GC 回收
    activeUtterances.add(utterance);

    let started = false;
    let settled = false;
    let watchdog = null;

    const cleanup = () => {
      if (watchdog) {
        clearTimeout(watchdog);
        watchdog = null;
      }
      activeUtterances.delete(utterance);
    };

    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      lastSpeechDebug = {
        ...lastSpeechDebug,
        status: result.ok ? 'ok' : 'error',
        voiceName: voiceLabel,
        reason: result.reason || '',
      };
      resolve(result);
    };

    utterance.onstart = () => {
      started = true;
      if (watchdog) {
        clearTimeout(watchdog);
        watchdog = null;
      }
    };

    utterance.onend = () => {
      finish({ ok: true, voice, voiceLabel });
    };

    utterance.onerror = (event) => {
      const err = event?.error || 'unknown';
      if (err === 'canceled' || err === 'interrupted') {
        finish({ ok: false, reason: 'canceled', voiceLabel });
      } else {
        finish({ ok: false, reason: err, voiceLabel });
      }
    };

    // 1.5 秒無聲偵測：若尚未開始播放，自動切換下一個備用語音
    watchdog = setTimeout(() => {
      if (!started && !settled) {
        safeCancel();
        finish({ ok: false, reason: 'timeout', voiceLabel });
      }
    }, timeoutMs);

    try {
      if (synth.paused) {
        synth.resume();
      }
      synth.speak(utterance);
    } catch {
      finish({ ok: false, reason: 'exception', voiceLabel });
    }
  });
}

export async function speakText(text, options = {}) {
  const { rate = 1.0, voiceURI = '', pitch = 1.0, timeoutMs = null, onStart, onEnd } = options;
  if (!text || !isSpeechSupported()) {
    return { ok: false, reason: 'unsupported' };
  }

  // 若正在播放其他單句，僅在 speaking/pending 時才 cancel，並短暫避開瀏覽器 cancel 吞音競爭條件
  const didCancel = safeCancel();
  if (didCancel) {
    await delay(60);
  }

  const candidates = resolveVoiceCandidates(voiceURI);
  if (typeof onStart === 'function') onStart();

  // 車用藍牙 A2DP 緩衝與日／中引擎切換延遲較高，連播時放寬至 3200ms 避免誤砍正在啟動的單字
  const effectiveTimeout = timeoutMs || (isSequenceRunning ? 3200 : 2200);
  const maxAttempts = Math.min(candidates.length, 3);
  let lastResult = { ok: false, reason: 'no_voice' };

  for (let i = 0; i < maxAttempts; i++) {
    if (i > 0) {
      await delay(60);
    }
    const candidateVoice = candidates[i];
    const res = await speakOnceWithCandidate(text, rate, candidateVoice, effectiveTimeout, pitch);
    lastResult = res;
    if (res.ok) {
      lastGoodJaState = { preferredURI: voiceURI, hasValue: true, voice: candidateVoice };
      break;
    }
    if (res.reason === 'canceled') {
      break;
    }
    if (lastGoodJaState.hasValue && lastGoodJaState.voice === candidateVoice) {
      lastGoodJaState = { preferredURI: null, hasValue: false, voice: null };
    }
  }

  if (typeof onEnd === 'function') onEnd(lastResult);
  return lastResult;
}

let bgKeepaliveAudio = null;
let bgKeepaliveUrl = null;
let ttsHeartbeatTimer = null;

/**
 * 產生 16-bit PCM 極微弱非零暖底音訊（約 -64 dBFS，搭配 volume 0.25 約 -76 dBFS）
 * - 人耳在車內完全聽不見，且頭尾零交越無縫循環不爆音
 * - 避免「純數位 0 靜音」觸發汽車藍牙音響／擴大機的 Silence Gate 自動休眠吃掉每句前 2～3 秒
 */
function createSilentWavBlobUrl() {
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  const sampleRate = 16000;
  const durationSec = 2;
  const numSamples = sampleRate * durationSec;
  const dataBytes = numSamples * 2; // 16-bit signed PCM
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byteRate
  view.setUint16(32, 2, true); // blockAlign
  view.setUint16(34, 16, true); // 16-bit signed
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  // 28 Hz 超低頻平滑正弦波（2 秒整數週期無縫接軌，振幅 ±20 / 32767 ≈ -64.3 dBFS）＋ ±1 LSB 微抖動防數位靜音偵測
  const twoPiF = (2 * Math.PI * 28) / sampleRate;
  for (let n = 0; n < numSamples; n++) {
    const dither = (n & 1) === 0 ? 1 : -1;
    const sample = Math.round(Math.sin(n * twoPiF) * 20) + dither;
    view.setInt16(44 + n * 2, sample, true);
  }
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

export function startBackgroundAudioAnchor() {
  if (typeof document === 'undefined' || typeof Audio === 'undefined') return;
  try {
    if (!bgKeepaliveAudio) {
      bgKeepaliveUrl = createSilentWavBlobUrl();
      if (!bgKeepaliveUrl) return;
      bgKeepaliveAudio = new Audio(bgKeepaliveUrl);
      bgKeepaliveAudio.loop = true;
      bgKeepaliveAudio.volume = 0.25;
      bgKeepaliveAudio.setAttribute('playsinline', '');
      bgKeepaliveAudio.setAttribute('webkit-playsinline', '');
    }
    const playPromise = bgKeepaliveAudio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  } catch {
    // 忽略瀏覽器自動播放限制
  }
  if (!ttsHeartbeatTimer && typeof setInterval !== 'undefined') {
    ttsHeartbeatTimer = setInterval(() => {
      if (!isSequenceRunning) return;
      // 1. 若導航或系統提示音短暫打斷了藍牙保活音軌，自動重新拉起 A2DP 通道
      if (bgKeepaliveAudio && bgKeepaliveAudio.paused) {
        try {
          const p = bgKeepaliveAudio.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {
          // ignore
        }
      }
      // 2. 僅在 speechSynthesis 真的處於 paused 狀態時才呼叫 resume()（避免對正常 speaking 呼叫 resume 造成車機藍牙瞬斷 2~3 秒）
      if (isSpeechSupported()) {
        try {
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        } catch {
          // ignore
        }
      }
    }, 5000);
  }
}

export function stopBackgroundAudioAnchor() {
  if (ttsHeartbeatTimer) {
    clearInterval(ttsHeartbeatTimer);
    ttsHeartbeatTimer = null;
  }
  if (bgKeepaliveAudio) {
    try {
      bgKeepaliveAudio.pause();
      bgKeepaliveAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
}

export function resumeSpeechIfPaused() {
  if (isSequenceRunning && bgKeepaliveAudio && bgKeepaliveAudio.paused) {
    try {
      const p = bgKeepaliveAudio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // ignore
    }
  }
  if (!isSpeechSupported()) return;
  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch {
    // ignore
  }
}

export function stopSpeech() {
  sequenceToken++;
  isSequenceRunning = false;
  if (sequenceTimer) {
    clearTimeout(sequenceTimer);
    sequenceTimer = null;
  }
  stopBackgroundAudioAnchor();
  safeCancel();
}

export function isSequenceActive() {
  return isSequenceRunning;
}

function waitMs(ms, token) {
  return new Promise((resolve) => {
    sequenceTimer = setTimeout(() => {
      sequenceTimer = null;
      resolve(token === sequenceToken);
    }, ms);
  });
}

const PREFERRED_ZH_NAMES = ['meijia', 'yating', 'hanhan', 'zhiwei', 'hsiaoyu', 'hsiaochen', 'tingting', '中文', '台灣'];

function scoreChineseVoice(voice) {
  let score = 0;
  const name = (voice.name || '').toLowerCase();
  const lang = (voice.lang || '').toLowerCase().replace('_', '-');

  if (lang === 'zh-tw' || lang === 'zh-hant-tw') score += 80;
  else if (lang.startsWith('zh-hant') || lang === 'zh-hk') score += 55;
  else if (lang.startsWith('zh')) score += 35;
  else return -1;

  if (voice.localService) score += 100;

  for (let i = 0; i < PREFERRED_ZH_NAMES.length; i++) {
    if (name.includes(PREFERRED_ZH_NAMES[i])) {
      score += 40 - i * 2;
      break;
    }
  }

  for (const bad of AVOID_VOICE_KEYWORDS) {
    if (name.includes(bad)) {
      score -= 120;
      break;
    }
  }

  return score;
}

function getChineseVoiceCandidates() {
  if (!isSpeechSupported()) return [null];
  const all = window.speechSynthesis.getVoices() || [];
  const zh = all
    .map((v) => ({ voice: v, score: scoreChineseVoice(v) }))
    .filter((item) => item.score >= -1000 && (item.voice.lang || '').toLowerCase().startsWith('zh'))
    .sort((a, b) => b.score - a.score)
    .map((item) => item.voice);

  const candidates = [];
  if (lastGoodZhState.hasValue) {
    const cached = lastGoodZhState.voice;
    if (cached === null || zh.includes(cached)) {
      candidates.push(cached);
    }
  }
  if (zh[0] && !candidates.includes(zh[0])) candidates.push(zh[0]);
  if (!candidates.includes(null)) candidates.push(null); // 系統預設 zh-TW 備援
  if (zh[1] && !candidates.includes(zh[1])) candidates.push(zh[1]);
  return candidates;
}

function prepareChineseForSpeech(rawText) {
  return String(rawText || '')
    .replace(/[／/]/g, '、')
    .replace(/[（(][^）)]*[）)]/g, '')
    .trim();
}

function speakChineseOnce(text, rate, voice, timeoutMs = 2200) {
  return new Promise((resolve) => {
    if (!isSpeechSupported()) {
      resolve({ ok: false, reason: 'unsupported' });
      return;
    }
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(prepareChineseForSpeech(text));
    utterance.lang = voice && voice.lang ? voice.lang : 'zh-TW';
    utterance.rate = resolveEffectiveRate(rate, 'zh');
    utterance.pitch = 1.0;
    utterance.volume = 0.5;
    if (voice) utterance.voice = voice;

    activeUtterances.add(utterance);
    let started = false;
    let settled = false;
    let watchdog = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (watchdog) {
        clearTimeout(watchdog);
        watchdog = null;
      }
      activeUtterances.delete(utterance);
      resolve(result);
    };

    utterance.onstart = () => {
      started = true;
      if (watchdog) {
        clearTimeout(watchdog);
        watchdog = null;
      }
    };
    utterance.onend = () => finish({ ok: true });
    utterance.onerror = (event) => {
      const err = event?.error || 'unknown';
      finish({ ok: false, reason: err === 'canceled' || err === 'interrupted' ? 'canceled' : err });
    };

    watchdog = setTimeout(() => {
      if (!started && !settled) {
        safeCancel();
        finish({ ok: false, reason: 'timeout' });
      }
    }, timeoutMs);

    try {
      if (synth.paused) synth.resume();
      synth.speak(utterance);
    } catch {
      finish({ ok: false, reason: 'exception' });
    }
  });
}

export async function speakChineseText(text, options = {}) {
  const { rate = 1.0, timeoutMs = null } = options;
  if (!text || !isSpeechSupported()) {
    return { ok: false, reason: 'unsupported' };
  }
  const didCancel = safeCancel();
  if (didCancel) await delay(60);

  const effectiveTimeout = timeoutMs || (isSequenceRunning ? 3200 : 2200);
  const candidates = getChineseVoiceCandidates();
  let lastResult = { ok: false, reason: 'no_voice' };
  for (let i = 0; i < Math.min(candidates.length, 3); i++) {
    if (i > 0) await delay(60);
    const candidateVoice = candidates[i];
    const res = await speakChineseOnce(text, rate, candidateVoice, effectiveTimeout);
    lastResult = res;
    if (res.ok) {
      lastGoodZhState = { hasValue: true, voice: candidateVoice };
      break;
    }
    if (res.reason === 'canceled') break;
    if (lastGoodZhState.hasValue && lastGoodZhState.voice === candidateVoice) {
      lastGoodZhState = { hasValue: false, voice: null };
    }
  }
  return lastResult;
}

/**
 * 連續盲聽播放
 * - mode:
 *   - 'ja2'       ：日文 2 遍
 *   - 'ja_zh'     ：日文 1 遍 → 中文 1 遍
 *   - 'ja2_zh'    ：日文 2 遍 → 中文 1 遍
 *   - 'ja_zh_ex'  ：日文 1 遍 → 中文 1 遍 → 簡單例句 1 遍
 *   - 'ja2_zh_ex' ：日文 2 遍 → 中文 1 遍 → 簡單例句 1 遍
 * - 支援 startIndex、動態 getRate() 與 onPhaseChange('ja' | 'zh' | 'ex', item, index, total, passNumber)
 */
export async function playVocabSequence(items, options = {}) {
  const {
    rate = 1.0,
    getRate = null,
    voiceURI = '',
    mode = 'ja2',
    startIndex = 0,
    rangeStart = 0,
    rangeEnd = null,
    loopRange = false,
    maxLoopRounds = 0,
    getMaxLoopRounds = null,
    chunkSize = 5,
    autoAdvanceChunk = false,
    loopGapMs = 1700,
    repeats = 2,
    repeatGapMs = 650,
    intervalMs = 1500,
    onItemStart,
    onPhaseChange,
    onLoopRound,
    onChunkAdvance,
    onComplete,
    onStop,
  } = options;

  const readRate = () => (typeof getRate === 'function' ? Number(getRate()) || 1.0 : Number(rate) || 1.0);
  const readMaxRounds = () =>
    typeof getMaxLoopRounds === 'function' ? Number(getMaxLoopRounds()) || 0 : Number(maxLoopRounds) || 0;
  const scaleGap = (baseMs) => {
    const r = readRate();
    const mult = r <= 0.7 ? 1.25 : r >= 1.2 ? 0.78 : 1.0;
    return Math.round(baseMs * mult);
  };

  stopSpeech();

  if (!Array.isArray(items) || items.length === 0 || !isSpeechSupported()) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }

  const myToken = ++sequenceToken;
  isSequenceRunning = true;
  startBackgroundAudioAnchor();

  let curRangeStart = Math.max(0, Math.min(Number(rangeStart) || 0, items.length - 1));
  const rawEnd = rangeEnd === null || rangeEnd === undefined ? items.length - 1 : Number(rangeEnd);
  let curRangeEnd = Math.max(
    curRangeStart,
    Math.min(Number.isFinite(rawEnd) ? rawEnd : items.length - 1, items.length - 1)
  );
  let i = Math.max(curRangeStart, Math.min(Number(startIndex) || curRangeStart, curRangeEnd));
  let round = 1;

  const speakJaTimes = async (text, count, pitch, item, curIdx) => {
    for (let r = 0; r < count; r++) {
      if (myToken !== sequenceToken) return false;
      if (typeof onPhaseChange === 'function') onPhaseChange('ja', item, curIdx, items.length, r + 1);
      const res = await speakText(text, { rate: readRate(), voiceURI, pitch });
      if (myToken !== sequenceToken) return false;
      if (!res.ok && res.reason === 'canceled') return 'canceled';
      if (r < count - 1) {
        const cont = await waitMs(scaleGap(repeatGapMs), myToken);
        if (!cont) return false;
      }
    }
    return true;
  };

  while (myToken === sequenceToken) {
    const item = items[i];
    if (typeof onItemStart === 'function') {
      onItemStart(item, i, items.length);
    }

    const itemPitch = item.pitch || 1.0;
    const itemZh = item.meaning || item.zh || '';
    const itemExample = item.exampleKana || '';

    const needsTwoJa = mode === 'ja2' || mode === 'ja2_zh' || mode === 'ja2_zh_ex';
    const needsZh = mode === 'ja_zh' || mode === 'ja2_zh' || mode === 'ja_zh_ex' || mode === 'ja2_zh_ex';
    const needsEx = (mode === 'ja_zh_ex' || mode === 'ja2_zh_ex') && Boolean(itemExample);

    // 1. 朗讀日文（1 遍或 2 遍）
    const jaCount = needsTwoJa ? repeats : 1;
    const jaRes = await speakJaTimes(item.kana, jaCount, itemPitch, item, i);
    if (jaRes === 'canceled') {
      isSequenceRunning = false;
      stopBackgroundAudioAnchor();
      if (typeof onStop === 'function') onStop();
      return;
    }
    if (!jaRes || myToken !== sequenceToken) break;

    // 2. 朗讀中文（音量已調降 50%）
    if (needsZh && itemZh) {
      const contMid = await waitMs(scaleGap(500), myToken);
      if (!contMid) break;

      if (typeof onPhaseChange === 'function') onPhaseChange('zh', item, i, items.length, jaCount + 1);
      const resZh = await speakChineseText(itemZh, { rate: readRate() });
      if (myToken !== sequenceToken) break;
      if (!resZh.ok && resZh.reason === 'canceled') {
        isSequenceRunning = false;
        stopBackgroundAudioAnchor();
        if (typeof onStop === 'function') onStop();
        return;
      }
    }

    // 3. 朗讀簡單日文例句
    if (needsEx) {
      const contEx = await waitMs(scaleGap(550), myToken);
      if (!contEx) break;

      if (typeof onPhaseChange === 'function') onPhaseChange('ex', item, i, items.length, jaCount + 2);
      const resEx = await speakText(itemExample, { rate: readRate(), voiceURI, pitch: 1.0 });
      if (myToken !== sequenceToken) break;
      if (!resEx.ok && resEx.reason === 'canceled') {
        isSequenceRunning = false;
        stopBackgroundAudioAnchor();
        if (typeof onStop === 'function') onStop();
        return;
      }
    }

    if (myToken !== sequenceToken) break;

    if (i < curRangeEnd) {
      const cont = await waitMs(scaleGap(intervalMs), myToken);
      if (!cont) break;
      i++;
    } else if (loopRange) {
      const limit = readMaxRounds();
      if (limit > 0 && round >= limit) {
        if (autoAdvanceChunk && curRangeEnd < items.length - 1) {
          const cont = await waitMs(scaleGap(loopGapMs), myToken);
          if (!cont) break;
          curRangeStart = curRangeEnd + 1;
          curRangeEnd = Math.min(items.length - 1, curRangeStart + Math.max(1, Number(chunkSize) || 5) - 1);
          round = 1;
          i = curRangeStart;
          if (typeof onChunkAdvance === 'function') {
            onChunkAdvance({ rangeStart: curRangeStart, rangeEnd: curRangeEnd, round });
          }
        } else {
          break;
        }
      } else {
        const cont = await waitMs(scaleGap(loopGapMs), myToken);
        if (!cont) break;
        round++;
        i = curRangeStart;
        if (typeof onLoopRound === 'function') {
          onLoopRound(round);
        }
      }
    } else {
      break;
    }
  }

  const finishedNormally = myToken === sequenceToken;
  isSequenceRunning = false;
  if (finishedNormally) {
    stopBackgroundAudioAnchor();
  }

  if (finishedNormally) {
    if (typeof onComplete === 'function') onComplete();
  } else if (typeof onStop === 'function') {
    onStop();
  }
}
