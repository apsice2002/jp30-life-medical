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

function resolveVoiceCandidates(preferredURI) {
  const voices = getJapaneseVoices();
  const candidates = [];

  if (preferredURI === SYSTEM_DEFAULT_VOICE_URI) {
    candidates.push(null);
    if (voices[0]) candidates.push(voices[0]);
    if (voices[1]) candidates.push(voices[1]);
    return candidates;
  }

  if (preferredURI) {
    const manual = voices.find((v) => v.voiceURI === preferredURI);
    if (manual) candidates.push(manual);
  }

  if (voices[0] && !candidates.includes(voices[0])) {
    candidates.push(voices[0]);
  }

  // 把「系統預設 ja-JP（不指定 voice）」放在第 2 順位，確保在 3 次嘗試內一定會試到
  candidates.push(null);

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

function speakOnceWithCandidate(text, rate, voice, timeoutMs = 1500) {
  return new Promise((resolve) => {
    if (!isSpeechSupported()) {
      resolve({ ok: false, reason: 'unsupported' });
      return;
    }

    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(prepareTextForSpeech(text));
    utterance.lang = voice && voice.lang ? voice.lang : 'ja-JP';
    utterance.rate = rate || 1.0;
    utterance.pitch = 1.0;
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
  const { rate = 1.0, voiceURI = '', onStart, onEnd } = options;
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

  // 最多嘗試 3 個候選語音（必含系統預設 ja-JP）
  const maxAttempts = Math.min(candidates.length, 3);
  let lastResult = { ok: false, reason: 'no_voice' };

  for (let i = 0; i < maxAttempts; i++) {
    if (i > 0) {
      await delay(60);
    }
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
