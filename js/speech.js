/**
 * Web Speech API 封裝模組
 * - 自動偵測並優先選用本機離線 ja-JP 語音（Kyoko / Otoya / Haruka 等）
 * - 避免無播放時誤呼叫 cancel()
 * - 保留 Utterance 參照防 GC 回收
 * - 1.5 秒無聲自動切換備用語音重試
 * - 支援單詞播放與連續盲聽播放（每詞 2 遍、間隔 1.5 秒）
 */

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
  'siri',
  '日本語',
];

const activeUtterances = new Set();
let cachedVoices = [];
let sequenceToken = 0;
let sequenceTimer = null;
let isSequenceRunning = false;

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

function scoreVoice(voice) {
  let score = 0;
  const name = (voice.name || '').toLowerCase();
  const lang = (voice.lang || '').toLowerCase();

  if (lang === 'ja-jp' || lang === 'ja_jp') score += 50;
  else if (lang.startsWith('ja')) score += 30;
  else return -1;

  // 強烈優先本機離線語音，避免雲端語音離線無聲
  if (voice.localService) score += 100;

  for (let i = 0; i < PREFERRED_LOCAL_NAMES.length; i++) {
    if (name.includes(PREFERRED_LOCAL_NAMES[i])) {
      score += 40 - i * 2;
      break;
    }
  }

  // Google 雲端語音若非本機，降權作為備用
  if (!voice.localService && name.includes('google')) {
    score -= 10;
  }

  return score;
}

export function getJapaneseVoices() {
  if (!isSpeechSupported()) return [];
  const all = window.speechSynthesis.getVoices() || [];
  const ja = all
    .map((v) => ({ voice: v, score: scoreVoice(v) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.voice);

  cachedVoices = ja;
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
}

function resolveVoiceCandidates(preferredURI) {
  const voices = cachedVoices.length > 0 ? cachedVoices : getJapaneseVoices();
  const candidates = [];

  if (preferredURI) {
    const manual = voices.find((v) => v.voiceURI === preferredURI);
    if (manual) candidates.push(manual);
  }

  for (const v of voices) {
    if (!candidates.includes(v)) {
      candidates.push(v);
    }
  }

  // 最後一個備援：不指定 voice，由系統自行決定 ja-JP
  candidates.push(null);
  return candidates;
}

function safeCancel() {
  if (!isSpeechSupported()) return;
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) {
    synth.cancel();
  }
}

function speakOnceWithCandidate(text, rate, voice, timeoutMs = 1500) {
  return new Promise((resolve) => {
    if (!isSpeechSupported()) {
      resolve({ ok: false, reason: 'unsupported' });
      return;
    }

    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = rate || 1.0;
    utterance.pitch = 1.0;
    if (voice) {
      utterance.voice = voice;
    }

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
      finish({ ok: true, voice });
    };

    utterance.onerror = (event) => {
      const err = event?.error || 'unknown';
      if (err === 'canceled' || err === 'interrupted') {
        finish({ ok: false, reason: 'canceled' });
      } else {
        finish({ ok: false, reason: err });
      }
    };

    // 1.5 秒無聲偵測：若尚未開始播放，自動切換下一個備用語音
    watchdog = setTimeout(() => {
      if (!started && !settled) {
        safeCancel();
        finish({ ok: false, reason: 'timeout' });
      }
    }, timeoutMs);

    try {
      if (synth.paused) {
        synth.resume();
      }
      synth.speak(utterance);
    } catch {
      finish({ ok: false, reason: 'exception' });
    }
  });
}

export async function speakText(text, options = {}) {
  const { rate = 1.0, voiceURI = '', onStart, onEnd } = options;
  if (!text || !isSpeechSupported()) {
    return { ok: false, reason: 'unsupported' };
  }

  // 若正在播放其他單句，僅在 speaking/pending 時才 cancel
  safeCancel();

  const candidates = resolveVoiceCandidates(voiceURI);
  if (typeof onStart === 'function') onStart();

  // 最多嘗試 3 個候選語音（含系統預設）
  const maxAttempts = Math.min(candidates.length, 3);
  let lastResult = { ok: false, reason: 'no_voice' };

  for (let i = 0; i < maxAttempts; i++) {
    const res = await speakOnceWithCandidate(text, rate, candidates[i], 1500);
    lastResult = res;
    if (res.ok || res.reason === 'canceled') {
      break;
    }
  }

  if (typeof onEnd === 'function') onEnd(lastResult);
  return lastResult;
}

export function stopSpeech() {
  sequenceToken++;
  isSequenceRunning = false;
  if (sequenceTimer) {
    clearTimeout(sequenceTimer);
    sequenceTimer = null;
  }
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

/**
 * 連續盲聽播放（預設每詞 2 遍，詞與詞間隔 1.5 秒）
 */
export async function playVocabSequence(items, options = {}) {
  const {
    rate = 1.0,
    voiceURI = '',
    repeats = 2,
    repeatGapMs = 650,
    intervalMs = 1500,
    onItemStart,
    onComplete,
    onStop,
  } = options;

  stopSpeech();

  if (!Array.isArray(items) || items.length === 0 || !isSpeechSupported()) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }

  const myToken = ++sequenceToken;
  isSequenceRunning = true;

  for (let i = 0; i < items.length; i++) {
    if (myToken !== sequenceToken) break;
    const item = items[i];
    if (typeof onItemStart === 'function') {
      onItemStart(item, i, items.length);
    }

    for (let r = 0; r < repeats; r++) {
      if (myToken !== sequenceToken) break;
      const res = await speakText(item.kana, { rate, voiceURI });
      if (myToken !== sequenceToken) break;
      if (!res.ok && res.reason === 'canceled') {
        isSequenceRunning = false;
        if (typeof onStop === 'function') onStop();
        return;
      }

      if (r < repeats - 1) {
        const cont = await waitMs(repeatGapMs, myToken);
        if (!cont) break;
      }
    }

    if (myToken !== sequenceToken) break;

    if (i < items.length - 1) {
      const cont = await waitMs(intervalMs, myToken);
      if (!cont) break;
    }
  }

  const finishedNormally = myToken === sequenceToken;
  isSequenceRunning = false;

  if (finishedNormally) {
    if (typeof onComplete === 'function') onComplete();
  } else if (typeof onStop === 'function') {
    onStop();
  }
}
