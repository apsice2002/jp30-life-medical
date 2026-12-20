/**
 * 30 天日語「生活溝通＋醫療問診聽力＋N5 滿分」主程式
 * 含動物森友會 3D 微縮診所＆小鎮沙盒（自由走動＋傢俱擺設）、角色男女外型捏臉、
 * 回合制打怪 Boss 戰、Web Audio 連擊音效與 N5（漢字讀音／助詞文法／聽讀理解）全套特訓
 */

import {
  loadState,
  saveState,
  exportStateJSON,
  parseImportedJSON,
  resetState,
  recordDailyActivity,
  getLastStorageError,
} from './storage.js';
import {
  SYSTEM_DEFAULT_VOICE_URI,
  isSpeechSupported,
  initVoices,
  getJapaneseVoices,
  getLastSpeechDebug,
  speakText,
  stopSpeech,
  playVocabSequence,
  isSequenceActive,
  resumeSpeechIfPaused,
  resetVoiceCache,
  testJaZhTransition,
} from './speech.js';
import {
  AI_SPEED_PRESETS,
  buildListeningQuizPrompt,
  buildRoleplayPrompt,
  buildWeakPoolPrompt,
  buildWeakDialoguePrompt,
  copyToClipboard,
} from './promptBuilder.js';
import {
  EQUIPMENT_SLOTS,
  EQUIPMENT_CATALOG,
  APPEARANCE_OPTIONS,
  getLevelInfo,
  getActiveTitle,
  isItemUnlocked,
  getEquipmentPerks,
  rollMysteryChest,
  pickAdventurerLine,
  renderVillagerSVG,
  renderBuddySpriteSVG,
} from './adventurer.js';
import {
  buildBattleDeck,
} from './quiz.js';
import { getVocabIcon } from './iconMapper.js';
import {
  setSfxEnabled,
  playComboChime,
  playCritHit,
  playWrongThud,
  playUltimateReady,
  playUltimateCast,
  playFootstep,
  playFurniturePlace,
  playCoinJingle,
  playVictoryFanfare,
  playBubblePop,
  spawnFloatingText,
  spawnConfetti,
} from './sfx.js';
import {
  FURNITURE_CATALOG,
  getFurnitureById,
  renderFurnitureSVG,
  renderZoneBackdropSVG,
} from './town.js';
import {
  MONSTER_CATALOG,
  getMonsterById,
  pickBattleMonster,
  renderMonsterSVG,
} from './battle.js';
import {
  analyzeMorae,
  classifyVocab,
  buildPracticalVariations,
  findRelatedCourseContent,
  buildVocabAiPrompt,
  getDictionaryLinks,
} from './vocabExtend.js';

const initialUser = loadState();
setSfxEnabled(initialUser.settings.soundEnabled !== false);

const appState = {
  user: initialUser,
  syllabus: null,
  daysCache: new Map(), // dayNumber -> dayData
  inFlightDayLoads: new Map(), // dayNumber -> Promise<dayData>
  daysCacheVersion: 0,
  allVocabCache: { version: -1, list: [] },
  activeTab: 'today', // 'today' | 'vocab' | 'sentences' | 'map' | 'weak' | 'settings'
  vocabFilterDay: 'current', // 'current' | 'all' | number
  vocabFilterTrack: 'all', // 'all' | 'life' | 'medical'
  vocabSearch: '',
  vocabSearchComposing: false,
  vocabSearchTimer: null,
  weakFilterTrack: 'all', // 'all' | 'life' | 'medical'
  weakFilterTier: 'all', // 'all' | 'very' (🔴非常不熟) | 'some' (🟠很不熟)
  expandedVocabIds: new Set(),
  playingVocabId: null,
  availableVoices: [],
  storageWarnedOnce: false,
  lastJaZhTest: null,
  toastTimer: null,

  // 動森沙盒與角色互動狀態（非持久化）
  advMood: 'normal',
  advMoodTimer: null,
  advBubble: null, // { tag, kana, zh }
  advTapTimestamps: [],
  advBounceTimer: null,
  creatorHideHead: false,
  bagActiveSlot: 'head',
  shopFilter: 'all', // 'all' | 'clinic' | 'town'
  townExpanded: false,
  townFullscreen: false,
  townFsRotate: true, // 手機直拿時自動旋轉 90° 變身橫幅掌機模式
  townEditMode: false,
  selectedFurnUid: null,
  draggingFurn: null, // { uid, rect }
  walkTarget: null, // { x, y, portalZone, onArriveFurn }
  heldDirs: new Set(), // 鍵盤方向鍵備援
  joystickVec: { x: 0, y: 0 }, // 360° 圓形類比搖桿即時向量 (-1..1)
  buddyPos: { x: 44, y: 76, dir: 1 },
  walkRafId: null,
  lastWalkTs: 0,

  // 今日 N5 助詞文法＆讀解作答暫存
  grammarAnswers: {}, // { [gqId]: chosenIdx }
  compAnswers: {}, // { [cqId]: chosenIdx }

  sessionPlayedLife: new Set(),
  sessionPlayedMed: new Set(),

  // Modal 狀態
  activeModal: null, // null | 'bag' | 'creator' | 'shop' | 'dex' | 'quiz' | 'chest' | 'print' | 'fullscreen-player' | 'vocab-extend' | 'triage'
  extendVocabId: null,
  triageModal: null,
  quiz: null,
  chestReward: null, // { reward, opened }
  printModal: null,
  blindPlayer: null,
  wakeLockSentinel: null,
};

// DOM References
const elHeaderDayBadge = document.getElementById('header-day-badge');
const elHeaderTitle = document.getElementById('header-title');
const elBtnCheckin = document.getElementById('btn-checkin');
const elBtnToggleKanji = document.getElementById('btn-toggle-kanji');
const elLabelKanjiMode = document.getElementById('label-kanji-mode');
const elBtnToggleRate = document.getElementById('btn-toggle-rate');
const elLabelSpeechRate = document.getElementById('label-speech-rate');
const elHeaderProgressText = document.getElementById('header-progress-text');
const elHeaderProgressFill = document.getElementById('header-progress-fill');
const elPlayerBanner = document.getElementById('player-banner');
const elPlayerBannerText = document.getElementById('player-banner-text');
const elBtnExpandBanner = document.getElementById('btn-expand-banner');
const elBtnStopBanner = document.getElementById('btn-stop-banner');
const elMain = document.getElementById('main-content');
const elBottomNav = document.getElementById('bottom-nav');
const elNavWeakBadge = document.getElementById('nav-weak-badge');
const elTownFsRoot = document.getElementById('town-fullscreen-root');
const elModalRoot = document.getElementById('modal-root');
const elPrintSheetRoot = document.getElementById('print-sheet-root');
const elToast = document.getElementById('toast');
const elImportFileInput = document.getElementById('import-file-input');

/* ==========================================================================
   工具函式
   ========================================================================== */

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showToast(message, duration = 2800) {
  elToast.textContent = message;
  elToast.classList.add('show');
  if (appState.toastTimer) clearTimeout(appState.toastTimer);
  appState.toastTimer = setTimeout(() => {
    elToast.classList.remove('show');
  }, duration);
}

function persistUser() {
  appState.user = saveState(appState.user);
  if (!appState.storageWarnedOnce && getLastStorageError().failed) {
    appState.storageWarnedOnce = true;
    showToast('⚠️ 無法寫入本機儲存（可能為無痕模式或空間不足），請定期到「設定」匯出 JSON 備份', 5000);
  }
  updateHeaderAndBadges();
}

function getAvailableDayNumbers() {
  if (!appState.syllabus) return [];
  return appState.syllabus.days.filter((d) => d.available).map((d) => d.day);
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json();
}

async function loadDayData(dayNum) {
  if (appState.daysCache.has(dayNum)) {
    return appState.daysCache.get(dayNum);
  }
  if (appState.inFlightDayLoads.has(dayNum)) {
    return appState.inFlightDayLoads.get(dayNum);
  }
  const meta = appState.syllabus?.days.find((d) => d.day === dayNum);
  if (!meta || !meta.available) return null;

  const loadPromise = fetchJson(`./data/${meta.file}`)
    .then((data) => {
      appState.daysCache.set(dayNum, data);
      appState.daysCacheVersion++;
      return data;
    })
    .finally(() => {
      appState.inFlightDayLoads.delete(dayNum);
    });

  appState.inFlightDayLoads.set(dayNum, loadPromise);
  return loadPromise;
}

async function loadAllAvailableDays() {
  const available = getAvailableDayNumbers();
  await Promise.all(
    available.map(async (dayNum) => {
      if (!appState.daysCache.has(dayNum)) {
        try {
          await loadDayData(dayNum);
        } catch {
          // 忽略單檔載入錯誤
        }
      }
    })
  );
}

function getAllLoadedVocab() {
  if (appState.allVocabCache.version === appState.daysCacheVersion) {
    return appState.allVocabCache.list;
  }
  const list = [];
  const days = [...appState.daysCache.keys()].sort((a, b) => a - b);
  for (const d of days) {
    const dayData = appState.daysCache.get(d);
    if (!dayData) continue;
    for (const v of dayData.vocab) {
      list.push({ ...v, day: dayData.day });
    }
  }
  appState.allVocabCache = { version: appState.daysCacheVersion, list };
  return list;
}

function getAllLoadedPatterns() {
  const list = [];
  const days = [...appState.daysCache.keys()].sort((a, b) => a - b);
  for (const d of days) {
    const dayData = appState.daysCache.get(d);
    if (!dayData) continue;
    for (const p of dayData.patterns) {
      list.push({ ...p, day: dayData.day });
    }
  }
  return list;
}

function getAllLoadedGrammarQuizzes() {
  const list = [];
  const days = [...appState.daysCache.keys()].sort((a, b) => a - b);
  for (const d of days) {
    const dayData = appState.daysCache.get(d);
    if (!dayData || !Array.isArray(dayData.grammarQuizzes)) continue;
    for (const g of dayData.grammarQuizzes) {
      list.push({ ...g, day: dayData.day });
    }
  }
  return list;
}

function ensureWeakMaps() {
  if (!appState.user.weakLevels || typeof appState.user.weakLevels !== 'object') {
    appState.user.weakLevels = {};
  }
  if (!appState.user.weakProgress || typeof appState.user.weakProgress !== 'object') {
    appState.user.weakProgress = {};
  }
}

function getWeakLevel(id) {
  if (!id || !appState.user.weakVocabIds.includes(id)) return 0;
  return Number(appState.user.weakLevels?.[id]) === 2 ? 2 : 1;
}

function isWeakVocab(id) {
  return getWeakLevel(id) > 0;
}

function isWeakPattern(id) {
  return appState.user.weakPatternIds.includes(id);
}

function setWeakVocabLevel(id, level, { silent = false } = {}) {
  if (!id) return;
  ensureWeakMaps();
  const list = appState.user.weakVocabIds;
  const idx = list.indexOf(id);

  if (!level || level <= 0) {
    if (idx >= 0) list.splice(idx, 1);
    delete appState.user.weakLevels[id];
    delete appState.user.weakProgress[id];
    persistUser();
    if (!silent) showToast('已標為已會（移出弱點池）🟢');
    return;
  }

  const targetLv = level === 2 ? 2 : 1;
  if (idx < 0) {
    list.unshift(id);
  }
  if (appState.user.weakLevels[id] !== targetLv) {
    appState.user.weakLevels[id] = targetLv;
    appState.user.weakProgress[id] = 0;
  } else if (appState.user.weakProgress[id] === undefined) {
    appState.user.weakProgress[id] = 0;
  }
  persistUser();
  if (!silent) {
    showToast(targetLv === 2 ? '已加入「🔴 非常不熟」重度弱點' : '已設為「🟠 很不熟」弱點');
  }
}

function addWeakVocabAuto(id) {
  if (!id) return;
  ensureWeakMaps();
  const cur = getWeakLevel(id);
  if (cur === 0) {
    setWeakVocabLevel(id, 1, { silent: true });
    return 1;
  }
  if (cur === 1) {
    // 原本已在「很不熟」又答錯，自動升級為「🔴 非常不熟」加強保護
    appState.user.weakLevels[id] = 2;
    appState.user.weakProgress[id] = 0;
    persistUser();
    return 2;
  }
  appState.user.weakProgress[id] = 0;
  persistUser();
  return 2;
}

function toggleWeakVocab(id) {
  const cur = getWeakLevel(id);
  if (cur > 0) {
    setWeakVocabLevel(id, 0);
  } else {
    // 手動點選陌生單字時預設加入「🔴 非常不熟」（也可一鍵切為 🟠 很不熟）
    setWeakVocabLevel(id, 2);
  }
}

function switchWeakTier(id) {
  const cur = getWeakLevel(id);
  if (cur === 2) {
    setWeakVocabLevel(id, 1);
  } else {
    setWeakVocabLevel(id, 2);
  }
}

function cycleWeakVocabThreeWay(id) {
  const cur = getWeakLevel(id);
  if (cur === 0) setWeakVocabLevel(id, 2);
  else if (cur === 2) setWeakVocabLevel(id, 1);
  else setWeakVocabLevel(id, 0);
}

/**
 * 記憶盒（Leitner Box）自動晉升邏輯：
 * - 🔴 非常不熟 (Lv.2)：答對 2 次 ➔ 自動降級為 🟠 很不熟 (Lv.1, 進度歸 0, +5 XP)
 * - 🟠 很不熟 (Lv.1)：答對 2 次 ➔ 🟢 完全掌握移出弱點池 (+15 XP)
 */
function advanceWeakWordProgress(id, { rewardCoins = false } = {}) {
  ensureWeakMaps();
  const cur = getWeakLevel(id);
  if (cur === 0) {
    return { status: 'none', level: 0, progress: 0, xpGain: 0, coinGain: 0 };
  }

  const nextHits = (appState.user.weakProgress[id] || 0) + 1;
  if (cur === 2) {
    if (nextHits >= 2) {
      appState.user.weakLevels[id] = 1;
      appState.user.weakProgress[id] = 0;
      const xpGain = 5;
      const coinGain = rewardCoins ? 15 : 0;
      appState.user.xp += xpGain;
      if (coinGain > 0) appState.user.coins = (appState.user.coins || 0) + coinGain;
      return { status: 'demoted', level: 1, progress: 0, xpGain, coinGain };
    }
    appState.user.weakProgress[id] = nextHits;
    return { status: 'hit', level: 2, progress: nextHits, xpGain: 0, coinGain: 0 };
  }

  if (nextHits >= 2) {
    const idx = appState.user.weakVocabIds.indexOf(id);
    if (idx >= 0) appState.user.weakVocabIds.splice(idx, 1);
    delete appState.user.weakLevels[id];
    delete appState.user.weakProgress[id];
    const xpGain = 15;
    const coinGain = rewardCoins ? 40 : 0;
    appState.user.xp += xpGain;
    if (coinGain > 0) appState.user.coins = (appState.user.coins || 0) + coinGain;
    return { status: 'mastered', level: 0, progress: 2, xpGain, coinGain };
  }

  appState.user.weakProgress[id] = nextHits;
  return { status: 'hit', level: 1, progress: nextHits, xpGain: 0, coinGain: 0 };
}

function toggleWeakPattern(id) {
  const list = appState.user.weakPatternIds;
  const idx = list.indexOf(id);
  if (idx >= 0) {
    list.splice(idx, 1);
    showToast('句型已移出弱點池');
  } else {
    list.unshift(id);
    showToast('句型已加入弱點池 🚩');
  }
  persistUser();
}

/* ==========================================================================
   XP、日幣（円）、連勝、護盾與每日 4 格微任務管理
   ========================================================================== */

function getDayTasks(dayNum) {
  const key = String(dayNum);
  if (!appState.user.dailyTasks[key]) {
    appState.user.dailyTasks[key] = {
      lifeVocab: false,
      medVocab: false,
      quizPassed: false,
      aiCopied: false,
    };
  }
  return appState.user.dailyTasks[key];
}

function countCompletedDayTasks(dayNum) {
  const t = getDayTasks(dayNum);
  return [t.lifeVocab, t.medVocab, t.quizPassed, t.aiCopied].filter(Boolean).length;
}

function touchActivityAndNotify() {
  const { shieldUsed, shieldEarned } = recordDailyActivity(appState.user);
  if (shieldUsed) {
    showToast('🛡️ 休診護盾自動發動！已保住你的連勝紀錄！', 3800);
  } else if (shieldEarned) {
    showToast('🛡️ 連勝達標！獲得 1 張「休診護盾」！', 3600);
  }
}

function completeMicroTask(dayNum, taskKey, silent = false) {
  const tasks = getDayTasks(dayNum);
  if (tasks[taskKey]) return false;

  const prevLevel = getLevelInfo(appState.user.xp).level;
  tasks[taskKey] = true;
  appState.user.xp += 25;
  appState.user.coins = (appState.user.coins || 0) + 60;
  touchActivityAndNotify();

  const doneCount = countCompletedDayTasks(dayNum);
  let chestDrop = null;

  if (doneCount === 4) {
    appState.user.coins += 80;
    if (!appState.user.completedDays.includes(dayNum)) {
      appState.user.completedDays.push(dayNum);
    }
    chestDrop = rollMysteryChest(appState.user, 'daily');
    playVictoryFanfare();
  } else {
    playCoinJingle();
  }

  persistUser();

  const newLevel = getLevelInfo(appState.user.xp).level;
  if (doneCount === 4) {
    showToast(`🎉 今日 4 格微任務全達成（+100 XP・+140 円）！Day ${dayNum} 自動打卡完成！`, 4000);
    if (chestDrop && !appState.activeModal) {
      setTimeout(() => openChestModal(chestDrop), 500);
    }
  } else if (newLevel > prevLevel) {
    showToast(`⬆️ 恭喜升級至 Lv.${newLevel}！（+25 XP・+60 円）`, 3400);
  } else if (!silent) {
    showToast(`⚡ 微任務達成！獲得 +25 XP・+60 円（${doneCount}/4）`, 2600);
  }
  return true;
}

function toggleDayCheckin(dayNum) {
  const list = appState.user.completedDays;
  const idx = list.indexOf(dayNum);
  if (idx >= 0) {
    list.splice(idx, 1);
    showToast(`已取消 Day ${dayNum} 打卡`);
  } else {
    list.push(dayNum);
    playVictoryFanfare();
    touchActivityAndNotify();
    showToast(`🎉 Day ${dayNum} 學習打卡完成！`);
  }
  persistUser();
}

/* ==========================================================================
   語音控制
   ========================================================================== */

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !appState.wakeLockSentinel) {
      appState.wakeLockSentinel = await navigator.wakeLock.request('screen');
      appState.wakeLockSentinel.addEventListener('release', () => {
        appState.wakeLockSentinel = null;
      });
    }
  } catch {
    // 瀏覽器不支援或省電模式略過
  }
}

function releaseWakeLock() {
  try {
    if (appState.wakeLockSentinel) {
      appState.wakeLockSentinel.release();
      appState.wakeLockSentinel = null;
    }
  } catch {
    appState.wakeLockSentinel = null;
  }
}

let mediaSessionBound = false;

function bindMediaSessionHandlers() {
  if (mediaSessionBound || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  mediaSessionBound = true;
  const ms = navigator.mediaSession;
  const safeSet = (action, fn) => {
    try {
      ms.setActionHandler(action, fn);
    } catch {
      // 部分瀏覽器不支援特定 action
    }
  };
  safeSet('play', () => {
    if (appState.blindPlayer && appState.blindPlayer.paused) {
      runBlindPlaybackFrom(appState.blindPlayer.index);
    } else {
      resumeSpeechIfPaused();
    }
  });
  safeSet('pause', () => {
    if (appState.blindPlayer && !appState.blindPlayer.paused) {
      stopSpeech();
      releaseWakeLock();
      appState.blindPlayer.paused = true;
      updateBlindPlayButtons();
      if (appState.activeModal === 'fullscreen-player') renderFullscreenPlayerModal();
      try {
        ms.playbackState = 'paused';
      } catch {
        // ignore
      }
    }
  });
  safeSet('previoustrack', () => {
    const bp = appState.blindPlayer;
    if (!bp) return;
    let prevIdx;
    if (bp.kind !== 'dialogue' && bp.chunkLoop) {
      const w = getBlindChunkWindow(bp.playlist.length, bp.index);
      prevIdx = bp.index <= w.start ? w.end : bp.index - 1;
    } else {
      prevIdx = (bp.index - 1 + bp.playlist.length) % bp.playlist.length;
    }
    runBlindPlaybackFrom(prevIdx);
  });
  safeSet('nexttrack', () => {
    const bp = appState.blindPlayer;
    if (!bp) return;
    let nextIdx;
    if (bp.kind !== 'dialogue' && bp.chunkLoop) {
      const w = getBlindChunkWindow(bp.playlist.length, bp.index);
      nextIdx = bp.index >= w.end ? w.start : bp.index + 1;
    } else {
      nextIdx = (bp.index + 1) % bp.playlist.length;
    }
    runBlindPlaybackFrom(nextIdx);
  });
  safeSet('stop', () => {
    stopBlindPlayback();
  });
}

function updateMediaSession(item, subtitle = '') {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !item) return;
  bindMediaSessionHandlers();
  try {
    if (typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: item.kana || '日語連續盲聽',
        artist: item.meaning || item.zh || '30 天日語學習',
        album: subtitle || '30 天日語｜背景連續盲聽',
      });
    }
    navigator.mediaSession.playbackState = 'playing';
  } catch {
    // ignore
  }
}

function clearMediaSession() {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = 'none';
    navigator.mediaSession.metadata = null;
  } catch {
    // ignore
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!appState.blindPlayer || appState.blindPlayer.paused) return;
    if (document.visibilityState === 'visible') {
      requestWakeLock();
      resumeSpeechIfPaused();
    } else {
      // 剛鎖屏／切背景時主動喚醒一次 speechSynthesis，減少行動瀏覽器誤暫停
      setTimeout(() => {
        if (appState.blindPlayer && !appState.blindPlayer.paused) {
          resumeSpeechIfPaused();
        }
      }, 250);
    }
  });
}

function shuffleItems(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stopBlindPlayback() {
  stopSpeech();
  releaseWakeLock();
  clearMediaSession();
  appState.playingVocabId = null;
  appState.blindPlayer = null;
  elPlayerBanner.classList.add('hidden');
  if (appState.activeModal === 'fullscreen-player') {
    closeModal();
  }
  updatePlayingHighlight();
  updateBlindPlayButtons();
}

function updatePlayingHighlight() {
  document.querySelectorAll('.vocab-item.is-playing').forEach((el) => {
    el.classList.remove('is-playing');
  });
  if (appState.playingVocabId) {
    const target = document.querySelector(`.vocab-item[data-vocab-id="${CSS.escape(appState.playingVocabId)}"]`);
    if (target) {
      target.classList.add('is-playing');
      target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function updateBlindPlayButtons() {
  const active = isSequenceActive() || Boolean(appState.blindPlayer && !appState.blindPlayer.paused);
  const isChunkActive = active && Boolean(appState.blindPlayer?.chunkLoop);
  const isFullActive = active && !isChunkActive;

  document.querySelectorAll('[data-action="blind-play"]').forEach((btn) => {
    btn.classList.toggle('playing', isFullActive);
    const defaultText = btn.dataset.defaultLabel || '▶ 本頁連續盲聽';
    btn.textContent = isFullActive ? '⏹ 停止盲聽播放' : defaultText;
  });

  document.querySelectorAll('[data-action="blind-play-chunk"]').forEach((btn) => {
    btn.classList.toggle('playing', isChunkActive);
    const defaultText = btn.dataset.defaultLabel || '🔄 5詞循環';
    btn.textContent = isChunkActive ? '⏹ 停止 5 詞循環' : defaultText;
  });
}

async function handleSpeakSingle(text, triggerBtn, { rateOverride = null, vocabMeta = null } = {}) {
  if (!isSpeechSupported()) {
    showToast('此瀏覽器不支援語音合成，請改用 Safari 或 Chrome 開啟', 4000);
    return;
  }
  if (isSequenceActive()) {
    stopBlindPlayback();
  }
  if (vocabMeta && vocabMeta.day === appState.user.currentDay) {
    if (vocabMeta.track === 'life') {
      appState.sessionPlayedLife.add(vocabMeta.id);
      if (appState.sessionPlayedLife.size >= 3) {
        completeMicroTask(appState.user.currentDay, 'lifeVocab');
      }
    } else if (vocabMeta.track === 'medical') {
      appState.sessionPlayedMed.add(vocabMeta.id);
      if (appState.sessionPlayedMed.size >= 2) {
        completeMicroTask(appState.user.currentDay, 'medVocab');
      }
    }
  }

  if (triggerBtn) triggerBtn.classList.add('speaking');
  const res = await speakText(text, {
    rate: rateOverride ?? appState.user.settings.speechRate,
    voiceURI: appState.user.settings.voiceURI,
  });
  if (triggerBtn) triggerBtn.classList.remove('speaking');
  if (appState.activeTab === 'settings') {
    renderSettingsTab();
  }
  if (!res.ok && res.reason !== 'canceled') {
    showToast(
      `語音無聲（${res.reason || 'unknown'}）：請確認手機未開靜音鍵、使用 Safari/Chrome 開啟，或到「設定備份」切換語音試聽`,
      4500
    );
  }
}

function openFullscreenPlayerModal() {
  if (!appState.blindPlayer) return;
  appState.activeModal = 'fullscreen-player';
  renderFullscreenPlayerModal();
  elModalRoot.classList.remove('hidden');
}

function getBlindModeLabel(mode) {
  if (mode === 'ja_zh') return '🌐 日1→中';
  if (mode === 'ja2_zh') return '🔁🌐 日2→中';
  return '🔁 日文 2 遍';
}

function getSentenceModeLabel(mode) {
  return mode === 'ja2_zh_ex' ? '🔁🌐 日2→中→例句' : '🌐💬 日1→中→例句';
}

const BLIND_CHUNK_SIZE = 5;
const CHUNK_ROUND_OPTIONS = [3, 4, 5, 0]; // 3輪 / 4輪 / 5輪 / 0=無限

function getChunkRoundsLabel(rounds) {
  const r = Number(rounds);
  if (r === 3 || r === 4 || r === 5) return `${r}輪換組`;
  return '♾️ 無限';
}

function getNextChunkRounds(cur) {
  const idx = CHUNK_ROUND_OPTIONS.indexOf(Number(cur));
  return CHUNK_ROUND_OPTIONS[(idx + 1) % CHUNK_ROUND_OPTIONS.length];
}

function getBlindChunkWindow(total, index, chunkSize = BLIND_CHUNK_SIZE) {
  const safeTotal = Math.max(1, total || 0);
  const safeIdx = Math.max(0, Math.min(index || 0, safeTotal - 1));
  const totalGroups = Math.max(1, Math.ceil(safeTotal / chunkSize));
  const groupIndex = Math.max(0, Math.min(totalGroups - 1, Math.floor(safeIdx / chunkSize)));
  const start = groupIndex * chunkSize;
  const end = Math.min(safeTotal - 1, start + chunkSize - 1);
  const size = end - start + 1;
  const posInGroup = Math.max(0, Math.min(size - 1, safeIdx - start));
  return { groupIndex, totalGroups, start, end, size, posInGroup };
}

function renderFullscreenPlayerModal() {
  const bp = appState.blindPlayer;
  if (!bp || bp.playlist.length === 0) return;

  const item = bp.playlist[bp.index] || bp.playlist[0];
  const total = bp.playlist.length;
  const showKanji = appState.user.settings.showKanji;
  const rate = appState.user.settings.speechRate;
  const isDialogue = bp.kind === 'dialogue';
  const isSentence = bp.kind === 'sentence';
  const isChunkMode = !isDialogue && Boolean(bp.chunkLoop);
  const chunkWin = isChunkMode ? getBlindChunkWindow(total, bp.index) : null;
  const maxChunkRounds = [0, 3, 4, 5].includes(appState.user.settings.blindChunkRounds)
    ? appState.user.settings.blindChunkRounds
    : 3;
  const mode = isSentence
    ? appState.user.settings.sentencePlayMode || 'ja_zh_ex'
    : appState.user.settings.blindMode || 'ja2';
  const shuffle = Boolean(appState.user.settings.blindShuffle);
  const weakLv = !isDialogue ? getWeakLevel(item.id) : 0;
  const flagged = weakLv > 0;
  const isMed = item.track === 'medical';
  const itemPos = !isDialogue ? classifyVocab(item) : null;
  const hasKanji = showKanji && item.kanji && item.kanji !== item.kana;

  const meaningText = item.meaning || item.zh || '';
  const exampleJpText = showKanji ? item.exampleJa || item.exampleKana || '' : item.exampleKana || '';
  const isHiddenByBlind = bp.blindMask && !bp.peeked && !bp.paused && bp.passNumber === 1 && bp.phase === 'ja';

  const phaseText = bp.paused
    ? '⏸ 已暫停播放'
    : bp.phase === 'ex'
      ? '💬 正在朗讀簡單例句…'
      : bp.phase === 'zh'
        ? '🗣️ 正在朗讀中文意思…'
        : isHiddenByBlind
          ? '👂 第 1 遍盲聽中（第 2 遍自動揭曉）'
          : '🔊 正在朗讀日語發音…';
  const phaseCls = bp.paused ? '' : bp.phase === 'ex' ? 'ex' : bp.phase === 'zh' ? 'zh' : 'ja';

  const weakFsPill =
    weakLv === 2
      ? '<span class="fs-pos-pill" style="background:rgba(225,29,72,0.35);border-color:rgba(251,113,133,0.6);color:#FFE4E6;">🔴 非常不熟</span>'
      : weakLv === 1
        ? '<span class="fs-pos-pill" style="background:rgba(234,88,12,0.35);border-color:rgba(251,146,60,0.6);color:#FFEDD5;">🟠 很不熟</span>'
        : '';

  const topTagHtml = isDialogue
    ? `<span class="fs-track-pill medical">${escapeHtml(bp.title || '情境對話')}</span>`
    : `<span class="fs-track-pill ${isMed ? 'medical' : 'life'}">${isSentence ? '例句聽・' : ''}${isMed ? '醫療' : '生活'}${item.day ? `・Day ${item.day}` : ''}</span>${itemPos ? `<span class="fs-pos-pill">${escapeHtml(itemPos.shortLabel || itemPos.label)}</span>` : ''}${weakFsPill}`;

  const counterText = isChunkMode
    ? `組內 ${chunkWin.posInGroup + 1}/${chunkWin.size}・總 ${bp.index + 1}/${total}`
    : `${bp.index + 1} / ${total}`;

  const roundProgressText =
    maxChunkRounds > 0 ? `第 ${bp.chunkRound || 1}/${maxChunkRounds} 輪` : `第 ${bp.chunkRound || 1} 輪`;

  const chunkBarHtml = isChunkMode
    ? `
      <div class="fs-chunk-bar">
        <div class="fs-chunk-head">
          <button type="button" class="fs-chunk-nav-btn" data-modal-action="fs-chunk-prev" ${chunkWin.totalGroups <= 1 ? 'disabled' : ''}>◀ 上組</button>
          <div class="fs-chunk-info">
            <span>第 ${chunkWin.groupIndex + 1}/${chunkWin.totalGroups} 組（#${chunkWin.start + 1}–${chunkWin.end + 1}）</span>
            <span class="fs-chunk-round-pill">${roundProgressText}</span>
            <button type="button" class="fs-chunk-round-btn" data-modal-action="fs-cycle-chunk-rounds" title="點擊切換每組循環次數（3 / 4 / 5 輪自動換組或無限）">🔁 ${getChunkRoundsLabel(maxChunkRounds)}</button>
          </div>
          <button type="button" class="fs-chunk-nav-btn" data-modal-action="fs-chunk-next" ${chunkWin.totalGroups <= 1 ? 'disabled' : ''}>下組 ▶</button>
        </div>
        <div class="fs-chunk-pills">
          ${Array.from({ length: chunkWin.size }, (_, k) => {
            const targetIdx = chunkWin.start + k;
            const wItem = bp.playlist[targetIdx];
            const pillLabel = bp.blindMask ? `#${k + 1}` : `${k + 1} ${wItem?.kana || ''}`;
            return `<button type="button" class="fs-chunk-pill ${bp.index === targetIdx ? 'active' : ''}" data-modal-action="fs-jump-idx" data-idx="${targetIdx}" title="${bp.blindMask ? `第 ${k + 1} 詞` : escapeHtml(wItem?.kana || '')}">${escapeHtml(pillLabel)}</button>`;
          }).join('')}
        </div>
      </div>
    `
    : '';

  const exampleBoxHtml =
    isSentence && exampleJpText
      ? `
        <div class="fs-example-box ${!bp.paused && bp.phase === 'ex' ? 'speaking-ex' : ''}">
          <div class="fs-example-label">💬 簡單例句</div>
          <div class="fs-example-jp">${escapeHtml(exampleJpText)}</div>
          ${item.exampleZh ? `<div class="fs-example-zh">${escapeHtml(item.exampleZh)}</div>` : ''}
        </div>
      `
      : '';

  const stageBodyHtml = isHiddenByBlind
    ? `
      <div class="fs-blind-box" data-modal-action="fs-peek" role="button" tabindex="0">
        ${isDialogue ? `<div class="fs-role-badge">${escapeHtml(item.roleIcon || '💬')} ${escapeHtml(item.role || '')}</div>` : ''}
        <div class="fs-blind-ear" aria-hidden="true">👂</div>
        <div class="fs-blind-title">專心盲聽第一遍…</div>
        <div class="fs-blind-sub">第 2 遍或切換中文／例句時自動顯示大字字幕<br/>（點擊此處可立即偷看本句）</div>
      </div>
    `
    : `
      ${isDialogue ? `<div class="fs-role-badge">${escapeHtml(item.roleIcon || '💬')} ${escapeHtml(item.role || '')}</div>` : ''}
      <div class="fs-kana ${!bp.paused && bp.phase === 'ja' ? 'speaking-ja' : ''}">${escapeHtml(item.kana)}</div>
      ${hasKanji ? `<div class="fs-kanji">${escapeHtml(item.kanji)}</div>` : ''}
      ${isDialogue && showKanji && item.ja && item.ja !== item.kana ? `<div class="fs-kanji">${escapeHtml(item.ja)}</div>` : ''}
      <div class="fs-meaning ${!bp.paused && bp.phase === 'zh' ? 'speaking-zh' : ''}">${escapeHtml(meaningText)}</div>
      ${exampleBoxHtml}
      ${!isSentence && item.note ? `<div class="fs-note">${escapeHtml(item.note)}</div>` : ''}
    `;

  const modeBtnLabel = isSentence ? getSentenceModeLabel(mode) : getBlindModeLabel(mode);
  const modeBtnActive = isSentence ? mode === 'ja2_zh_ex' : mode !== 'ja2';

  elModalRoot.innerHTML = `
    <div class="fullscreen-player ${isChunkMode ? 'has-chunk-bar' : ''}" role="region" aria-label="全螢幕大字聽力播放器">
      <div>
        <div class="fs-top">
          <div class="fs-progress-group">
            <span class="fs-counter">${counterText}</span>
            ${topTagHtml}
          </div>
          <div class="fs-top-actions">
            <button type="button" class="fs-mini-btn" data-modal-action="fs-minimize">縮小</button>
            <button type="button" class="fs-mini-btn close" data-modal-action="fs-close">✕ 結束</button>
          </div>
        </div>

        <div class="fs-options-bar">
          <button type="button" class="fs-opt-chip ${bp.blindMask ? 'active' : ''}" data-modal-action="fs-toggle-mask">
            ${bp.blindMask ? '🙈 盲聽遮罩' : '👁 顯示字幕'}
          </button>
          <button type="button" class="fs-opt-chip ${modeBtnActive ? 'active' : ''}" data-modal-action="fs-toggle-mode">
            ${modeBtnLabel}
          </button>
          ${
            !isDialogue
              ? `
            <button type="button" class="fs-opt-chip ${isChunkMode ? 'active' : ''}" data-modal-action="fs-toggle-chunk">
              ${isChunkMode ? '🔄 5詞循環中' : '🔄 5詞循環'}
            </button>
            <button type="button" class="fs-opt-chip ${shuffle ? 'active' : ''}" data-modal-action="fs-toggle-shuffle">
              ${shuffle ? '🔀 隨機順序' : '➡️ 順序播放'}
            </button>
          `
              : ''
          }
          <button type="button" class="fs-opt-chip ${showKanji ? 'active' : ''}" data-modal-action="fs-toggle-kanji">
            ${showKanji ? '顯示漢字' : '純假名'}
          </button>
          <button type="button" class="fs-opt-chip ${rate !== 1.0 ? 'active' : ''}" data-modal-action="fs-toggle-rate">
            ${getSpeechRateMeta(rate).short}
          </button>
        </div>
        ${chunkBarHtml}
      </div>

      <div class="fs-stage">
        <div class="fs-phase-badge ${phaseCls}">${phaseText}</div>
        ${stageBodyHtml}
      </div>

      <div class="fs-controls">
        <button type="button" class="fs-ctrl-btn" data-modal-action="fs-prev" aria-label="上一句">⏮</button>
        <button type="button" class="fs-ctrl-btn primary" data-modal-action="fs-toggle-pause" aria-label="${bp.paused ? '繼續播放' : '暫停播放'}">
          ${bp.paused ? '▶' : '⏸'}
        </button>
        <button type="button" class="fs-ctrl-btn" data-modal-action="fs-next" aria-label="下一句">⏭</button>
        ${
          !isDialogue
            ? `
            <button type="button" class="fs-ctrl-btn" data-modal-action="fs-extend" aria-label="延伸學習此單字">✨</button>
            <button type="button" class="fs-ctrl-btn ${flagged ? 'flagged' : ''}" data-modal-action="fs-flag" title="點擊切換：非常不熟 🔴 ➔ 很不熟 🟠 ➔ 已會移出" aria-label="切換弱點分級">${weakLv === 2 ? '🔴' : weakLv === 1 ? '🟠' : '🚩'}</button>
          `
            : ''
        }
      </div>
    </div>
  `;
}

function getNextSpeechRate(curRate) {
  const r = Number(curRate) || 1.0;
  if (r === 1.0) return 0.6;
  if (r < 1.0) return 1.3;
  return 1.0;
}

function getSpeechRateMeta(curRate) {
  const r = Number(curRate) || 1.0;
  if (r < 0.95) {
    return { rate: 0.6, label: '0.6x 慢速', short: '🐢 0.6x 慢速', isSlow: true, isFast: false };
  }
  if (r > 1.1) {
    return { rate: 1.3, label: '1.3x 快速', short: '🐇 1.3x 快速', isSlow: false, isFast: true };
  }
  return { rate: 1.0, label: '1.0x 正常', short: '⏱ 1.0x 正常', isSlow: false, isFast: false };
}

function cycleGlobalSpeechRate({ restartActivePlayback = true } = {}) {
  const next = getNextSpeechRate(appState.user.settings.speechRate);
  appState.user.settings.speechRate = next;
  persistUser();
  const meta = getSpeechRateMeta(next);
  if (appState.activeTab === 'settings') renderSettingsTab();
  if (restartActivePlayback && appState.blindPlayer && !appState.blindPlayer.paused) {
    runBlindPlaybackFrom(appState.blindPlayer.index);
  } else if (appState.activeModal === 'fullscreen-player') {
    renderFullscreenPlayerModal();
  }
  showToast(`語速已切換為 ${meta.short}`);
}

function runBlindPlaybackFrom(startIndex) {
  const bp = appState.blindPlayer;
  if (!bp || bp.playlist.length === 0) return;

  bp.paused = false;
  bp.index = Math.max(0, Math.min(startIndex, bp.playlist.length - 1));
  bp.phase = 'ja';
  bp.passNumber = 1;
  bp.peeked = false;
  elPlayerBanner.classList.remove('hidden');
  updateBlindPlayButtons();
  requestWakeLock();

  if (appState.activeModal === 'fullscreen-player') {
    renderFullscreenPlayerModal();
  }

  const activeMode =
    bp.kind === 'sentence'
      ? appState.user.settings.sentencePlayMode || 'ja_zh_ex'
      : appState.user.settings.blindMode || 'ja2';

  const isChunk = bp.kind !== 'dialogue' && Boolean(bp.chunkLoop);
  const chunkWin = isChunk ? getBlindChunkWindow(bp.playlist.length, bp.index) : null;

  playVocabSequence(bp.playlist, {
    rate: appState.user.settings.speechRate,
    getRate: () => appState.user.settings.speechRate,
    voiceURI: appState.user.settings.voiceURI,
    mode: activeMode,
    startIndex: bp.index,
    rangeStart: chunkWin ? chunkWin.start : 0,
    rangeEnd: chunkWin ? chunkWin.end : bp.playlist.length - 1,
    loopRange: isChunk,
    getMaxLoopRounds: () =>
      [0, 3, 4, 5].includes(appState.user.settings.blindChunkRounds)
        ? appState.user.settings.blindChunkRounds
        : 3,
    chunkSize: BLIND_CHUNK_SIZE,
    autoAdvanceChunk: isChunk,
    loopGapMs: 1700,
    repeats: 2,
    intervalMs: bp.kind === 'dialogue' ? 1100 : 1450,
    onItemStart: (item, index, total) => {
      if (!appState.blindPlayer) return;
      appState.blindPlayer.index = index;
      appState.blindPlayer.passNumber = 1;
      appState.blindPlayer.peeked = false;
      appState.playingVocabId = appState.blindPlayer.kind !== 'dialogue' ? item.id : null;
      const modeTag =
        appState.blindPlayer.kind === 'sentence'
          ? '例句聽'
          : activeMode === 'ja2_zh'
            ? '日2→中'
            : activeMode === 'ja_zh'
              ? '日→中'
              : '日×2';
      const label = appState.blindPlayer.kind === 'dialogue' ? `${item.role}：${item.kana}` : `${item.kana} — ${item.meaning}`;
      if (appState.blindPlayer.chunkLoop && appState.blindPlayer.kind !== 'dialogue') {
        const cw = getBlindChunkWindow(total, index);
        const maxR = appState.user.settings.blindChunkRounds;
        const rText = maxR > 0 ? `${appState.blindPlayer.chunkRound || 1}/${maxR}` : `${appState.blindPlayer.chunkRound || 1}`;
        elPlayerBannerText.textContent = `🔄組${cw.groupIndex + 1}/${cw.totalGroups}(輪${rText}) ${modeTag} (${cw.posInGroup + 1}/${cw.size})：${label}`;
        updateMediaSession(item, `第 ${cw.groupIndex + 1}/${cw.totalGroups} 組・第 ${rText} 輪`);
      } else {
        elPlayerBannerText.textContent = `${modeTag} (${index + 1}/${total})：${label}`;
        updateMediaSession(item, `${modeTag} (${index + 1}/${total})`);
      }
      updatePlayingHighlight();
      updateBlindPlayButtons();
      if (appState.activeModal === 'fullscreen-player') {
        renderFullscreenPlayerModal();
      }
    },
    onPhaseChange: (phase, _item, _i, _total, passNumber = 1) => {
      if (!appState.blindPlayer) return;
      appState.blindPlayer.phase = phase;
      appState.blindPlayer.passNumber = passNumber;
      if (appState.activeModal === 'fullscreen-player') {
        renderFullscreenPlayerModal();
      }
    },
    onLoopRound: (round) => {
      if (!appState.blindPlayer) return;
      appState.blindPlayer.chunkRound = round;
      if (appState.activeModal === 'fullscreen-player') {
        renderFullscreenPlayerModal();
      }
    },
    onChunkAdvance: ({ rangeStart, rangeEnd, round }) => {
      if (!appState.blindPlayer) return;
      appState.blindPlayer.index = rangeStart;
      appState.blindPlayer.chunkRound = round;
      const cw = getBlindChunkWindow(appState.blindPlayer.playlist.length, rangeStart);
      if (appState.activeModal === 'fullscreen-player') {
        renderFullscreenPlayerModal();
      }
      showToast(`已自動換下一組：第 ${cw.groupIndex + 1}/${cw.totalGroups} 組（#${rangeStart + 1}–${rangeEnd + 1} 詞）🔄`);
    },
    onComplete: () => {
      releaseWakeLock();
      clearMediaSession();
      appState.playingVocabId = null;
      if (appState.blindPlayer) {
        appState.blindPlayer.paused = true;
      }
      elPlayerBanner.classList.add('hidden');
      updatePlayingHighlight();
      updateBlindPlayButtons();
      if (appState.activeModal === 'fullscreen-player') {
        renderFullscreenPlayerModal();
      }
      showToast('本輪連續聽力播放完畢 🎧');
    },
    onStop: () => {
      updateBlindPlayButtons();
    },
  });
}

