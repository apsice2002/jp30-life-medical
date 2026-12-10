/**
 * 30 天日語「生活溝通＋醫療問診聽力」主程式
 * 含 Phase 2.5：AI 3 段語速鎖定、RPG 冒險者紙娃娃與單字裝備、每日 4 格微任務、聽音快篩與弱點 3 連勝清剿
 */

import {
  loadState,
  saveState,
  exportStateJSON,
  parseImportedJSON,
  resetState,
  recordDailyActivity,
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
  getLevelInfo,
  getActiveTitle,
  isItemUnlocked,
  rollMysteryChest,
  pickAdventurerLine,
  renderAdventurerSVG,
} from './adventurer.js';
import { buildAudioQuizQuestions } from './quiz.js';
import { getVocabIcon } from './iconMapper.js';

const appState = {
  user: loadState(),
  syllabus: null,
  daysCache: new Map(), // dayNumber -> dayData
  activeTab: 'today', // 'today' | 'vocab' | 'map' | 'weak' | 'settings'
  vocabFilterDay: 'current', // 'current' | 'all' | number
  vocabFilterTrack: 'all', // 'all' | 'life' | 'medical'
  vocabSearch: '',
  weakFilterTrack: 'all', // 'all' | 'life' | 'medical'
  expandedVocabIds: new Set(),
  playingVocabId: null,
  availableVoices: [],
  toastTimer: null,

  // Phase 2.5 互動狀態（非持久化）
  advMood: 'normal',
  advBubble: null, // { kana, zh, flipped }
  advTapTimestamps: [],
  advBounceTimer: null,
  bagActiveSlot: 'head',
  sessionPlayedLife: new Set(),
  sessionPlayedMed: new Set(),

  // Modal 狀態
  activeModal: null, // null | 'bag' | 'quiz' | 'chest' | 'print' | 'fullscreen-player'
  quiz: null, // { mode: 'daily'|'weak', questions, index, score, combo, maxCombo, answered, selectedIdx, masteredWords, timerId, timeLeft }
  chestReward: null, // { reward, opened }
  printModal: null, // { showKanji, showMeaning, mono, autoFill, fillerWords }
  blindPlayer: null, // { rawItems, playlist, index, phase, paused }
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
  updateHeaderAndBadges();
}

function getAvailableDayNumbers() {
  if (!appState.syllabus) return [];
  return appState.syllabus.days.filter((d) => d.available).map((d) => d.day);
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json();
}