function startBlindPlayback(items, { chunkLoop = null } = {}) {
  if (!isSpeechSupported()) {
    showToast('此瀏覽器不支援語音合成');
    return;
  }
  const targetChunk = chunkLoop !== null ? Boolean(chunkLoop) : Boolean(appState.user.settings.blindChunkLoop);
  if (isSequenceActive()) {
    if (
      appState.blindPlayer &&
      appState.blindPlayer.kind === 'vocab' &&
      Boolean(appState.blindPlayer.chunkLoop) === targetChunk
    ) {
      stopBlindPlayback();
      return;
    }
    stopSpeech();
  }
  if (!items || items.length === 0) {
    showToast('目前清單沒有可播放的單字');
    return;
  }

  const playlist = appState.user.settings.blindShuffle ? shuffleItems(items) : [...items];
  appState.blindPlayer = {
    kind: 'vocab',
    title: targetChunk ? '5 詞循環盲聽' : '單字連播',
    rawItems: [...items],
    playlist,
    index: 0,
    phase: 'ja',
    passNumber: 1,
    blindMask: false,
    peeked: false,
    paused: false,
    chunkLoop: targetChunk,
    chunkRound: 1,
  };

  openFullscreenPlayerModal();
  runBlindPlaybackFrom(0);
}

function startSentencePlayback(items, startIndex = 0, { openFullscreen = true, chunkLoop = null } = {}) {
  if (!isSpeechSupported()) {
    showToast('此瀏覽器不支援語音合成');
    return;
  }
  if (!items || items.length === 0) {
    showToast('目前清單沒有可播放的單字與例句');
    return;
  }
  stopSpeech();

  const shouldShuffle = openFullscreen && startIndex === 0 && appState.user.settings.blindShuffle;
  const targetChunk = chunkLoop !== null ? Boolean(chunkLoop) : Boolean(appState.user.settings.blindChunkLoop);
  const playlist = shouldShuffle ? shuffleItems(items) : [...items];
  appState.blindPlayer = {
    kind: 'sentence',
    title: '日文→中文→簡單例句',
    rawItems: [...items],
    playlist,
    index: startIndex,
    phase: 'ja',
    passNumber: 1,
    blindMask: false,
    peeked: false,
    paused: false,
    chunkLoop: targetChunk,
    chunkRound: 1,
  };

  if (openFullscreen) {
    openFullscreenPlayerModal();
  }
  runBlindPlaybackFrom(startIndex);
}

function startDialoguePlayback(dialogue) {
  if (!isSpeechSupported()) {
    showToast('此瀏覽器不支援語音合成');
    return;
  }
  if (!dialogue || !Array.isArray(dialogue.lines) || dialogue.lines.length === 0) {
    showToast('找不到對話內容');
    return;
  }
  stopSpeech();

  appState.blindPlayer = {
    kind: 'dialogue',
    title: dialogue.title,
    rawItems: [...dialogue.lines],
    playlist: [...dialogue.lines],
    index: 0,
    phase: 'ja',
    passNumber: 1,
    blindMask: true, // 對話與短段落預設開啟盲聽遮罩
    peeked: false,
    paused: false,
    chunkLoop: false,
    chunkRound: 1,
  };

  openFullscreenPlayerModal();
  runBlindPlaybackFrom(0);
}

/* ==========================================================================
   Header & Bottom Nav 更新
   ========================================================================== */

function updateHeaderAndBadges() {
  const dayNum = appState.user.currentDay;
  const meta = appState.syllabus?.days.find((d) => d.day === dayNum);
  const completedCount = appState.user.completedDays.length;
  const isDone = appState.user.completedDays.includes(dayNum);

  elHeaderDayBadge.textContent = `Day ${dayNum} / 30`;
  elHeaderTitle.textContent = meta ? meta.title : `Day ${dayNum}`;

  elBtnCheckin.classList.toggle('completed', isDone);
  elBtnCheckin.setAttribute('aria-pressed', String(isDone));
  elBtnCheckin.innerHTML = isDone
    ? '<span class="checkin-icon" aria-hidden="true">✓</span><span class="checkin-label">已完成</span>'
    : '<span class="checkin-icon" aria-hidden="true">○</span><span class="checkin-label">打卡</span>';

  const showKanji = appState.user.settings.showKanji;
  elBtnToggleKanji.classList.toggle('active', showKanji);
  elBtnToggleKanji.setAttribute('aria-pressed', String(showKanji));
  elLabelKanjiMode.textContent = showKanji ? '顯示漢字' : '純假名';

  const rateMeta = getSpeechRateMeta(appState.user.settings.speechRate);
  elBtnToggleRate.classList.toggle('rate-slow', rateMeta.isSlow);
  elBtnToggleRate.classList.toggle('active', rateMeta.isFast);
  elBtnToggleRate.setAttribute('aria-pressed', String(rateMeta.rate !== 1.0));
  elLabelSpeechRate.textContent = rateMeta.label;

  elHeaderProgressText.textContent = `${completedCount}/30`;
  elHeaderProgressFill.style.width = `${Math.round((completedCount / 30) * 100)}%`;

  const weakTotal = appState.user.weakVocabIds.length + appState.user.weakPatternIds.length;
  if (weakTotal > 0) {
    elNavWeakBadge.textContent = weakTotal > 99 ? '99+' : String(weakTotal);
    elNavWeakBadge.classList.remove('hidden');
  } else {
    elNavWeakBadge.classList.add('hidden');
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.dataset.tab === appState.activeTab;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

/* ==========================================================================
   共用元件渲染
   ========================================================================== */

function renderWeakDotsHtml(vocabId) {
  const lv = getWeakLevel(vocabId);
  if (lv === 0) return '';
  const hits = Math.min(1, appState.user.weakProgress[vocabId] || 0);
  const tip =
    lv === 2
      ? `非常不熟盒進度 ${hits}/2（滿 2 次自動降為🟠很不熟）`
      : `很不熟盒進度 ${hits}/2（滿 2 次🟢畢業移出）`;
  return `
    <span class="weak-dots" title="${tip}" aria-label="${tip}">
      <span class="weak-dot ${hits >= 1 ? 'filled' : ''}"></span>
      <span class="weak-dot ${hits >= 2 ? 'filled' : ''}"></span>
    </span>
  `;
}

function renderWeakTierBadgeHtml(vocabId) {
  const lv = getWeakLevel(vocabId);
  if (lv === 0) return '';
  const label = lv === 2 ? '🔴 非常不熟 ⇄' : '🟠 很不熟 ⇄';
  return `<button type="button" class="weak-tier-badge tier-${lv}" data-action="switch-weak-tier" data-id="${escapeHtml(vocabId)}" title="點擊切換：非常不熟 ⇄ 很不熟">${label}</button>`;
}

function renderVocabItemHtml(v, { showDayTag = false, viewMode = 'compact', showWeakDots = false } = {}) {
  const showKanji = appState.user.settings.showKanji;
  const weakLv = getWeakLevel(v.id);
  const flagged = weakLv > 0;
  const expanded = appState.expandedVocabIds.has(v.id);
  const playing = appState.playingVocabId === v.id;
  const isMed = v.track === 'medical';
  const pos = classifyVocab(v);
  const kanjiHtml =
    showKanji && v.kanji && v.kanji !== v.kana
      ? `<span class="vocab-kanji">（${escapeHtml(v.kanji)}）</span>`
      : '';
  const exampleText = showKanji ? v.exampleJa : v.exampleKana;
  const flagIcon = weakLv === 2 ? '🔴' : weakLv === 1 ? '🟠' : '🚩';
  const flagCls = weakLv === 2 ? 'flagged-very' : weakLv === 1 ? 'flagged' : '';
  const flagTitle = flagged ? '點擊標為「已會了」（一鍵移出弱點池）' : '點擊標為「🔴 非常不熟」';

  return `
    <article class="vocab-item ${isMed ? 'medical' : 'life'} mode-${viewMode} ${expanded ? 'expanded' : ''} ${playing ? 'is-playing' : ''}" data-vocab-id="${escapeHtml(v.id)}">
      <div class="vocab-main" data-action="toggle-expand" data-id="${escapeHtml(v.id)}">
        <button type="button" class="icon-btn speak-btn" data-action="speak" data-text="${escapeHtml(v.kana)}" data-vocab-id="${escapeHtml(v.id)}" data-track="${escapeHtml(v.track)}" data-day="${v.day || appState.user.currentDay}" aria-label="播放 ${escapeHtml(v.kana)} 發音">🔊</button>
        <div class="vocab-text">
          <div class="vocab-badges">
            <span class="track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療' : '生活'}</span>
            <span class="pos-mini-tag pos-${escapeHtml(pos.type)}" title="${escapeHtml(pos.label)}">${escapeHtml(pos.shortLabel || pos.label)}</span>
            ${showDayTag ? `<span class="day-mini-tag">Day ${v.day}</span>` : ''}
            ${flagged ? renderWeakTierBadgeHtml(v.id) : ''}
            ${showWeakDots || flagged ? renderWeakDotsHtml(v.id) : ''}
          </div>
          <div class="vocab-top-line">
            <span class="vocab-kana">${escapeHtml(v.kana)}</span>
            ${kanjiHtml}
          </div>
          <div class="vocab-meaning">${escapeHtml(v.meaning)}</div>
          <div class="vocab-note">${escapeHtml(v.note)}</div>
          ${!expanded ? '<div class="vocab-expand-hint">點擊展開口語例句 ▾</div>' : ''}
        </div>
        <div class="vocab-actions-right">
          <button type="button" class="icon-btn extend-btn" data-action="open-vocab-extend" data-id="${escapeHtml(v.id)}" aria-label="延伸學習 ${escapeHtml(v.kana)}" title="延伸學習（變化句・音拍・關聯詞）">✨</button>
          <button type="button" class="icon-btn flag-btn ${flagCls}" data-action="toggle-weak-vocab" data-id="${escapeHtml(v.id)}" title="${flagTitle}" aria-label="${flagTitle}" aria-pressed="${flagged}">${flagIcon}</button>
        </div>
      </div>
      ${
        expanded
          ? `
        <div class="vocab-drawer">
          <div class="vocab-drawer-row">
            <button type="button" class="icon-btn speak-btn" data-action="speak" data-text="${escapeHtml(v.exampleKana)}" aria-label="播放例句發音">🔊</button>
            <div class="example-body">
              <div class="example-jp">${escapeHtml(exampleText)}</div>
              <div class="example-zh">${escapeHtml(v.exampleZh)}</div>
            </div>
          </div>
          <button type="button" class="vocab-extend-drawer-btn" data-action="open-vocab-extend" data-id="${escapeHtml(v.id)}">
            ✨ 延伸學習：音拍拆解・實戰變化句・關聯單字・AI 家教
          </button>
        </div>
      `
          : ''
      }
    </article>
  `;
}

function renderPatternCardHtml(p, { showDayTag = false } = {}) {
  const showKanji = appState.user.settings.showKanji;
  const flagged = isWeakPattern(p.id);
  const formulaMain = showKanji ? p.pattern : p.kana;
  const formulaSub =
    showKanji && p.pattern !== p.kana ? `<div class="pattern-kanji-sub">${escapeHtml(p.kana)}</div>` : '';

  const guideHtml = p.grammarGuide
    ? `
      <div class="grammar-guide-box">
        <div class="grammar-guide-title">📖 完整文法解說</div>
        <div>${escapeHtml(p.grammarGuide)}</div>
      </div>
    `
    : '';

  const variationsHtml =
    Array.isArray(p.variations) && p.variations.length > 0
      ? `
        <div class="variation-box">
          <div class="variation-head">🔄 文法變化對照表（點擊 🔊 聽發音）</div>
          ${p.variations
            .map(
              (v) => `
              <div class="variation-row">
                <button type="button" class="icon-btn speak-btn" style="width:30px;height:30px;font-size:13px;" data-action="speak" data-text="${escapeHtml(v.kana)}" aria-label="播放變化例句">🔊</button>
                <span class="variation-label">${escapeHtml(v.label)}</span>
                <div class="variation-text">
                  <div class="variation-jp">${escapeHtml(showKanji ? v.ja : v.kana)}</div>
                  <div class="variation-zh">${escapeHtml(v.zh)}</div>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      `
      : '';

  const examplesHtml = p.examples
    .map((ex) => {
      const isMed = ex.track === 'medical';
      const jpLine = showKanji ? ex.ja : ex.kana;
      const tagHtml = ex.tag ? `<span class="example-tag-pill">${escapeHtml(ex.tag)}</span>` : '';
      return `
        <div class="example-box ${isMed ? 'medical' : 'life'}">
          <button type="button" class="icon-btn speak-btn" data-action="speak" data-text="${escapeHtml(ex.kana)}" aria-label="播放例句">🔊</button>
          <div class="example-body">
            <span class="track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療問診' : '生活情境'}</span>${tagHtml}
            <div class="example-jp">${escapeHtml(jpLine)}</div>
            <div class="example-zh">${escapeHtml(ex.zh)}</div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <article class="pattern-card">
      <div class="pattern-head">
        <div>
          ${showDayTag ? `<span class="day-mini-tag" style="margin-bottom:4px;display:inline-block;">Day ${p.day}</span>` : ''}
          <div class="pattern-formula">${escapeHtml(formulaMain)}</div>
          ${formulaSub}
        </div>
        <button type="button" class="icon-btn flag-btn ${flagged ? 'flagged' : ''}" data-action="toggle-weak-pattern" data-id="${escapeHtml(p.id)}" aria-label="${flagged ? '取消句型弱點標記' : '將句型加入弱點池'}" aria-pressed="${flagged}">🚩</button>
      </div>
      <div class="pattern-meaning">${escapeHtml(p.meaning)}</div>
      <div class="pattern-tip">💡 ${escapeHtml(p.usageTip)}</div>
      ${guideHtml}
      ${variationsHtml}
      ${examplesHtml}
    </article>
  `;
}

/* ==========================================================================
   動物森友會 3D 箱庭沙盒：自由走動、夥伴跟隨、傢俱擺設與互動引擎
   ========================================================================== */

function getCurrentZone() {
  return appState.user.town?.currentZone === 'town' ? 'town' : 'clinic';
}

function getZonePlacements(zone = getCurrentZone()) {
  return appState.user.town.placements[zone] || [];
}

function getUnplacedOwnedFurniture() {
  const placedSet = new Set([
    ...(appState.user.town.placements.clinic || []).map((p) => p.itemId),
    ...(appState.user.town.placements.town || []).map((p) => p.itemId),
  ]);
  return appState.user.town.ownedFurnitureIds
    .filter((id) => !placedSet.has(id))
    .map((id) => getFurnitureById(id))
    .filter(Boolean);
}

function getActiveTownStageEl() {
  if (appState.townFullscreen) {
    return document.getElementById('ac-fs-stage');
  }
  return document.getElementById('ac-stage-frame');
}

/**
 * 將螢幕點擊／拖曳座標換算成舞台內的百分比座標（自動支援手機 90° 橫幅旋轉）
 */
function getStagePercentCoords(clientX, clientY, stageEl) {
  const rect = stageEl.getBoundingClientRect();
  const isRotated = Boolean(stageEl.closest('.ac-fs-viewport.is-rotated'));
  if (isRotated) {
    const xPct = ((clientY - rect.top) / Math.max(1, rect.height)) * 100;
    const yPct = ((rect.right - clientX) / Math.max(1, rect.width)) * 100;
    return { xPct, yPct, visualW: rect.height, visualH: rect.width };
  }
  const xPct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
  const yPct = ((clientY - rect.top) / Math.max(1, rect.height)) * 100;
  return { xPct, yPct, visualW: rect.width, visualH: rect.height };
}

/**
 * 依傢俱寬高動態夾緊於安全邊界內，防止任何物件超出舞台或遮擋頂部 HUD
 */
function clampFurniturePos(xPct, yPct, itemMeta, visualW, visualH) {
  const halfWPct = itemMeta ? ((itemMeta.w * 0.5) / Math.max(240, visualW)) * 100 : 8;
  const minX = Math.max(10, Math.min(26, halfWPct + 2));
  const maxX = 100 - minX;
  const topHPct = itemMeta ? ((itemMeta.h * 0.85) / Math.max(200, visualH)) * 100 : 18;
  const minY = Math.max(46, Math.min(58, topHPct + 14));
  const maxY = 89;
  return {
    x: +Math.max(minX, Math.min(maxX, xPct)).toFixed(1),
    y: +Math.max(minY, Math.min(maxY, yPct)).toFixed(1),
  };
}

function showStageBubble({ tag = '', kana = '', zh = '' }) {
  appState.advBubble = { tag, kana, zh };
  const stage = getActiveTownStageEl();
  if (!stage) return;
  let bubbleEl = stage.querySelector('.ac-stage-bubble');
  if (!bubbleEl) {
    bubbleEl = document.createElement('div');
    bubbleEl.className = 'ac-stage-bubble';
    bubbleEl.dataset.action = 'dismiss-stage-bubble';
    stage.appendChild(bubbleEl);
  }
  bubbleEl.innerHTML = `
    ${tag ? `<span class="ac-bubble-tag">${escapeHtml(tag)}</span>` : ''}
    <div class="ac-bubble-jp">🔊 ${escapeHtml(kana)}</div>
    <div class="ac-bubble-zh">${escapeHtml(zh)}</div>
  `;
}

function inspectFurnitureItem(itemId, furnNodeEl = null) {
  const furn = getFurnitureById(itemId);
  if (!furn) return;
  const showKanji = appState.user.settings.showKanji;
  const titleLabel =
    showKanji && furn.kanji ? `${furn.kanji}（${furn.kana}）＝ ${furn.meaning}` : `${furn.kana} ＝ ${furn.meaning}`;

  playBubblePop();
  if (furnNodeEl) {
    furnNodeEl.classList.remove('ac-furn-pop');
    void furnNodeEl.offsetWidth;
    furnNodeEl.classList.add('ac-furn-pop');
  }
  showStageBubble({
    tag: titleLabel,
    kana: furn.phraseKana,
    zh: furn.phraseZh,
  });
  handleSpeakSingle(furn.kana, null);
}

function inspectNearestFurniture() {
  const zone = getCurrentZone();
  const pos = appState.user.town.playerPos[zone];
  const placements = getZonePlacements(zone);
  if (placements.length === 0) {
    triggerVillagerGreeting();
    return;
  }
  let best = null;
  let bestDist = Infinity;
  for (const p of placements) {
    const d = Math.hypot(p.x - pos.x, p.y - pos.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  const stage = getActiveTownStageEl();
  if (best && bestDist <= 28) {
    const el = stage?.querySelector(`.ac-furn-node[data-uid="${best.uid}"]`);
    inspectFurnitureItem(best.itemId, el);
  } else {
    triggerVillagerGreeting();
  }
}

function triggerVillagerGreeting() {
  const now = Date.now();
  appState.advTapTimestamps = appState.advTapTimestamps.filter((ts) => now - ts < 3500);
  appState.advTapTimestamps.push(now);

  const line = pickAdventurerLine({
    rapidTapCount: appState.advTapTimestamps.length,
  });
  if (line.isEasterEgg) {
    appState.advTapTimestamps = [];
  }

  appState.advMood = line.mood || 'happy';
  const stage = getActiveTownStageEl();
  const innerEl = stage?.querySelector('.ac-actor-inner');
  if (innerEl) {
    innerEl.innerHTML = renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, {
      mood: appState.advMood,
    });
  }
  if (appState.advMoodTimer) {
    clearTimeout(appState.advMoodTimer);
  }
  appState.advMoodTimer = setTimeout(() => {
    appState.advMood = 'normal';
    appState.advMoodTimer = null;
    const activeStage = getActiveTownStageEl();
    const curInner = activeStage?.querySelector('.ac-actor-inner');
    if (curInner) {
      curInner.innerHTML = renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, {
        mood: 'normal',
      });
    }
  }, 2600);

  playBubblePop();
  showStageBubble({
    tag: `${appState.user.appearance?.name || '旅人'} 的悄悄話`,
    kana: line.kana,
    zh: line.zh,
  });
  handleSpeakSingle(line.kana, null);
}

function syncActorDomNodes(isWalking = false) {
  const zone = getCurrentZone();
  const pos = appState.user.town.playerPos[zone];
  const stage = getActiveTownStageEl();
  if (!stage) return;

  const playerEl = stage.querySelector('.ac-actor-node');
  if (playerEl) {
    playerEl.style.left = `${pos.x}%`;
    playerEl.style.top = `${pos.y}%`;
    playerEl.style.zIndex = String(Math.round(pos.y * 10));
    playerEl.classList.toggle('face-left', pos.dir === -1);
    playerEl.classList.toggle('is-walking', isWalking);
  }

  const buddyEl = stage.querySelector('.ac-buddy-node');
  if (buddyEl) {
    const bp = appState.buddyPos;
    buddyEl.style.left = `${bp.x}%`;
    buddyEl.style.top = `${bp.y}%`;
    buddyEl.style.zIndex = String(Math.max(1, Math.round(bp.y * 10) - 1));
    buddyEl.classList.toggle('face-left', bp.dir === -1);
    buddyEl.classList.toggle('is-walking', isWalking);
  }
}

function refreshActiveTownView() {
  if (appState.townFullscreen) {
    renderTownFullscreen();
  } else if (appState.activeTab === 'today') {
    renderTodayTab();
  }
}

function switchTownZone(nextZone) {
  const target = nextZone === 'town' ? 'town' : 'clinic';
  if (appState.user.town.currentZone === target) return;
  stopTownWalkLoop();
  appState.user.town.currentZone = target;
  appState.selectedFurnUid = null;
  appState.advBubble = null;
  const p = appState.user.town.playerPos[target];
  appState.buddyPos = { x: Math.max(10, p.x - 9 * p.dir), y: Math.min(88, p.y + 2), dir: p.dir };
  playFurniturePlace();
  persistUser();
  refreshActiveTownView();
}

function stopTownWalkLoop() {
  appState.walkTarget = null;
  appState.heldDirs.clear();
  appState.joystickVec = { x: 0, y: 0 };
  if (appState.walkRafId) {
    cancelAnimationFrame(appState.walkRafId);
    appState.walkRafId = null;
  }
  syncActorDomNodes(false);
}

function ensureTownWalkLoop() {
  if (appState.walkRafId) return;
  appState.lastWalkTs = performance.now();

  const step = (now) => {
    const canWalk =
      (appState.townFullscreen || (appState.activeTab === 'today' && !appState.user.settings.stageCollapsed)) &&
      !appState.townEditMode;
    if (!canWalk) {
      appState.walkRafId = null;
      syncActorDomNodes(false);
      return;
    }

    const dt = Math.min(0.05, (now - appState.lastWalkTs) / 1000);
    appState.lastWalkTs = now;

    const zone = getCurrentZone();
    const pos = appState.user.town.playerPos[zone];
    const speedPctPerSec = 38;
    let vx = 0;
    let vy = 0;
    let moving = false;

    const jx = appState.joystickVec?.x || 0;
    const jy = appState.joystickVec?.y || 0;
    const jMag = Math.hypot(jx, jy);

    if (jMag > 0.08) {
      appState.walkTarget = null;
      const clampedMag = Math.min(1, jMag);
      const nx = jx / jMag;
      const ny = jy / jMag;
      vx = nx * clampedMag * speedPctPerSec * dt;
      vy = ny * clampedMag * speedPctPerSec * 0.84 * dt;
      moving = true;
    } else if (appState.heldDirs.size > 0) {
      appState.walkTarget = null;
      if (appState.heldDirs.has('left')) vx -= 1;
      if (appState.heldDirs.has('right')) vx += 1;
      if (appState.heldDirs.has('up')) vy -= 0.78;
      if (appState.heldDirs.has('down')) vy += 0.78;
      const len = Math.hypot(vx, vy);
      if (len > 0) {
        vx = (vx / len) * speedPctPerSec * dt;
        vy = (vy / len) * speedPctPerSec * 0.8 * dt;
        moving = true;
      }
    } else if (appState.walkTarget) {
      const dx = appState.walkTarget.x - pos.x;
      const dy = appState.walkTarget.y - pos.y;
      const dist = Math.hypot(dx, dy);
      const maxStep = speedPctPerSec * dt;
      if (dist <= Math.max(0.8, maxStep)) {
        pos.x = appState.walkTarget.x;
        pos.y = appState.walkTarget.y;
        const arrivedTarget = appState.walkTarget;
        appState.walkTarget = null;
        persistUser();
        syncActorDomNodes(false);

        if (arrivedTarget.portalZone) {
          switchTownZone(arrivedTarget.portalZone);
          return;
        }
        appState.walkRafId = null;
        return;
      } else {
        vx = (dx / dist) * maxStep;
        vy = (dy / dist) * maxStep;
        moving = true;
      }
    }

    if (moving) {
      if (Math.abs(vx) > 0.04) {
        pos.dir = vx < 0 ? -1 : 1;
      }
      pos.x = Math.max(10, Math.min(90, +(pos.x + vx).toFixed(2)));
      pos.y = Math.max(46, Math.min(88, +(pos.y + vy).toFixed(2)));

      const desiredBx = Math.max(9, Math.min(91, pos.x - pos.dir * 9.5));
      const desiredBy = Math.max(46, Math.min(89, pos.y + 1.8));
      const bdx = desiredBx - appState.buddyPos.x;
      const bdy = desiredBy - appState.buddyPos.y;
      appState.buddyPos.x += bdx * Math.min(1, dt * 7.5);
      appState.buddyPos.y += bdy * Math.min(1, dt * 7.5);
      if (Math.abs(bdx) > 0.15) {
        appState.buddyPos.dir = bdx < 0 ? -1 : 1;
      } else {
        appState.buddyPos.dir = pos.dir;
      }

      playFootstep(zone);
      syncActorDomNodes(true);
      appState.walkRafId = requestAnimationFrame(step);
    } else {
      persistUser();
      syncActorDomNodes(false);
      appState.walkRafId = null;
    }
  };

  appState.walkRafId = requestAnimationFrame(step);
}

function initTownStageInteractions(stageEl = null) {
  const stage = stageEl || getActiveTownStageEl();
  if (!stage) return;

  const zone = getCurrentZone();
  const p = appState.user.town.playerPos[zone];
  if (!appState.buddyPos || Math.hypot(appState.buddyPos.x - p.x, appState.buddyPos.y - p.y) > 35) {
    appState.buddyPos = {
      x: Math.max(10, Math.min(90, p.x - p.dir * 9.5)),
      y: Math.min(88, p.y + 1.8),
      dir: p.dir,
    };
  }
  syncActorDomNodes(false);

  // 連續 360° 圓形類比虛擬搖桿（支援全螢幕 90° 旋轉橫幅與無段速度控制）
  const joyBase = stage.querySelector('.ac-joystick-base');
  const joyKnob = joyBase?.querySelector('.ac-joystick-knob');
  if (joyBase && joyKnob) {
    let activePointerId = null;

    const updateStick = (clientX, clientY) => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const isRotated = Boolean(stage.closest('.ac-fs-viewport.is-rotated'));
      let dx = isRotated ? clientY - cy : clientX - cx;
      let dy = isRotated ? -(clientX - cx) : clientY - cy;
      const maxR = Math.max(20, (joyBase.offsetWidth || 82) * 0.34);
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      appState.joystickVec = { x: dx / maxR, y: dy / maxR };
    };

    const releaseStick = (ev) => {
      if (activePointerId !== null && ev && ev.pointerId !== undefined && ev.pointerId !== activePointerId) {
        return;
      }
      activePointerId = null;
      joyBase.classList.remove('is-active');
      joyKnob.style.transform = 'translate(0px, 0px)';
      appState.joystickVec = { x: 0, y: 0 };
    };

    joyBase.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      activePointerId = ev.pointerId;
      joyBase.setPointerCapture?.(ev.pointerId);
      joyBase.classList.add('is-active');
      updateStick(ev.clientX, ev.clientY);
      ensureTownWalkLoop();
    });

    joyBase.addEventListener('pointermove', (ev) => {
      if (activePointerId !== ev.pointerId) return;
      ev.preventDefault();
      ev.stopPropagation();
      updateStick(ev.clientX, ev.clientY);
      ensureTownWalkLoop();
    });

    joyBase.addEventListener('pointerup', releaseStick);
    joyBase.addEventListener('pointercancel', releaseStick);
    joyBase.addEventListener('lostpointercapture', releaseStick);
  }

  // 舞台點擊走動 ＆ 佈置模式傢俱自由拖曳擺放（支援 90° 橫幅旋轉與安全邊界夾緊）
  stage.addEventListener('pointerdown', (ev) => {
    if (
      ev.target.closest('.ac-hud-pill') ||
      ev.target.closest('.ac-joystick-base') ||
      ev.target.closest('.ac-interact-fab') ||
      ev.target.closest('.ac-stage-bubble') ||
      ev.target.closest('.ac-fs-edit-bar')
    ) {
      return;
    }

    const portalEl = ev.target.closest('.ac-portal-tag');
    if (portalEl) {
      ev.preventDefault();
      ev.stopPropagation();
      const toZone = portalEl.dataset.portal;
      if (appState.townEditMode) {
        switchTownZone(toZone);
      } else {
        const doorPos = toZone === 'town' ? { x: 86, y: 47 } : { x: 18, y: 47 };
        appState.walkTarget = { ...doorPos, portalZone: toZone };
        ensureTownWalkLoop();
      }
      return;
    }

    const coords = getStagePercentCoords(ev.clientX, ev.clientY, stage);

    // 🛠️ 佈置模式：拖曳或點擊地板擺放傢俱
    if (appState.townEditMode) {
      const furnEl = ev.target.closest('.ac-furn-node[data-uid]');
      const placements = getZonePlacements(zone);
      if (furnEl) {
        ev.preventDefault();
        ev.stopPropagation();
        const uid = furnEl.dataset.uid;
        appState.selectedFurnUid = uid;
        stage.querySelectorAll('.ac-furn-node').forEach((n) => n.classList.toggle('selected', n.dataset.uid === uid));
        refreshEditDockToolbar();

        furnEl.setPointerCapture?.(ev.pointerId);
        const targetEntry = placements.find((item) => item.uid === uid);
        if (!targetEntry) return;
        const itemMeta = getFurnitureById(targetEntry.itemId);

        const onMove = (mev) => {
          const mc = getStagePercentCoords(mev.clientX, mev.clientY, stage);
          const safe = clampFurniturePos(mc.xPct, mc.yPct, itemMeta, mc.visualW, mc.visualH);
          targetEntry.x = safe.x;
          targetEntry.y = safe.y;
          furnEl.style.left = `${targetEntry.x}%`;
          furnEl.style.top = `${targetEntry.y}%`;
          furnEl.style.zIndex = String(Math.round(targetEntry.y * 10));
        };
        const onUp = () => {
          furnEl.removeEventListener('pointermove', onMove);
          furnEl.removeEventListener('pointerup', onUp);
          furnEl.removeEventListener('pointercancel', onUp);
          playFurniturePlace();
          persistUser();
        };
        furnEl.addEventListener('pointermove', onMove);
        furnEl.addEventListener('pointerup', onUp);
        furnEl.addEventListener('pointercancel', onUp);
        return;
      }

      if (appState.selectedFurnUid && coords.yPct >= 40) {
        const entry = placements.find((item) => item.uid === appState.selectedFurnUid);
        const node = stage.querySelector(`.ac-furn-node[data-uid="${appState.selectedFurnUid}"]`);
        if (entry && node) {
          const itemMeta = getFurnitureById(entry.itemId);
          const safe = clampFurniturePos(coords.xPct, coords.yPct, itemMeta, coords.visualW, coords.visualH);
          entry.x = safe.x;
          entry.y = safe.y;
          node.style.left = `${entry.x}%`;
          node.style.top = `${entry.y}%`;
          node.style.zIndex = String(Math.round(entry.y * 10));
          playFurniturePlace();
          persistUser();
        }
      }
      return;
    }

    // 一般走動互動模式
    if (ev.target.closest('.ac-actor-node')) {
      ev.preventDefault();
      ev.stopPropagation();
      triggerVillagerGreeting();
      return;
    }

    const furnEl = ev.target.closest('.ac-furn-node[data-uid]');
    if (furnEl) {
      ev.preventDefault();
      ev.stopPropagation();
      const placements = getZonePlacements(zone);
      const entry = placements.find((item) => item.uid === furnEl.dataset.uid);
      if (entry) {
        inspectFurnitureItem(entry.itemId, furnEl);
        appState.walkTarget = {
          x: Math.max(10, Math.min(90, entry.x + (posSideOffset(entry.x) || 6))),
          y: Math.min(88, Math.max(46, entry.y + 4)),
        };
        ensureTownWalkLoop();
      }
      return;
    }

    // 點擊地板任意處走過去
    const clampedX = Math.max(10, Math.min(90, coords.xPct));
    const clampedY = Math.max(46, Math.min(88, coords.yPct));
    const ripple = document.createElement('span');
    ripple.className = 'ac-walk-ripple';
    ripple.style.left = `${clampedX}%`;
    ripple.style.top = `${clampedY}%`;
    stage.appendChild(ripple);
    setTimeout(() => ripple.remove(), 580);

    appState.walkTarget = { x: clampedX, y: clampedY };
    ensureTownWalkLoop();
  });
}

function posSideOffset(targetX) {
  const zone = getCurrentZone();
  const curX = appState.user.town.playerPos[zone].x;
  return curX < targetX ? -8 : 8;
}

function refreshEditDockToolbar() {
  const dockEl = appState.townFullscreen
    ? document.getElementById('ac-fs-edit-dock-container')
    : document.getElementById('ac-edit-dock-container');
  if (dockEl) {
    dockEl.innerHTML = renderTownEditDockHtml();
  }
}

/* ---------- 🖥️ 全螢幕橫幅模式（Fullscreen Landscape Clinic & Town） ---------- */

function openTownFullscreen() {
  stopTownWalkLoop();
  appState.townFullscreen = true;
  // 若螢幕本身已是橫向（電腦或橫拿手機），不需額外旋轉；直拿手機時預設啟用 90° 橫幅模式
  appState.townFsRotate = window.innerHeight > window.innerWidth;
  document.body.style.overflow = 'hidden';
  elTownFsRoot.classList.remove('hidden');
  renderTownFullscreen();
  playBubblePop();
}

function closeTownFullscreen() {
  stopTownWalkLoop();
  appState.townFullscreen = false;
  appState.advBubble = null;
  document.body.style.overflow = '';
  elTownFsRoot.classList.add('hidden');
  elTownFsRoot.innerHTML = '';
  if (appState.activeTab === 'today') {
    renderTodayTab();
  }
}

function renderTownFullscreen() {
  if (!appState.townFullscreen || !elTownFsRoot) return;
  const zone = getCurrentZone();
  const pos = appState.user.town.playerPos[zone];
  const placements = getZonePlacements(zone);
  const buddyId = appState.user.rpg.equipped.buddy;
  const coins = appState.user.coins || 0;
  const isPortraitDevice = window.innerHeight > window.innerWidth;
  const shouldRotate = isPortraitDevice && appState.townFsRotate;

  const furnNodesHtml = placements
    .map((p) => {
      const meta = getFurnitureById(p.itemId);
      if (!meta) return '';
      const isSel = appState.townEditMode && appState.selectedFurnUid === p.uid;
      const scaledW = Math.round(meta.w * 1.18);
      const scaledH = Math.round(meta.h * 1.18);
      return `
        <div
          class="ac-furn-node ${p.flip ? 'flipped' : ''} ${isSel ? 'selected' : ''}"
          data-uid="${escapeHtml(p.uid)}"
          data-item-id="${escapeHtml(p.itemId)}"
          style="left:${p.x}%;top:${p.y}%;width:${scaledW}px;height:${scaledH}px;z-index:${Math.round(p.y * 10)};"
        >
          ${renderFurnitureSVG(p.itemId)}
        </div>
      `;
    })
    .join('');

  const bubble = appState.advBubble;
  const bubbleHtml = bubble
    ? `
      <div class="ac-stage-bubble" data-action="dismiss-stage-bubble">
        ${bubble.tag ? `<span class="ac-bubble-tag">${escapeHtml(bubble.tag)}</span>` : ''}
        <div class="ac-bubble-jp">🔊 ${escapeHtml(bubble.kana)}</div>
        <div class="ac-bubble-zh">${escapeHtml(bubble.zh)}</div>
      </div>
    `
    : '';

  elTownFsRoot.innerHTML = `
    <div class="ac-fs-viewport ${shouldRotate ? 'is-rotated' : ''}">
      <div id="ac-fs-stage" class="ac-fs-stage ${appState.townEditMode ? 'edit-mode' : ''}">
        ${renderZoneBackdropSVG(zone)}
        ${appState.townEditMode ? '<div class="ac-floor-grid"></div>' : ''}
        ${
          zone === 'town'
            ? '<span class="ac-petal" style="left:12%;"></span><span class="ac-petal p2"></span><span class="ac-petal p3"></span><span class="ac-petal p4"></span>'
            : ''
        }

        <div class="ac-stage-hud-top">
          <div class="ac-hud-group">
            <button type="button" class="ac-hud-pill ${zone === 'clinic' ? 'active' : ''}" data-action="switch-zone" data-zone="clinic">🏥 小診所</button>
            <button type="button" class="ac-hud-pill ${zone === 'town' ? 'active' : ''}" data-action="switch-zone" data-zone="town">🌸 小鎮街區</button>
            <span class="ac-coin-pill" style="background:rgba(254,243,199,0.95);">💰 ${coins} 円</span>
          </div>
          <div class="ac-hud-group">
            <button type="button" class="ac-hud-pill ${appState.townEditMode ? 'edit-active' : ''}" data-action="toggle-town-edit">
              ${appState.townEditMode ? '✓ 完成佈置' : '🛠️ 佈置傢俱'}
            </button>
            <button type="button" class="ac-hud-pill" data-action="open-shop">🏪 商店</button>
            <button type="button" class="ac-hud-pill" data-action="open-creator">🪞 捏臉</button>
            ${
              isPortraitDevice
                ? `<button type="button" class="ac-hud-pill" data-action="toggle-fs-rotate">${shouldRotate ? '📱 直向' : '🔄 橫幅'}</button>`
                : ''
            }
            <button type="button" class="ac-hud-pill exit-btn" data-action="close-town-fs">✕ 退出</button>
          </div>
        </div>

        ${
          zone === 'clinic'
            ? '<button type="button" class="ac-portal-tag to-town" data-portal="town">🌸 出門去街區 ➔</button>'
            : '<button type="button" class="ac-portal-tag to-clinic" data-portal="clinic">🏥 走進小診所</button>'
        }

        ${furnNodesHtml}

        ${
          buddyId && buddyId !== 'buddy_none'
            ? `
          <div
            class="ac-buddy-node ${appState.buddyPos.dir === -1 ? 'face-left' : ''}"
            style="left:${appState.buddyPos.x}%;top:${appState.buddyPos.y}%;z-index:${Math.round(appState.buddyPos.y * 10)};"
          >
            ${renderBuddySpriteSVG(buddyId)}
          </div>
        `
            : ''
        }

        <div
          class="ac-actor-node ${pos.dir === -1 ? 'face-left' : ''}"
          style="left:${pos.x}%;top:${pos.y}%;z-index:${Math.round(pos.y * 10)};"
        >
          <div class="ac-actor-inner">
            ${renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, { mood: appState.advMood })}
          </div>
        </div>

        ${
          !appState.townEditMode
            ? `
          <div class="ac-dpad-overlay">
            <div class="ac-joystick-base" role="application" aria-label="全螢幕 360 度圓形類比搖桿（拖曳自由走動）">
              <div class="ac-joystick-knob"></div>
            </div>
            <button type="button" class="ac-interact-fab" data-action="town-inspect-near">💬 調查旁邊日語</button>
          </div>
        `
            : `
          <div class="ac-fs-edit-bar">
            <div id="ac-fs-edit-dock-container">${renderTownEditDockHtml()}</div>
          </div>
        `
        }

        ${bubbleHtml}
      </div>
    </div>
  `;

  initTownStageInteractions(document.getElementById('ac-fs-stage'));
}

function renderTownEditDockHtml() {
  if (!appState.townEditMode) return '';
  const zone = getCurrentZone();
  const placements = getZonePlacements(zone);
  const selectedEntry = placements.find((p) => p.uid === appState.selectedFurnUid) || placements[0] || null;
  if (selectedEntry && !appState.selectedFurnUid) {
    appState.selectedFurnUid = selectedEntry.uid;
  }
  const selectedFurn = selectedEntry ? getFurnitureById(selectedEntry.itemId) : null;
  const unplaced = getUnplacedOwnedFurniture();

  const storageChipsHtml =
    unplaced.length > 0
      ? unplaced
          .map(
            (f) => `
          <button type="button" class="ac-storage-chip" data-action="town-place-owned" data-item-id="${escapeHtml(f.id)}">
            <span>➕ ${escapeHtml(f.kanji || f.kana)}</span>
            <span style="color:var(--ink-muted);font-size:11px;">(${escapeHtml(f.meaning)})</span>
          </button>
        `
          )
          .join('')
      : '<span style="font-size:11.5px;color:#6B5B4D;">倉庫中沒有閒置傢俱，可去「🏪 狸克商店」添購新擺設！</span>';

  return `
    <div class="ac-edit-dock">
      <div class="ac-edit-toolbar">
        <span class="ac-edit-selected-name">
          ${
            selectedFurn
              ? `🛠️ 已選取：${escapeHtml(selectedFurn.kanji)}（${escapeHtml(selectedFurn.meaning)}）`
              : '🛠️ 點選或拖曳場景中的傢俱調整位置'
          }
        </span>
        ${
          selectedEntry
            ? `
          <div class="ac-edit-btns">
            <button type="button" class="ac-mini-icon-btn" data-action="town-furn-speak" data-uid="${escapeHtml(selectedEntry.uid)}">🔊 唸單字</button>
            <button type="button" class="ac-mini-icon-btn" data-action="town-furn-flip" data-uid="${escapeHtml(selectedEntry.uid)}">↔️ 翻轉</button>
            <button type="button" class="ac-mini-icon-btn" data-action="town-furn-store" data-uid="${escapeHtml(selectedEntry.uid)}">📦 收回倉庫</button>
          </div>
        `
            : ''
        }
      </div>
      <div style="font-size:11px;font-weight:800;color:#4A3525;margin-bottom:4px;">📦 倉庫傢俱（點擊立即擺進目前場景）：</div>
      <div class="ac-storage-strip">${storageChipsHtml}</div>
    </div>
  `;
}

function renderAdventurerCardHtml() {
  const lv = getLevelInfo(appState.user.xp);
  const title = getActiveTitle(appState.user);
  const streak = appState.user.streak;
  const coins = appState.user.coins || 0;
  const sfxOn = appState.user.settings.soundEnabled !== false;
  const collapsed = Boolean(appState.user.settings.stageCollapsed);
  const zone = getCurrentZone();
  const pos = appState.user.town.playerPos[zone];
  const placements = getZonePlacements(zone);
  const buddyId = appState.user.rpg.equipped.buddy;
  const villagerName = appState.user.appearance?.name || '旅人';

  const furnNodesHtml = placements
    .map((p) => {
      const meta = getFurnitureById(p.itemId);
      if (!meta) return '';
      const isSel = appState.townEditMode && appState.selectedFurnUid === p.uid;
      return `
        <div
          class="ac-furn-node ${p.flip ? 'flipped' : ''} ${isSel ? 'selected' : ''}"
          data-uid="${escapeHtml(p.uid)}"
          data-item-id="${escapeHtml(p.itemId)}"
          style="left:${p.x}%;top:${p.y}%;width:${meta.w}px;height:${meta.h}px;z-index:${Math.round(p.y * 10)};"
          title="${escapeHtml(meta.kanji)}（${escapeHtml(meta.meaning)}）"
        >
          ${renderFurnitureSVG(p.itemId)}
        </div>
      `;
    })
    .join('');

  const bubble = appState.advBubble;
  const bubbleHtml = bubble
    ? `
      <div id="ac-stage-bubble" class="ac-stage-bubble" data-action="dismiss-stage-bubble">
        ${bubble.tag ? `<span class="ac-bubble-tag">${escapeHtml(bubble.tag)}</span>` : ''}
        <div class="ac-bubble-jp">🔊 ${escapeHtml(bubble.kana)}</div>
        <div class="ac-bubble-zh">${escapeHtml(bubble.zh)}</div>
      </div>
    `
    : '';

  return `
    <section class="ac-hero-shell" id="adventurer-card">
      <div class="ac-status-bar">
        <div class="ac-passport-pill">
          <span class="ac-lv-leaf">🍃 Lv.${lv.level}</span>
          <span class="ac-villager-title">${escapeHtml(villagerName)}｜${escapeHtml(title)}</span>
        </div>
        <div class="ac-top-right-pills">
          <span class="ac-coin-pill" title="學習、微任務與打怪可賺取日幣購買診所與小鎮傢俱">💰 ${coins} 円</span>
          <button type="button" class="ac-mini-icon-btn" data-action="toggle-sfx" title="開關遊戲音效">${sfxOn ? '🔊' : '🔇'}</button>
          <button type="button" class="ac-mini-icon-btn" data-action="toggle-stage-collapse">${collapsed ? '展開小鎮 ▾' : '收合 ▴'}</button>
        </div>
      </div>

      <div class="ac-sub-stats">
        <div class="ac-xp-bar-wrap" title="累計 ${lv.totalXp} XP">
          <div class="ac-xp-track">
            <div class="ac-xp-fill" style="width:${lv.pct}%"></div>
          </div>
          <span class="ac-xp-label">${lv.currentXp}/100 XP</span>
        </div>
        <span class="adv-stat-pill streak">🔥 ${streak.count} 天</span>
        <span class="adv-stat-pill shield" title="每連續學習 5 天送 1 張護盾">🛡️ ${streak.shields}</span>
      </div>

      ${
        collapsed
          ? ''
          : `
        <div
          id="ac-stage-frame"
          class="ac-stage-frame ${appState.townExpanded ? 'expanded' : ''} ${appState.townEditMode ? 'edit-mode' : ''}"
        >
          ${renderZoneBackdropSVG(zone)}

          ${appState.townEditMode ? '<div class="ac-floor-grid"></div>' : ''}

          ${
            zone === 'town'
              ? '<span class="ac-petal" style="left:12%;"></span><span class="ac-petal p2"></span><span class="ac-petal p3"></span><span class="ac-petal p4"></span>'
              : ''
          }

          <div class="ac-stage-hud-top">
            <div class="ac-hud-group">
              <button type="button" class="ac-hud-pill ${zone === 'clinic' ? 'active' : ''}" data-action="switch-zone" data-zone="clinic">🏥 小診所</button>
              <button type="button" class="ac-hud-pill ${zone === 'town' ? 'active' : ''}" data-action="switch-zone" data-zone="town">🌸 小鎮街區</button>
            </div>
            <div class="ac-hud-group">
              <button type="button" class="ac-hud-pill ${appState.townEditMode ? 'edit-active' : ''}" data-action="toggle-town-edit">
                ${appState.townEditMode ? '✓ 完成佈置' : '🛠️ 佈置位置'}
              </button>
              <button type="button" class="ac-hud-pill active" data-action="open-town-fs">
                🖥️ 全螢幕橫幅
              </button>
            </div>
          </div>

          <!-- 門口傳送標籤 -->
          ${
            zone === 'clinic'
              ? '<button type="button" class="ac-portal-tag to-town" data-portal="town">🌸 出門去街區 ➔</button>'
              : '<button type="button" class="ac-portal-tag to-clinic" data-portal="clinic">🏥 走進小診所</button>'
          }

          <!-- 已擺設的 3D 傢俱層 -->
          ${furnNodesHtml}

          <!-- 隨行小夥伴 -->
          ${
            buddyId && buddyId !== 'buddy_none'
              ? `
            <div
              id="ac-buddy-node"
              class="ac-buddy-node ${appState.buddyPos.dir === -1 ? 'face-left' : ''}"
              style="left:${appState.buddyPos.x}%;top:${appState.buddyPos.y}%;z-index:${Math.round(appState.buddyPos.y * 10)};"
            >
              ${renderBuddySpriteSVG(buddyId)}
            </div>
          `
              : ''
          }

          <!-- 玩家自訂動森主角 -->
          <div
            id="ac-player-node"
            class="ac-actor-node ${pos.dir === -1 ? 'face-left' : ''}"
            style="left:${pos.x}%;top:${pos.y}%;z-index:${Math.round(pos.y * 10)};"
            title="點我說話！點擊地板可自由走動"
          >
            <div class="ac-actor-inner">
              ${renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, { mood: appState.advMood })}
            </div>
          </div>

          ${
            !appState.townEditMode
              ? `
            <div class="ac-dpad-overlay">
              <div class="ac-joystick-base compact" role="application" aria-label="360 度圓形類比搖桿（拖曳自由走動）">
                <div class="ac-joystick-knob"></div>
              </div>
              <button type="button" class="ac-interact-fab" data-action="town-inspect-near">💬 調查旁邊日語</button>
            </div>
          `
              : ''
          }

          ${bubbleHtml}
        </div>

        <div class="ac-stage-hint">
          ${
            appState.townEditMode
              ? '👆 直接用手指／滑鼠「拖曳傢俱」或點地板即可調整擺放位置！'
              : '🕹️ 拖曳左下「圓形搖桿」360° 連續走動，或點擊地板／傢俱聽日語單字'
          }
        </div>

        <div id="ac-edit-dock-container">${renderTownEditDockHtml()}</div>

        <div class="ac-action-dock">
          <button type="button" class="ac-dock-btn" data-action="open-creator">
            <span class="ac-dock-icon">🪞</span>
            <span>男女捏臉</span>
          </button>
          <button type="button" class="ac-dock-btn" data-action="open-bag">
            <span class="ac-dock-icon">🎒</span>
            <span>裝備技能</span>
          </button>
          <button type="button" class="ac-dock-btn" data-action="open-shop">
            <span class="ac-dock-icon">🏪</span>
            <span>狸克商店</span>
          </button>
          <button type="button" class="ac-dock-btn" data-action="open-dex">
            <span class="ac-dock-icon">📖</span>
            <span>怪物圖鑑</span>
          </button>
        </div>
      `
      }
    </section>
  `;
}

function renderDailyQuestsHtml(dayNum) {
  const t = getDayTasks(dayNum);
  const doneCount = countCompletedDayTasks(dayNum);
  const xpToday = doneCount * 25;

  return `
    <section class="daily-quests-card">
      <div class="quests-head">
        <h3 class="quests-title">⚡ 今日 4 格微任務</h3>
        <span class="quests-xp-badge">${xpToday} / 100 XP</span>
      </div>
      <div class="quests-bar" aria-hidden="true">
        <div class="quests-seg ${doneCount >= 1 ? 'done' : ''}"></div>
        <div class="quests-seg ${doneCount >= 2 ? 'done' : ''}"></div>
        <div class="quests-seg ${doneCount >= 3 ? 'done' : ''}"></div>
        <div class="quests-seg ${doneCount >= 4 ? 'done' : ''}"></div>
      </div>
      <div class="quests-grid">
        <button type="button" class="quest-item ${t.lifeVocab ? 'done' : ''}" data-action="toggle-quest" data-quest="lifeVocab">
          <span class="quest-check">${t.lifeVocab ? '✓' : ''}</span>
          <span>生活單字聽讀 (+25)</span>
        </button>
        <button type="button" class="quest-item ${t.medVocab ? 'done' : ''}" data-action="toggle-quest" data-quest="medVocab">
          <span class="quest-check">${t.medVocab ? '✓' : ''}</span>
          <span>醫療詞彙聽讀 (+25)</span>
        </button>
        <button type="button" class="quest-item ${t.quizPassed ? 'done' : ''}" data-action="quest-quiz">
          <span class="quest-check">${t.quizPassed ? '✓' : ''}</span>
          <span>打怪勝利 ≥80% (+25)</span>
        </button>
        <button type="button" class="quest-item ${t.aiCopied ? 'done' : ''}" data-action="quest-ai">
          <span class="quest-check">${t.aiCopied ? '✓' : ''}</span>
          <span>複製 AI 對練 (+25)</span>
        </button>
      </div>
    </section>
  `;
}

function renderN5GrammarSectionHtml(dayData) {
  if (!Array.isArray(dayData.grammarQuizzes) || dayData.grammarQuizzes.length === 0) return '';
  const showKanji = appState.user.settings.showKanji;
  const doneSet = new Set(appState.user.n5Progress?.answeredGrammarIds || []);

  const cardsHtml = dayData.grammarQuizzes
    .map((gq, idx) => {
      const chosen = appState.grammarAnswers[gq.id];
      const hasAnswered = typeof chosen === 'number';
      const isCorrect = hasAnswered && chosen === gq.answerIndex;
      const masteredBefore = doneSet.has(gq.id);

      const optsHtml = gq.options
        .map((optText, oIdx) => {
          let cls = '';
          if (hasAnswered) {
            if (oIdx === gq.answerIndex) cls = 'correct';
            else if (oIdx === chosen) cls = 'wrong';
          }
          return `
            <button
              type="button"
              class="n5-opt-btn ${cls}"
              data-action="answer-n5-grammar"
              data-gq-id="${escapeHtml(gq.id)}"
              data-opt="${oIdx}"
            >
              ${escapeHtml(optText)}
            </button>
          `;
        })
        .join('');

      return `
        <article class="n5-grammar-card">
          <div class="n5-gq-top">
            <span class="n5-gq-tag">Q${idx + 1}｜${escapeHtml(gq.tag)}</span>
            ${masteredBefore ? '<span style="font-size:11px;font-weight:800;color:#16A34A;">✓ 已得分</span>' : ''}
          </div>
          <div class="n5-gq-sentence">${escapeHtml(showKanji ? gq.questionJa : gq.questionKana)}</div>
          <div class="n5-gq-zh">${escapeHtml(gq.questionZh)}</div>
          <div class="n5-gq-opts">${optsHtml}</div>
          ${
            hasAnswered
              ? `
            <div class="n5-explain-box ${isCorrect ? '' : 'wrong'}">
              <strong>${isCorrect ? '✅ 答對了！' : `❌ 正解是「${escapeHtml(gq.options[gq.answerIndex])}」`}</strong><br/>
              💡 ${escapeHtml(gq.explanation)}
            </div>
          `
              : ''
          }
        </article>
      `;
    })
    .join('');

  return `
    <section class="section-block" id="n5-grammar-section">
      <div class="section-head">
        <h3 class="section-title">✍️ 今日 N5 助詞＆文法實戰（${dayData.grammarQuizzes.length} 題）</h3>
        <button type="button" class="ac-mini-icon-btn" data-action="reset-today-grammar">🔄 重練</button>
      </div>
      ${cardsHtml}
    </section>
  `;
}

function renderDialogueComprehensionHtml(dlg) {
  if (!Array.isArray(dlg.comprehension) || dlg.comprehension.length === 0) return '';
  const doneSet = new Set(appState.user.n5Progress?.answeredCompIds || []);

  const itemsHtml = dlg.comprehension
    .map((cq, qIdx) => {
      const chosen = appState.compAnswers[cq.id];
      const hasAnswered = typeof chosen === 'number';
      const isCorrect = hasAnswered && chosen === cq.answerIndex;
      const masteredBefore = doneSet.has(cq.id);

      const optsHtml = cq.options
        .map((opt, oIdx) => {
          let cls = '';
          if (hasAnswered) {
            if (oIdx === cq.answerIndex) cls = 'correct';
            else if (oIdx === chosen) cls = 'wrong';
          }
          return `
            <button
              type="button"
              class="comp-opt-btn ${cls}"
              data-action="answer-dialogue-comp"
              data-dlg-id="${escapeHtml(dlg.id)}"
              data-cq-id="${escapeHtml(cq.id)}"
              data-opt="${oIdx}"
            >
              ${oIdx + 1}. ${escapeHtml(opt)}
            </button>
          `;
        })
        .join('');

      return `
        <div class="comp-quiz-item">
          <div class="comp-q-title">
            📝 理解測驗 ${qIdx + 1}：${escapeHtml(cq.question)}
            ${masteredBefore ? '<span style="font-size:11px;color:#16A34A;">✓</span>' : ''}
          </div>
          <div class="comp-opts-stack">${optsHtml}</div>
          ${
            hasAnswered
              ? `
            <div class="n5-explain-box ${isCorrect ? '' : 'wrong'}">
              <strong>${isCorrect ? '🎉 完全正確！' : '💡 再看一次關鍵線索：'}</strong><br/>
              ${escapeHtml(cq.explanation)}
            </div>
          `
              : ''
          }
        </div>
      `;
    })
    .join('');

  return `
    <details class="prompt-preview-details comp-quiz-block" ${dlg.comprehension.some((c) => appState.compAnswers[c.id] !== undefined) ? 'open' : ''}>
      <summary>
        <span>📝 N5 聽讀理解小測驗（${dlg.comprehension.length} 題｜盲聽完直接對答案＋賺日幣）</span>
        <span aria-hidden="true">▾</span>
      </summary>
      <div>${itemsHtml}</div>
    </details>
  `;
}

/* ==========================================================================
   6 個分頁渲染器
   ========================================================================== */

async function renderTodayTab() {
  const dayNum = appState.user.currentDay;
  const dayData = await loadDayData(dayNum);

  if (!dayData) {
    elMain.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🚧</div>
        <h2 class="empty-state-title">Day ${dayNum} 教材尚未開放</h2>
        <p class="empty-state-desc">目前可先前往「30天路線」選擇已開放的天數開始練習。</p>
      </div>
    `;
    return;
  }

  const lifeCount = dayData.vocab.filter((v) => v.track === 'life').length;
  const medCount = dayData.vocab.filter((v) => v.track === 'medical').length;
  const veryWeakCountToday = dayData.vocab.filter((v) => getWeakLevel(v.id) === 2).length;
  const someWeakCountToday = dayData.vocab.filter((v) => getWeakLevel(v.id) === 1).length;

  const speedId = appState.user.settings.aiSpeedPreset || 'ultra_slow';
  const activeSpeed = AI_SPEED_PRESETS[speedId] || AI_SPEED_PRESETS.ultra_slow;
  const listeningPrompt = buildListeningQuizPrompt(dayData, speedId);
  const roleplayPrompt = buildRoleplayPrompt(dayData, speedId);

  const availableDays = getAvailableDayNumbers();
  const prevDay = availableDays.includes(dayNum - 1) ? dayNum - 1 : null;
  const nextDay = availableDays.includes(dayNum + 1) ? dayNum + 1 : null;

  const speedPillsHtml = Object.values(AI_SPEED_PRESETS)
    .map(
      (p) => `
      <button type="button" class="speed-pill ${p.id === speedId ? 'active' : ''}" data-action="set-ai-speed" data-speed="${p.id}">
        ${escapeHtml(p.label)}
      </button>
    `
    )
    .join('');

  const bossTargetId = dayNum >= 15 ? 'boss_n5_guardian' : dayNum >= 10 ? 'boss_day10' : 'boss_day05';
  const bossMeta = getMonsterById(bossTargetId);

  elMain.innerHTML = `
    <!-- 頂部動物森友會 3D 微縮診所＆小鎮互動舞台 -->
    ${renderAdventurerCardHtml()}

    <!-- ⚡ 每日 4 格微任務 XP 條 -->
    ${renderDailyQuestsHtml(dayNum)}

    <!-- 當日雙軌總覽 -->
    <section class="hero-card">
      <span class="phase-label">第 ${dayData.phase} 階段｜${escapeHtml(dayData.phaseName)}</span>
      <h2 class="hero-day-title">Day ${dayData.day}：${escapeHtml(dayData.title)}</h2>
      <div class="track-summary-list">
        <div class="track-summary-item">
          <span class="track-tag life">生活＋N5</span>
          <span>${escapeHtml(dayData.lifeTopic)}</span>
        </div>
        <div class="track-summary-item">
          <span class="track-tag medical">醫療問診</span>
          <span>${escapeHtml(dayData.medicalTopic)}</span>
        </div>
      </div>
    </section>

    <!-- 今日單字表快速入口 ＆ 回合制打怪／Boss 戰 -->
    <section class="vocab-entry-card">
      <div class="vocab-entry-top">
        <h3 class="section-title">⚔️ 今日核心單字＆打怪特訓（${dayData.vocab.length} 詞）</h3>
        <span class="section-sub">打贏賺日幣擴建診所</span>
      </div>
      <div class="vocab-entry-stats">
        <span class="stat-chip life">生活 ${lifeCount} 詞</span>
        <span class="stat-chip medical">醫療 ${medCount} 詞</span>
        ${veryWeakCountToday > 0 ? `<span class="stat-chip weak">🔴 非常不熟 ${veryWeakCountToday} 詞</span>` : ''}
        ${someWeakCountToday > 0 ? `<span class="stat-chip" style="background:#FFEDD5;color:#C2410C;">🟠 很不熟 ${someWeakCountToday} 詞</span>` : ''}
      </div>
      <div class="vocab-entry-actions">
        <button type="button" class="btn btn-primary" data-action="open-today-vocab">📚 開啟今日單字表</button>
        <button type="button" class="btn btn-secondary" data-action="blind-play" data-source="today" data-default-label="🎧 今日連續盲聽">🎧 今日連續盲聽</button>
        <button type="button" class="btn btn-secondary vocab-triage-entry-btn" data-action="open-triage-today">⚡ 今日單字 30 秒快篩（一鍵分流：會了／很不熟／非常不熟）</button>
        <button type="button" class="btn btn-secondary vocab-chunk-entry-btn" data-action="blind-play-chunk" data-source="today" data-default-label="🔄 5 詞循環記憶盲聽（每次 5 詞反覆聽・可換組）">🔄 5 詞循環記憶盲聽（每次 5 詞反覆聽・可換組）</button>
        ${
          veryWeakCountToday > 0
            ? `<button type="button" class="btn btn-secondary vocab-very-weak-entry-btn" data-action="blind-play-chunk" data-source="today-very-weak" data-default-label="🔴 只播今日「非常不熟」5 詞循環（共 ${veryWeakCountToday} 詞）">🔴 只播今日「非常不熟」5 詞循環（共 ${veryWeakCountToday} 詞）</button>`
            : ''
        }
      </div>

      <div class="battle-entry-grid">
        <button type="button" class="battle-style-btn primary-battle" data-action="start-battle" data-style="mixed">
          <span class="battle-style-title">⚔️ 開始綜合打怪戰（聽力＋漢字＋文法三刀流）</span>
          <span class="battle-style-sub">3.8 秒內秒答觸發「会心の一撃」暴擊！累積 3 連擊可放必殺技</span>
        </button>
        <button type="button" class="battle-style-btn" data-action="start-battle" data-style="audio">
          <span class="battle-style-title">🎧 純聽音斬擊</span>
          <span class="battle-style-sub">強化純耳力直覺</span>
        </button>
        <button type="button" class="battle-style-btn" data-action="start-battle" data-style="kanji">
          <span class="battle-style-title">🈯 B1 漢字讀音斬</span>
          <span class="battle-style-sub">破解 N5 漢字長短／清濁音</span>
        </button>
        <button type="button" class="battle-style-btn" data-action="start-battle" data-style="grammar">
          <span class="battle-style-title">🧩 B2 助詞文法魔法</span>
          <span class="battle-style-sub">助詞填空與句型變化</span>
        </button>
        <button type="button" class="battle-style-btn" data-action="open-dex">
          <span class="battle-style-title">📖 收服怪物圖鑑</span>
          <span class="battle-style-sub">已收服 ${appState.user.battle.capturedMonsters.length}/${MONSTER_CATALOG.length}</span>
        </button>
        <button type="button" class="battle-style-btn boss-battle" data-action="start-boss-battle" data-boss-id="${escapeHtml(bossTargetId)}">
          <span class="battle-style-title">👑 挑戰階段大魔王：${escapeHtml(bossMeta.kanji)}（${escapeHtml(bossMeta.nameZh)}）</span>
          <span class="battle-style-sub">跨天數綜合大考驗｜勝利高額懸賞 +${bossMeta.coinReward} 円・+${bossMeta.xpReward} XP</span>
        </button>
      </div>
    </section>

    <!-- 今日句型積木（完整白話文法解說＋變化表） -->
    <section class="section-block">
      <div class="section-head">
        <h3 class="section-title">🧩 今日句型積木（${dayData.patterns.length} 組）</h3>
        <span class="section-sub">完整文法解說＋變化表</span>
      </div>
      ${dayData.patterns.map((p) => renderPatternCardHtml(p)).join('')}
    </section>

    <!-- ✍️ B2 今日 N5 助詞＆文法選擇題 -->
    ${renderN5GrammarSectionHtml(dayData)}

    <!-- 🎭 今日實戰對話與短段落（盲聽＋B3 N5 聽讀理解測驗） -->
    ${
      Array.isArray(dayData.dialogues) && dayData.dialogues.length > 0
        ? `
      <section class="section-block">
        <div class="section-head">
          <h3 class="section-title">🎭 今日對話與短段落（盲聽＋讀解）</h3>
          <span class="section-sub">附 N5 理解小測驗</span>
        </div>
        ${dayData.dialogues
          .map((dlg) => {
            const isPara = dlg.type === 'paragraph';
            const showKanji = appState.user.settings.showKanji;
            const linesPreviewHtml = dlg.lines
              .map(
                (ln) => `
                <div class="dialogue-line-row">
                  <button type="button" class="icon-btn speak-btn" data-action="speak" data-text="${escapeHtml(ln.kana)}" aria-label="播放此句">🔊</button>
                  <div class="example-body">
                    <div class="dialogue-role-tag">${escapeHtml(ln.roleIcon || '💬')} ${escapeHtml(ln.role)}</div>
                    <div class="example-jp">${escapeHtml(showKanji ? ln.ja : ln.kana)}</div>
                    <div class="example-zh">${escapeHtml(ln.zh)}</div>
                  </div>
                </div>
              `
              )
              .join('');

            return `
              <article class="dialogue-card">
                <div class="dialogue-head">
                  <span class="dialogue-type-pill ${isPara ? 'paragraph' : 'dialogue'}">${isPara ? '📖 情境短段落' : '💬 雙人對話'}</span>
                  <span class="section-sub">共 ${dlg.lines.length} 句</span>
                </div>
                <h4 class="dialogue-title">${escapeHtml(dlg.title)}</h4>
                <p class="dialogue-setting">${escapeHtml(dlg.setting)}</p>
                <button type="button" class="btn btn-primary btn-block" data-action="play-dialogue" data-dialogue-id="${escapeHtml(dlg.id)}">
                  🎧 盲聽全螢幕播放（第 1 遍遮字・第 2 遍揭曉）
                </button>
                <details class="prompt-preview-details">
                  <summary>
                    <span>展開對話／段落全文（逐句點讀）</span>
                    <span aria-hidden="true">▾</span>
                  </summary>
                  <div class="dialogue-lines-preview">${linesPreviewHtml}</div>
                </details>
                ${renderDialogueComprehensionHtml(dlg)}
              </article>
            `;
          })
          .join('')}
      </section>
    `
        : ''
    }

    <!-- 一鍵複製 AI 語音對練區 -->
    <section class="section-block" id="ai-practice-section">
      <div class="section-head">
        <h3 class="section-title">🎙️ 一鍵 AI 語音對練</h3>
        <span class="section-sub">ChatGPT Voice / Gemini Live</span>
      </div>
      <div class="ai-card">
        <div class="speed-preset-box">
          <div class="speed-preset-pills" role="group" aria-label="AI 語音語速檔位">
            ${speedPillsHtml}
          </div>
          <p class="speed-preset-desc">${escapeHtml(activeSpeed.shortDesc)}</p>
        </div>
        <p class="ai-desc">點擊下方按鈕自動組裝今日詞彙與雙重語速鎖定指令，直接貼到語音 AI 開口練習！</p>
        <div class="ai-btn-stack">
          <button type="button" class="ai-prompt-btn listening" data-action="copy-listening-prompt">
            <div>
              <span class="ai-prompt-btn-title">🎧 複製【旁聽測驗模式】Prompt</span>
              <span class="ai-prompt-btn-sub">聽懂真實生活／問診對話並回答 2–3 題中文理解測驗</span>
            </div>
            <span aria-hidden="true">📋</span>
          </button>
          <button type="button" class="ai-prompt-btn roleplay" data-action="copy-roleplay-prompt">
            <div>
              <span class="ai-prompt-btn-title">🗣️ 複製【開口互動模式】Prompt</span>
              <span class="ai-prompt-btn-sub">AI 扮演角色引導你開口運用今日句型，不打斷糾錯</span>
            </div>
            <span aria-hidden="true">📋</span>
          </button>
        </div>

        <details class="prompt-preview-details">
          <summary>
            <span>預覽／展開 Prompt 原文（含語速雙重鎖定）</span>
            <span aria-hidden="true">▾</span>
          </summary>
          <div class="prompt-preview-block">
            <div class="prompt-preview-label">🎧 旁聽測驗模式原文</div>
            <pre class="prompt-pre">${escapeHtml(listeningPrompt)}</pre>
            <div class="prompt-preview-label">🗣️ 開口互動模式原文</div>
            <pre class="prompt-pre">${escapeHtml(roleplayPrompt)}</pre>
          </div>
        </details>
      </div>
    </section>

    <!-- 母語影音影子跟讀區 -->
    <section class="section-block">
      <div class="section-head">
        <h3 class="section-title">🎧 母語影音影子跟讀</h3>
        <span class="section-sub">模仿語調與停頓</span>
      </div>
      ${dayData.shadowingResources
        .map(
          (res) => `
        <a class="shadow-item" href="${escapeHtml(res.url)}" target="_blank" rel="noopener noreferrer">
          <div class="shadow-title">
            <span>${escapeHtml(res.title)}</span>
            <span aria-hidden="true">↗</span>
          </div>
          <p class="shadow-tip">👂 跟讀重點：${escapeHtml(res.tip)}</p>
        </a>
      `
        )
        .join('')}
    </section>

    <!-- 上一天 / 下一天快速切換 -->
    <div class="day-pager">
      ${prevDay ? `<button type="button" class="btn btn-secondary" data-action="go-day" data-day="${prevDay}">← Day ${prevDay}</button>` : '<span></span>'}
      ${nextDay ? `<button type="button" class="btn btn-primary" data-action="go-day" data-day="${nextDay}">Day ${nextDay} →</button>` : '<span></span>'}
    </div>
  `;

  updateBlindPlayButtons();
  initTownStageInteractions();
}