async function loadDayData(dayNum) {
  if (appState.daysCache.has(dayNum)) {
    return appState.daysCache.get(dayNum);
  }
  const meta = appState.syllabus?.days.find((d) => d.day === dayNum);
  if (!meta || !meta.available) return null;
  const data = await fetchJson(`./data/${meta.file}`);
  appState.daysCache.set(dayNum, data);
  return data;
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
  const list = [];
  const days = [...appState.daysCache.keys()].sort((a, b) => a - b);
  for (const d of days) {
    const dayData = appState.daysCache.get(d);
    if (!dayData) continue;
    for (const v of dayData.vocab) {
      list.push({ ...v, day: dayData.day });
    }
  }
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

function isWeakVocab(id) {
  return appState.user.weakVocabIds.includes(id);
}

function isWeakPattern(id) {
  return appState.user.weakPatternIds.includes(id);
}

function addWeakVocabAuto(id) {
  if (!appState.user.weakVocabIds.includes(id)) {
    appState.user.weakVocabIds.unshift(id);
    appState.user.weakProgress[id] = 0;
    persistUser();
  }
}

function toggleWeakVocab(id) {
  const list = appState.user.weakVocabIds;
  const idx = list.indexOf(id);
  if (idx >= 0) {
    list.splice(idx, 1);
    delete appState.user.weakProgress[id];
    showToast('已移出弱點池');
  } else {
    list.unshift(id);
    appState.user.weakProgress[id] = 0;
    showToast('已加入紅燈弱點池 🚩');
  }
  persistUser();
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
   XP、連勝、護盾與每日 4 格微任務管理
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
  touchActivityAndNotify();

  const doneCount = countCompletedDayTasks(dayNum);
  let chestDrop = null;

  if (doneCount === 4) {
    if (!appState.user.completedDays.includes(dayNum)) {
      appState.user.completedDays.push(dayNum);
    }
    chestDrop = rollMysteryChest(appState.user, 'daily');
  }

  persistUser();

  const newLevel = getLevelInfo(appState.user.xp).level;
  if (doneCount === 4) {
    showToast(`🎉 今日 4 格微任務全達成（+100 XP）！Day ${dayNum} 自動打卡完成！`, 4000);
    if (chestDrop && !appState.activeModal) {
      setTimeout(() => openChestModal(chestDrop), 500);
    }
  } else if (newLevel > prevLevel) {
    showToast(`⬆️ 恭喜升級至 Lv.${newLevel}！（+25 XP）`, 3400);
  } else if (!silent) {
    showToast(`⚡ 微任務達成！獲得 +25 XP（${doneCount}/4）`, 2600);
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
  document.querySelectorAll('[data-action="blind-play"]').forEach((btn) => {
    btn.classList.toggle('playing', active);
    const defaultText = btn.dataset.defaultLabel || '▶ 本頁連續盲聽';
    btn.textContent = active ? '⏹ 停止盲聽播放' : defaultText;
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

function renderFullscreenPlayerModal() {
  const bp = appState.blindPlayer;
  if (!bp || bp.playlist.length === 0) return;

  const item = bp.playlist[bp.index] || bp.playlist[0];
  const total = bp.playlist.length;
  const showKanji = appState.user.settings.showKanji;
  const rate = appState.user.settings.speechRate;
  const isDialogue = bp.kind === 'dialogue';
  const isSentence = bp.kind === 'sentence';
  const mode = isSentence
    ? appState.user.settings.sentencePlayMode || 'ja_zh_ex'
    : appState.user.settings.blindMode || 'ja2';
  const shuffle = Boolean(appState.user.settings.blindShuffle);
  const flagged = !isDialogue && isWeakVocab(item.id);
  const isMed = item.track === 'medical';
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

  const topTagHtml = isDialogue
    ? `<span class="fs-track-pill medical">${escapeHtml(bp.title || '情境對話')}</span>`
    : `<span class="fs-track-pill ${isMed ? 'medical' : 'life'}">${isSentence ? '例句聽・' : ''}${isMed ? '醫療' : '生活'}${item.day ? `・Day ${item.day}` : ''}</span>`;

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
    <div class="fullscreen-player" role="region" aria-label="全螢幕大字聽力播放器">
      <div>
        <div class="fs-top">
          <div class="fs-progress-group">
            <span class="fs-counter">${bp.index + 1} / ${total}</span>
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
            <button type="button" class="fs-opt-chip ${shuffle ? 'active' : ''}" data-modal-action="fs-toggle-shuffle">
              ${shuffle ? '🔀 隨機順序' : '➡️ 順序播放'}
            </button>
          `
              : ''
          }
          <button type="button" class="fs-opt-chip ${showKanji ? 'active' : ''}" data-modal-action="fs-toggle-kanji">
            ${showKanji ? '顯示漢字' : '純假名'}
          </button>
          <button type="button" class="fs-opt-chip ${rate === 0.75 ? 'active' : ''}" data-modal-action="fs-toggle-rate">
            ${rate === 0.75 ? '🐢 0.75x' : '⏱ 1.0x'}
          </button>
        </div>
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
            ? `<button type="button" class="fs-ctrl-btn ${flagged ? 'flagged' : ''}" data-modal-action="fs-flag" aria-label="${flagged ? '移出弱點池' : '加入弱點池'}">🚩</button>`
            : ''
        }
      </div>
    </div>
  `;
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

  playVocabSequence(bp.playlist, {
    rate: appState.user.settings.speechRate,
    voiceURI: appState.user.settings.voiceURI,
    mode: activeMode,
    startIndex: bp.index,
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
      elPlayerBannerText.textContent = `${modeTag} (${index + 1}/${total})：${label}`;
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
    onComplete: () => {
      releaseWakeLock();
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

function startBlindPlayback(items) {
  if (!isSpeechSupported()) {
    showToast('此瀏覽器不支援語音合成');
    return;
  }
  if (isSequenceActive()) {
    stopBlindPlayback();
    return;
  }
  if (!items || items.length === 0) {
    showToast('目前清單沒有可播放的單字');
    return;
  }

  const playlist = appState.user.settings.blindShuffle ? shuffleItems(items) : [...items];
  appState.blindPlayer = {
    kind: 'vocab',
    title: '單字連播',
    rawItems: [...items],
    playlist,
    index: 0,
    phase: 'ja',
    passNumber: 1,
    blindMask: false,
    peeked: false,
    paused: false,
  };

  openFullscreenPlayerModal();
  runBlindPlaybackFrom(0);
}

function startSentencePlayback(items, startIndex = 0, { openFullscreen = true } = {}) {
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

  const isSlow = appState.user.settings.speechRate === 0.75;
  elBtnToggleRate.classList.toggle('rate-slow', isSlow);
  elBtnToggleRate.setAttribute('aria-pressed', String(isSlow));
  elLabelSpeechRate.textContent = isSlow ? '0.75x 慢速' : '1.0x 正常';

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
  const hits = appState.user.weakProgress[vocabId] || 0;
  return `
    <span class="weak-dots" title="清剿進度 ${hits}/3" aria-label="弱點清剿進度 ${hits} / 3">
      <span class="weak-dot ${hits >= 1 ? 'filled' : ''}"></span>
      <span class="weak-dot ${hits >= 2 ? 'filled' : ''}"></span>
      <span class="weak-dot ${hits >= 3 ? 'filled' : ''}"></span>
    </span>
  `;
}

function renderVocabItemHtml(v, { showDayTag = false, viewMode = 'compact', showWeakDots = false } = {}) {
  const showKanji = appState.user.settings.showKanji;
  const flagged = isWeakVocab(v.id);
  const expanded = appState.expandedVocabIds.has(v.id);
  const playing = appState.playingVocabId === v.id;
  const isMed = v.track === 'medical';
  const kanjiHtml =
    showKanji && v.kanji && v.kanji !== v.kana
      ? `<span class="vocab-kanji">（${escapeHtml(v.kanji)}）</span>`
      : '';
  const exampleText = showKanji ? v.exampleJa : v.exampleKana;

  return `
    <article class="vocab-item ${isMed ? 'medical' : 'life'} mode-${viewMode} ${expanded ? 'expanded' : ''} ${playing ? 'is-playing' : ''}" data-vocab-id="${escapeHtml(v.id)}">
      <div class="vocab-main" data-action="toggle-expand" data-id="${escapeHtml(v.id)}">
        <button type="button" class="icon-btn speak-btn" data-action="speak" data-text="${escapeHtml(v.kana)}" data-vocab-id="${escapeHtml(v.id)}" data-track="${escapeHtml(v.track)}" data-day="${v.day || appState.user.currentDay}" aria-label="播放 ${escapeHtml(v.kana)} 發音">🔊</button>
        <div class="vocab-text">
          <div class="vocab-badges">
            <span class="track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療' : '生活'}</span>
            ${showDayTag ? `<span class="day-mini-tag">Day ${v.day}</span>` : ''}
            ${showWeakDots ? renderWeakDotsHtml(v.id) : ''}
          </div>
          <div class="vocab-top-line">
            <span class="vocab-kana">${escapeHtml(v.kana)}</span>
            ${kanjiHtml}
          </div>
          <div class="vocab-meaning">${escapeHtml(v.meaning)}</div>
          <div class="vocab-note">${escapeHtml(v.note)}</div>
          ${!expanded ? '<div class="vocab-expand-hint">點擊展開口語例句 ▾</div>' : ''}
        </div>
        <button type="button" class="icon-btn flag-btn ${flagged ? 'flagged' : ''}" data-action="toggle-weak-vocab" data-id="${escapeHtml(v.id)}" aria-label="${flagged ? '取消不熟標記' : '標記為不熟'}" aria-pressed="${flagged}">🚩</button>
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

function renderAdventurerCardHtml() {
  const lv = getLevelInfo(appState.user.xp);
  const title = getActiveTitle(appState.user);
  const streak = appState.user.streak;
  const bubble = appState.advBubble;

  return `
    <section class="adventurer-card" id="adventurer-card">
      <div class="adventurer-row">
        <button type="button" class="adventurer-stage" id="adventurer-stage" data-action="tap-adventurer" aria-label="點擊與冒險者互動說話">
          ${renderAdventurerSVG(appState.user.rpg.equipped, appState.advMood)}
          <span class="adv-tap-hint">點我說話</span>
        </button>
        <div class="adventurer-info">
          <div class="adv-top-line">
            <div class="adv-title-wrap">
              <span class="adv-lv-badge">Lv.${lv.level}</span>
              <span class="adv-title-text">${escapeHtml(title)}</span>
            </div>
            <button type="button" class="bag-btn" data-action="open-bag">🎒 裝備背包</button>
          </div>
          <div class="adv-xp-row" title="累計 ${lv.totalXp} XP">
            <div class="adv-xp-track">
              <div class="adv-xp-fill" style="width:${lv.pct}%"></div>
            </div>
            <span class="adv-xp-num">${lv.currentXp}/${lv.nextXp} XP</span>
          </div>
          <div class="adv-stats-row">
            <span class="adv-stat-pill streak">🔥 連勝 ${streak.count} 天</span>
            <span class="adv-stat-pill shield" title="每連續學習 5 天送 1 張，斷簽時自動消耗保住連勝">🛡️ 休診護盾 ${streak.shields}</span>
          </div>
        </div>
      </div>

      ${
        bubble
          ? `
        <div class="adv-bubble ${bubble.flipped ? 'flipped' : ''}" data-action="flip-bubble" role="button" tabindex="0">
          <div class="adv-bubble-jp">💬 ${escapeHtml(bubble.kana)}</div>
          ${
            bubble.flipped
              ? `<div class="adv-bubble-zh">${escapeHtml(bubble.zh)}</div>`
              : '<div class="adv-bubble-hint">👆 點擊氣泡翻面看中文意思</div>'
          }
        </div>
      `
          : ''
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
          <span>聽音快篩 ≥80% (+25)</span>
        </button>
        <button type="button" class="quest-item ${t.aiCopied ? 'done' : ''}" data-action="quest-ai">
          <span class="quest-check">${t.aiCopied ? '✓' : ''}</span>
          <span>複製 AI 對練 (+25)</span>
        </button>
      </div>
    </section>
  `;
}

/* ==========================================================================
   5 個分頁渲染器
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
  const weakCountToday = dayData.vocab.filter((v) => isWeakVocab(v.id)).length;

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

  elMain.innerHTML = `
    <!-- 頂部精巧 RPG 冒險者卡片 -->
    ${renderAdventurerCardHtml()}

    <!-- ⚡ 每日 4 格微任務 XP 條 -->
    ${renderDailyQuestsHtml(dayNum)}

    <!-- 當日雙軌總覽 -->
    <section class="hero-card">
      <span class="phase-label">第 ${dayData.phase} 階段｜${escapeHtml(dayData.phaseName)}</span>
      <h2 class="hero-day-title">Day ${dayData.day}：${escapeHtml(dayData.title)}</h2>
      <div class="track-summary-list">
        <div class="track-summary-item">
          <span class="track-tag life">生活</span>
          <span>${escapeHtml(dayData.lifeTopic)}</span>
        </div>
        <div class="track-summary-item">
          <span class="track-tag medical">醫療</span>
          <span>${escapeHtml(dayData.medicalTopic)}</span>
        </div>
      </div>
    </section>

    <!-- 今日單字表快速入口與聽音快篩 -->
    <section class="vocab-entry-card">
      <div class="vocab-entry-top">
        <h3 class="section-title">📚 今日核心單字（${dayData.vocab.length} 詞）</h3>
        <span class="section-sub">點擊進完整單字表</span>
      </div>
      <div class="vocab-entry-stats">
        <span class="stat-chip life">軌道 A 生活 ${lifeCount} 詞</span>
        <span class="stat-chip medical">軌道 B 醫療 ${medCount} 詞</span>
        ${weakCountToday > 0 ? `<span class="stat-chip weak">紅燈不熟 ${weakCountToday} 詞</span>` : ''}
      </div>
      <div class="vocab-entry-actions">
        <button type="button" class="btn btn-primary" data-action="open-today-vocab">開啟今日單字表</button>
        <button type="button" class="btn btn-secondary" data-action="blind-play" data-source="today" data-default-label="🎧 今日連續盲聽">🎧 今日連續盲聽</button>
      </div>
      <button type="button" class="btn btn-life btn-block vocab-quiz-cta" data-action="start-daily-quiz">
        🎧 開始今日聽音快篩（純聽力 4 選 1）
      </button>
    </section>

    <!-- 今日句型積木 -->
    <section class="section-block">
      <div class="section-head">
        <h3 class="section-title">🧩 今日句型積木（${dayData.patterns.length} 組）</h3>
        <span class="section-sub">生活＋醫療雙例句</span>
      </div>
      ${dayData.patterns.map((p) => renderPatternCardHtml(p)).join('')}
    </section>

    <!-- 今日實戰對話與短段落（盲聽專區） -->
    ${
      Array.isArray(dayData.dialogues) && dayData.dialogues.length > 0
        ? `
      <section class="section-block">
        <div class="section-head">
          <h3 class="section-title">🎭 今日對話與短段落（盲聽實戰）</h3>
          <span class="section-sub">串聯今日核心詞彙</span>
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

    <div class="vocab-meta-bar">
      <span>顯示 <strong>${filtered.length}</strong> 詞（點擊可展開例句）</span>
      <button type="button" class="blind-play-btn" data-action="blind-play" data-source="vocab" data-default-label="▶ 本頁連續盲聽">▶ 本頁連續盲聽</button>
    </div>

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
                  <div><strong>生活：</strong>${escapeHtml(d.lifeTopic)}</div>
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
        <h2 class="section-title">🗺️ 30 天雙軌衝刺路線</h2>
        <span class="section-sub"><strong>${completedCount}</strong> / 30 天（${pct}%）</span>
      </div>
      <div class="map-progress-bar">
        <div class="map-progress-fill" style="width:${pct}%"></div>
      </div>
    </section>
    ${phasesHtml}
  `;
}

function getFilteredWeakVocab() {
  const allVocab = getAllLoadedVocab();
  const byId = new Map(allVocab.map((v) => [v.id, v]));
  let ordered = appState.user.weakVocabIds.map((id) => byId.get(id)).filter(Boolean);
  if (appState.weakFilterTrack !== 'all') {
    ordered = ordered.filter((v) => v.track === appState.weakFilterTrack);
  }
  return ordered;
}

async function renderWeakTab() {
  await loadAllAvailableDays();
  const weakVocab = getFilteredWeakVocab();
  const allWeakVocabUnfiltered = (() => {
    const byId = new Map(getAllLoadedVocab().map((v) => [v.id, v]));
    return appState.user.weakVocabIds.map((id) => byId.get(id)).filter(Boolean);
  })();

  const allPatternsById = new Map(getAllLoadedPatterns().map((p) => [p.id, p]));
  const weakPatterns = appState.user.weakPatternIds.map((id) => allPatternsById.get(id)).filter(Boolean);

  const speedId = appState.user.settings.aiSpeedPreset || 'ultra_slow';
  const weakPromptText =
    allWeakVocabUnfiltered.length > 0 ? buildWeakPoolPrompt(allWeakVocabUnfiltered, speedId) : '';

  elMain.innerHTML = `
    <div class="toolbar-card">
      <div class="toolbar-row">
        <div class="pill-group" role="group" aria-label="弱點軌道篩選">
          <button type="button" class="filter-pill ${appState.weakFilterTrack === 'all' ? 'active' : ''}" data-action="weak-track" data-track="all">全部 (${allWeakVocabUnfiltered.length})</button>
          <button type="button" class="filter-pill life ${appState.weakFilterTrack === 'life' ? 'active' : ''}" data-action="weak-track" data-track="life">生活</button>
          <button type="button" class="filter-pill medical ${appState.weakFilterTrack === 'medical' ? 'active' : ''}" data-action="weak-track" data-track="medical">醫療</button>
        </div>
      </div>
      <div class="toolbar-row" style="flex-direction:column;align-items:stretch;">
        <button type="button" class="btn btn-primary btn-block" data-action="start-weak-purge">⚔️ 弱點清剿挑戰（答對 3 次自動消滅紅燈）</button>
        <button type="button" class="btn btn-secondary btn-block" data-action="open-print-weak">🖨️ 印成 A4 單字表（16 詞）</button>
        <button type="button" class="btn btn-secondary btn-block" data-action="blind-play" data-source="weak" data-default-label="🎧 連續播放（通勤盲聽模式｜每詞 2 遍）">🎧 連續播放（通勤盲聽模式｜每詞 2 遍）</button>
        <button type="button" class="btn btn-life btn-block" data-action="copy-weak-prompt">📋 一鍵複製【弱點總複習】AI 語音 Prompt</button>
        <button type="button" class="btn btn-secondary btn-block" data-action="copy-weak-dialogue-prompt">🎭 複製【弱點串燒對話】AI Prompt（把紅燈詞編進對話）</button>
      </div>
      ${
        weakPromptText
          ? `
        <details class="prompt-preview-details">
          <summary>
            <span>預覽弱點總複習 Prompt（自動取最近最多 15 詞）</span>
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
        <h3 class="section-title">🚩 不熟單字（${weakVocab.length} 詞）</h3>
        <span class="section-sub">集滿 3 顆綠點自動移除</span>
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
          <h3 class="empty-state-title">目前沒有紅燈單字</h3>
          <p class="empty-state-desc">在「單字表」點擊 🚩 或在「聽音快篩」答錯的單字，都會自動收集到這裡進行 3 連勝清剿！</p>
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

  elMain.innerHTML = `
    <section class="section-block">
      <h2 class="section-title" style="margin-bottom:10px;">⚙️ 學習與語音偏好</h2>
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
            <div class="setting-hint">聽不清楚連音時可切 0.75x 慢速拆解</div>
          </div>
          <button type="button" class="btn btn-secondary" data-action="setting-toggle-rate">
            ${rate === 0.75 ? '0.75x 慢速' : '1.0x 正常'}
          </button>
        </div>

        <div class="voice-test-row">
          <div>
            <div class="setting-label">日語語音引擎（Web Speech API）</div>
            <div class="setting-hint">已偵測到 ${voices.length} 個日語語音（系統共 ${debug.totalVoices} 個語音）。${debugLine}</div>
          </div>
          <select id="settings-voice-select" class="select-input" aria-label="選擇日語語音引擎">
            ${voiceOptions}
          </select>
          <div class="backup-actions" style="margin-top:2px;">
            <button type="button" class="btn btn-primary" data-action="test-voice">🔊 試聽日語語音</button>
            <button type="button" class="btn btn-secondary" data-action="reload-voices">🔄 重新偵測語音</button>
          </div>
          <div class="setting-hint">
            💡 手機無聲排查：① iPhone 請關閉側邊靜音鍵並用 <strong>Safari</strong> 開啟；② 試著把上方選單改選「系統預設 ja-JP」或本機 Kyoko / Haruka；③ Android 請確認已下載日語語音包。
          </div>
        </div>
      </div>
    </section>

    <section class="section-block">
      <h2 class="section-title" style="margin-bottom:10px;">💾 進度與 RPG 裝備備份</h2>
      <div class="card">
        <p class="setting-hint" style="margin-top:0;">
          已保存：打卡 <strong>${appState.user.completedDays.length} 天</strong>、Lv.<strong>${lv.level}</strong>（${lv.totalXp} XP）、連勝 <strong>${appState.user.streak.count} 天</strong>、休診護盾 <strong>${appState.user.streak.shields} 張</strong>、紅燈弱點 <strong>${appState.user.weakVocabIds.length} 詞</strong>、神秘收藏 <strong>${appState.user.rpg.unlockedHiddenIds.length} 件</strong>。匯出 JSON 會一併完整備份！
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

  const dayOptionsHtml = [
    `<option value="all" ${selectedDayVal === 'all' ? 'selected' : ''}>全部已開放（Day 1–${availableDays[availableDays.length - 1] || 1}）</option>`,
    ...availableDays.map((d) => {
      const meta = appState.syllabus.days.find((x) => x.day === d);
      return `<option value="${d}" ${selectedDayVal === String(d) ? 'selected' : ''}>Day ${d}：${escapeHtml(meta?.title || '')}</option>`;
    }),
  ].join('');

  const cardsHtml = filtered
    .map((v, idx) => {
      const isMed = v.track === 'medical';
      const flagged = isWeakVocab(v.id);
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
                ${showDayTag ? `<span class="day-mini-tag">Day ${v.day}</span>` : ''}
              </div>
              <div class="vocab-top-line">
                <span class="vocab-kana">${escapeHtml(v.kana)}</span>
                ${kanjiHtml}
              </div>
              <div class="vocab-meaning">${escapeHtml(v.meaning)}</div>
            </div>
            <button type="button" class="icon-btn flag-btn ${flagged ? 'flagged' : ''}" data-action="toggle-weak-vocab" data-id="${escapeHtml(v.id)}" aria-label="${flagged ? '取消不熟標記' : '標記為不熟'}" aria-pressed="${flagged}">🚩</button>
          </div>
          <div class="sentence-ex-box">
            <div class="sentence-ex-label">💬 簡單例句</div>
            <div class="example-jp">${escapeHtml(exJp)}</div>
            <div class="example-zh">${escapeHtml(v.exampleZh)}</div>
          </div>
        </article>
      `;
    })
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
      <div class="toolbar-row">
        <button type="button" class="btn btn-secondary" style="flex:1;padding:7px 8px;font-size:12.5px;" data-action="sentence-toggle-mode">
          ${getSentenceModeLabel(sentenceMode)}
        </button>
        <button type="button" class="btn btn-secondary" style="flex:1;padding:7px 8px;font-size:12.5px;" data-action="sentence-toggle-shuffle">
          ${shuffle ? '🔀 隨機順序' : '➡️ 順序播放'}
        </button>
      </div>
      <div class="toolbar-row">
        <button type="button" class="btn btn-primary btn-block" data-action="start-sentence-play">
          🎧 全螢幕大字連播（共 ${filtered.length} 組：詞 → 中 → 簡單例句）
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
   Modal 系統：裝備背包 / 聽音快篩與弱點清剿 / 神秘寶箱
   ========================================================================== */

function clearQuizTimer() {
  if (appState.quiz?.timerId) {
    clearInterval(appState.quiz.timerId);
    appState.quiz.timerId = null;
  }
}

function closeModal() {
  clearQuizTimer();
  appState.activeModal = null;
  appState.quiz = null;
  appState.chestReward = null;
  appState.printModal = null;
  elModalRoot.classList.add('hidden');
  elModalRoot.innerHTML = '';
}

function openBagModal() {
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
              <div class="equip-desc">在聽音快篩拿到 90% 以上或完成每日 4 格任務，有機率開啟神秘寶箱獲得！</div>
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
        <h2 class="modal-title">🎒 冒險者裝備背包（${totalUnlocked}/${EQUIPMENT_CATALOG.length}）</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <div class="bag-preview-box">
          <div class="bag-preview-avatar">
            ${renderAdventurerSVG(appState.user.rpg.equipped, 'happy')}
          </div>
          <div>
            <div class="adv-lv-badge" style="display:inline-block;margin-bottom:4px;">Lv.${lv.level}｜${escapeHtml(title)}</div>
            <div class="setting-hint">每件裝備都是日文單字卡，點左側 🔊 就能直接聽發音！</div>
          </div>
        </div>
        <div class="bag-slot-tabs">${slotTabsHtml}</div>
        <div class="equip-list">${itemsHtml}</div>
      </div>
    </div>
  `;
}

/* ---------- 聽音快篩挑戰 & 弱點 3 連勝清剿 Modal ---------- */

function startQuizModal(mode, targetVocab, distractorPool) {
  if (!targetVocab || targetVocab.length === 0) {
    showToast('目前沒有可測驗的單字');
    return;
  }
  stopBlindPlayback();
  const questionCount = mode === 'weak' ? Math.min(8, targetVocab.length) : Math.min(8, targetVocab.length);
  const questions = buildAudioQuizQuestions(targetVocab, distractorPool, questionCount);

  appState.activeModal = 'quiz';
  appState.quiz = {
    mode, // 'daily' | 'weak'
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
    pendingChest: null,
    timeLeft: 12,
    timerId: null,
  };

  elModalRoot.classList.remove('hidden');
  renderQuizModal();
  playCurrentQuizAudio(appState.user.settings.speechRate);
  startQuizTimer();
}

function startQuizTimer() {
  clearQuizTimer();
  if (!appState.quiz || appState.quiz.finished || appState.quiz.answered) return;
  appState.quiz.timeLeft = 12;
  appState.quiz.timerId = setInterval(() => {
    if (!appState.quiz || appState.quiz.answered || appState.quiz.finished) {
      clearQuizTimer();
      return;
    }
    appState.quiz.timeLeft = Math.max(0, +(appState.quiz.timeLeft - 0.2).toFixed(1));
    const fill = document.getElementById('quiz-timer-fill');
    if (fill) {
      fill.style.width = `${Math.round((appState.quiz.timeLeft / 12) * 100)}%`;
    }
    if (appState.quiz.timeLeft <= 0) {
      clearQuizTimer();
      submitQuizAnswer(-1); // 逾時視同答錯
    }
  }, 200);
}

function playCurrentQuizAudio(rate) {
  const q = appState.quiz?.questions[appState.quiz.index];
  if (!q) return;
  speakText(q.vocab.kana, {
    rate: rate || appState.user.settings.speechRate,
    voiceURI: appState.user.settings.voiceURI,
  });
}

function submitQuizAnswer(optIndex) {
  const quiz = appState.quiz;
  if (!quiz || quiz.answered || quiz.finished) return;
  clearQuizTimer();

  const current = quiz.questions[quiz.index];
  const chosen = optIndex >= 0 ? current.options[optIndex] : null;
  const isCorrect = Boolean(chosen && chosen.isCorrect);

  quiz.answered = true;
  quiz.selectedIdx = optIndex;
  quiz.lastMasteredWord = null;

  if (isCorrect) {
    quiz.score += 1;
    quiz.combo += 1;
    quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo);

    if (quiz.mode === 'weak') {
      const id = current.vocab.id;
      const nextHits = (appState.user.weakProgress[id] || 0) + 1;
      if (nextHits >= 3) {
        // 3 連勝清剿通關！
        const idx = appState.user.weakVocabIds.indexOf(id);
        if (idx >= 0) appState.user.weakVocabIds.splice(idx, 1);
        delete appState.user.weakProgress[id];
        appState.user.xp += 15;
        quiz.masteredCount += 1;
        quiz.lastMasteredWord = current.vocab;
        touchActivityAndNotify();
        persistUser();
      } else {
        appState.user.weakProgress[id] = nextHits;
        persistUser();
      }
    }
  } else {
    quiz.combo = 0;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([60, 40, 60]);
      } catch {
        // ignore
      }
    }
    // 答錯自動加入弱點池並重唸一次正確發音
    addWeakVocabAuto(current.vocab.id);
    playCurrentQuizAudio(0.75);
  }

  renderQuizModal();
}

function nextQuizStep() {
  const quiz = appState.quiz;
  if (!quiz) return;
  if (quiz.index + 1 < quiz.questions.length) {
    quiz.index += 1;
    quiz.answered = false;
    quiz.selectedIdx = -1;
    quiz.lastMasteredWord = null;
    renderQuizModal();
    playCurrentQuizAudio(appState.user.settings.speechRate);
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
  touchActivityAndNotify();

  if (quiz.mode === 'daily') {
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
}

function renderQuizModal() {
  const quiz = appState.quiz;
  if (!quiz) return;
  const showKanji = appState.user.settings.showKanji;
  const titleText = quiz.mode === 'weak' ? '⚔️ 弱點清剿挑戰' : '🎧 今日聽音快篩';

  if (quiz.finished) {
    const pct = Math.round((quiz.score / quiz.questions.length) * 100);
    const passed = pct >= 80;
    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">${titleText}｜結算</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close-quiz" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <div class="quiz-result-box">
            <div style="font-size:44px;">${passed ? '🏆' : '💪'}</div>
            <div class="quiz-score-big">${pct}%</div>
            <p style="margin:4px 0 12px;font-weight:700;color:var(--ink-secondary);">
              答對 ${quiz.score} / ${quiz.questions.length} 題 ｜ 最高連擊 ${quiz.maxCombo} Combo
            </p>
            ${
              quiz.mode === 'daily' && passed
                ? '<div class="quiz-feedback-box ok" style="margin-bottom:12px;">⚡ 達成 80% 門檻！微任務「聽音快篩」已完成（+25 XP）</div>'
                : quiz.mode === 'weak' && quiz.masteredCount > 0
                  ? `<div class="quiz-feedback-box ok" style="margin-bottom:12px;">🎯 本輪成功消滅 ${quiz.masteredCount} 個紅燈弱點（+${quiz.masteredCount * 15} XP）！</div>`
                  : '<div class="quiz-feedback-box ng" style="margin-bottom:12px;">答錯的單字已自動加入「弱點池」，隨時可回來清剿複習！</div>'
            }
            ${
              quiz.pendingChest
                ? `<button type="button" class="btn btn-primary btn-block" style="margin-bottom:8px;" data-modal-action="open-pending-chest">🎁 發現神秘寶箱！點我開啟</button>`
                : ''
            }
            <button type="button" class="btn btn-secondary btn-block" data-modal-action="close-quiz">返回學習頁面</button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const current = quiz.questions[quiz.index];
  const v = current.vocab;
  const kanjiPart = showKanji && v.kanji && v.kanji !== v.kana ? `（${escapeHtml(v.kanji)}）` : '';

  const optionsHtml = current.options
    .map((opt, idx) => {
      let cls = '';
      if (quiz.answered) {
        if (opt.isCorrect) cls = 'correct';
        else if (idx === quiz.selectedIdx) cls = 'wrong';
      }
      return `
        <button type="button" class="quiz-opt-btn ${cls}" data-modal-action="quiz-answer" data-idx="${idx}" ${quiz.answered ? 'disabled' : ''}>
          ${escapeHtml(opt.meaning)}
        </button>
      `;
    })
    .join('');

  let feedbackHtml = '';
  if (quiz.answered) {
    const isCorrect = quiz.selectedIdx >= 0 && current.options[quiz.selectedIdx]?.isCorrect;
    if (quiz.lastMasteredWord) {
      feedbackHtml = `
        <div class="quiz-feedback-box ok">
          🎉 <strong>已完全掌握！</strong>「${escapeHtml(v.kana)}${kanjiPart}」累計答對 3 次，已自動移出弱點池並獲得 <strong>+15 XP</strong>！
        </div>
      `;
    } else if (isCorrect) {
      const weakNote =
        quiz.mode === 'weak'
          ? `（清剿進度 ${appState.user.weakProgress[v.id] || 0}/3）`
          : '';
      feedbackHtml = `
        <div class="quiz-feedback-box ok">
          ✅ 答對了！<strong>${escapeHtml(v.kana)}${kanjiPart}</strong>＝${escapeHtml(v.meaning)} ${weakNote}
        </div>
      `;
    } else {
      feedbackHtml = `
        <div class="quiz-feedback-box ng">
          ❌ 正確答案：<strong>${escapeHtml(v.kana)}${kanjiPart}</strong>＝${escapeHtml(v.meaning)}<br/>
          <span style="font-size:12px;">已自動用慢速重唸一次，並加入「弱點池」加強複習 🚩</span>
        </div>
      `;
    }
  }

  elModalRoot.innerHTML = `
    <div class="modal-sheet">
      <div class="modal-header">
        <h2 class="modal-title">${titleText}</h2>
        <button type="button" class="modal-close-btn" data-modal-action="close-quiz" aria-label="關閉">✕</button>
      </div>
      <div class="modal-body">
        <div class="quiz-topbar">
          <span>第 ${quiz.index + 1} / ${quiz.questions.length} 題</span>
          <span class="combo-pill">🔥 ${quiz.combo} Combo</span>
        </div>
        <div class="quiz-timer-track">
          <div class="quiz-timer-fill" id="quiz-timer-fill" style="width:${Math.round((quiz.timeLeft / 12) * 100)}%"></div>
        </div>

        <div class="quiz-audio-panel">
          <div style="font-size:13px;font-weight:700;color:var(--ink-secondary);">
            ${quiz.answered ? `${escapeHtml(v.kana)}${kanjiPart}` : '👂 仔細聽日語發音，選出正確中文意思'}
          </div>
          <div class="quiz-audio-btns">
            <button type="button" class="btn btn-primary" data-modal-action="quiz-replay" data-rate="1">🔊 重聽</button>
            <button type="button" class="btn btn-secondary" data-modal-action="quiz-replay" data-rate="0.75">🐢 0.75x 慢速</button>
          </div>
        </div>

        <div class="quiz-options">${optionsHtml}</div>
        ${feedbackHtml}

        ${
          quiz.answered
            ? `<button type="button" class="btn btn-primary btn-block" style="margin-top:12px;" data-modal-action="quiz-next">${quiz.index + 1 < quiz.questions.length ? '下一題 →' : '查看成績結算'}</button>`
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

function getSortedWeakVocabForPrint() {
  const allVocab = getAllLoadedVocab();
  const byId = new Map(allVocab.map((v) => [v.id, v]));

  // weakVocabIds 採 unshift 紀錄，index 越小代表越近期加入
  const weakItems = appState.user.weakVocabIds
    .map((id, weakIdx) => {
      const v = byId.get(id);
      if (!v) return null;
      const hits = appState.user.weakProgress[id] || 0;
      return { ...v, _hits: hits, _weakIdx: weakIdx, _isWeak: true };
    })
    .filter(Boolean);

  weakItems.sort((a, b) => {
    if (a._hits !== b._hits) return a._hits - b._hits; // 0 綠點 > 1 綠點 > 2 綠點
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
    _hits: 0,
    _isWeak: false,
  }));
}

function buildA4SheetHtml(items, opts) {
  const now = new Date();
  const dateLabel = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;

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
    const kanjiHtml =
      opts.showKanji && v.kanji && v.kanji !== v.kana
        ? `<span class="a4-kanji">（${escapeHtml(v.kanji)}）</span>`
        : '';

    const dotsHtml = `
      <span class="a4-dots" aria-label="進度 ${hits}/3">
        <span class="a4-dot ${hits >= 1 ? 'filled' : ''}"></span>
        <span class="a4-dot ${hits >= 2 ? 'filled' : ''}"></span>
        <span class="a4-dot ${hits >= 3 ? 'filled' : ''}"></span>
      </span>
    `;

    slots.push(`
      <div class="a4-card ${isMed ? 'medical' : 'life'}">
        <div class="a4-card-meta">
          ${dotsHtml}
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
        <div class="a4-header-title">弱點急救單字表（優先綠點最少 16 詞）</div>
        <div class="a4-header-date">${dateLabel}</div>
      </div>
      <div class="a4-grid">
        ${slots.join('')}
      </div>
    </div>
  `;
}

async function openPrintWeakModal() {
  await loadAllAvailableDays();
  const baseWeak = getSortedWeakVocabForPrint();
  const excludeIds = new Set(baseWeak.map((v) => v.id));
  const fillerWords = pickRandomFillerVocab(excludeIds, Math.max(0, 16 - baseWeak.length));

  appState.activeModal = 'print';
  appState.printModal = {
    showKanji: appState.user.settings.showKanji,
    showMeaning: true,
    mono: false,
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
  let masteredCount = 0;
  let xpEarned = 0;

  for (const item of pm.baseWeak) {
    const idx = appState.user.weakVocabIds.indexOf(item.id);
    if (idx < 0) continue;

    updatedCount += 1;
    const nextHits = (appState.user.weakProgress[item.id] || 0) + 1;
    if (nextHits >= 3) {
      appState.user.weakVocabIds.splice(idx, 1);
      delete appState.user.weakProgress[item.id];
      appState.user.xp += 15;
      masteredCount += 1;
      xpEarned += 15;
      item._hits = 3;
    } else {
      appState.user.weakProgress[item.id] = nextHits;
      item._hits = nextHits;
    }
  }

  pm.appliedBatchGreen = true;

  if (updatedCount > 0) {
    touchActivityAndNotify();
    persistUser();
  }

  renderPrintWeakModal();

  if (masteredCount > 0) {
    showToast(
      `已為 ${updatedCount} 個單字綠點 +1！（其中 ${masteredCount} 個已完全掌握，獲得 +${xpEarned} XP 🎉）`,
      4200
    );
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
  appState.user.settings.speechRate = appState.user.settings.speechRate === 1.0 ? 0.75 : 1.0;
  persistUser();
  if (appState.activeTab === 'settings') renderSettingsTab();
  showToast(`語速已切換為 ${appState.user.settings.speechRate === 0.75 ? '0.75x 慢速' : '1.0x 正常'}`);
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

  if (act === 'fs-toggle-shuffle' && appState.blindPlayer) {
    appState.user.settings.blindShuffle = !appState.user.settings.blindShuffle;
    persistUser();
    appState.blindPlayer.playlist = appState.user.settings.blindShuffle
      ? shuffleItems(appState.blindPlayer.rawItems)
      : [...appState.blindPlayer.rawItems];
    appState.blindPlayer.index = 0;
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
    appState.user.settings.speechRate = appState.user.settings.speechRate === 1.0 ? 0.75 : 1.0;
    persistUser();
    if (!appState.blindPlayer.paused) {
      runBlindPlaybackFrom(appState.blindPlayer.index);
    } else {
      renderFullscreenPlayerModal();
    }
    return;
  }

  if (act === 'fs-prev' && appState.blindPlayer) {
    const prevIdx =
      (appState.blindPlayer.index - 1 + appState.blindPlayer.playlist.length) %
      appState.blindPlayer.playlist.length;
    runBlindPlaybackFrom(prevIdx);
    return;
  }

  if (act === 'fs-next' && appState.blindPlayer) {
    const nextIdx = (appState.blindPlayer.index + 1) % appState.blindPlayer.playlist.length;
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

  if (act === 'fs-flag' && appState.blindPlayer) {
    const cur = appState.blindPlayer.playlist[appState.blindPlayer.index];
    if (cur) {
      toggleWeakVocab(cur.id);
      renderFullscreenPlayerModal();
    }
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
    persistUser();
    renderBagModal();
    showToast('已換上新裝備 ✨');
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
    appState.advBubble = { kana: line.kana, zh: line.zh, flipped: false };

    await renderTodayTab();
    const stage = document.getElementById('adventurer-stage');
    if (stage) {
      stage.classList.add('bounce');
      if (appState.advBounceTimer) clearTimeout(appState.advBounceTimer);
      appState.advBounceTimer = setTimeout(() => stage.classList.remove('bounce'), 380);
    }
    handleSpeakSingle(line.kana, null);
    return;
  }

  if (action === 'flip-bubble') {
    if (appState.advBubble) {
      appState.advBubble.flipped = !appState.advBubble.flipped;
      await renderTodayTab();
    }
    return;
  }

  if (action === 'open-bag') {
    openBagModal();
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

  if (action === 'quest-quiz' || action === 'start-daily-quiz') {
    const dayData = appState.daysCache.get(appState.user.currentDay) || (await loadDayData(appState.user.currentDay));
    if (!dayData) return;
    startQuizModal('daily', dayData.vocab, dayData.vocab);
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
      showToast('弱點池目前是空的！先去單字表標記 🚩 或做聽音快篩吧');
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

  if (action === 'toggle-weak-vocab') {
    e.stopPropagation();
    toggleWeakVocab(actionEl.dataset.id);
    if (appState.activeTab === 'weak') {
      await renderWeakTab();
    } else {
      const flagged = isWeakVocab(actionEl.dataset.id);
      actionEl.classList.toggle('flagged', flagged);
      actionEl.setAttribute('aria-pressed', String(flagged));
    }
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
    if (appState.activeTab === 'vocab') await renderVocabTab();
    else if (appState.activeTab === 'weak') await renderWeakTab();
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

  if (action === 'blind-play') {
    const source = actionEl.dataset.source;
    let items = [];
    if (source === 'today') {
      const dayData = appState.daysCache.get(appState.user.currentDay) || (await loadDayData(appState.user.currentDay));
      items = dayData ? dayData.vocab : [];
    } else if (source === 'vocab') {
      items = getFilteredVocabList();
    } else if (source === 'weak') {
      items = getFilteredWeakVocab();
    }
    startBlindPlayback(items);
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
    const byId = new Map(getAllLoadedVocab().map((v) => [v.id, v]));
    const weakList = appState.user.weakVocabIds.map((id) => byId.get(id)).filter(Boolean);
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
    const sortedWeak = getSortedWeakVocabForPrint();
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
    appState.user.settings.speechRate = appState.user.settings.speechRate === 1.0 ? 0.75 : 1.0;
    persistUser();
    renderSettingsTab();
    return;
  }

  if (action === 'test-voice') {
    handleSpeakSingle('こんにちは、今日はどうされましたか？', actionEl);
    return;
  }

  if (action === 'reload-voices') {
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
    const ok1 = window.confirm('確定要清除所有學習打卡紀錄、XP、裝備與弱點標記嗎？');
    if (!ok1) return;
    const ok2 = window.confirm('再次確認：此動作無法復原，確定重置？');
    if (!ok2) return;
    stopBlindPlayback();
    appState.user = resetState();
    appState.expandedVocabIds.clear();
    appState.advBubble = null;
    updateHeaderAndBadges();
    renderSettingsTab();
    showToast('已重置所有本機學習資料');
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
    appState.user.settings.voiceURI = e.target.value;
    persistUser();
    showToast('已更新語音引擎設定');
  }
});

elMain.addEventListener('input', async (e) => {
  if (e.target.id === 'vocab-search-input') {
    const pos = e.target.selectionStart;
    appState.vocabSearch = e.target.value;
    await renderVocabTab();
    const nextInput = document.getElementById('vocab-search-input');
    if (nextInput) {
      nextInput.focus();
      if (typeof pos === 'number') nextInput.setSelectionRange(pos, pos);
    }
  }
});

elImportFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const restored = parseImportedJSON(text);
    appState.user = saveState(restored);
    updateHeaderAndBadges();
    renderSettingsTab();
    showToast('學習進度與 RPG 裝備還原成功 🎉');
  } catch (err) {
    showToast(`匯入失敗：${err.message}`);
  }
});

/* ==========================================================================
   初始化
   ========================================================================== */

async function bootstrap() {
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