function getFilteredVocabList() {
  let list = [];
  if (appState.vocabFilterDay === 'all') {
    list = getAllLoadedVocab();
  } else {
    const targetDay = appState.vocabFilterDay === 'current' ? appState.user.currentDay : Number(appState.vocabFilterDay);
    const dayData = appState.daysCache.get(targetDay);
    if (dayData) {
      list = dayData.vocab.map((v) => ({ ...v, day: dayData.day }));
    }
  }

  if (appState.vocabFilterTrack !== 'all') {
    list = list.filter((v) => v.track === appState.vocabFilterTrack);
  }

  const q = appState.vocabSearch.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (v) =>
        v.kana.toLowerCase().includes(q) ||
        (v.kanji || '').toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q) ||
        v.note.toLowerCase().includes(q) ||
        v.exampleKana.toLowerCase().includes(q) ||
        v.exampleZh.toLowerCase().includes(q)
    );
  }

  return list;
}

function renderVocabResultsHtml(filtered, { showDayTag = false, viewMode = 'compact' } = {}) {
  const hasWeak = filtered.some((v) => isWeakVocab(v.id));
  return `
    <div class="vocab-meta-bar">
      <span>顯示 <strong>${filtered.length}</strong> 詞</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
        <button type="button" class="blind-play-btn" style="background:var(--life-soft);color:var(--life);border-color:#BFDBFE;" data-action="start-vocab-kanji-quiz">🈯 漢字讀音斬</button>
        <button type="button" class="blind-play-btn chunk-btn" data-action="blind-play-chunk" data-source="vocab" data-default-label="🔄 5詞循環">🔄 5詞循環</button>
        <button type="button" class="blind-play-btn" data-action="blind-play" data-source="vocab" data-default-label="▶ 連續盲聽">▶ 連續盲聽</button>
      </div>
    </div>

    ${
      filtered.length > 0
        ? `
      <div class="vocab-triage-strip">
        <button type="button" class="triage-strip-btn primary" data-action="open-triage-vocab">⚡ 30秒閃卡快篩</button>
        <button type="button" class="triage-strip-btn danger" data-action="bulk-mark-very-weak" title="先把本頁全部設為非常不熟，再把已會的幾個點掉即可！">📥 全標非常不熟（再點掉會的）</button>
        ${
          hasWeak
            ? `<button type="button" class="triage-strip-btn subtle" data-action="bulk-clear-page-weak" title="清除本頁單字的弱點標記">🧹 清空本頁標記</button>`
            : ''
        }
      </div>
    `
        : ''
    }

    ${
      filtered.length > 0
        ? `<div class="vocab-list">${filtered.map((v) => renderVocabItemHtml(v, { showDayTag, viewMode })).join('')}</div>`
        : `
      <div class="empty-state">
        <div class="empty-state-icon">🔍</div>
        <h3 class="empty-state-title">找不到符合條件的單字</h3>
        <p class="empty-state-desc">試著清除搜尋關鍵字，或切換成「全部」軌道看看。</p>
      </div>
    `
    }
  `;
}

function updateVocabResultsOnly() {
  const container = document.getElementById('vocab-results-container');
  if (!container) return;
  const filtered = getFilteredVocabList();
  const viewMode = appState.user.settings.vocabViewMode;
  const showDayTag = appState.vocabFilterDay === 'all';
  container.innerHTML = renderVocabResultsHtml(filtered, { showDayTag, viewMode });
  updateBlindPlayButtons();
  updatePlayingHighlight();
}

async function renderVocabTab() {
  await loadAllAvailableDays();
  const availableDays = getAvailableDayNumbers();
  const selectedDayVal =
    appState.vocabFilterDay === 'current' ? String(appState.user.currentDay) : String(appState.vocabFilterDay);
  const filtered = getFilteredVocabList();
  const viewMode = appState.user.settings.vocabViewMode;
  const showDayTag = appState.vocabFilterDay === 'all';

  const dayOptionsHtml = [
    `<option value="all" ${selectedDayVal === 'all' ? 'selected' : ''}>全部已開放（Day 1–${availableDays[availableDays.length - 1] || 1}）</option>`,
    ...availableDays.map((d) => {
      const meta = appState.syllabus.days.find((x) => x.day === d);
      return `<option value="${d}" ${selectedDayVal === String(d) ? 'selected' : ''}>Day ${d}：${escapeHtml(meta?.title || '')}</option>`;
    }),
  ].join('');

  elMain.innerHTML = `
    <div class="toolbar-card">
      <div class="toolbar-row">
        <select id="vocab-day-select" class="select-input" aria-label="切換單字天數">
          ${dayOptionsHtml}
        </select>
      </div>
      <div class="toolbar-row">
        <input
          type="search"
          id="vocab-search-input"
          class="search-input"
          placeholder="搜尋假名、漢字、中文意思或提示…"
          value="${escapeHtml(appState.vocabSearch)}"
          aria-label="搜尋單字"
        />
      </div>
      <div class="toolbar-row">
        <div class="pill-group" role="group" aria-label="軌道篩選">
          <button type="button" class="filter-pill ${appState.vocabFilterTrack === 'all' ? 'active' : ''}" data-action="vocab-track" data-track="all">全部</button>
          <button type="button" class="filter-pill life ${appState.vocabFilterTrack === 'life' ? 'active' : ''}" data-action="vocab-track" data-track="life">生活</button>
          <button type="button" class="filter-pill medical ${appState.vocabFilterTrack === 'medical' ? 'active' : ''}" data-action="vocab-track" data-track="medical">醫療</button>
        </div>
        <button type="button" class="view-mode-btn" data-action="toggle-vocab-view">
          ${viewMode === 'compact' ? '📋 精簡清單' : '🃏 完整卡片'}
        </button>
      </div>
    </div>

    <div id="vocab-results-container">
      ${renderVocabResultsHtml(filtered, { showDayTag, viewMode })}
    </div>
  `;

  updateBlindPlayButtons();
  updatePlayingHighlight();
}

function renderMapTab() {
  const completedSet = new Set(appState.user.completedDays);
  const completedCount = completedSet.size;
  const pct = Math.round((completedCount / 30) * 100);

  const phasesHtml = appState.syllabus.phases
    .map((phase) => {
      const daysInPhase = appState.syllabus.days.filter((d) => d.phase === phase.phase);
      const cardsHtml = daysInPhase
        .map((d) => {
          const isCurrent = d.day === appState.user.currentDay;
          const isDone = completedSet.has(d.day);
          const badgeHtml = isDone
            ? '<span class="status-badge done">已完成 ✓</span>'
            : d.available
              ? '<span class="status-badge ready">可學習</span>'
              : '<span class="status-badge soon">即將推出</span>';

          return `
            <button
              type="button"
              class="map-day-card ${isCurrent ? 'current' : ''} ${isDone ? 'completed' : ''} ${!d.available ? 'locked' : ''}"
              data-action="${d.available ? 'go-day' : 'locked-day'}"
              data-day="${d.day}"
            >
              <div class="map-day-num">
                <span>D${d.day}</span>
              </div>
              <div class="map-day-body">
                <div class="map-day-head">
                  <span class="map-day-title">${escapeHtml(d.title)}</span>
                  ${badgeHtml}
                </div>
                <div class="map-day-topics">
                  <div><strong>生活＋N5：</strong>${escapeHtml(d.lifeTopic)}</div>
                  <div><strong>醫療：</strong>${escapeHtml(d.medicalTopic)}</div>
                </div>
              </div>
            </button>
          `;
        })
        .join('');

      return `
        <section class="phase-group">
          <h3 class="phase-group-title">第 ${phase.phase} 階段（${escapeHtml(phase.range)}）｜${escapeHtml(phase.name)}</h3>
          ${cardsHtml}
        </section>
      `;
    })
    .join('');

  elMain.innerHTML = `
    <section class="map-summary-card">
      <div class="section-head" style="margin-bottom:4px;">
        <h2 class="section-title">🗺️ 30 天雙軌＋N5 滿分衝刺路線</h2>
        <span class="section-sub"><strong>${completedCount}</strong> / 30 天（${pct}%）</span>
      </div>
      <div class="map-progress-bar">
        <div class="map-progress-fill" style="width:${pct}%"></div>
      </div>
    </section>
    ${phasesHtml}
  `;
}

function getFilteredWeakVocab({ tierOverride = null, trackOverride = null } = {}) {
  const allVocab = getAllLoadedVocab();
  const byId = new Map(allVocab.map((v) => [v.id, v]));
  const tier = tierOverride ?? (appState.weakFilterTier || 'all');
  const track = trackOverride ?? (appState.weakFilterTrack || 'all');

  let ordered = appState.user.weakVocabIds
    .map((id, idx) => {
      const v = byId.get(id);
      if (!v) return null;
      return { ...v, _weakLv: getWeakLevel(id), _weakOrder: idx };
    })
    .filter(Boolean);

  if (tier === 'very') {
    ordered = ordered.filter((v) => v._weakLv === 2);
  } else if (tier === 'some') {
    ordered = ordered.filter((v) => v._weakLv === 1);
  }

  if (track !== 'all') {
    ordered = ordered.filter((v) => v.track === track);
  }

  // 🔴 非常不熟永遠排在 🟠 很不熟前面，同級維持最近加入優先
  ordered.sort((a, b) => {
    if (b._weakLv !== a._weakLv) return b._weakLv - a._weakLv;
    return a._weakOrder - b._weakOrder;
  });

  return ordered;
}

async function renderWeakTab() {
  await loadAllAvailableDays();
  const weakVocab = getFilteredWeakVocab();
  const allWeakVocabUnfiltered = (() => {
    const byId = new Map(getAllLoadedVocab().map((v) => [v.id, v]));
    return appState.user.weakVocabIds.map((id) => byId.get(id)).filter(Boolean);
  })();
  const veryWeakCount = allWeakVocabUnfiltered.filter((v) => getWeakLevel(v.id) === 2).length;
  const someWeakCount = allWeakVocabUnfiltered.filter((v) => getWeakLevel(v.id) === 1).length;
  const tier = appState.weakFilterTier || 'all';
  const scopeTag = tier === 'very' ? '「🔴非常不熟」' : tier === 'some' ? '「🟠很不熟」' : '弱點';

  const allPatternsById = new Map(getAllLoadedPatterns().map((p) => [p.id, p]));
  const weakPatterns = appState.user.weakPatternIds.map((id) => allPatternsById.get(id)).filter(Boolean);

  const speedId = appState.user.settings.aiSpeedPreset || 'ultra_slow';
  const promptTargetList = weakVocab.length > 0 ? weakVocab : allWeakVocabUnfiltered;
  const weakPromptText = promptTargetList.length > 0 ? buildWeakPoolPrompt(promptTargetList, speedId) : '';

  elMain.innerHTML = `
    <div class="toolbar-card">
      <div class="toolbar-row">
        <div class="pill-group" role="group" aria-label="弱點熟練度分級篩選" style="flex-wrap:wrap;">
          <button type="button" class="filter-pill ${tier === 'all' ? 'active' : ''}" data-action="weak-tier" data-tier="all">全部 (${allWeakVocabUnfiltered.length})</button>
          <button type="button" class="filter-pill very-weak-pill ${tier === 'very' ? 'active' : ''}" data-action="weak-tier" data-tier="very">🔴 非常不熟 (${veryWeakCount})</button>
          <button type="button" class="filter-pill some-weak-pill ${tier === 'some' ? 'active' : ''}" data-action="weak-tier" data-tier="some">🟠 很不熟 (${someWeakCount})</button>
        </div>
      </div>
      <div class="toolbar-row">
        <div class="pill-group" role="group" aria-label="弱點軌道篩選">
          <button type="button" class="filter-pill ${appState.weakFilterTrack === 'all' ? 'active' : ''}" data-action="weak-track" data-track="all">全部軌道</button>
          <button type="button" class="filter-pill life ${appState.weakFilterTrack === 'life' ? 'active' : ''}" data-action="weak-track" data-track="life">生活</button>
          <button type="button" class="filter-pill medical ${appState.weakFilterTrack === 'medical' ? 'active' : ''}" data-action="weak-track" data-track="medical">醫療</button>
        </div>
      </div>
      <div class="leitner-rule-banner">
        📦 <strong>記憶盒自動晉升：</strong>🔴 非常不熟答對 <strong>2 次</strong> ➔ 自動降為 🟠 很不熟；再答對 <strong>2 次</strong> ➔ 🟢 完全掌握移出！
      </div>
      <div class="toolbar-row" style="flex-direction:column;align-items:stretch;">
        <button type="button" class="btn btn-primary btn-block" data-action="start-weak-purge">⚔️ 專攻${scopeTag}打怪戰（共 ${weakVocab.length} 詞｜答對自動降級／畢業）</button>
        <button type="button" class="btn btn-secondary btn-block" data-action="open-print-weak">🖨️ 印成 A4 單字表（16 詞｜優先印非常不熟）</button>
        <div class="weak-blind-row">
          <button type="button" class="btn btn-secondary" data-action="blind-play" data-source="weak" data-default-label="🎧 連續盲聽 (${weakVocab.length})">🎧 連續盲聽 (${weakVocab.length})</button>
          <button type="button" class="btn btn-secondary chunk-btn-soft" data-action="blind-play-chunk" data-source="weak" data-default-label="🔄 5詞循環 (${weakVocab.length})">🔄 5詞循環 (${weakVocab.length})</button>
        </div>
        <button type="button" class="btn btn-life btn-block" data-action="copy-weak-prompt">📋 一鍵複製【${scopeTag}總複習】AI 語音 Prompt</button>
        <button type="button" class="btn btn-secondary btn-block" data-action="copy-weak-dialogue-prompt">🎭 複製【${scopeTag}串燒對話】AI Prompt</button>
      </div>
      ${
        weakPromptText
          ? `
        <details class="prompt-preview-details">
          <summary>
            <span>預覽${scopeTag}總複習 Prompt（自動取最多 15 詞）</span>
            <span aria-hidden="true">▾</span>
          </summary>
          <div class="prompt-preview-block">
            <pre class="prompt-pre">${escapeHtml(weakPromptText)}</pre>
          </div>
        </details>
      `
          : ''
      }
    </div>

    <section class="section-block">
      <div class="section-head">
        <h3 class="section-title">${tier === 'very' ? '🔴 非常不熟單字' : tier === 'some' ? '🟠 很不熟單字' : '🚩 弱點記憶盒'}（${weakVocab.length} 詞）</h3>
        <span class="section-sub">點標籤可切 🔴⇄🟠・點右鈕一鍵標已會</span>
      </div>
      ${
        weakVocab.length > 0
          ? `<div class="vocab-list">${weakVocab
              .map((v) =>
                renderVocabItemHtml(v, {
                  showDayTag: true,
                  viewMode: appState.user.settings.vocabViewMode,
                  showWeakDots: true,
                })
              )
              .join('')}</div>`
          : `
        <div class="empty-state">
          <div class="empty-state-icon">🎯</div>
          <h3 class="empty-state-title">${allWeakVocabUnfiltered.length > 0 ? '此分類目前沒有單字' : '目前沒有弱點單字'}</h3>
          <p class="empty-state-desc">可到「今日學習」或「單字表」使用「⚡ 30秒閃卡快篩」或「📥 全標非常不熟（再點掉已會的詞）」，快速把不熟單字收進記憶盒反覆練習！</p>
        </div>
      `
      }
    </section>

    ${
      weakPatterns.length > 0
        ? `
      <section class="section-block">
        <div class="section-head">
          <h3 class="section-title">🧩 不熟句型積木（${weakPatterns.length} 組）</h3>
        </div>
        ${weakPatterns.map((p) => renderPatternCardHtml(p, { showDayTag: true })).join('')}
      </section>
    `
        : ''
    }
  `;

  updateBlindPlayButtons();
  updatePlayingHighlight();
}

function renderSettingsTab() {
  const voices = getJapaneseVoices();
  appState.availableVoices = voices;
  const currentURI = appState.user.settings.voiceURI;
  const showKanji = appState.user.settings.showKanji;
  const rate = appState.user.settings.speechRate;
  const sfxOn = appState.user.settings.soundEnabled !== false;
  const debug = getLastSpeechDebug();
  const lv = getLevelInfo(appState.user.xp);

  const voiceOptions = [
    `<option value="" ${!currentURI ? 'selected' : ''}>自動優先（本機離線 ja-JP 語音）</option>`,
    `<option value="${SYSTEM_DEFAULT_VOICE_URI}" ${currentURI === SYSTEM_DEFAULT_VOICE_URI ? 'selected' : ''}>系統預設 ja-JP（不指定語音，手機無聲時優先試這個）</option>`,
    ...voices.map((v) => {
      const localTag = v.localService ? '【本機離線】' : '【雲端】';
      return `<option value="${escapeHtml(v.voiceURI)}" ${currentURI === v.voiceURI ? 'selected' : ''}>${localTag} ${escapeHtml(v.name)} (${escapeHtml(v.lang)})</option>`;
    }),
  ].join('');

  const debugLine =
    debug.status === 'ok'
      ? `最近播放：✅ 成功（${escapeHtml(debug.voiceName)}）`
      : debug.status === 'error'
        ? `最近播放：⚠️ 失敗（${escapeHtml(debug.voiceName)}｜原因：${escapeHtml(debug.reason)}）`
        : '最近播放：尚未測試';

  const jt = appState.lastJaZhTest;
  const jaZhTestLine = jt
    ? jt.ok
      ? `日→中實測：✅ 日文 ${jt.jaMs}ms → 中文 ${jt.zhMs}ms（共 ${jt.totalMs}ms）`
      : `日→中實測：⚠️ 未完全成功（日：${escapeHtml(jt.jaRes?.reason || (jt.jaRes?.ok ? 'ok' : 'fail'))}｜中：${escapeHtml(jt.zhRes?.reason || (jt.zhRes?.ok ? 'ok' : 'fail'))}｜共 ${jt.totalMs}ms）`
    : '';

  elMain.innerHTML = `
    <section class="section-block">
      <h2 class="section-title" style="margin-bottom:10px;">⚙️ 學習與遊戲音效偏好</h2>
      <div class="card">
        <div class="setting-row">
          <div>
            <div class="setting-label">顯示模式</div>
            <div class="setting-hint">預設「純假名」強迫練聲音記憶，需要時可切漢字</div>
          </div>
          <button type="button" class="btn btn-secondary" data-action="setting-toggle-kanji">
            ${showKanji ? '顯示漢字' : '純假名'}
          </button>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">預設語速</div>
            <div class="setting-hint">聽不清楚連音可切 0.6x 慢速拆解，熟悉後可切 1.3x 快速挑戰</div>
          </div>
          <button type="button" class="btn btn-secondary" data-action="setting-toggle-rate">
            ${getSpeechRateMeta(rate).short}
          </button>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">動森與打怪遊戲音效</div>
            <div class="setting-hint">連擊升調木琴音、暴擊音效、走路與擺放傢俱音效</div>
          </div>
          <button type="button" class="btn btn-secondary" data-action="toggle-sfx">
            ${sfxOn ? '🔊 開啟中' : '🔇 已靜音'}
          </button>
        </div>

        <div class="voice-test-row">
          <div>
            <div class="setting-label">日語語音引擎（Web Speech API）</div>
            <div class="setting-hint">已偵測到 ${voices.length} 個日語語音（系統共 ${debug.totalVoices} 個語音）。${debugLine}${jaZhTestLine ? `<br/>${jaZhTestLine}` : ''}</div>
          </div>
          <select id="settings-voice-select" class="select-input" aria-label="選擇日語語音引擎">
            ${voiceOptions}
          </select>
          <div class="backup-actions" style="margin-top:2px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" data-action="test-voice">🔊 試聽日語語音</button>
            <button type="button" class="btn btn-secondary" data-action="test-voice-ja-zh">🔁 實測日→中切換</button>
            <button type="button" class="btn btn-secondary" data-action="reload-voices">🔄 重新偵測語音</button>
          </div>
          <div class="setting-hint">
            💡 手機無聲排查：① iPhone 請關閉側邊靜音鍵並用 <strong>Safari</strong> 開啟；② 試著把上方選單改選「系統預設 ja-JP」或本機 Kyoko / Haruka；③ Android 請確認已下載日語語音包。
          </div>
        </div>
      </div>
    </section>

    <section class="section-block">
      <h2 class="section-title" style="margin-bottom:10px;">💾 進度、小鎮佈置與角色備份</h2>
      <div class="card">
        <p class="setting-hint" style="margin-top:0;">
          已保存：打卡 <strong>${appState.user.completedDays.length} 天</strong>、Lv.<strong>${lv.level}</strong>（${lv.totalXp} XP）、日幣 <strong>${appState.user.coins || 0} 円</strong>、診所與小鎮傢俱 <strong>${appState.user.town.ownedFurnitureIds.length} 件</strong>、收服怪物 <strong>${appState.user.battle.capturedMonsters.length} 隻</strong>、連勝 <strong>${appState.user.streak.count} 天</strong>、紅燈弱點 <strong>${appState.user.weakVocabIds.length} 詞</strong>。匯出 JSON 會一併完整備份！
        </p>
        <div class="backup-actions">
          <button type="button" class="btn btn-primary" data-action="export-json">⬇️ 匯出備份 JSON</button>
          <button type="button" class="btn btn-secondary" data-action="import-json">⬆️ 匯入備份 JSON</button>
        </div>
      </div>
    </section>

    <section class="section-block">
      <h2 class="section-title" style="margin-bottom:10px;">⚠️ 重置資料</h2>
      <div class="card">
        <p class="setting-hint" style="margin-top:0;">將清除本機所有打卡紀錄、XP、裝備收藏、弱點標記與偏好設定，無法復原。</p>
        <button type="button" class="btn btn-danger-outline btn-block" data-action="reset-all">清除全部學習進度</button>
      </div>
    </section>
  `;
}

function renderSentenceCardHtml(v, idx, { showDayTag = false, showKanji = false } = {}) {
  const isMed = v.track === 'medical';
  const pos = classifyVocab(v);
  const weakLv = getWeakLevel(v.id);
  const flagged = weakLv > 0;
  const flagIcon = weakLv === 2 ? '🔴' : weakLv === 1 ? '🟠' : '🚩';
  const flagCls = weakLv === 2 ? 'flagged-very' : weakLv === 1 ? 'flagged' : '';
  const flagTitle = flagged ? '點擊標為已會（移出弱點池）' : '點擊標為「🔴 非常不熟」';
  const playing = appState.playingVocabId === v.id;
  const kanjiHtml =
    showKanji && v.kanji && v.kanji !== v.kana
      ? `<span class="vocab-kanji">（${escapeHtml(v.kanji)}）</span>`
      : '';
  const exJp = showKanji ? v.exampleJa : v.exampleKana;

  return `
    <article class="sentence-card ${isMed ? 'medical' : 'life'} ${playing ? 'is-playing' : ''}" data-vocab-id="${escapeHtml(v.id)}">
      <div class="sentence-card-top">
        <button type="button" class="icon-btn speak-btn" data-action="play-sentence-from" data-idx="${idx}" aria-label="播放此組（日文、中文與簡單例句）">🔊</button>
        <div class="vocab-text">
          <div class="vocab-badges">
            <span class="track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療' : '生活'}</span>
            <span class="pos-mini-tag pos-${escapeHtml(pos.type)}" title="${escapeHtml(pos.label)}">${escapeHtml(pos.shortLabel || pos.label)}</span>
            ${showDayTag ? `<span class="day-mini-tag">Day ${v.day}</span>` : ''}
            ${flagged ? renderWeakTierBadgeHtml(v.id) : ''}
          </div>
          <div class="vocab-top-line">
            <span class="vocab-kana">${escapeHtml(v.kana)}</span>
            ${kanjiHtml}
          </div>
          <div class="vocab-meaning">${escapeHtml(v.meaning)}</div>
        </div>
        <div class="vocab-actions-right">
          <button type="button" class="icon-btn extend-btn" data-action="open-vocab-extend" data-id="${escapeHtml(v.id)}" aria-label="延伸學習 ${escapeHtml(v.kana)}" title="延伸學習（變化句・音拍・關聯詞）">✨</button>
          <button type="button" class="icon-btn flag-btn ${flagCls}" data-action="toggle-weak-vocab" data-id="${escapeHtml(v.id)}" title="${flagTitle}" aria-label="${flagTitle}" aria-pressed="${flagged}">${flagIcon}</button>
        </div>
      </div>
      <div class="sentence-ex-box">
        <div class="sentence-ex-label">💬 簡單例句</div>
        <div class="example-jp">${escapeHtml(exJp)}</div>
        <div class="example-zh">${escapeHtml(v.exampleZh)}</div>
      </div>
    </article>
  `;
}

function patchSingleVocabCardInDom(vocabId) {
  if (!vocabId) return false;
  const escapedId = CSS.escape(vocabId);
  const v = findVocabById(vocabId);
  if (!v) return false;

  if (appState.activeTab === 'vocab' || appState.activeTab === 'weak') {
    const oldEl = elMain.querySelector(`article.vocab-item[data-vocab-id="${escapedId}"]`);
    if (!oldEl) return false;
    const isWeakTab = appState.activeTab === 'weak';
    const tpl = document.createElement('template');
    tpl.innerHTML = renderVocabItemHtml(v, {
      showDayTag: isWeakTab || appState.vocabFilterDay === 'all',
      viewMode: appState.user.settings.vocabViewMode,
      showWeakDots: isWeakTab,
    }).trim();
    const nextEl = tpl.content.firstElementChild;
    if (!nextEl) return false;
    oldEl.replaceWith(nextEl);

    if (appState.activeTab === 'vocab') {
      const strip = elMain.querySelector('.vocab-triage-strip');
      if (strip) {
        const filtered = getFilteredVocabList();
        const hasWeak = filtered.some((item) => isWeakVocab(item.id));
        const clearBtn = strip.querySelector('[data-action="bulk-clear-page-weak"]');
        if (hasWeak && !clearBtn) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'triage-strip-btn subtle';
          btn.dataset.action = 'bulk-clear-page-weak';
          btn.title = '清除本頁單字的弱點標記';
          btn.textContent = '🧹 清空本頁標記';
          strip.appendChild(btn);
        } else if (!hasWeak && clearBtn) {
          clearBtn.remove();
        }
      }
    }
    return true;
  }

  if (appState.activeTab === 'sentences') {
    const oldEl = elMain.querySelector(`article.sentence-card[data-vocab-id="${escapedId}"]`);
    if (!oldEl) return false;
    const playBtn = oldEl.querySelector('[data-action="play-sentence-from"]');
    const idx = Number(playBtn?.dataset.idx) || 0;
    const tpl = document.createElement('template');
    tpl.innerHTML = renderSentenceCardHtml(v, idx, {
      showDayTag: appState.vocabFilterDay === 'all',
      showKanji: appState.user.settings.showKanji,
    }).trim();
    const nextEl = tpl.content.firstElementChild;
    if (!nextEl) return false;
    oldEl.replaceWith(nextEl);
    return true;
  }

  return false;
}

async function renderSentencesTab() {
  await loadAllAvailableDays();
  const availableDays = getAvailableDayNumbers();
  const selectedDayVal =
    appState.vocabFilterDay === 'current' ? String(appState.user.currentDay) : String(appState.vocabFilterDay);
  const filtered = getFilteredVocabList();
  const showKanji = appState.user.settings.showKanji;
  const showDayTag = appState.vocabFilterDay === 'all';
  const sentenceMode = appState.user.settings.sentencePlayMode || 'ja_zh_ex';
  const shuffle = Boolean(appState.user.settings.blindShuffle);
  const chunkLoop = Boolean(appState.user.settings.blindChunkLoop);
  const chunkRounds = [0, 3, 4, 5].includes(appState.user.settings.blindChunkRounds)
    ? appState.user.settings.blindChunkRounds
    : 3;

  const dayOptionsHtml = [
    `<option value="all" ${selectedDayVal === 'all' ? 'selected' : ''}>全部已開放（Day 1–${availableDays[availableDays.length - 1] || 1}）</option>`,
    ...availableDays.map((d) => {
      const meta = appState.syllabus.days.find((x) => x.day === d);
      return `<option value="${d}" ${selectedDayVal === String(d) ? 'selected' : ''}>Day ${d}：${escapeHtml(meta?.title || '')}</option>`;
    }),
  ].join('');

  const cardsHtml = filtered
    .map((v, idx) => renderSentenceCardHtml(v, idx, { showDayTag, showKanji }))
    .join('');

  elMain.innerHTML = `
    <div class="toolbar-card">
      <div class="section-head" style="margin-bottom:8px;">
        <h2 class="section-title">🎧 例句聽讀（日文 → 中文 → 簡單例句）</h2>
      </div>
      <div class="toolbar-row">
        <select id="sentence-day-select" class="select-input" aria-label="切換例句聽讀天數">
          ${dayOptionsHtml}
        </select>
      </div>
      <div class="toolbar-row">
        <div class="pill-group" role="group" aria-label="軌道篩選">
          <button type="button" class="filter-pill ${appState.vocabFilterTrack === 'all' ? 'active' : ''}" data-action="sentence-track" data-track="all">全部</button>
          <button type="button" class="filter-pill life ${appState.vocabFilterTrack === 'life' ? 'active' : ''}" data-action="sentence-track" data-track="life">生活</button>
          <button type="button" class="filter-pill medical ${appState.vocabFilterTrack === 'medical' ? 'active' : ''}" data-action="sentence-track" data-track="medical">醫療</button>
        </div>
      </div>
      <div class="toolbar-row" style="flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary" style="flex:1;min-width:120px;padding:7px 8px;font-size:12px;" data-action="sentence-toggle-mode">
          ${getSentenceModeLabel(sentenceMode)}
        </button>
        <button type="button" class="btn btn-secondary" style="flex:1;min-width:100px;padding:7px 8px;font-size:12px;" data-action="sentence-toggle-shuffle">
          ${shuffle ? '🔀 隨機順序' : '➡️ 順序播放'}
        </button>
        <button type="button" class="btn btn-secondary ${chunkLoop ? 'chunk-btn-soft' : ''}" style="flex:1;min-width:110px;padding:7px 8px;font-size:12px;" data-action="sentence-toggle-chunk">
          ${chunkLoop ? '🔄 5詞循環：開' : '🔄 5詞循環：關'}
        </button>
        ${
          chunkLoop
            ? `<button type="button" class="btn btn-secondary chunk-btn-soft" style="flex:1;min-width:98px;padding:7px 8px;font-size:12px;" data-action="sentence-cycle-chunk-rounds">🔁 ${getChunkRoundsLabel(chunkRounds)}</button>`
            : ''
        }
      </div>
      <div class="toolbar-row">
        <button type="button" class="btn btn-primary btn-block" data-action="start-sentence-play">
          🎧 全螢幕大字連播（共 ${filtered.length} 組${chunkLoop ? `・5詞×${getChunkRoundsLabel(chunkRounds)}` : '：詞 → 中 → 簡單例句'}）
        </button>
      </div>
    </div>

    ${
      filtered.length > 0
        ? `<div class="vocab-list">${cardsHtml}</div>`
        : `
      <div class="empty-state">
        <div class="empty-state-icon">🎧</div>
        <h3 class="empty-state-title">沒有符合條件的單字例句</h3>
        <p class="empty-state-desc">請切換天數或軌道篩選。</p>
      </div>
    `
    }
  `;

  updatePlayingHighlight();
}

async function renderCurrentTab() {
  updateHeaderAndBadges();
  switch (appState.activeTab) {
    case 'today':
      await renderTodayTab();
      break;
    case 'vocab':
      await renderVocabTab();
      break;
    case 'sentences':
      await renderSentencesTab();
      break;
    case 'map':
      renderMapTab();
      break;
    case 'weak':
      await renderWeakTab();
      break;
    case 'settings':
      renderSettingsTab();
      break;
  }
}

/* ==========================================================================
   Modal 系統：角色男女捏臉 / 裝備技能背包 / 狸克商店 / 怪物圖鑑 / 回合制打怪 Boss 戰
   ========================================================================== */

function clearQuizTimer() {
  if (appState.quiz?.timerId) {
    clearInterval(appState.quiz.timerId);
    appState.quiz.timerId = null;
  }
}

function closeModal() {
  const prevModal = appState.activeModal;
  clearQuizTimer();
  appState.activeModal = null;
  appState.extendVocabId = null;
  appState.triageModal = null;
  appState.quiz = null;
  appState.chestReward = null;
  appState.printModal = null;
  elModalRoot.classList.add('hidden');
  elModalRoot.innerHTML = '';
  if (appState.townFullscreen) {
    renderTownFullscreen();
  } else if (prevModal === 'creator' || prevModal === 'bag' || prevModal === 'shop') {
    refreshActiveTownView();
  } else if (prevModal === 'triage' || prevModal === 'print') {
    renderCurrentTab();
  }
}

/* ---------- ⚡ 30 秒單字閃卡快篩分流 Modal（會了 🟢 ／ 很不熟 🟠 ／ 非常不熟 🔴） ---------- */

function openTriageModal(items, title = '今日單字快篩') {
  if (!Array.isArray(items) || items.length === 0) {
    showToast('目前沒有可快篩的單字');
    return;
  }
  stopTownWalkLoop();
  if (appState.blindPlayer && !appState.blindPlayer.paused) {
    stopSpeech();
    releaseWakeLock();
    appState.blindPlayer.paused = true;
    updateBlindPlayButtons();
  }
  appState.activeModal = 'triage';
  appState.triageModal = {
    title,
    items: [...items],
    index: 0,
    autoSpeak: true,
    showMeaning: true,
    peeked: false,
    decisions: {}, // { [vocabId]: 0 | 1 | 2 }
  };
  renderTriageModal();
  elModalRoot.classList.remove('hidden');
  playBubblePop();
  speakTriageCurrentWord();
}

function speakTriageCurrentWord() {
  const tm = appState.triageModal;
  if (!tm || !tm.autoSpeak || tm.index >= tm.items.length) return;
  const cur = tm.items[tm.index];
  if (cur?.kana && isSpeechSupported()) {
    speakText(cur.kana, {
      rate: appState.user.settings.speechRate,
      voiceURI: appState.user.settings.voiceURI,
    });
  }
}

function renderTriageModal() {
  const tm = appState.triageModal;
  if (!tm) return;
  const total = tm.items.length;
  const showKanji = appState.user.settings.showKanji;

  let knownCnt = 0;
  let someCnt = 0;
  let veryCnt = 0;
  for (const val of Object.values(tm.decisions)) {
    if (val === 0) knownCnt++;
    else if (val === 1) someCnt++;
    else if (val === 2) veryCnt++;
  }

  // 完成全部快篩：結算與一鍵開練畫面
  if (tm.index >= total) {
    const veryItems = tm.items.filter((v) => getWeakLevel(v.id) === 2);
    const allWeakInBatch = tm.items.filter((v) => getWeakLevel(v.id) > 0);
    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">⚡ ${escapeHtml(tm.title)}｜分流完成</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <div class="triage-done-card">
            <div style="font-size:34px;margin-bottom:4px;">🎯</div>
            <h3 style="margin:0 0 6px;font-size:18px;font-weight:900;color:var(--ink);">已完成 ${total} 詞快速分流！</h3>
            <p style="margin:0 0 12px;font-size:12.5px;color:var(--ink-secondary);">會了的單字已自動排除，剩下的弱點已送進記憶盒：</p>
            <div class="triage-summary-pills">
              <span class="triage-stat-pill very">🔴 非常不熟 ${veryCnt} 詞</span>
              <span class="triage-stat-pill some">🟠 很不熟 ${someCnt} 詞</span>
              <span class="triage-stat-pill known">🟢 我會了 ${knownCnt} 詞</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
              ${
                veryItems.length > 0
                  ? `
                <button type="button" class="btn btn-primary btn-block" data-modal-action="triage-play-very-chunk">
                  🔄 立即 5 詞循環盲聽「🔴 非常不熟」（${veryItems.length} 詞）
                </button>
                <button type="button" class="btn btn-secondary btn-block" data-modal-action="triage-battle-very">
                  ⚔️ 立即打怪特訓「🔴 非常不熟」（答對 2 次降級）
                </button>
              `
                  : allWeakInBatch.length > 0
                    ? `
                <button type="button" class="btn btn-primary btn-block" data-modal-action="triage-play-weak-chunk">
                  🔄 立即 5 詞循環盲聽本批弱點（${allWeakInBatch.length} 詞）
                </button>
              `
                    : ''
              }
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-secondary" style="flex:1;" data-modal-action="triage-prev">⬅ 回上一詞修改</button>
                <button type="button" class="btn btn-secondary" style="flex:1;" data-modal-action="close">✓ 完成返回</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const v = tm.items[tm.index];
  const isMed = v.track === 'medical';
  const pos = classifyVocab(v);
  const curLv = getWeakLevel(v.id);
  const icon = getVocabIcon(v);
  const meaningVisible = tm.showMeaning || tm.peeked;
  const curLvBadge =
    curLv === 2
      ? '<span class="weak-tier-badge tier-2" style="pointer-events:none;">目前：🔴 非常不熟</span>'
      : curLv === 1
        ? '<span class="weak-tier-badge tier-1" style="pointer-events:none;">目前：🟠 很不熟</span>'
        : '';

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">⚡ ${escapeHtml(tm.title)}（${tm.index + 1} / ${total}）</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <div class="triage-top-bar">
          <div class="triage-mini-counts">
            <span class="t-cnt very">🔴 ${veryCnt}</span>
            <span class="t-cnt some">🟠 ${someCnt}</span>
            <span class="t-cnt known">🟢 ${knownCnt}</span>
          </div>
          <div class="triage-toggles">
            <button type="button" class="print-toggle-chip ${tm.autoSpeak ? 'active' : ''}" data-modal-action="triage-toggle-speak">🔊 自動唸</button>
            <button type="button" class="print-toggle-chip ${tm.showMeaning ? 'active' : ''}" data-modal-action="triage-toggle-meaning">👁 顯中文</button>
            <button type="button" class="print-toggle-chip ${showKanji ? 'active' : ''}" data-modal-action="triage-toggle-kanji">漢字</button>
          </div>
        </div>

        <div class="triage-card-stage">
          <div class="vocab-badges" style="justify-content:center;margin-bottom:8px;">
            <span class="track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療' : '生活'}</span>
            <span class="pos-mini-tag pos-${escapeHtml(pos.type)}">${escapeHtml(pos.shortLabel || pos.label)}</span>
            ${v.day ? `<span class="day-mini-tag">Day ${v.day}</span>` : ''}
            ${curLvBadge}
          </div>
          <div style="font-size:32px;line-height:1.1;margin-bottom:4px;">${icon}</div>
          <div class="triage-kana">${escapeHtml(v.kana)}</div>
          ${showKanji && v.kanji && v.kanji !== v.kana ? `<div class="triage-kanji">${escapeHtml(v.kanji)}</div>` : ''}
          ${
            meaningVisible
              ? `
            <div class="triage-meaning">${escapeHtml(v.meaning)}</div>
            ${v.note ? `<div class="triage-note">💡 ${escapeHtml(v.note)}</div>` : ''}
          `
              : `<button type="button" class="btn btn-secondary" style="margin-top:12px;padding:6px 14px;font-size:12.5px;" data-modal-action="triage-peek">👁 點一下看中文意思</button>`
          }
          <button type="button" class="triage-replay-btn" data-modal-action="triage-replay" aria-label="重聽發音">🔊 聽發音</button>
        </div>

        <div class="triage-choice-grid">
          <button type="button" class="triage-choice-btn known" data-modal-action="triage-pick" data-level="0">
            <span class="triage-choice-icon">🟢</span>
            <span class="triage-choice-title">我會了</span>
            <span class="triage-choice-sub">排除不入池</span>
          </button>
          <button type="button" class="triage-choice-btn some" data-modal-action="triage-pick" data-level="1">
            <span class="triage-choice-icon">🟠</span>
            <span class="triage-choice-title">很不熟</span>
            <span class="triage-choice-sub">對 2 次畢業</span>
          </button>
          <button type="button" class="triage-choice-btn very" data-modal-action="triage-pick" data-level="2">
            <span class="triage-choice-icon">🔴</span>
            <span class="triage-choice-title">非常不熟</span>
            <span class="triage-choice-sub">重點反覆練</span>
          </button>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
          <button type="button" class="btn btn-secondary" style="padding:6px 12px;font-size:12px;" data-modal-action="triage-prev" ${tm.index === 0 ? 'disabled' : ''}>⬅ 上一詞重選</button>
          <span style="font-size:11.5px;color:var(--ink-muted);">剩餘 ${total - tm.index} 詞</span>
        </div>
      </div>
    </div>
  `;
}

/* ---------- ✨ 單字延伸學習 Modal（音拍拆解・實戰變化句・關聯詞・AI 家教） ---------- */

function findVocabById(vocabId) {
  if (!vocabId) return null;
  for (const dayData of appState.daysCache.values()) {
    const found = (dayData?.vocab || []).find((item) => item.id === vocabId);
    if (found) {
      return { ...found, day: dayData.day };
    }
  }
  return null;
}

async function openVocabExtendModal(vocabId) {
  stopTownWalkLoop();
  if (appState.blindPlayer && !appState.blindPlayer.paused) {
    stopSpeech();
    releaseWakeLock();
    appState.blindPlayer.paused = true;
    updateBlindPlayButtons();
  }
  await loadAllAvailableDays();
  const v = findVocabById(vocabId);
  if (!v) {
    showToast('找不到該單字資料');
    return;
  }
  appState.activeModal = 'vocab-extend';
  appState.extendVocabId = vocabId;
  renderVocabExtendModal();
  elModalRoot.classList.remove('hidden');
  playBubblePop();
}

function renderVocabExtendModal() {
  const v = findVocabById(appState.extendVocabId);
  if (!v) return;
  const showKanji = appState.user.settings.showKanji;
  const weakLv = getWeakLevel(v.id);
  const flagged = weakLv > 0;
  const weakBtnText =
    weakLv === 2 ? '🔴 非常不熟（點切🟠）' : weakLv === 1 ? '🟠 很不熟（點移出）' : '🚩 加入非常不熟';
  const isMed = v.track === 'medical';
  const icon = getVocabIcon(v);
  const pos = classifyVocab(v);
  const moraInfo = analyzeMorae(v.kana);
  const variations = buildPracticalVariations(v, pos);
  const { relatedVocab, mentions } = findRelatedCourseContent(v, appState.daysCache);
  const dictLinks = getDictionaryLinks(v);

  const moraHtml = moraInfo.morae
    .map((m) => {
      const isSpecial = m === 'っ' || m === 'ッ' || m === 'ー' || m === 'ん' || m === 'ン' || m.length > 1;
      return `<span class="ve-mora-chip ${isSpecial ? 'special' : ''}">${escapeHtml(m)}</span>`;
    })
    .join('');

  const tipsHtml = moraInfo.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('');

  const variationsHtml = variations
    .map(
      (item) => `
      <div class="ve-var-row">
        <button type="button" class="icon-btn speak-btn" style="width:32px;height:32px;font-size:14px;" data-modal-action="ve-speak" data-text="${escapeHtml(item.kana)}" aria-label="播放變化句">🔊</button>
        <div class="ve-var-body">
          <span class="ve-var-tag">${escapeHtml(item.label)}</span>
          <div class="ve-var-jp">${escapeHtml(showKanji ? item.ja : item.kana)}</div>
          <div class="ve-var-zh">${escapeHtml(item.zh)}</div>
        </div>
      </div>
    `
    )
    .join('');

  const mentionsHtml =
    mentions.length > 0
      ? mentions
          .map(
            (m) => `
          <div class="ve-var-row">
            <button type="button" class="icon-btn speak-btn" style="width:32px;height:32px;font-size:14px;" data-modal-action="ve-speak" data-text="${escapeHtml(m.kana)}" aria-label="播放課程例句">🔊</button>
            <div class="ve-var-body">
              <span class="ve-var-tag" style="background:#ECFDF5;color:#047857;">${escapeHtml(m.source)}</span>
              <div class="ve-var-jp">${escapeHtml(showKanji ? m.ja : m.kana)}</div>
              <div class="ve-var-zh">${escapeHtml(m.zh)}</div>
            </div>
          </div>
        `
          )
          .join('')
      : '';

  const relatedHtml =
    relatedVocab.length > 0
      ? `
      <div class="ve-related-grid">
        ${relatedVocab
          .map(
            (rv) => `
          <button type="button" class="ve-related-card" data-modal-action="ve-open-related" data-id="${escapeHtml(rv.id)}">
            <span class="ve-related-kana">${getVocabIcon(rv)} ${escapeHtml(rv.kana)}</span>
            ${showKanji && rv.kanji && rv.kanji !== rv.kana ? `<span style="font-size:11.5px;color:#475569;font-family:var(--font-jp);">${escapeHtml(rv.kanji)}</span>` : ''}
            <span class="ve-related-zh">${escapeHtml(rv.meaning)}（Day ${rv.day}）</span>
          </button>
        `
          )
          .join('')}
      </div>
    `
      : '<p class="setting-hint" style="margin:0;">目前尚無其他關聯詞。</p>';

  const dictLinksHtml = dictLinks
    .map(
      (d) =>
        `<a class="ve-dict-link" href="${escapeHtml(d.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(d.label)}</a>`
    )
    .join('');

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">✨ 單字延伸學習</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <div class="ve-hero-card">
          <div class="ve-hero-top">
            <div class="ve-hero-icon">${icon}</div>
            <div style="flex:1;min-width:0;">
              <div class="vocab-badges" style="margin-bottom:4px;">
                <span class="track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療' : '生活'}</span>
                <span class="day-mini-tag">Day ${v.day}</span>
                <span class="ve-pos-pill" style="background:${pos.badgeColor};">${escapeHtml(pos.label)}</span>
              </div>
              <div class="ve-hero-kana">${escapeHtml(v.kana)}</div>
              ${v.kanji && v.kanji !== v.kana ? `<div class="ve-hero-kanji">漢字：${escapeHtml(v.kanji)}</div>` : ''}
              <div class="ve-hero-meaning">${escapeHtml(v.meaning)}</div>
            </div>
          </div>
          ${v.note ? `<div class="vocab-note" style="margin-top:8px;">💡 ${escapeHtml(v.note)}</div>` : ''}
          <div class="ve-hero-audio-row">
            <button type="button" class="btn btn-primary" style="flex:1;padding:7px 10px;font-size:12.5px;" data-modal-action="ve-speak" data-text="${escapeHtml(v.kana)}" data-rate="1">🔊 正常朗讀</button>
            <button type="button" class="btn btn-secondary" style="flex:1;padding:7px 10px;font-size:12.5px;" data-modal-action="ve-speak" data-text="${escapeHtml(v.kana)}" data-rate="0.6">🐢 0.6x 慢速拆解</button>
            <button type="button" class="btn ${flagged ? 'btn-danger-outline' : 'btn-secondary'}" style="padding:7px 10px;font-size:12.5px;" data-modal-action="ve-toggle-weak" data-id="${escapeHtml(v.id)}">${weakBtnText}</button>
          </div>
        </div>

        <div class="ve-section">
          <h3 class="ve-section-title">
            <span>🎵 音拍節奏拆解</span>
            <span class="day-mini-tag">共 ${moraInfo.count} 拍</span>
          </h3>
          <div class="ve-mora-strip">${moraHtml}</div>
          <ul class="ve-tip-list">${tipsHtml}</ul>
        </div>

        <div class="ve-section">
          <h3 class="ve-section-title">
            <span>🔄 實戰變化與延伸短句</span>
            <span style="font-size:11px;color:var(--ink-muted);">點 🔊 立即聽</span>
          </h3>
          <div class="ve-var-list">
            ${
              v.exampleKana
                ? `
              <div class="ve-var-row" style="background:#FFFBEB;border-color:#FDE68A;">
                <button type="button" class="icon-btn speak-btn" style="width:32px;height:32px;font-size:14px;" data-modal-action="ve-speak" data-text="${escapeHtml(v.exampleKana)}" aria-label="播放原課例句">🔊</button>
                <div class="ve-var-body">
                  <span class="ve-var-tag" style="background:#FEF3C7;color:#92400E;">本課核心例句</span>
                  <div class="ve-var-jp">${escapeHtml(showKanji ? v.exampleJa || v.exampleKana : v.exampleKana)}</div>
                  <div class="ve-var-zh">${escapeHtml(v.exampleZh || '')}</div>
                </div>
              </div>
            `
                : ''
            }
            ${variationsHtml}
            ${mentionsHtml}
          </div>
        </div>

        <div class="ve-section">
          <h3 class="ve-section-title">
            <span>🔗 課程關聯單字（點擊直接延伸跳轉）</span>
          </h3>
          ${relatedHtml}
        </div>

        <div class="ve-section" style="margin-bottom:4px;">
          <h3 class="ve-section-title">
            <span>🤖 AI 深度家教＆外部辭典</span>
          </h3>
          <button type="button" class="btn btn-primary btn-block" data-modal-action="ve-copy-ai" data-id="${escapeHtml(v.id)}">
            📋 複製此單字 AI 延伸提問（貼給 ChatGPT / Gemini）
          </button>
          <div class="ve-dict-links">${dictLinksHtml}</div>
        </div>
      </div>
    </div>
  `;
}

/* ---------- 🪞 動森風角色外型與男女捏臉 Modal ---------- */

function openCreatorModal() {
  stopTownWalkLoop();
  appState.activeModal = 'creator';
  renderCreatorModal();
  elModalRoot.classList.remove('hidden');
}

function renderCreatorModal() {
  const ap = appState.user.appearance;

  const genderHtml = APPEARANCE_OPTIONS.genders
    .map(
      (g) => `
      <button type="button" class="creator-pill ${ap.gender === g.id ? 'active' : ''}" data-modal-action="creator-gender" data-val="${g.id}">
        ${escapeHtml(g.label)}
      </button>
    `
    )
    .join('');

  const hairStyleHtml = APPEARANCE_OPTIONS.hairStyles
    .map(
      (h) => `
      <button type="button" class="creator-pill ${ap.hairStyle === h.id ? 'active' : ''}" data-modal-action="creator-set" data-field="hairStyle" data-val="${h.id}">
        ${escapeHtml(h.label)}
      </button>
    `
    )
    .join('');

  const hairColorHtml = APPEARANCE_OPTIONS.hairColors
    .map(
      (c) => `
      <button type="button" class="creator-pill ${ap.hairColor === c.id ? 'active' : ''}" data-modal-action="creator-set" data-field="hairColor" data-val="${c.id}">
        <span class="color-swatch-dot" style="background:${c.base};"></span>${escapeHtml(c.label)}
      </button>
    `
    )
    .join('');

  const skinHtml = APPEARANCE_OPTIONS.skinTones
    .map(
      (s) => `
      <button type="button" class="creator-pill ${ap.skinTone === s.id ? 'active' : ''}" data-modal-action="creator-set" data-field="skinTone" data-val="${s.id}">
        <span class="color-swatch-dot" style="background:${s.base};"></span>${escapeHtml(s.label)}
      </button>
    `
    )
    .join('');

  const eyeHtml = APPEARANCE_OPTIONS.eyeStyles
    .map(
      (e) => `
      <button type="button" class="creator-pill ${ap.eyeStyle === e.id ? 'active' : ''}" data-modal-action="creator-set" data-field="eyeStyle" data-val="${e.id}">
        ${escapeHtml(e.label)}
      </button>
    `
    )
    .join('');

  const curMouth = ap.mouthStyle || 'smile';
  const mouthHtml = APPEARANCE_OPTIONS.mouthStyles
    .map(
      (m) => `
      <button type="button" class="creator-pill ${curMouth === m.id ? 'active' : ''}" data-modal-action="creator-set" data-field="mouthStyle" data-val="${m.id}">
        ${escapeHtml(m.label)}
      </button>
    `
    )
    .join('');

  const hasHeadgear = appState.user.rpg.equipped.head && appState.user.rpg.equipped.head !== 'head_none';

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">🪞 動森造型屋（男女與外型設定）</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <div class="creator-preview-stage">
          <div class="creator-avatar-box">
            ${renderVillagerSVG(ap, appState.user.rpg.equipped, {
              mood: 'normal',
              includeBuddy: true,
              hideHeadgear: appState.creatorHideHead,
            })}
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center;margin-top:6px;">
            <label for="creator-name-input" style="font-size:12px;font-weight:800;color:#4A3525;">島民暱稱：</label>
            <input
              id="creator-name-input"
              type="text"
              maxlength="12"
              value="${escapeHtml(ap.name || '旅人')}"
              class="search-input"
              style="width:136px;padding:5px 9px;font-size:13px;"
            />
            ${
              hasHeadgear
                ? `<button type="button" class="creator-pill ${appState.creatorHideHead ? 'active' : ''}" data-modal-action="creator-toggle-head">${appState.creatorHideHead ? '👒 顯示頭飾' : '💇 暫隱頭飾看髮型'}</button>`
                : ''
            }
          </div>
        </div>

        <div class="creator-group">
          <span class="creator-label">1. 性別與基礎風格（一鍵套用，仍可自由混搭）</span>
          <div class="creator-pills">${genderHtml}</div>
        </div>

        <div class="creator-group">
          <span class="creator-label">2. 髮型設計</span>
          <div class="creator-pills">${hairStyleHtml}</div>
        </div>

        <div class="creator-group">
          <span class="creator-label">3. 髮色染劑</span>
          <div class="creator-pills">${hairColorHtml}</div>
        </div>

        <div class="creator-group">
          <span class="creator-label">4. 膚色</span>
          <div class="creator-pills">${skinHtml}</div>
        </div>

        <div class="creator-group">
          <span class="creator-label">5. 眼睛神態</span>
          <div class="creator-pills">${eyeHtml}</div>
        </div>

        <div class="creator-group">
          <span class="creator-label">6. 嘴巴表情與配件</span>
          <div class="creator-pills">
            ${mouthHtml}
            <button type="button" class="creator-pill ${ap.glasses ? 'active' : ''}" data-modal-action="creator-toggle" data-field="glasses">
              👓 圓框眼鏡
            </button>
            <button type="button" class="creator-pill ${ap.blush ? 'active' : ''}" data-modal-action="creator-toggle" data-field="blush">
              😊 紅潤腮紅
            </button>
          </div>
        </div>

        <button type="button" class="btn btn-primary btn-block" data-modal-action="close">✓ 儲存造型並回到小鎮</button>
      </div>
    </div>
  `;

  const nameInput = document.getElementById('creator-name-input');
  if (nameInput) {
    nameInput.addEventListener('input', (ev) => {
      appState.user.appearance.name = ev.target.value.trim().slice(0, 12) || '旅人';
      persistUser();
    });
  }
}

/* ---------- 🏪 狸克風診所＆小鎮傢俱商店 Modal ---------- */

function openShopModal() {
  stopTownWalkLoop();
  appState.activeModal = 'shop';
  renderShopModal();
  elModalRoot.classList.remove('hidden');
}

function renderShopModal() {
  const coins = appState.user.coins || 0;
  const filter = appState.shopFilter || 'all';
  const ownedSet = new Set(appState.user.town.ownedFurnitureIds);
  const placedClinic = new Set((appState.user.town.placements.clinic || []).map((p) => p.itemId));
  const placedTown = new Set((appState.user.town.placements.town || []).map((p) => p.itemId));

  const list = FURNITURE_CATALOG.filter((f) => (filter === 'all' ? true : f.category === filter));

  const cardsHtml = list
    .map((f) => {
      const owned = ownedSet.has(f.id);
      const inClinic = placedClinic.has(f.id);
      const inTown = placedTown.has(f.id);
      const placedLabel = inClinic ? '✓ 已擺在診所' : inTown ? '✓ 已擺在街區' : '';

      let actionBtnHtml = '';
      if (!owned) {
        const canAfford = coins >= f.price;
        actionBtnHtml = `
          <button
            type="button"
            class="btn ${canAfford ? 'btn-primary' : 'btn-secondary'} btn-block"
            style="padding:6px 8px;font-size:12px;"
            data-modal-action="shop-buy"
            data-item-id="${escapeHtml(f.id)}"
          >
            💰 ${f.price} 円 購買擺設
          </button>
        `;
      } else if (placedLabel) {
        actionBtnHtml = `<span style="font-size:11.5px;font-weight:800;color:#16A34A;padding:4px 0;">${placedLabel}</span>`;
      } else {
        actionBtnHtml = `
          <button
            type="button"
            class="btn btn-secondary btn-block"
            style="padding:6px 8px;font-size:12px;"
            data-modal-action="shop-place-now"
            data-item-id="${escapeHtml(f.id)}"
          >
            📦 擺進目前場景
          </button>
        `;
      }

      return `
        <div class="shop-card ${owned ? 'owned' : ''}">
          <div style="width:100%;display:flex;justify-content:space-between;align-items:center;">
            <span class="track-tag ${f.category === 'clinic' ? 'medical' : 'life'}">${f.category === 'clinic' ? '診所' : '街區'}</span>
            <button type="button" class="ac-mini-icon-btn" data-modal-action="speak-item" data-text="${escapeHtml(f.kana)}" aria-label="聽日文發音">🔊</button>
          </div>
          <div class="shop-thumb">${renderFurnitureSVG(f.id)}</div>
          <div class="shop-jp">${escapeHtml(f.kanji)}</div>
          <div class="shop-zh">${escapeHtml(f.kana)}｜${escapeHtml(f.meaning)}</div>
          ${actionBtnHtml}
        </div>
      `;
    })
    .join('');

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">🏪 狸克診所＆街區商店</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <div class="pill-group">
            <button type="button" class="filter-pill ${filter === 'all' ? 'active' : ''}" data-modal-action="shop-filter" data-filter="all">全部 (24)</button>
            <button type="button" class="filter-pill medical ${filter === 'clinic' ? 'active' : ''}" data-modal-action="shop-filter" data-filter="clinic">🏥 診所</button>
            <button type="button" class="filter-pill life ${filter === 'town' ? 'active' : ''}" data-modal-action="shop-filter" data-filter="town">🌸 街區</button>
          </div>
          <span class="ac-coin-pill">💰 持有 ${coins} 円</span>
        </div>
        <p class="setting-hint" style="margin-top:0;margin-bottom:10px;">
          每件擺設都能在場景中自由拖曳移動，走過去點擊還會唸出日文單字與情境句！
        </p>
        <div class="shop-grid">${cardsHtml}</div>
      </div>
    </div>
  `;
}

/* ---------- 📖 怪物收服圖鑑 Modal ---------- */

function openDexModal() {
  stopTownWalkLoop();
  appState.activeModal = 'dex';
  renderDexModal();
  elModalRoot.classList.remove('hidden');
}

function renderDexModal() {
  const capturedSet = new Set(appState.user.battle.capturedMonsters || []);
  const defeatedMap = appState.user.battle.defeatedMonsters || {};

  const cardsHtml = MONSTER_CATALOG.map((m) => {
    const captured = capturedSet.has(m.id);
    const wins = defeatedMap[m.id] || 0;
    return `
      <div class="shop-card ${captured ? 'owned' : ''}">
        <div style="width:100%;display:flex;justify-content:space-between;align-items:center;">
          <span class="n5-gq-tag">${escapeHtml(m.tag)}</span>
          ${
            captured
              ? `<button type="button" class="ac-mini-icon-btn" data-modal-action="speak-item" data-text="${escapeHtml(m.kana)}">🔊</button>`
              : ''
          }
        </div>
        <div class="shop-thumb" style="width:82px;height:76px;${captured ? '' : 'filter:brightness(0.18) opacity(0.5);'}">
          ${renderMonsterSVG(m.id)}
        </div>
        <div class="shop-jp">${captured ? escapeHtml(m.kanji) : '？？？'}</div>
        <div class="shop-zh">${captured ? `${escapeHtml(m.nameZh)}（擊敗 ${wins} 次）` : '擊敗後自動收服解鎖'}</div>
        ${
          captured
            ? `<div style="font-size:11px;color:#166534;background:#DCFCE7;padding:5px 7px;border-radius:8px;text-align:left;line-height:1.4;">💡 ${escapeHtml(m.tip)}</div>`
            : ''
        }
        ${
          m.isBoss
            ? `<button type="button" class="btn btn-secondary btn-block" style="padding:5px 8px;font-size:11.5px;margin-top:3px;" data-modal-action="dex-challenge-boss" data-boss-id="${escapeHtml(m.id)}">⚔️ 立即挑戰魔王</button>`
            : ''
        }
      </div>
    `;
  }).join('');

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">📖 症狀＆N5 怪物圖鑑（${capturedSet.size}/${MONSTER_CATALOG.length}）</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <p class="setting-hint" style="margin-top:0;margin-bottom:10px;">
          累計勝場：<strong>${appState.user.battle.totalWins}</strong> 場 ｜ 最高連擊：<strong>${appState.user.battle.bestCombo}</strong> Combo。只要在打怪戰把怪物 HP 歸零就能收服進圖鑑！
        </p>
        <div class="shop-grid">${cardsHtml}</div>
      </div>
    </div>
  `;
}

/* ---------- 🎒 裝備與戰鬥技能背包 Modal ---------- */

function openBagModal() {
  stopTownWalkLoop();
  appState.activeModal = 'bag';
  renderBagModal();
  elModalRoot.classList.remove('hidden');
}

function renderBagModal() {
  const showKanji = appState.user.settings.showKanji;
  const activeSlot = appState.bagActiveSlot;
  const equippedId = appState.user.rpg.equipped[activeSlot];
  const lv = getLevelInfo(appState.user.xp);
  const title = getActiveTitle(appState.user);

  const itemsInSlot = EQUIPMENT_CATALOG.filter((it) => it.slot === activeSlot);
  const totalUnlocked = EQUIPMENT_CATALOG.filter((it) => isItemUnlocked(it, appState.user)).length;

  const slotTabsHtml = EQUIPMENT_SLOTS.map(
    (s) => `
      <button type="button" class="bag-slot-tab ${s.id === activeSlot ? 'active' : ''}" data-modal-action="bag-slot" data-slot="${s.id}">
        ${escapeHtml(s.label)}
      </button>
    `
  ).join('');

  const itemsHtml = itemsInSlot
    .map((item) => {
      const unlocked = isItemUnlocked(item, appState.user);
      const isEq = equippedId === item.id;

      // 未解鎖的隱藏裝備不劇透名稱與台詞
      if (item.hidden && !unlocked) {
        return `
          <div class="equip-card locked mystery">
            <div class="icon-btn" aria-hidden="true">🎁</div>
            <div class="equip-body">
              <div class="equip-kana">？？？</div>
              <div class="equip-meaning">神秘隱藏裝備</div>
              <div class="equip-desc">在打怪戰拿到 90% 以上或完成每日 4 格任務，有機率開啟神秘寶箱獲得！</div>
            </div>
            <span class="equip-action-btn locked">未解鎖</span>
          </div>
        `;
      }

      const kanjiPart =
        showKanji && item.kanji && item.kanji !== item.kana ? `（${escapeHtml(item.kanji)}）` : '';

      return `
        <div class="equip-card ${isEq ? 'equipped' : ''} ${!unlocked ? 'locked' : ''} ${item.hidden ? 'mystery' : ''}">
          <button type="button" class="icon-btn speak-btn" data-modal-action="speak-item" data-text="${escapeHtml(item.kana)}" aria-label="播放 ${escapeHtml(item.kana)} 發音">🔊</button>
          <div class="equip-body">
            <div class="equip-kana">${escapeHtml(item.kana)}${kanjiPart} ${item.hidden ? '✨' : ''}</div>
            <div class="equip-meaning">${escapeHtml(item.meaning)}</div>
            <div class="equip-desc">${escapeHtml(unlocked ? item.desc : item.unlockText)}</div>
            ${
              item.perkText
                ? `<div style="font-size:11px;font-weight:800;color:#0F766E;margin-top:3px;">⚡ ${escapeHtml(item.perkText)}</div>`
                : ''
            }
          </div>
          ${
            unlocked
              ? `<button type="button" class="equip-action-btn ${isEq ? 'equipped' : ''}" data-modal-action="equip-item" data-slot="${item.slot}" data-id="${item.id}">${isEq ? '裝備中' : '換上'}</button>`
              : `<span class="equip-action-btn locked">未解鎖</span>`
          }
        </div>
      `;
    })
    .join('');

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">🎒 裝備與技能背包（${totalUnlocked}/${EQUIPMENT_CATALOG.length}）</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <div class="bag-preview-box">
          <div class="bag-preview-avatar" style="width:86px;height:96px;">
            ${renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, { mood: 'normal', showBackdrop: true, includeBuddy: true })}
          </div>
          <div>
            <div class="adv-lv-badge" style="display:inline-block;margin-bottom:4px;">Lv.${lv.level}｜${escapeHtml(title)}</div>
            <div class="setting-hint">穿戴不同裝備可獲得打怪被動技能，隨行小夥伴也會在小鎮跟著你散步！</div>
          </div>
        </div>
        <div class="bag-slot-tabs">${slotTabsHtml}</div>
        <div class="equip-list">${itemsHtml}</div>
      </div>
    </div>
  `;
}

/* ---------- ⚔️ 回合制打怪 ＆ 醫療／N5 Boss 戰 Modal ---------- */

async function startBattleModal({
  mode = 'daily', // 'daily' | 'weak' | 'vocab' | 'boss'
  style = 'mixed', // 'mixed' | 'audio' | 'kanji' | 'grammar'
  targetVocab = [],
  distractorPool = [],
  grammarPool = [],
  bossId = '',
} = {}) {
  stopBlindPlayback();
  stopTownWalkLoop();

  const count = bossId ? 10 : 8;
  const questions = buildBattleDeck({
    style,
    targetVocab,
    distractorPool,
    grammarPool,
    count,
  });

  if (!questions || questions.length === 0) {
    showToast('目前沒有可出題的資料');
    return;
  }

  const perks = getEquipmentPerks(appState.user.rpg.equipped);
  const monster = pickBattleMonster({
    mode,
    style,
    dayNum: appState.user.currentDay,
    bossId,
  });

  const maxHearts = 3 + perks.extraHeart;
  const maxTime = 12 + perks.timerSec;
  const critWindow = 3.8 + perks.critSec;

  appState.activeModal = 'quiz';
  appState.quiz = {
    mode,
    style,
    monster,
    monsterHp: monster.maxHp,
    monsterMaxHp: monster.maxHp,
    hearts: maxHearts,
    maxHearts,
    ultCharge: Math.min(3, perks.startUlt),
    eliminatedIndices: [],
    perks,
    maxTime,
    critWindow,
    questionStartedAt: Date.now(),
    lastDamage: 0,
    lastWasCrit: false,
    questions,
    index: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    answered: false,
    selectedIdx: -1,
    lastMasteredWord: null,
    masteredCount: 0,
    finished: false,
    monsterDefeated: false,
    newlyCaptured: false,
    earnedCoins: 0,
    earnedXp: 0,
    pendingChest: null,
    timeLeft: maxTime,
    timerId: null,
  };

  elModalRoot.classList.remove('hidden');
  renderQuizModal();
  autoPlayBattleQuestionAudio();
  startQuizTimer();
}

// 向下相容舊呼叫
function startQuizModal(mode, targetVocab, distractorPool) {
  const dayData = appState.daysCache.get(appState.user.currentDay);
  startBattleModal({
    mode,
    style: mode === 'weak' ? 'audio' : 'mixed',
    targetVocab,
    distractorPool,
    grammarPool: dayData?.grammarQuizzes || getAllLoadedGrammarQuizzes(),
  });
}

function autoPlayBattleQuestionAudio() {
  const q = appState.quiz?.questions[appState.quiz.index];
  if (!q) return;
  if (q.type === 'audio') {
    playCurrentQuizAudio(appState.user.settings.speechRate);
  }
}

function startQuizTimer() {
  clearQuizTimer();
  if (!appState.quiz || appState.quiz.finished || appState.quiz.answered) return;
  const maxT = appState.quiz.maxTime || 12;
  appState.quiz.timeLeft = maxT;
  appState.quiz.questionStartedAt = Date.now();
  appState.quiz.timerId = setInterval(() => {
    if (!appState.quiz || appState.quiz.answered || appState.quiz.finished) {
      clearQuizTimer();
      return;
    }
    appState.quiz.timeLeft = Math.max(0, +(appState.quiz.timeLeft - 0.2).toFixed(1));
    const fill = document.getElementById('quiz-timer-fill');
    if (fill) {
      fill.style.width = `${Math.round((appState.quiz.timeLeft / maxT) * 100)}%`;
    }
    if (appState.quiz.timeLeft <= 0) {
      clearQuizTimer();
      submitQuizAnswer(-1); // 逾時視同受擊
    }
  }, 200);
}

function playCurrentQuizAudio(rate) {
  const q = appState.quiz?.questions[appState.quiz.index];
  if (!q) return;
  const textToSpeak = q.vocab ? q.vocab.kana : q.grammar ? q.grammar.questionKana.replace(/（[^）]*）/g, ' ') : '';
  if (!textToSpeak) return;
  speakText(textToSpeak, {
    rate: rate || appState.user.settings.speechRate,
    voiceURI: appState.user.settings.voiceURI,
  });
}

function castBattleUltimate() {
  const quiz = appState.quiz;
  if (!quiz || quiz.answered || quiz.finished || quiz.ultCharge < 3) return;
  const current = quiz.questions[quiz.index];
  const wrongIndices = current.options
    .map((opt, idx) => (!opt.isCorrect ? idx : -1))
    .filter((idx) => idx >= 0 && !quiz.eliminatedIndices.includes(idx));

  quiz.ultCharge = 0;
  quiz.eliminatedIndices = wrongIndices.slice(0, 2);
  if (quiz.hearts < quiz.maxHearts) {
    quiz.hearts += 1;
  }
  playUltimateCast();
  renderQuizModal();
  const arena = document.getElementById('battle-arena');
  if (arena) {
    spawnFloatingText(arena, '✨ 名醫聽診！排除 2 錯項 ＋1 ❤️', 'crit', 50, 38);
  }
}

function submitQuizAnswer(optIndex) {
  const quiz = appState.quiz;
  if (!quiz || quiz.answered || quiz.finished) return;
  clearQuizTimer();

  const current = quiz.questions[quiz.index];
  const chosen = optIndex >= 0 ? current.options[optIndex] : null;
  const isCorrect = Boolean(chosen && chosen.isCorrect);
  const elapsedSec = (Date.now() - (quiz.questionStartedAt || Date.now())) / 1000;

  quiz.answered = true;
  quiz.selectedIdx = optIndex;
  quiz.lastMasteredWord = null;
  quiz.lastDamage = 0;
  quiz.lastWasCrit = false;

  if (isCorrect) {
    quiz.score += 1;
    quiz.combo += 1;
    quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo);
    appState.user.battle.bestCombo = Math.max(appState.user.battle.bestCombo || 0, quiz.maxCombo);

    const isCrit = elapsedSec <= quiz.critWindow;
    quiz.lastWasCrit = isCrit;

    // 計算傷害（確保約答對 75%~80% 題數即可擊敗怪物，暴擊可加速斬殺）
    const baseDmg = Math.ceil(quiz.monsterMaxHp / Math.max(1, Math.ceil(quiz.questions.length * 0.75)));
    let mult = 1 + (quiz.perks.allDmgPct || 0) / 100;
    if (current.vocab?.track === 'medical') mult += (quiz.perks.medDmgPct || 0) / 100;
    if (current.type === 'kanji' || current.type === 'grammar') mult += (quiz.perks.n5DmgPct || 0) / 100;
    if (isCrit) mult *= 1.45 + (quiz.perks.critMultBonus || 0);

    const dmg = Math.round(baseDmg * mult);
    quiz.lastDamage = dmg;
    quiz.monsterHp = Math.max(0, quiz.monsterHp - dmg);

    if (quiz.ultCharge < 3) {
      quiz.ultCharge += 1;
      if (quiz.ultCharge === 3) {
        setTimeout(() => playUltimateReady(), 180);
      }
    }

    if (isCrit) {
      playCritHit();
    } else {
      playComboChime(quiz.combo);
    }

    // 漢字題或文法題答對時自動唸出日文加深聲音記憶
    if (current.type === 'kanji' && current.vocab) {
      speakText(current.vocab.kana, {
        rate: appState.user.settings.speechRate,
        voiceURI: appState.user.settings.voiceURI,
      });
    }

    if (quiz.mode === 'weak' && current.vocab) {
      const id = current.vocab.id;
      const res = advanceWeakWordProgress(id, { rewardCoins: true });
      if (res.status === 'mastered') {
        quiz.masteredCount += 1;
        quiz.lastMasteredWord = current.vocab;
        quiz.lastDemotedWord = null;
        touchActivityAndNotify();
      } else if (res.status === 'demoted') {
        quiz.demotedCount = (quiz.demotedCount || 0) + 1;
        quiz.lastDemotedWord = current.vocab;
        quiz.lastMasteredWord = null;
        touchActivityAndNotify();
      }
      persistUser();
    }
  } else {
    quiz.combo = 0;
    quiz.hearts = Math.max(0, quiz.hearts - 1);
    playWrongThud();

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([60, 40, 60]);
      } catch {
        // ignore
      }
    }

    if (current.vocab) {
      const nextTier = addWeakVocabAuto(current.vocab.id);
      quiz.lastEscalatedWeak = nextTier === 2;
      playCurrentQuizAudio(0.6);
    } else if (current.grammar) {
      if (!appState.user.n5Progress.weakGrammarIds.includes(current.grammar.id)) {
        appState.user.n5Progress.weakGrammarIds.push(current.grammar.id);
        persistUser();
      }
    }
  }

  renderQuizModal();

  // 觸發打擊動畫與飄浮傷害數字
  const arena = document.getElementById('battle-arena');
  const heroBox = document.getElementById('battle-hero-box');
  const monBox = document.getElementById('battle-monster-box');
  if (arena) {
    if (isCorrect) {
      heroBox?.classList.add('lunge');
      monBox?.classList.add('hit');
      if (quiz.lastWasCrit) {
        arena.classList.add('shake');
        spawnFloatingText(arena, `⚡ 会心の一撃 -${quiz.lastDamage}!`, 'crit', 70, 34);
      } else {
        spawnFloatingText(arena, `-${quiz.lastDamage} HP`, 'damage', 72, 38);
      }
    } else {
      arena.classList.add('shake');
      spawnFloatingText(arena, '💔 受擊 -1 ❤️', 'hurt', 28, 38);
    }
  }
}

function nextQuizStep() {
  const quiz = appState.quiz;
  if (!quiz) return;
  if (quiz.index + 1 < quiz.questions.length) {
    quiz.index += 1;
    quiz.answered = false;
    quiz.selectedIdx = -1;
    quiz.lastMasteredWord = null;
    quiz.lastDemotedWord = null;
    quiz.lastEscalatedWeak = false;
    quiz.eliminatedIndices = [];
    renderQuizModal();
    autoPlayBattleQuestionAudio();
    startQuizTimer();
  } else {
    finishQuizModal();
  }
}

function finishQuizModal() {
  const quiz = appState.quiz;
  if (!quiz) return;
  clearQuizTimer();
  quiz.finished = true;

  const pct = Math.round((quiz.score / quiz.questions.length) * 100);
  const won = quiz.monsterHp <= 0 || pct >= 80;
  quiz.monsterDefeated = won;
  touchActivityAndNotify();

  if (won) {
    playVictoryFanfare();
    const m = quiz.monster;
    const coinMult = 1 + (quiz.perks.coinPct || 0) / 100;
    const xpMult = 1 + (quiz.perks.xpPct || 0) / 100;
    quiz.earnedCoins = Math.round(m.coinReward * coinMult);
    quiz.earnedXp = Math.round(m.xpReward * xpMult);

    appState.user.coins = (appState.user.coins || 0) + quiz.earnedCoins;
    appState.user.xp += quiz.earnedXp;
    appState.user.battle.totalWins = (appState.user.battle.totalWins || 0) + 1;
    appState.user.battle.defeatedMonsters[m.id] = (appState.user.battle.defeatedMonsters[m.id] || 0) + 1;

    if (!appState.user.battle.capturedMonsters.includes(m.id)) {
      appState.user.battle.capturedMonsters.push(m.id);
      quiz.newlyCaptured = true;
    }
    if (m.isBoss && !appState.user.battle.bossesCleared.includes(m.id)) {
      appState.user.battle.bossesCleared.push(m.id);
    }
  } else {
    // 即使惜敗也給予鼓勵參加獎
    quiz.earnedCoins = Math.max(15, quiz.score * 10);
    quiz.earnedXp = Math.max(5, quiz.score * 3);
    appState.user.coins = (appState.user.coins || 0) + quiz.earnedCoins;
    appState.user.xp += quiz.earnedXp;
  }

  if (quiz.mode === 'daily' || quiz.mode === 'boss') {
    if (pct >= 80) {
      completeMicroTask(appState.user.currentDay, 'quizPassed', true);
    }
    if (pct >= 90) {
      quiz.pendingChest = rollMysteryChest(appState.user, 'quiz');
    }
  } else if (quiz.mode === 'weak' && pct >= 90 && quiz.questions.length >= 3) {
    quiz.pendingChest = rollMysteryChest(appState.user, 'quiz');
  }

  persistUser();
  renderQuizModal();

  if (won) {
    const resBox = document.getElementById('battle-result-confetti');
    if (resBox) spawnConfetti(resBox, 28);
  }
}

function renderQuizModal() {
  const quiz = appState.quiz;
  if (!quiz) return;
  const showKanji = appState.user.settings.showKanji;
  const m = quiz.monster;
  const titleText =
    quiz.mode === 'weak'
      ? '⚔️ 弱點記憶盒特訓戰'
      : m.isBoss
        ? `👑 魔王決戰｜${m.kanji}`
        : `⚔️ 打怪特訓｜${m.kanji}`;

  if (quiz.finished) {
    const pct = Math.round((quiz.score / quiz.questions.length) * 100);
    const won = quiz.monsterDefeated;
    const demotedCnt = quiz.demotedCount || 0;
    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">${escapeHtml(titleText)}｜戰果結算</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close-quiz" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <div class="quiz-result-box" id="battle-result-confetti" style="position:relative;overflow:hidden;">
            <div style="width:96px;height:90px;margin:0 auto 4px;${won ? '' : 'opacity:0.75;'}">
              ${renderMonsterSVG(m.id)}
            </div>
            <div class="quiz-score-big">${won ? '🏆 討伐成功！' : `${pct}%`}</div>
            <p style="margin:4px 0 10px;font-weight:700;color:var(--ink-secondary);">
              命中 ${quiz.score} / ${quiz.questions.length} 題（${pct}%）｜最高連擊 ${quiz.maxCombo} Combo
            </p>
            <div style="display:flex;justify-content:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
              <span class="ac-coin-pill">💰 +${quiz.earnedCoins} 円</span>
              <span class="ac-lv-leaf">⚡ +${quiz.earnedXp} XP</span>
              ${quiz.newlyCaptured ? `<span class="n5-gq-tag">📖 新收服：${escapeHtml(m.kanji)}！</span>` : ''}
            </div>
            ${
              quiz.mode === 'weak' && (quiz.masteredCount > 0 || demotedCnt > 0)
                ? `<div class="quiz-feedback-box ok" style="margin-bottom:12px;">📦 記憶盒晉升成果：${demotedCnt > 0 ? `<strong>${demotedCnt} 詞</strong>從 🔴非常不熟 降為 🟠很不熟` : ''}${demotedCnt > 0 && quiz.masteredCount > 0 ? '、' : ''}${quiz.masteredCount > 0 ? `<strong>${quiz.masteredCount} 詞</strong>徹底畢業移出 🟢` : ''}！</div>`
                : won
                  ? `<div class="quiz-feedback-box ok" style="margin-bottom:12px;">💡 怪物圖鑑筆記：${escapeHtml(m.tip)}</div>`
                  : '<div class="quiz-feedback-box ng" style="margin-bottom:12px;">差一點就打倒牠了！答錯題目已收錄至弱點記憶盒，換上裝備再戰一場吧！</div>'
            }
            ${
              quiz.pendingChest
                ? `<button type="button" class="btn btn-primary btn-block" style="margin-bottom:8px;" data-modal-action="open-pending-chest">🎁 怪物掉落了神秘寶箱！點我開啟</button>`
                : ''
            }
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary" style="flex:1;" data-modal-action="open-shop-from-battle">🏪 去買傢俱</button>
              <button type="button" class="btn btn-primary" style="flex:1;" data-modal-action="close-quiz">返回小鎮</button>
            </div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const current = quiz.questions[quiz.index];
  const hpPct = Math.max(0, Math.round((quiz.monsterHp / quiz.monsterMaxHp) * 100));
  const heartsStr =
    '❤️'.repeat(quiz.hearts) + '🖤'.repeat(Math.max(0, quiz.maxHearts - quiz.hearts));
  const maxT = quiz.maxTime || 12;

  const optionsHtml = current.options
    .map((opt, idx) => {
      let cls = '';
      const isElim = quiz.eliminatedIndices.includes(idx);
      if (isElim) cls = 'eliminated';
      if (quiz.answered) {
        if (opt.isCorrect) cls = 'correct';
        else if (idx === quiz.selectedIdx) cls = 'wrong';
      }
      return `
        <button
          type="button"
          class="quiz-opt-btn ${cls}"
          data-modal-action="quiz-answer"
          data-idx="${idx}"
          ${quiz.answered || isElim ? 'disabled' : ''}
        >
          ${escapeHtml(opt.label ?? opt.meaning)}
        </button>
      `;
    })
    .join('');

  let promptPanelHtml = '';
  if (current.type === 'kanji' && current.vocab) {
    const v = current.vocab;
    promptPanelHtml = `
      <div class="quiz-audio-panel">
        <div style="font-size:12px;font-weight:700;color:var(--life);">🈯 N5 漢字讀音特訓：請選出正確的平假名讀音</div>
        <div class="kanji-quiz-display">${escapeHtml(v.kanji)}</div>
        <div style="font-size:12.5px;color:var(--ink-secondary);">
          ${quiz.answered ? `意思：${escapeHtml(v.meaning)}` : `提示（中文意思）：${escapeHtml(v.meaning)}`}
        </div>
      </div>
    `;
  } else if (current.type === 'grammar' && current.grammar) {
    const g = current.grammar;
    promptPanelHtml = `
      <div class="quiz-audio-panel">
        <div style="font-size:12px;font-weight:700;color:#4338CA;">🧩 ${escapeHtml(g.tag)}：請選出（　）最正確的答案</div>
        <div class="grammar-quiz-display">${escapeHtml(showKanji ? g.questionJa : g.questionKana)}</div>
        <div style="font-size:12.5px;color:var(--ink-secondary);">${escapeHtml(g.questionZh)}</div>
      </div>
    `;
  } else {
    const v = current.vocab;
    const kanjiPart = showKanji && v.kanji && v.kanji !== v.kana ? `（${escapeHtml(v.kanji)}）` : '';
    promptPanelHtml = `
      <div class="quiz-audio-panel">
        <div style="font-size:13px;font-weight:700;color:var(--ink-secondary);">
          ${quiz.answered ? `${escapeHtml(v.kana)}${kanjiPart}` : '👂 仔細聽日語發音，發動聽音斬擊！'}
        </div>
        <div class="quiz-audio-btns">
          <button type="button" class="btn btn-primary" data-modal-action="quiz-replay" data-rate="1">🔊 重聽</button>
          <button type="button" class="btn btn-secondary" data-modal-action="quiz-replay" data-rate="0.6">🐢 0.6x 慢速</button>
        </div>
      </div>
    `;
  }

  let feedbackHtml = '';
  if (quiz.answered) {
    const isCorrect = quiz.selectedIdx >= 0 && current.options[quiz.selectedIdx]?.isCorrect;
    if (current.type === 'grammar' && current.grammar) {
      const g = current.grammar;
      feedbackHtml = `
        <div class="quiz-feedback-box ${isCorrect ? 'ok' : 'ng'}">
          ${isCorrect ? (quiz.lastWasCrit ? '⚡ <strong>会心の一撃！</strong>' : '✅ <strong>文法魔法命中！</strong>') : `❌ 正解：<strong>${escapeHtml(g.options[g.answerIndex])}</strong>`}<br/>
          <span style="font-size:12.5px;">💡 ${escapeHtml(g.explanation)}</span>
        </div>
      `;
    } else if (current.vocab) {
      const v = current.vocab;
      const kanjiPart = v.kanji && v.kanji !== v.kana ? `（${escapeHtml(v.kanji)}）` : '';
      if (quiz.lastMasteredWord) {
        feedbackHtml = `
          <div class="quiz-feedback-box ok">
            🎉 <strong>弱點徹底畢業！</strong>「${escapeHtml(v.kana)}${kanjiPart}」通過記憶盒考驗，獲得 <strong>+15 XP・+40 円</strong>！
          </div>
        `;
      } else if (quiz.lastDemotedWord) {
        feedbackHtml = `
          <div class="quiz-feedback-box ok">
            📦 <strong>記憶盒晉升！</strong>「${escapeHtml(v.kana)}${kanjiPart}」已從 🔴非常不熟 降級為 <strong>🟠很不熟</strong>（+5 XP・+15 円）！
          </div>
        `;
      } else if (isCorrect) {
        const curLv = getWeakLevel(v.id);
        const curProg = appState.user.weakProgress[v.id] || 0;
        const weakNote =
          quiz.mode === 'weak' && curLv > 0
            ? `（${curLv === 2 ? '🔴降級進度' : '🟠畢業進度'} ${curProg}/2）`
            : '';
        feedbackHtml = `
          <div class="quiz-feedback-box ok">
            ${quiz.lastWasCrit ? '⚡ <strong>秒答暴擊！</strong>' : '✅ <strong>攻擊命中！</strong>'}
            <strong>${escapeHtml(v.kana)}${kanjiPart}</strong>＝${escapeHtml(v.meaning)} ${weakNote}
          </div>
        `;
      } else {
        feedbackHtml = `
          <div class="quiz-feedback-box ng">
            ❌ 正確答案：<strong>${escapeHtml(v.kana)}${kanjiPart}</strong>＝${escapeHtml(v.meaning)}<br/>
            <span style="font-size:12px;">${quiz.lastEscalatedWeak ? '再次答錯，已升級至「🔴 非常不熟」重點記憶盒！' : '已自動收錄至「🟠 很不熟」弱點記憶盒 🚩'}</span>
          </div>
        `;
      }
    }
  }

  const ultReady = quiz.ultCharge >= 3 && !quiz.answered;

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">${escapeHtml(titleText)}</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close-quiz" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <!-- 3D 動森風戰鬥舞台 -->
        <div class="battle-arena" id="battle-arena">
          <div class="battle-hud-row">
            <div class="battle-hearts" title="玩家生命值">${heartsStr}</div>
            <div class="battle-monster-hp-box">
              <div class="battle-monster-name">${escapeHtml(m.kanji)}｜HP ${quiz.monsterHp}/${quiz.monsterMaxHp}</div>
              <div class="battle-hp-track">
                <div class="battle-hp-fill" style="width:${hpPct}%"></div>
              </div>
            </div>
          </div>
          <div class="battle-fighters-row">
            <div class="battle-hero-box" id="battle-hero-box">
              ${renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, { mood: 'normal', includeBuddy: true })}
            </div>
            <div class="battle-monster-box" id="battle-monster-box">
              ${renderMonsterSVG(m.id)}
            </div>
          </div>
        </div>

        <div class="battle-ult-bar">
          <span class="battle-attack-tag">${escapeHtml(current.attackLabel || '⚔️ 攻擊')}｜第 ${quiz.index + 1}/${quiz.questions.length} 回合</span>
          <button
            type="button"
            class="battle-ult-btn ${ultReady ? 'ready' : ''}"
            data-modal-action="battle-ult"
            ${ultReady ? '' : 'disabled'}
          >
            🌟 必殺技 (${quiz.ultCharge}/3)
          </button>
          <span class="combo-pill">🔥 ${quiz.combo}</span>
        </div>

        <div class="quiz-timer-track">
          <div class="quiz-timer-fill" id="quiz-timer-fill" style="width:${Math.round((quiz.timeLeft / maxT) * 100)}%"></div>
        </div>

        ${promptPanelHtml}
        <div class="quiz-options">${optionsHtml}</div>
        ${feedbackHtml}

        ${
          quiz.answered
            ? `<button type="button" class="btn btn-primary btn-block" style="margin-top:11px;" data-modal-action="quiz-next">${quiz.index + 1 < quiz.questions.length ? '下一回合 →' : '查看討伐戰果'}</button>`
            : ''
        }
      </div>
    </div>
  `;
}

/* ---------- 神秘寶箱 Modal ---------- */

function openChestModal(reward) {
  appState.activeModal = 'chest';
  appState.chestReward = { reward, opened: false };
  renderChestModal();
  elModalRoot.classList.remove('hidden');
}

function renderChestModal() {
  const data = appState.chestReward;
  if (!data) return;
  const showKanji = appState.user.settings.showKanji;

  if (!data.opened) {
    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">✨ 神秘寶箱出現了！</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close-chest" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <div class="chest-box">
            <div class="chest-emoji">🎁</div>
            <p style="font-weight:700;margin:0 0 14px;">表現太優秀了！冒險途中發現一個發光的神秘寶箱！</p>
            <button type="button" class="btn btn-primary btn-block" data-modal-action="reveal-chest">✨ 點擊開啟寶箱</button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const r = data.reward;
  let rewardContent = '';
  if (r.type === 'equipment') {
    const it = r.item;
    const kanjiPart = showKanji && it.kanji && it.kanji !== it.kana ? `（${escapeHtml(it.kanji)}）` : '';
    rewardContent = `
      <div class="chest-emoji">🎊</div>
      <div class="phase-label">解鎖隱藏版神秘裝備！</div>
      <div style="font-family:var(--font-jp);font-size:24px;font-weight:800;margin:6px 0 2px;">${escapeHtml(it.kana)}${kanjiPart}</div>
      <div style="font-size:15px;font-weight:700;color:var(--life);margin-bottom:6px;">${escapeHtml(it.meaning)}</div>
      <p style="font-size:13px;color:var(--ink-secondary);margin:0 0 14px;">${escapeHtml(it.desc)}</p>
      <div class="backup-actions" style="margin-bottom:10px;">
        <button type="button" class="btn btn-secondary" data-modal-action="speak-item" data-text="${escapeHtml(it.kana)}">🔊 聽發音</button>
        <button type="button" class="btn btn-primary" data-modal-action="equip-chest-item" data-slot="${it.slot}" data-id="${it.id}">✨ 立刻裝備</button>
      </div>
    `;
  } else if (r.type === 'title') {
    rewardContent = `
      <div class="chest-emoji">🏅</div>
      <div class="phase-label">解鎖稀有稱號！</div>
      <div style="font-size:22px;font-weight:800;margin:10px 0 14px;">${escapeHtml(r.title)}</div>
      <p style="font-size:13px;color:var(--ink-secondary);margin:0 0 14px;">已自動為你的冒險者換上這個閃亮稱號！</p>
    `;
  } else {
    rewardContent = `
      <div class="chest-emoji">⚡</div>
      <div class="phase-label">全隱藏收集獎勵！</div>
      <div style="font-size:24px;font-weight:800;color:var(--med);margin:8px 0 14px;">+${r.amount} Bonus XP</div>
    `;
  }

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">🎁 寶箱開啟成功</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close-chest" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <div class="chest-box">
          ${rewardContent}
          <button type="button" class="btn btn-secondary btn-block" data-modal-action="close-chest">收進背包</button>
        </div>
      </div>
    </div>
  `;
}

/* ---------- 🖨️ 弱點池 A4 單字表（2×8）預覽與列印 Modal ---------- */

function getSortedWeakVocabForPrint({ onlyVery = false } = {}) {
  const allVocab = getAllLoadedVocab();
  const byId = new Map(allVocab.map((v) => [v.id, v]));

  // weakVocabIds 採 unshift 紀錄，index 越小代表越近期加入
  let weakItems = appState.user.weakVocabIds
    .map((id, weakIdx) => {
      const v = byId.get(id);
      if (!v) return null;
      const lv = getWeakLevel(id);
      const hits = Math.min(1, appState.user.weakProgress[id] || 0);
      return { ...v, _weakLv: lv, _hits: hits, _weakIdx: weakIdx, _isWeak: true };
    })
    .filter(Boolean);

  if (onlyVery) {
    weakItems = weakItems.filter((v) => v._weakLv === 2);
  }

  weakItems.sort((a, b) => {
    if (b._weakLv !== a._weakLv) return b._weakLv - a._weakLv; // 🔴 非常不熟 (2) > 🟠 很不熟 (1)
    if (a._hits !== b._hits) return a._hits - b._hits; // 0 綠點 > 1 綠點
    const medA = a.track === 'medical' ? 0 : 1;
    const medB = b.track === 'medical' ? 0 : 1;
    if (medA !== medB) return medA - medB; // 醫療詞優先
    return a._weakIdx - b._weakIdx; // 最近加入優先
  });

  return weakItems.slice(0, 16);
}

function pickRandomFillerVocab(excludeIds, neededCount) {
  if (neededCount <= 0) return [];
  const studiedDays = new Set([...appState.user.completedDays, appState.user.currentDay]);
  const allLoaded = getAllLoadedVocab();

  let pool = allLoaded.filter((v) => studiedDays.has(v.day) && !excludeIds.has(v.id));
  if (pool.length < neededCount) {
    pool = allLoaded.filter((v) => !excludeIds.has(v.id));
  }

  // Fisher-Yates 洗牌
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled.slice(0, neededCount).map((v) => ({
    ...v,
    _weakLv: 0,
    _hits: 0,
    _isWeak: false,
  }));
}

function buildA4SheetHtml(items, opts) {
  const now = new Date();
  const dateLabel = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
  const headerTitle = opts.onlyVery
    ? '弱點急救單字表（🔴 非常不熟專攻 16 詞）'
    : '弱點急救單字表（優先 🔴非常不熟＋綠點最少 16 詞）';

  const slots = [];
  for (let i = 0; i < 16; i++) {
    const v = items[i] || null;
    if (!v) {
      slots.push('<div class="a4-card empty"><span>（空白筆記格）</span></div>');
      continue;
    }

    const icon = getVocabIcon(v);
    const isMed = v.track === 'medical';
    const hits = v._hits || 0;
    const tierTag =
      v._weakLv === 2
        ? '<span class="a4-track-tag" style="background:#FFE4E6;color:#BE123C;">非常不熟</span>'
        : v._weakLv === 1
          ? '<span class="a4-track-tag" style="background:#FFEDD5;color:#C2410C;">很不熟</span>'
          : '';
    const kanjiHtml =
      opts.showKanji && v.kanji && v.kanji !== v.kana
        ? `<span class="a4-kanji">（${escapeHtml(v.kanji)}）</span>`
        : '';

    const dotsHtml = `
      <span class="a4-dots" aria-label="進度 ${hits}/2">
        <span class="a4-dot ${hits >= 1 ? 'filled' : ''}"></span>
        <span class="a4-dot ${hits >= 2 ? 'filled' : ''}"></span>
      </span>
    `;

    slots.push(`
      <div class="a4-card ${isMed ? 'medical' : 'life'}">
        <div class="a4-card-meta">
          ${dotsHtml}
          ${tierTag}
          <span class="a4-track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療' : '生活'}</span>
        </div>
        <div class="a4-icon" aria-hidden="true">${icon}</div>
        <div class="a4-body">
          <div class="a4-kana-line">
            <span class="a4-kana">${escapeHtml(v.kana)}</span>
            ${kanjiHtml}
          </div>
          ${opts.showMeaning ? `<div class="a4-meaning">${escapeHtml(v.meaning)}</div>` : ''}
          <div class="a4-note">${escapeHtml(v.note)}</div>
        </div>
      </div>
    `);
  }

  return `
    <div class="a4-sheet ${opts.mono ? 'mono' : ''}">
      <div class="a4-header">
        <div class="a4-header-title">${headerTitle}</div>
        <div class="a4-header-date">${dateLabel}</div>
      </div>
      <div class="a4-grid">
        ${slots.join('')}
      </div>
    </div>
  `;
}

function refreshPrintWeakBaseList(onlyVery) {
  const baseWeak = getSortedWeakVocabForPrint({ onlyVery });
  const excludeIds = new Set(baseWeak.map((v) => v.id));
  const fillerWords = pickRandomFillerVocab(excludeIds, Math.max(0, 16 - baseWeak.length));
  return { baseWeak, fillerWords };
}

async function openPrintWeakModal() {
  await loadAllAvailableDays();
  const hasVeryWeak = appState.user.weakVocabIds.some((id) => getWeakLevel(id) === 2);
  const defaultOnlyVery = appState.weakFilterTier === 'very' && hasVeryWeak;
  const { baseWeak, fillerWords } = refreshPrintWeakBaseList(defaultOnlyVery);

  appState.activeModal = 'print';
  appState.printModal = {
    showKanji: appState.user.settings.showKanji,
    showMeaning: true,
    mono: false,
    onlyVery: defaultOnlyVery,
    autoFill: false,
    printedOnce: false,
    appliedBatchGreen: false,
    baseWeak,
    fillerWords,
  };

  renderPrintWeakModal();
  elModalRoot.classList.remove('hidden');
}

function applyPrintBatchGreenPoints() {
  const pm = appState.printModal;
  if (!pm || pm.appliedBatchGreen || pm.baseWeak.length === 0) return;

  let updatedCount = 0;
  let demotedCount = 0;
  let masteredCount = 0;
  let xpEarned = 0;

  for (const item of pm.baseWeak) {
    if (!isWeakVocab(item.id)) continue;
    updatedCount += 1;
    const res = advanceWeakWordProgress(item.id, { rewardCoins: false });
    xpEarned += res.xpGain;
    if (res.status === 'mastered') {
      masteredCount += 1;
      item._weakLv = 0;
      item._hits = 2;
    } else if (res.status === 'demoted') {
      demotedCount += 1;
      item._weakLv = 1;
      item._hits = 0;
    } else {
      item._hits = res.progress;
    }
  }

  pm.appliedBatchGreen = true;

  if (updatedCount > 0) {
    touchActivityAndNotify();
    persistUser();
  }

  renderPrintWeakModal();

  const parts = [];
  if (demotedCount > 0) parts.push(`${demotedCount} 個降級為很不熟`);
  if (masteredCount > 0) parts.push(`${masteredCount} 個完全掌握`);
  if (xpEarned > 0) parts.push(`+${xpEarned} XP 🎉`);

  if (parts.length > 0) {
    showToast(`已為 ${updatedCount} 個單字綠點 +1！（${parts.join('、')}）`, 4200);
  } else {
    showToast(`已為 ${updatedCount} 個單字綠點 +1！`, 3000);
  }
}

function renderPrintWeakModal() {
  const pm = appState.printModal;
  if (!pm) return;

  const displayItems = pm.autoFill
    ? [...pm.baseWeak, ...pm.fillerWords].slice(0, 16)
    : pm.baseWeak.slice(0, 16);

  const sheetHtml = buildA4SheetHtml(displayItems, pm);

  // 同步寫入專用列印容器（@media print 時獨佔單頁 A4 輸出，確保 100% 不換頁）
  if (elPrintSheetRoot) {
    elPrintSheetRoot.innerHTML = sheetHtml;
  }

  const weakCount = pm.baseWeak.length;
  const needsFillOption = weakCount < 16;
  const confirmDisabled = pm.appliedBatchGreen || weakCount === 0;
  const confirmHighlight = pm.printedOnce && !pm.appliedBatchGreen && weakCount > 0;
  const confirmLabel = pm.appliedBatchGreen
    ? '✔ 已套用綠點 +1'
    : `✅ 已印出（這 ${weakCount} 個弱點詞綠點 +1）`;

  elModalRoot.innerHTML = `
    <div class="modal-sheet modal-print">
      <div class="modal-header no-print">
        <h2 class="modal-title">🖨️ A4 弱點單字表預覽（${displayItems.length}/16 詞）</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
      </div>
      <div class="print-toolbar no-print">
        <div class="print-toggles">
          <button type="button" class="print-toggle-chip ${pm.onlyVery ? 'active' : ''}" data-modal-action="print-toggle-only-very">
            ${pm.onlyVery ? '🔴 只印非常不熟' : '🚩 印全部弱點'}
          </button>
          <button type="button" class="print-toggle-chip ${pm.showKanji ? 'active' : ''}" data-modal-action="print-toggle-kanji">
            ${pm.showKanji ? '✓' : '○'} 顯示漢字
          </button>
          <button type="button" class="print-toggle-chip ${pm.showMeaning ? 'active' : ''}" data-modal-action="print-toggle-meaning">
            ${pm.showMeaning ? '✓' : '○'} 顯示中文意思
          </button>
          <button type="button" class="print-toggle-chip ${pm.mono ? 'active' : ''}" data-modal-action="print-toggle-mono">
            ${pm.mono ? '✓' : '○'} 省墨黑白樣式
          </button>
        </div>
        ${
          needsFillOption
            ? `
          <label class="print-fill-row">
            <input type="checkbox" id="print-autofill-checkbox" data-modal-action="print-toggle-fill" ${pm.autoFill ? 'checked' : ''} />
            <span>不足 16 詞（目前 ${weakCount} 詞），自動從近期已學天數隨機補滿</span>
          </label>
        `
            : ''
        }
        <div class="print-actions-row">
          <button type="button" class="btn btn-primary" style="flex:1 1 160px;" data-modal-action="print-now">🖨️ 立即列印 / 存成 PDF</button>
          <button
            type="button"
            class="btn btn-print-confirm ${confirmHighlight ? 'highlight' : ''} ${pm.appliedBatchGreen ? 'applied' : ''}"
            style="flex:1 1 200px;"
            data-modal-action="print-apply-green"
            ${confirmDisabled ? 'disabled' : ''}
          >${confirmLabel}</button>
          <button type="button" class="btn btn-secondary" data-modal-action="close">關閉</button>
        </div>
      </div>
      <div class="print-preview-wrap">
        ${sheetHtml}
      </div>
    </div>
  `;
}

/* ==========================================================================
   事件綁定
   ========================================================================== */

elBtnCheckin.addEventListener('click', () => {
  toggleDayCheckin(appState.user.currentDay);
  if (appState.activeTab === 'map') renderMapTab();
  else if (appState.activeTab === 'today') renderTodayTab();
});

elBtnToggleKanji.addEventListener('click', () => {
  appState.user.settings.showKanji = !appState.user.settings.showKanji;
  persistUser();
  renderCurrentTab();
});

elBtnToggleRate.addEventListener('click', () => {
  cycleGlobalSpeechRate({ restartActivePlayback: true });
});

elBtnExpandBanner.addEventListener('click', () => {
  if (appState.blindPlayer) {
    openFullscreenPlayerModal();
  }
});

elBtnStopBanner.addEventListener('click', () => {
  stopBlindPlayback();
});

elBottomNav.addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (!btn) return;
  const tab = btn.dataset.tab;
  if (!tab || tab === appState.activeTab) return;
  appState.activeTab = tab;
  window.scrollTo({ top: 0, behavior: 'instant' });
  renderCurrentTab();
});

// Modal 事件委派
elModalRoot.addEventListener('click', async (e) => {
  if (e.target === elModalRoot) {
    if (appState.activeModal === 'fullscreen-player') return;
    closeModal();
    await renderCurrentTab();
    return;
  }

  const el = e.target.closest('[data-modal-action]');
  if (!el) return;
  const act = el.dataset.modalAction;

  if (act === 'close' || act === 'close-quiz' || act === 'close-chest') {
    closeModal();
    await renderCurrentTab();
    return;
  }

  // 全螢幕大字聽力播放器操作
  if (act === 'fs-minimize') {
    closeModal();
    return;
  }

  if (act === 'fs-close') {
    stopBlindPlayback();
    await renderCurrentTab();
    return;
  }

  if (act === 'fs-toggle-mask' && appState.blindPlayer) {
    appState.blindPlayer.blindMask = !appState.blindPlayer.blindMask;
    appState.blindPlayer.peeked = false;
    renderFullscreenPlayerModal();
    showToast(
      appState.blindPlayer.blindMask
        ? '已開啟盲聽遮罩（第 1 遍遮字・第 2 遍揭曉）'
        : '已切換為全程顯示大字字幕'
    );
    return;
  }

  if (act === 'fs-peek' && appState.blindPlayer) {
    appState.blindPlayer.peeked = true;
    renderFullscreenPlayerModal();
    return;
  }

  if (act === 'fs-toggle-mode' && appState.blindPlayer) {
    if (appState.blindPlayer.kind === 'sentence') {
      appState.user.settings.sentencePlayMode =
        appState.user.settings.sentencePlayMode === 'ja2_zh_ex' ? 'ja_zh_ex' : 'ja2_zh_ex';
      persistUser();
      const curIdx = appState.blindPlayer.index;
      if (!appState.blindPlayer.paused) {
        runBlindPlaybackFrom(curIdx);
      } else {
        renderFullscreenPlayerModal();
      }
      showToast(
        appState.user.settings.sentencePlayMode === 'ja2_zh_ex'
          ? '已切換：日文 2 遍 → 中文 1 遍 → 簡單例句'
          : '已切換：日文 1 遍 → 中文 1 遍 → 簡單例句'
      );
      return;
    }

    const order = ['ja2', 'ja_zh', 'ja2_zh'];
    const cur = appState.user.settings.blindMode || 'ja2';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    appState.user.settings.blindMode = next;
    persistUser();
    const curIdx = appState.blindPlayer.index;
    if (!appState.blindPlayer.paused) {
      runBlindPlaybackFrom(curIdx);
    } else {
      renderFullscreenPlayerModal();
    }
    const toastMap = {
      ja2: '已切換：日文 2 遍',
      ja_zh: '已切換：日文 1 遍 → 中文 1 遍',
      ja2_zh: '已切換：日文 2 遍 → 中文 1 遍',
    };
    showToast(toastMap[next]);
    return;
  }

  if (act === 'fs-toggle-chunk' && appState.blindPlayer && appState.blindPlayer.kind !== 'dialogue') {
    const bp = appState.blindPlayer;
    bp.chunkLoop = !bp.chunkLoop;
    bp.chunkRound = 1;
    appState.user.settings.blindChunkLoop = bp.chunkLoop;
    persistUser();
    if (!bp.paused) {
      runBlindPlaybackFrom(bp.index);
    } else {
      renderFullscreenPlayerModal();
      updateBlindPlayButtons();
    }
    if (bp.chunkLoop) {
      const w = getBlindChunkWindow(bp.playlist.length, bp.index);
      showToast(`已開啟 5 詞循環：第 ${w.groupIndex + 1}/${w.totalGroups} 組（#${w.start + 1}–${w.end + 1} 詞）🔄`);
    } else {
      showToast('已切換為全部連續播放');
    }
    return;
  }

  if (act === 'fs-cycle-chunk-rounds' && appState.blindPlayer && appState.blindPlayer.kind !== 'dialogue') {
    const nextRounds = getNextChunkRounds(appState.user.settings.blindChunkRounds);
    appState.user.settings.blindChunkRounds = nextRounds;
    persistUser();
    renderFullscreenPlayerModal();
    showToast(
      nextRounds > 0
        ? `已設定：每組循環 ${nextRounds} 輪後自動換下一組 🔄`
        : '已設定：♾️ 無限循環（手動按「下組 ▶」才換組）'
    );
    return;
  }

  if ((act === 'fs-chunk-prev' || act === 'fs-chunk-next') && appState.blindPlayer && appState.blindPlayer.kind !== 'dialogue') {
    const bp = appState.blindPlayer;
    const w = getBlindChunkWindow(bp.playlist.length, bp.index);
    if (w.totalGroups <= 1) return;
    const nextGroup =
      act === 'fs-chunk-next'
        ? (w.groupIndex + 1) % w.totalGroups
        : (w.groupIndex - 1 + w.totalGroups) % w.totalGroups;
    const nextStart = nextGroup * BLIND_CHUNK_SIZE;
    const nextEnd = Math.min(bp.playlist.length - 1, nextStart + BLIND_CHUNK_SIZE - 1);
    bp.index = nextStart;
    bp.chunkRound = 1;
    if (!bp.paused) {
      runBlindPlaybackFrom(nextStart);
    } else {
      renderFullscreenPlayerModal();
    }
    showToast(`已切換至第 ${nextGroup + 1}/${w.totalGroups} 組（#${nextStart + 1}–${nextEnd + 1} 詞）🔄`);
    return;
  }

  if (act === 'fs-jump-idx' && appState.blindPlayer) {
    const targetIdx = Number(el.dataset.idx);
    if (Number.isInteger(targetIdx) && targetIdx >= 0 && targetIdx < appState.blindPlayer.playlist.length) {
      appState.blindPlayer.index = targetIdx;
      runBlindPlaybackFrom(targetIdx);
    }
    return;
  }

  if (act === 'fs-toggle-shuffle' && appState.blindPlayer) {
    appState.user.settings.blindShuffle = !appState.user.settings.blindShuffle;
    persistUser();
    appState.blindPlayer.playlist = appState.user.settings.blindShuffle
      ? shuffleItems(appState.blindPlayer.rawItems)
      : [...appState.blindPlayer.rawItems];
    appState.blindPlayer.index = 0;
    appState.blindPlayer.chunkRound = 1;
    if (!appState.blindPlayer.paused) {
      runBlindPlaybackFrom(0);
    } else {
      renderFullscreenPlayerModal();
    }
    showToast(appState.user.settings.blindShuffle ? '已切換：🔀 隨機順序播放' : '已切換：➡️ 依序播放');
    return;
  }

  if (act === 'fs-toggle-kanji' && appState.blindPlayer) {
    appState.user.settings.showKanji = !appState.user.settings.showKanji;
    persistUser();
    renderFullscreenPlayerModal();
    return;
  }

  if (act === 'fs-toggle-rate' && appState.blindPlayer) {
    cycleGlobalSpeechRate({ restartActivePlayback: true });
    return;
  }

  if (act === 'fs-prev' && appState.blindPlayer) {
    const bp = appState.blindPlayer;
    let prevIdx;
    if (bp.kind !== 'dialogue' && bp.chunkLoop) {
      const w = getBlindChunkWindow(bp.playlist.length, bp.index);
      prevIdx = bp.index <= w.start ? w.end : bp.index - 1;
    } else {
      prevIdx = (bp.index - 1 + bp.playlist.length) % bp.playlist.length;
    }
    runBlindPlaybackFrom(prevIdx);
    return;
  }

  if (act === 'fs-next' && appState.blindPlayer) {
    const bp = appState.blindPlayer;
    let nextIdx;
    if (bp.kind !== 'dialogue' && bp.chunkLoop) {
      const w = getBlindChunkWindow(bp.playlist.length, bp.index);
      nextIdx = bp.index >= w.end ? w.start : bp.index + 1;
    } else {
      nextIdx = (bp.index + 1) % bp.playlist.length;
    }
    runBlindPlaybackFrom(nextIdx);
    return;
  }

  if (act === 'fs-toggle-pause' && appState.blindPlayer) {
    if (appState.blindPlayer.paused) {
      runBlindPlaybackFrom(appState.blindPlayer.index);
    } else {
      stopSpeech();
      releaseWakeLock();
      appState.blindPlayer.paused = true;
      updateBlindPlayButtons();
      renderFullscreenPlayerModal();
    }
    return;
  }

  if (act === 'fs-extend' && appState.blindPlayer) {
    const cur = appState.blindPlayer.playlist[appState.blindPlayer.index];
    if (cur?.id) {
      await openVocabExtendModal(cur.id);
    }
    return;
  }

  if (act === 'fs-flag' && appState.blindPlayer) {
    const cur = appState.blindPlayer.playlist[appState.blindPlayer.index];
    if (cur) {
      cycleWeakVocabThreeWay(cur.id);
      renderFullscreenPlayerModal();
    }
    return;
  }

  // ⚡ 30 秒單字閃卡快篩 Modal 互動
  if (appState.triageModal && act.startsWith('triage-')) {
    const tm = appState.triageModal;
    if (act === 'triage-toggle-speak') {
      tm.autoSpeak = !tm.autoSpeak;
      renderTriageModal();
      if (tm.autoSpeak) speakTriageCurrentWord();
      return;
    }
    if (act === 'triage-toggle-meaning') {
      tm.showMeaning = !tm.showMeaning;
      tm.peeked = false;
      renderTriageModal();
      return;
    }
    if (act === 'triage-toggle-kanji') {
      appState.user.settings.showKanji = !appState.user.settings.showKanji;
      persistUser();
      updateHeaderAndBadges();
      renderTriageModal();
      return;
    }
    if (act === 'triage-peek') {
      tm.peeked = true;
      renderTriageModal();
      return;
    }
    if (act === 'triage-replay') {
      const cur = tm.items[tm.index];
      if (cur?.kana) handleSpeakSingle(cur.kana, el);
      return;
    }
    if (act === 'triage-pick') {
      const lv = Number(el.dataset.level);
      const cur = tm.items[tm.index];
      if (cur) {
        tm.decisions[cur.id] = lv;
        setWeakVocabLevel(cur.id, lv, { silent: true });
        updateHeaderAndBadges();
      }
      tm.index += 1;
      tm.peeked = false;
      playBubblePop();
      renderTriageModal();
      speakTriageCurrentWord();
      return;
    }
    if (act === 'triage-prev') {
      if (tm.index > 0) {
        tm.index -= 1;
        tm.peeked = false;
        renderTriageModal();
        speakTriageCurrentWord();
      }
      return;
    }
    if (act === 'triage-play-very-chunk') {
      const list = tm.items.filter((v) => getWeakLevel(v.id) === 2);
      closeModal();
      appState.user.settings.blindChunkLoop = true;
      persistUser();
      startBlindPlayback(list, { chunkLoop: true });
      return;
    }
    if (act === 'triage-play-weak-chunk') {
      const list = tm.items.filter((v) => getWeakLevel(v.id) > 0);
      closeModal();
      appState.user.settings.blindChunkLoop = true;
      persistUser();
      startBlindPlayback(list, { chunkLoop: true });
      return;
    }
    if (act === 'triage-battle-very') {
      await loadAllAvailableDays();
      const list = tm.items.filter((v) => getWeakLevel(v.id) === 2);
      closeModal();
      if (list.length > 0) {
        startQuizModal('weak', list, getAllLoadedVocab());
      }
      return;
    }
  }

  // ✨ 單字延伸學習 Modal 互動
  if (act === 've-speak') {
    const text = el.dataset.text;
    const rateOverride = el.dataset.rate ? Number(el.dataset.rate) : null;
    if (text) {
      handleSpeakSingle(text, el, { rateOverride });
    }
    return;
  }

  if (act === 've-open-related') {
    const targetId = el.dataset.id;
    if (targetId) {
      appState.extendVocabId = targetId;
      renderVocabExtendModal();
      const bodyEl = elModalRoot.querySelector('.modal-body');
      if (bodyEl) bodyEl.scrollTop = 0;
      playBubblePop();
    }
    return;
  }

  if (act === 've-toggle-weak') {
    const targetId = el.dataset.id;
    if (targetId) {
      cycleWeakVocabThreeWay(targetId);
      renderVocabExtendModal();
      renderCurrentTab();
    }
    return;
  }

  if (act === 've-copy-ai') {
    const v = findVocabById(el.dataset.id);
    if (!v) return;
    const pos = classifyVocab(v);
    const promptText = buildVocabAiPrompt(v, pos);
    try {
      await navigator.clipboard.writeText(promptText);
      showToast('已複製 AI 延伸學習提問詞！可貼到 ChatGPT / Gemini 📋');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = promptText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('已複製 AI 延伸學習提問詞！📋');
    }
    playBubblePop();
    return;
  }

  if (act === 'bag-slot') {
    appState.bagActiveSlot = el.dataset.slot;
    renderBagModal();
    return;
  }

  if (act === 'speak-item') {
    handleSpeakSingle(el.dataset.text, el);
    return;
  }

  if (act === 'equip-item') {
    appState.user.rpg.equipped[el.dataset.slot] = el.dataset.id;
    playFurniturePlace();
    persistUser();
    renderBagModal();
    showToast('已換上新裝備與技能 ✨');
    return;
  }

  // 🪞 造型捏臉操作
  if (act === 'creator-gender') {
    const val = el.dataset.val;
    const presetObj = APPEARANCE_OPTIONS.genders.find((g) => g.id === val);
    appState.user.appearance.gender = val;
    if (presetObj?.preset) {
      Object.assign(appState.user.appearance, presetObj.preset);
    }
    playBubblePop();
    persistUser();
    renderCreatorModal();
    return;
  }

  if (act === 'creator-set') {
    const field = el.dataset.field;
    const val = el.dataset.val;
    if (field && val) {
      appState.user.appearance[field] = val;
      playBubblePop();
      persistUser();
      renderCreatorModal();
    }
    return;
  }

  if (act === 'creator-toggle') {
    const field = el.dataset.field;
    if (field) {
      appState.user.appearance[field] = !appState.user.appearance[field];
      playBubblePop();
      persistUser();
      renderCreatorModal();
    }
    return;
  }

  if (act === 'creator-toggle-head') {
    appState.creatorHideHead = !appState.creatorHideHead;
    playBubblePop();
    renderCreatorModal();
    return;
  }

  // 🏪 狸克商店購買與擺放
  if (act === 'shop-filter') {
    appState.shopFilter = el.dataset.filter || 'all';
    renderShopModal();
    return;
  }

  if (act === 'shop-buy') {
    const itemId = el.dataset.itemId;
    const furn = getFurnitureById(itemId);
    if (!furn) return;
    if (appState.user.town.ownedFurnitureIds.includes(itemId)) {
      showToast('這件傢俱已經擁有囉！');
      return;
    }
    if ((appState.user.coins || 0) < furn.price) {
      playWrongThud();
      showToast(`日幣不足（還差 ${furn.price - (appState.user.coins || 0)} 円）！快去打怪或解任務賺日幣吧 💪`);
      return;
    }
    appState.user.coins -= furn.price;
    appState.user.town.ownedFurnitureIds.push(itemId);
    // 自動擺入對應主題場景（診所或街區）並切換過去展示
    const targetZone = furn.category === 'town' ? 'town' : 'clinic';
    const list = appState.user.town.placements[targetZone];
    const newUid = `p_${Date.now().toString(36)}`;
    const randX = Math.round(22 + Math.random() * 56);
    const randY = Math.round(52 + Math.random() * 28);
    list.push({ uid: newUid, itemId, x: randX, y: randY, flip: false });
    appState.user.town.currentZone = targetZone;
    appState.selectedFurnUid = newUid;
    playCoinJingle();
    persistUser();
    renderShopModal();
    handleSpeakSingle(furn.kana, null);
    showToast(`🎉 已購入「${furn.kanji}」並擺進${targetZone === 'clinic' ? '小診所' : '小鎮街區'}！`);
    return;
  }

  if (act === 'shop-place-now') {
    const itemId = el.dataset.itemId;
    const furn = getFurnitureById(itemId);
    if (!furn) return;
    const zone = getCurrentZone();
    const newUid = `p_${Date.now().toString(36)}`;
    appState.user.town.placements[zone].push({
      uid: newUid,
      itemId,
      x: 50,
      y: 66,
      flip: false,
    });
    appState.selectedFurnUid = newUid;
    playFurniturePlace();
    persistUser();
    renderShopModal();
    showToast(`📦 已將「${furn.kanji}」擺進目前場景！`);
    return;
  }

  if (act === 'open-shop-from-battle') {
    closeModal();
    await renderCurrentTab();
    openShopModal();
    return;
  }

  if (act === 'dex-challenge-boss') {
    const bossId = el.dataset.bossId;
    await loadAllAvailableDays();
    const allVocab = getAllLoadedVocab();
    const allGrammar = getAllLoadedGrammarQuizzes();
    closeModal();
    await startBattleModal({
      mode: 'boss',
      style: 'mixed',
      targetVocab: allVocab,
      distractorPool: allVocab,
      grammarPool: allGrammar,
      bossId,
    });
    return;
  }

  if (act === 'battle-ult') {
    castBattleUltimate();
    return;
  }

  if (act === 'quiz-replay') {
    const rate = Number(el.dataset.rate) || 1.0;
    playCurrentQuizAudio(rate);
    return;
  }

  if (act === 'quiz-answer') {
    submitQuizAnswer(Number(el.dataset.idx));
    return;
  }

  if (act === 'quiz-next') {
    nextQuizStep();
    return;
  }

  if (act === 'open-pending-chest') {
    const reward = appState.quiz?.pendingChest;
    closeModal();
    if (reward) openChestModal(reward);
    return;
  }

  if (act === 'reveal-chest') {
    if (appState.chestReward) {
      appState.chestReward.opened = true;
      playVictoryFanfare();
      renderChestModal();
      if (appState.chestReward.reward?.type === 'equipment') {
        handleSpeakSingle(appState.chestReward.reward.item.kana, null);
      }
    }
    return;
  }

  if (act === 'equip-chest-item') {
    appState.user.rpg.equipped[el.dataset.slot] = el.dataset.id;
    persistUser();
    closeModal();
    await renderCurrentTab();
    showToast('已換上神秘裝備 ✨');
    return;
  }

  if (act === 'print-toggle-only-very' && appState.printModal) {
    const pm = appState.printModal;
    pm.onlyVery = !pm.onlyVery;
    if (!pm.appliedBatchGreen) {
      const { baseWeak, fillerWords } = refreshPrintWeakBaseList(pm.onlyVery);
      pm.baseWeak = baseWeak;
      pm.fillerWords = fillerWords;
    }
    renderPrintWeakModal();
    return;
  }

  if (act === 'print-toggle-kanji' && appState.printModal) {
    appState.printModal.showKanji = !appState.printModal.showKanji;
    renderPrintWeakModal();
    return;
  }

  if (act === 'print-toggle-meaning' && appState.printModal) {
    appState.printModal.showMeaning = !appState.printModal.showMeaning;
    renderPrintWeakModal();
    return;
  }

  if (act === 'print-toggle-mono' && appState.printModal) {
    appState.printModal.mono = !appState.printModal.mono;
    renderPrintWeakModal();
    return;
  }

  if (act === 'print-toggle-fill' && appState.printModal) {
    appState.printModal.autoFill = Boolean(el.checked);
    renderPrintWeakModal();
    return;
  }

  if (act === 'print-now' && appState.printModal) {
    appState.printModal.printedOnce = true;
    renderPrintWeakModal();
    window.print();
    return;
  }

  if (act === 'print-apply-green' && appState.printModal) {
    applyPrintBatchGreenPoints();
  }
});

// 監聽列印對話框關閉後高亮提醒使用者確認「已印出（綠點 +1）」
window.addEventListener('afterprint', () => {
  if (appState.activeModal === 'print' && appState.printModal && !appState.printModal.appliedBatchGreen) {
    appState.printModal.printedOnce = true;
    renderPrintWeakModal();
  }
});

// 主內容區事件委派
elMain.addEventListener('click', async (e) => {
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  if (action === 'tap-adventurer') {
    triggerVillagerGreeting();
    return;
  }

  if (action === 'dismiss-stage-bubble') {
    appState.advBubble = null;
    actionEl.remove();
    return;
  }

  if (action === 'open-creator') {
    openCreatorModal();
    return;
  }

  if (action === 'open-bag') {
    openBagModal();
    return;
  }

  if (action === 'open-shop') {
    openShopModal();
    return;
  }

  if (action === 'open-dex') {
    openDexModal();
    return;
  }

  if (action === 'toggle-sfx') {
    const next = appState.user.settings.soundEnabled === false;
    appState.user.settings.soundEnabled = next;
    setSfxEnabled(next);
    if (next) playComboChime(3);
    persistUser();
    await renderCurrentTab();
    showToast(next ? '🔊 已開啟遊戲音效' : '🔇 已將遊戲音效靜音（不影響日語發音）');
    return;
  }

  if (action === 'toggle-stage-collapse') {
    stopTownWalkLoop();
    appState.user.settings.stageCollapsed = !appState.user.settings.stageCollapsed;
    persistUser();
    await renderTodayTab();
    return;
  }

  if (action === 'switch-zone') {
    switchTownZone(actionEl.dataset.zone);
    return;
  }

  if (action === 'toggle-town-edit') {
    stopTownWalkLoop();
    appState.townEditMode = !appState.townEditMode;
    appState.advBubble = null;
    if (appState.townEditMode) {
      const first = getZonePlacements()[0];
      appState.selectedFurnUid = first ? first.uid : null;
      playFurniturePlace();
    } else {
      appState.selectedFurnUid = null;
      playCoinJingle();
    }
    refreshActiveTownView();
    return;
  }

  if (action === 'open-town-fs') {
    openTownFullscreen();
    return;
  }

  if (action === 'close-town-fs') {
    closeTownFullscreen();
    return;
  }

  if (action === 'toggle-fs-rotate') {
    appState.townFsRotate = !appState.townFsRotate;
    renderTownFullscreen();
    return;
  }

  if (action === 'toggle-town-expand') {
    openTownFullscreen();
    return;
  }

  if (action === 'town-inspect-near') {
    inspectNearestFurniture();
    return;
  }

  if (action === 'town-furn-speak') {
    const entry = getZonePlacements().find((p) => p.uid === actionEl.dataset.uid);
    if (entry) {
      const furn = getFurnitureById(entry.itemId);
      if (furn) handleSpeakSingle(furn.kana, null);
    }
    return;
  }

  if (action === 'town-furn-flip') {
    const entry = getZonePlacements().find((p) => p.uid === actionEl.dataset.uid);
    if (entry) {
      entry.flip = !entry.flip;
      playFurniturePlace();
      persistUser();
      refreshActiveTownView();
    }
    return;
  }

  if (action === 'town-furn-store') {
    const zone = getCurrentZone();
    const list = appState.user.town.placements[zone];
    const idx = list.findIndex((p) => p.uid === actionEl.dataset.uid);
    if (idx >= 0) {
      const removed = list.splice(idx, 1)[0];
      const furn = getFurnitureById(removed.itemId);
      appState.selectedFurnUid = list[0]?.uid || null;
      playFurniturePlace();
      persistUser();
      refreshActiveTownView();
      if (furn) showToast(`📦 已將「${furn.kanji}」收回倉庫`);
    }
    return;
  }

  if (action === 'town-place-owned') {
    const itemId = actionEl.dataset.itemId;
    const furn = getFurnitureById(itemId);
    if (!furn) return;
    const zone = getCurrentZone();
    const newUid = `p_${Date.now().toString(36)}`;
    appState.user.town.placements[zone].push({
      uid: newUid,
      itemId,
      x: 50,
      y: 66,
      flip: false,
    });
    appState.selectedFurnUid = newUid;
    playFurniturePlace();
    persistUser();
    refreshActiveTownView();
    handleSpeakSingle(furn.kana, null);
    return;
  }

  if (action === 'toggle-quest') {
    const questKey = actionEl.dataset.quest;
    const tasks = getDayTasks(appState.user.currentDay);
    if (!tasks[questKey]) {
      completeMicroTask(appState.user.currentDay, questKey);
      await renderTodayTab();
    } else {
      showToast('這格微任務已完成囉 ✅');
    }
    return;
  }

  if (action === 'quest-quiz' || action === 'start-daily-quiz' || action === 'start-battle') {
    await loadAllAvailableDays();
    const dayData = appState.daysCache.get(appState.user.currentDay) || (await loadDayData(appState.user.currentDay));
    if (!dayData) return;
    const style = actionEl.dataset.style || 'mixed';
    const allGrammar = getAllLoadedGrammarQuizzes();
    const dayGrammar = Array.isArray(dayData.grammarQuizzes) && dayData.grammarQuizzes.length >= 4
      ? [...dayData.grammarQuizzes, ...allGrammar.filter((g) => g.day !== dayData.day)]
      : allGrammar;
    await startBattleModal({
      mode: 'daily',
      style,
      targetVocab: dayData.vocab,
      distractorPool: getAllLoadedVocab(),
      grammarPool: style === 'grammar' ? dayGrammar : dayData.grammarQuizzes || allGrammar,
    });
    return;
  }

  if (action === 'start-boss-battle') {
    await loadAllAvailableDays();
    const allVocab = getAllLoadedVocab();
    const allGrammar = getAllLoadedGrammarQuizzes();
    await startBattleModal({
      mode: 'boss',
      style: 'mixed',
      targetVocab: allVocab,
      distractorPool: allVocab,
      grammarPool: allGrammar,
      bossId: actionEl.dataset.bossId || 'boss_day05',
    });
    return;
  }

  if (action === 'start-vocab-kanji-quiz') {
    await loadAllAvailableDays();
    const filtered = getFilteredVocabList();
    if (filtered.length === 0) {
      showToast('目前篩選範圍沒有單字');
      return;
    }
    await startBattleModal({
      mode: 'vocab',
      style: 'kanji',
      targetVocab: filtered,
      distractorPool: getAllLoadedVocab(),
    });
    return;
  }

  // ✍️ B2 今日 N5 助詞／文法即時作答
  if (action === 'answer-n5-grammar') {
    const gqId = actionEl.dataset.gqId;
    const optIdx = Number(actionEl.dataset.opt);
    const dayData = appState.daysCache.get(appState.user.currentDay);
    const gq = dayData?.grammarQuizzes?.find((x) => x.id === gqId);
    if (!gq) return;

    appState.grammarAnswers[gqId] = optIdx;
    const isCorrect = optIdx === gq.answerIndex;
    if (isCorrect) {
      if (!appState.user.n5Progress.answeredGrammarIds.includes(gqId)) {
        appState.user.n5Progress.answeredGrammarIds.push(gqId);
        appState.user.xp += 10;
        appState.user.coins = (appState.user.coins || 0) + 25;
        playCoinJingle();
        touchActivityAndNotify();
        persistUser();
        showToast('✅ 答對了！獲得 +10 XP・+25 円');
      } else {
        playComboChime(2);
      }
      const completedSentence = gq.questionKana.replace(/（[^）]*）/, gq.options[gq.answerIndex]);
      handleSpeakSingle(completedSentence, null);
    } else {
      playWrongThud();
      if (!appState.user.n5Progress.weakGrammarIds.includes(gqId)) {
        appState.user.n5Progress.weakGrammarIds.push(gqId);
        persistUser();
      }
    }
    await renderTodayTab();
    return;
  }

  if (action === 'reset-today-grammar') {
    const dayData = appState.daysCache.get(appState.user.currentDay);
    if (dayData?.grammarQuizzes) {
      for (const gq of dayData.grammarQuizzes) {
        delete appState.grammarAnswers[gq.id];
      }
    }
    await renderTodayTab();
    showToast('已重置本區選項，可重新作答練習！');
    return;
  }

  // 📝 B3 對話／短段落理解測驗即時作答
  if (action === 'answer-dialogue-comp') {
    const dlgId = actionEl.dataset.dlgId;
    const cqId = actionEl.dataset.cqId;
    const optIdx = Number(actionEl.dataset.opt);
    const dayData = appState.daysCache.get(appState.user.currentDay);
    const dlg = dayData?.dialogues?.find((d) => d.id === dlgId);
    const cq = dlg?.comprehension?.find((q) => q.id === cqId);
    if (!cq) return;

    appState.compAnswers[cqId] = optIdx;
    const isCorrect = optIdx === cq.answerIndex;
    if (isCorrect) {
      if (!appState.user.n5Progress.answeredCompIds.includes(cqId)) {
        appState.user.n5Progress.answeredCompIds.push(cqId);
        appState.user.xp += 15;
        appState.user.coins = (appState.user.coins || 0) + 30;
        playCoinJingle();
        touchActivityAndNotify();
        persistUser();
        showToast('🎉 聽讀理解正確！獲得 +15 XP・+30 円');
      } else {
        playComboChime(3);
      }
    } else {
      playWrongThud();
    }
    await renderTodayTab();
    return;
  }

  if (action === 'quest-ai') {
    const sec = document.getElementById('ai-practice-section');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (action === 'set-ai-speed') {
    appState.user.settings.aiSpeedPreset = actionEl.dataset.speed;
    persistUser();
    await renderTodayTab();
    return;
  }

  if (action === 'start-weak-purge') {
    await loadAllAvailableDays();
    const weakList = getFilteredWeakVocab();
    if (weakList.length === 0) {
      showToast('弱點池目前是空的！先去單字表標記 🚩 或挑戰打怪吧');
      return;
    }
    startQuizModal('weak', weakList, getAllLoadedVocab());
    return;
  }

  if (action === 'open-print-weak') {
    await openPrintWeakModal();
    return;
  }

  if (action === 'speak') {
    e.stopPropagation();
    const text = actionEl.dataset.text;
    const vocabMeta = actionEl.dataset.vocabId
      ? {
          id: actionEl.dataset.vocabId,
          track: actionEl.dataset.track,
          day: Number(actionEl.dataset.day),
        }
      : null;
    handleSpeakSingle(text, actionEl, { vocabMeta });
    return;
  }

  if (action === 'open-vocab-extend') {
    e.stopPropagation();
    await openVocabExtendModal(actionEl.dataset.id);
    return;
  }

  if (action === 'toggle-weak-vocab') {
    e.stopPropagation();
    const id = actionEl.dataset.id;
    toggleWeakVocab(id);
    if (appState.activeTab === 'weak' || !patchSingleVocabCardInDom(id)) {
      const prevScroll = window.scrollY;
      await renderCurrentTab();
      window.scrollTo({ top: prevScroll, behavior: 'instant' });
    }
    return;
  }

  if (action === 'switch-weak-tier') {
    e.stopPropagation();
    const id = actionEl.dataset.id;
    switchWeakTier(id);
    if (appState.activeTab === 'weak' || !patchSingleVocabCardInDom(id)) {
      const prevScroll = window.scrollY;
      await renderCurrentTab();
      window.scrollTo({ top: prevScroll, behavior: 'instant' });
    }
    return;
  }

  if (action === 'open-triage-today') {
    const dayData = appState.daysCache.get(appState.user.currentDay) || (await loadDayData(appState.user.currentDay));
    if (dayData) {
      openTriageModal(dayData.vocab, `Day ${dayData.day} 單字快篩`);
    }
    return;
  }

  if (action === 'open-triage-vocab') {
    const list = getFilteredVocabList();
    openTriageModal(list, '單字表快篩分流');
    return;
  }

  if (action === 'bulk-mark-very-weak') {
    const list = getFilteredVocabList();
    if (list.length === 0) return;
    ensureWeakMaps();
    // 反向巡訪 unshift 以維持本頁單字原始順序
    for (let i = list.length - 1; i >= 0; i--) {
      const id = list[i].id;
      if (!appState.user.weakVocabIds.includes(id)) {
        appState.user.weakVocabIds.unshift(id);
      }
      if (appState.user.weakLevels[id] !== 2) {
        appState.user.weakLevels[id] = 2;
        appState.user.weakProgress[id] = 0;
      } else if (appState.user.weakProgress[id] === undefined) {
        appState.user.weakProgress[id] = 0;
      }
    }
    persistUser();
    playBubblePop();
    const prevScroll = window.scrollY;
    await renderVocabTab();
    updateHeaderAndBadges();
    window.scrollTo({ top: prevScroll, behavior: 'instant' });
    showToast(`已將本頁 ${list.length} 詞全標為「🔴 非常不熟」！直接點右側 🔴 即可一鍵剔除已會的詞`, 3800);
    return;
  }

  if (action === 'bulk-clear-page-weak') {
    const list = getFilteredVocabList();
    const weakOnPage = list.filter((v) => isWeakVocab(v.id));
    if (weakOnPage.length === 0) return;
    if (
      weakOnPage.length > 5 &&
      !window.confirm(`確定要清除本頁 ${weakOnPage.length} 個單字的弱點標記嗎？`)
    ) {
      return;
    }
    ensureWeakMaps();
    const removeSet = new Set(weakOnPage.map((v) => v.id));
    appState.user.weakVocabIds = appState.user.weakVocabIds.filter((id) => !removeSet.has(id));
    for (const id of removeSet) {
      delete appState.user.weakLevels[id];
      delete appState.user.weakProgress[id];
    }
    persistUser();
    const prevScroll = window.scrollY;
    await renderVocabTab();
    updateHeaderAndBadges();
    window.scrollTo({ top: prevScroll, behavior: 'instant' });
    showToast(`已清空本頁 ${weakOnPage.length} 個單字的弱點標記 🧹`);
    return;
  }

  if (action === 'toggle-weak-pattern') {
    e.stopPropagation();
    toggleWeakPattern(actionEl.dataset.id);
    if (appState.activeTab === 'weak') {
      await renderWeakTab();
    } else {
      const flagged = isWeakPattern(actionEl.dataset.id);
      actionEl.classList.toggle('flagged', flagged);
      actionEl.setAttribute('aria-pressed', String(flagged));
    }
    return;
  }

  if (action === 'toggle-expand') {
    const id = actionEl.dataset.id;
    if (appState.expandedVocabIds.has(id)) appState.expandedVocabIds.delete(id);
    else appState.expandedVocabIds.add(id);
    if (!patchSingleVocabCardInDom(id)) {
      if (appState.activeTab === 'vocab') await renderVocabTab();
      else if (appState.activeTab === 'weak') await renderWeakTab();
    }
    return;
  }

  if (action === 'open-today-vocab') {
    appState.vocabFilterDay = appState.user.currentDay;
    appState.vocabFilterTrack = 'all';
    appState.vocabSearch = '';
    appState.activeTab = 'vocab';
    window.scrollTo({ top: 0, behavior: 'instant' });
    await renderCurrentTab();
    return;
  }

  if (action === 'blind-play' || action === 'blind-play-chunk') {
    const source = actionEl.dataset.source;
    let items = [];
    if (source === 'today') {
      const dayData = appState.daysCache.get(appState.user.currentDay) || (await loadDayData(appState.user.currentDay));
      items = dayData ? dayData.vocab : [];
    } else if (source === 'today-very-weak') {
      const dayData = appState.daysCache.get(appState.user.currentDay) || (await loadDayData(appState.user.currentDay));
      items = (dayData ? dayData.vocab : []).filter((v) => getWeakLevel(v.id) === 2);
    } else if (source === 'vocab') {
      items = getFilteredVocabList();
    } else if (source === 'weak') {
      items = getFilteredWeakVocab();
    }
    const wantChunk = action === 'blind-play-chunk';
    appState.user.settings.blindChunkLoop = wantChunk;
    persistUser();
    startBlindPlayback(items, { chunkLoop: wantChunk });
    return;
  }

  if (action === 'play-dialogue') {
    const dlgId = actionEl.dataset.dialogueId;
    const dayData = appState.daysCache.get(appState.user.currentDay) || (await loadDayData(appState.user.currentDay));
    const dlg = dayData?.dialogues?.find((d) => d.id === dlgId);
    if (dlg) {
      startDialoguePlayback(dlg);
    }
    return;
  }

  if (action === 'copy-listening-prompt') {
    const dayData = await loadDayData(appState.user.currentDay);
    if (!dayData) return;
    const speedId = appState.user.settings.aiSpeedPreset || 'ultra_slow';
    const ok = await copyToClipboard(buildListeningQuizPrompt(dayData, speedId));
    if (ok) {
      completeMicroTask(appState.user.currentDay, 'aiCopied', true);
      await renderTodayTab();
    }
    showToast(
      ok
        ? '已複製！請開啟 ChatGPT 語音或 Gemini Live 貼上開始練習（+25 XP ⚡）'
        : '複製失敗，請展開下方原文手動複製',
      3400
    );
    return;
  }

  if (action === 'copy-roleplay-prompt') {
    const dayData = await loadDayData(appState.user.currentDay);
    if (!dayData) return;
    const speedId = appState.user.settings.aiSpeedPreset || 'ultra_slow';
    const ok = await copyToClipboard(buildRoleplayPrompt(dayData, speedId));
    if (ok) {
      completeMicroTask(appState.user.currentDay, 'aiCopied', true);
      await renderTodayTab();
    }
    showToast(
      ok
        ? '已複製！請開啟 ChatGPT 語音或 Gemini Live 貼上開始練習（+25 XP ⚡）'
        : '複製失敗，請展開下方原文手動複製',
      3400
    );
    return;
  }

  if (action === 'copy-weak-prompt') {
    await loadAllAvailableDays();
    const filteredWeak = getFilteredWeakVocab();
    const byId = new Map(getAllLoadedVocab().map((v) => [v.id, v]));
    const weakList =
      filteredWeak.length > 0
        ? filteredWeak
        : appState.user.weakVocabIds.map((id) => byId.get(id)).filter(Boolean);
    if (weakList.length === 0) {
      showToast('弱點池目前是空的，請先標記不熟單字 🚩');
      return;
    }
    const speedId = appState.user.settings.aiSpeedPreset || 'ultra_slow';
    const ok = await copyToClipboard(buildWeakPoolPrompt(weakList, speedId));
    showToast(
      ok
        ? '已複製弱點總複習 Prompt！請開啟 ChatGPT 語音或 Gemini Live 貼上開始練習'
        : '複製失敗，請展開下方原文手動複製',
      3400
    );
    return;
  }

  if (action === 'copy-weak-dialogue-prompt') {
    await loadAllAvailableDays();
    const onlyVery = appState.weakFilterTier === 'very';
    let sortedWeak = getSortedWeakVocabForPrint({ onlyVery });
    if (sortedWeak.length === 0 && onlyVery) {
      sortedWeak = getSortedWeakVocabForPrint({ onlyVery: false });
    }
    if (sortedWeak.length === 0) {
      showToast('弱點池目前是空的，請先標記不熟單字 🚩');
      return;
    }
    const speedId = appState.user.settings.aiSpeedPreset || 'ultra_slow';
    const ok = await copyToClipboard(buildWeakDialoguePrompt(sortedWeak, speedId));
    showToast(
      ok
        ? '已複製弱點串燒對話 Prompt！請開啟 ChatGPT 語音或 Gemini Live 貼上開始練習'
        : '複製失敗，請展開下方原文手動複製',
      3400
    );
    return;
  }

  if (action === 'vocab-track') {
    appState.vocabFilterTrack = actionEl.dataset.track;
    await renderVocabTab();
    return;
  }

  if (action === 'weak-tier') {
    appState.weakFilterTier = actionEl.dataset.tier || 'all';
    await renderWeakTab();
    return;
  }

  if (action === 'weak-track') {
    appState.weakFilterTrack = actionEl.dataset.track;
    await renderWeakTab();
    return;
  }

  if (action === 'toggle-vocab-view') {
    appState.user.settings.vocabViewMode =
      appState.user.settings.vocabViewMode === 'compact' ? 'card' : 'compact';
    persistUser();
    await renderVocabTab();
    return;
  }

  if (action === 'go-day') {
    const nextDay = Number(actionEl.dataset.day);
    if (!Number.isNaN(nextDay)) {
      stopBlindPlayback();
      appState.user.currentDay = nextDay;
      appState.vocabFilterDay = nextDay;
      appState.sessionPlayedLife.clear();
      appState.sessionPlayedMed.clear();
      persistUser();
      appState.activeTab = 'today';
      window.scrollTo({ top: 0, behavior: 'instant' });
      await renderCurrentTab();
    }
    return;
  }

  if (action === 'locked-day') {
    showToast('此天數教材將於後續批次推出，敬請期待！');
    return;
  }

  if (action === 'setting-toggle-kanji') {
    appState.user.settings.showKanji = !appState.user.settings.showKanji;
    persistUser();
    renderSettingsTab();
    return;
  }

  if (action === 'setting-toggle-rate') {
    cycleGlobalSpeechRate({ restartActivePlayback: true });
    return;
  }

  if (action === 'test-voice') {
    handleSpeakSingle('こんにちは、今日はどうされましたか？', actionEl);
    return;
  }

  if (action === 'test-voice-ja-zh') {
    actionEl.disabled = true;
    const origText = actionEl.textContent;
    actionEl.textContent = '⏳ 測試中…';
    const res = await testJaZhTransition({
      rate: appState.user.settings.speechRate,
      voiceURI: appState.user.settings.voiceURI,
    });
    appState.lastJaZhTest = res;
    actionEl.disabled = false;
    actionEl.textContent = origText;
    if (appState.activeTab === 'settings') renderSettingsTab();
    showToast(
      res.ok
        ? `✅ 日→中切換完成（日文 ${res.jaMs}ms → 中文 ${res.zhMs}ms）`
        : `⚠️ 實測未完全成功（總耗時 ${res.totalMs}ms）`,
      3800
    );
    return;
  }

  if (action === 'reload-voices') {
    resetVoiceCache();
    const voices = getJapaneseVoices();
    appState.availableVoices = voices;
    renderSettingsTab();
    showToast(`已重新掃描：偵測到 ${voices.length} 個日語語音`);
    return;
  }

  if (action === 'export-json') {
    const content = exportStateJSON(appState.user);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    a.href = url;
    a.download = `jp30-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('已下載備份檔 JSON（含 RPG 與微任務資料）✅');
    return;
  }

  if (action === 'import-json') {
    elImportFileInput.value = '';
    elImportFileInput.click();
    return;
  }

  if (action === 'sentence-track') {
    appState.vocabFilterTrack = actionEl.dataset.track;
    await renderSentencesTab();
    return;
  }

  if (action === 'sentence-toggle-mode') {
    appState.user.settings.sentencePlayMode =
      appState.user.settings.sentencePlayMode === 'ja2_zh_ex' ? 'ja_zh_ex' : 'ja2_zh_ex';
    persistUser();
    await renderSentencesTab();
    showToast(
      appState.user.settings.sentencePlayMode === 'ja2_zh_ex'
        ? '已切換：日文 2 遍 → 中文 1 遍 → 簡單例句'
        : '已切換：日文 1 遍 → 中文 1 遍 → 簡單例句'
    );
    return;
  }

  if (action === 'sentence-toggle-shuffle') {
    appState.user.settings.blindShuffle = !appState.user.settings.blindShuffle;
    persistUser();
    await renderSentencesTab();
    return;
  }

  if (action === 'sentence-toggle-chunk') {
    appState.user.settings.blindChunkLoop = !appState.user.settings.blindChunkLoop;
    persistUser();
    await renderSentencesTab();
    showToast(
      appState.user.settings.blindChunkLoop
        ? `已開啟：🔄 每 5 詞一組循環（${getChunkRoundsLabel(appState.user.settings.blindChunkRounds)}）`
        : '已關閉 5 詞循環，改為全部連續播放'
    );
    return;
  }

  if (action === 'sentence-cycle-chunk-rounds') {
    const nextRounds = getNextChunkRounds(appState.user.settings.blindChunkRounds);
    appState.user.settings.blindChunkRounds = nextRounds;
    persistUser();
    await renderSentencesTab();
    showToast(
      nextRounds > 0
        ? `已設定：每組循環 ${nextRounds} 輪後自動換下一組 🔄`
        : '已設定：♾️ 無限循環（手動換組）'
    );
    return;
  }

  if (action === 'start-sentence-play') {
    const items = getFilteredVocabList();
    startSentencePlayback(items, 0, { openFullscreen: true });
    return;
  }

  if (action === 'play-sentence-from') {
    const items = getFilteredVocabList();
    const idx = Number(actionEl.dataset.idx) || 0;
    startSentencePlayback(items, idx, { openFullscreen: true });
    return;
  }

  if (action === 'reset-all') {
    const ok1 = window.confirm('確定要清除所有學習打卡紀錄、XP、小鎮傢俱與弱點標記嗎？');
    if (!ok1) return;
    const ok2 = window.confirm('再次確認：此動作無法復原，確定重置？');
    if (!ok2) return;
    stopBlindPlayback();
    stopTownWalkLoop();
    appState.user = resetState();
    setSfxEnabled(appState.user.settings.soundEnabled !== false);
    appState.expandedVocabIds.clear();
    appState.grammarAnswers = {};
    appState.compAnswers = {};
    appState.advBubble = null;
    updateHeaderAndBadges();
    renderSettingsTab();
    showToast('已重置所有本機學習資料');
  }
});

// 🖥️ 全螢幕橫幅小鎮按鈕事件委派
if (elTownFsRoot) {
  elTownFsRoot.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === 'close-town-fs') {
      closeTownFullscreen();
      return;
    }
    if (action === 'toggle-fs-rotate') {
      appState.townFsRotate = !appState.townFsRotate;
      renderTownFullscreen();
      return;
    }
    if (action === 'switch-zone') {
      switchTownZone(actionEl.dataset.zone);
      return;
    }
    if (action === 'toggle-town-edit') {
      stopTownWalkLoop();
      appState.townEditMode = !appState.townEditMode;
      appState.advBubble = null;
      if (appState.townEditMode) {
        const first = getZonePlacements()[0];
        appState.selectedFurnUid = first ? first.uid : null;
        playFurniturePlace();
      } else {
        appState.selectedFurnUid = null;
        playCoinJingle();
      }
      renderTownFullscreen();
      return;
    }
    if (action === 'open-shop') {
      openShopModal();
      return;
    }
    if (action === 'open-creator') {
      openCreatorModal();
      return;
    }
    if (action === 'town-inspect-near') {
      inspectNearestFurniture();
      return;
    }
    if (action === 'dismiss-stage-bubble') {
      appState.advBubble = null;
      actionEl.remove();
      return;
    }
    if (action === 'town-furn-speak') {
      const entry = getZonePlacements().find((p) => p.uid === actionEl.dataset.uid);
      if (entry) {
        const furn = getFurnitureById(entry.itemId);
        if (furn) handleSpeakSingle(furn.kana, null);
      }
      return;
    }
    if (action === 'town-furn-flip') {
      const entry = getZonePlacements().find((p) => p.uid === actionEl.dataset.uid);
      if (entry) {
        entry.flip = !entry.flip;
        playFurniturePlace();
        persistUser();
        renderTownFullscreen();
      }
      return;
    }
    if (action === 'town-furn-store') {
      const zone = getCurrentZone();
      const list = appState.user.town.placements[zone];
      const idx = list.findIndex((p) => p.uid === actionEl.dataset.uid);
      if (idx >= 0) {
        const removed = list.splice(idx, 1)[0];
        const furn = getFurnitureById(removed.itemId);
        appState.selectedFurnUid = list[0]?.uid || null;
        playFurniturePlace();
        persistUser();
        renderTownFullscreen();
        if (furn) showToast(`📦 已將「${furn.kanji}」收回倉庫`);
      }
      return;
    }
    if (action === 'town-place-owned') {
      const itemId = actionEl.dataset.itemId;
      const furn = getFurnitureById(itemId);
      if (!furn) return;
      const zone = getCurrentZone();
      const newUid = `p_${Date.now().toString(36)}`;
      appState.user.town.placements[zone].push({
        uid: newUid,
        itemId,
        x: 50,
        y: 66,
        flip: false,
      });
      appState.selectedFurnUid = newUid;
      playFurniturePlace();
      persistUser();
      renderTownFullscreen();
      handleSpeakSingle(furn.kana, null);
    }
  });
}

// 裝置旋轉或視窗縮放時，自動重算全螢幕橫幅方向
window.addEventListener('resize', () => {
  if (appState.townFullscreen) {
    renderTownFullscreen();
  }
});

// 支援電腦鍵盤 WASD ／ 方向鍵在小診所與街區內自由走動，按 E 調查旁邊傢俱，Esc 退出全螢幕
const KEY_TO_DIR = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && appState.townFullscreen && !appState.activeModal) {
    e.preventDefault();
    closeTownFullscreen();
    return;
  }
  const inTownView = appState.townFullscreen || appState.activeTab === 'today';
  if (!inTownView || appState.activeModal || appState.townEditMode) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  const dir = KEY_TO_DIR[e.code];
  if (dir) {
    e.preventDefault();
    appState.heldDirs.add(dir);
    ensureTownWalkLoop();
  } else if (e.code === 'KeyE') {
    e.preventDefault();
    inspectNearestFurniture();
  }
});

window.addEventListener('keyup', (e) => {
  const dir = KEY_TO_DIR[e.code];
  if (dir) {
    appState.heldDirs.delete(dir);
  }
});

// Select / Search 監聽
elMain.addEventListener('change', async (e) => {
  if (e.target.id === 'vocab-day-select') {
    const val = e.target.value;
    appState.vocabFilterDay = val === 'all' ? 'all' : Number(val);
    await renderVocabTab();
  } else if (e.target.id === 'sentence-day-select') {
    const val = e.target.value;
    appState.vocabFilterDay = val === 'all' ? 'all' : Number(val);
    await renderSentencesTab();
  } else if (e.target.id === 'settings-voice-select') {
    resetVoiceCache();
    appState.user.settings.voiceURI = e.target.value;
    persistUser();
    showToast('已更新語音引擎設定');
  }
});

function scheduleVocabSearchUpdate() {
  if (appState.vocabSearchTimer) clearTimeout(appState.vocabSearchTimer);
  appState.vocabSearchTimer = setTimeout(() => {
    appState.vocabSearchTimer = null;
    updateVocabResultsOnly();
  }, 120);
}

elMain.addEventListener('compositionstart', (e) => {
  if (e.target.id === 'vocab-search-input') {
    appState.vocabSearchComposing = true;
  }
});

elMain.addEventListener('compositionend', (e) => {
  if (e.target.id === 'vocab-search-input') {
    appState.vocabSearchComposing = false;
    appState.vocabSearch = e.target.value;
    scheduleVocabSearchUpdate();
  }
});

elMain.addEventListener('input', (e) => {
  if (e.target.id === 'vocab-search-input') {
    appState.vocabSearch = e.target.value;
    if (appState.vocabSearchComposing) return;
    scheduleVocabSearchUpdate();
  }
});

elImportFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const restored = parseImportedJSON(text);
    appState.user = saveState(restored);
    setSfxEnabled(appState.user.settings.soundEnabled !== false);
    updateHeaderAndBadges();
    renderSettingsTab();
    showToast('學習進度、小鎮佈置與角色造型還原成功 🎉');
  } catch (err) {
    showToast(`匯入失敗：${err.message}`);
  }
});

/* ==========================================================================
   初始化
   ========================================================================== */

async function bootstrap() {
  if (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    window.location.protocol.startsWith('http')
  ) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // 忽略瀏覽器不支援或註冊限制
    });
  }

  initVoices((voices) => {
    appState.availableVoices = voices;
    if (appState.activeTab === 'settings') {
      renderSettingsTab();
    }
  });

  try {
    appState.syllabus = await fetchJson('./data/syllabus.json');
    const available = getAvailableDayNumbers();
    if (!available.includes(appState.user.currentDay) && available.length > 0) {
      appState.user.currentDay = available[0];
      persistUser();
    }
    await loadDayData(appState.user.currentDay);
    await renderCurrentTab();
    loadAllAvailableDays();
  } catch (err) {
    elMain.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⚠️</div>
        <h2 class="empty-state-title">教材載入失敗</h2>
        <p class="empty-state-desc">請透過本機 HTTP 伺服器或 GitHub Pages 開啟（${escapeHtml(err.message)}）。</p>
      </div>
    `;
  }
}

bootstrap();
