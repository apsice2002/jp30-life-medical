/**
 * 連續盲聽／例句聽讀／對話盲聽與全螢幕大字播放器控制器
 */

import {
  isSpeechSupported,
  speakText,
  stopSpeech,
  playVocabSequence,
  isSequenceActive,
  resumeSpeechIfPaused,
} from './speech.js';
import { classifyVocab } from './vocabExtend.js';
import { getMnemonicImageUrl } from './mnemonicMedia.js';

export function createPlayerController(ctx) {
  const {
    appState,
    elPlayerBanner,
    elPlayerBannerText,
    elModalRoot,
    escapeHtml,
    showToast,
    persistUser,
    getWeakLevel,
    completeMicroTask,
    renderSettingsTab,
    closeModal,
    onAudioStart,
    onAudioFlush,
    getFocusCountdownLabel,
    getFocusCountdownRemainingSec,
  } = ctx;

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
        onAudioFlush?.({ keepRunning: false });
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
        onAudioFlush?.({ keepRunning: true });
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
    onAudioFlush?.({ keepRunning: false });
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
    const isPortraitDevice = typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
    const wantLandscape = appState.user.settings.blindLandscape !== false;
    const shouldRotate = wantLandscape && isPortraitDevice;
    const isLandscape = wantLandscape || !isPortraitDevice;
    const kanaLen = String(item.kana || '').length;
    const kanaSizeCls = kanaLen >= 11 ? 'len-xl' : kanaLen >= 7 ? 'len-lg' : '';
    const mnImg = !isDialogue ? getMnemonicImageUrl(item.id) : '';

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
        <div class="fs-hero-grid ${mnImg ? 'has-image' : ''}">
          <div class="fs-hero-text">
            ${isDialogue ? `<div class="fs-role-badge">${escapeHtml(item.roleIcon || '💬')} ${escapeHtml(item.role || '')}</div>` : ''}
            <div class="fs-kana ${kanaSizeCls} ${!bp.paused && bp.phase === 'ja' ? 'speaking-ja' : ''}">${escapeHtml(item.kana)}</div>
            ${hasKanji ? `<div class="fs-kanji">${escapeHtml(item.kanji)}</div>` : ''}
            ${isDialogue && showKanji && item.ja && item.ja !== item.kana ? `<div class="fs-kanji">${escapeHtml(item.ja)}</div>` : ''}
            <div class="fs-meaning ${!bp.paused && bp.phase === 'zh' ? 'speaking-zh' : ''}">${escapeHtml(meaningText)}</div>
            ${exampleBoxHtml}
            ${!isSentence && item.note ? `<div class="fs-note">${escapeHtml(item.note)}</div>` : ''}
            ${!isDialogue && item.memoryTip ? `<div class="fs-memory">🧠 ${escapeHtml(item.memoryTip)}</div>` : ''}
          </div>
          ${
            mnImg
              ? `<div class="fs-hero-media"><img src="${escapeHtml(mnImg)}" alt="${escapeHtml(item.kana)}" class="fs-memory-img" loading="lazy" decoding="async" /></div>`
              : ''
          }
        </div>
      `;

    const modeBtnLabel = isSentence ? getSentenceModeLabel(mode) : getBlindModeLabel(mode);
    const modeBtnActive = isSentence ? mode === 'ja2_zh_ex' : mode !== 'ja2';

    elModalRoot.innerHTML = `
      <div class="fullscreen-player ${isLandscape ? 'is-landscape' : ''} ${shouldRotate ? 'is-rotated' : ''} ${isChunkMode ? 'has-chunk-bar' : ''}" role="region" aria-label="全螢幕大字聽力播放器">
        <div class="fs-header">
          <div class="fs-top">
            <div class="fs-progress-group">
              <span class="fs-counter">${counterText}</span>
              ${topTagHtml}
              <span class="fs-phase-badge fs-top-phase ${phaseCls}">${phaseText}</span>
            </div>
            <div class="fs-top-actions">
              <button type="button" class="fs-mini-btn" data-modal-action="fs-toggle-landscape">${wantLandscape ? '📱 直式' : '📱 橫幅'}</button>
              <button type="button" class="fs-mini-btn" data-modal-action="fs-minimize">縮小</button>
              <button type="button" class="fs-mini-btn close" data-modal-action="fs-close">✕ 結束</button>
            </div>
          </div>
          ${chunkBarHtml}
        </div>

        <div class="fs-body">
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
            <button type="button" id="fs-timer-chip" class="fs-opt-chip ${(getFocusCountdownRemainingSec?.() || 0) > 0 ? 'active' : ''}" data-modal-action="fs-cycle-timer">
              ${getFocusCountdownLabel ? getFocusCountdownLabel() : '⏱ 不定時'}
            </button>
          </div>

          <div class="fs-stage">
            <div class="fs-phase-badge fs-stage-phase ${phaseCls}">${phaseText}</div>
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
                <button type="button" class="fs-ctrl-btn" data-modal-action="fs-extend" aria-label="延伸學習此單字" title="延伸學習">✨</button>
                <button type="button" class="fs-ctrl-btn" data-modal-action="fs-feedback" aria-label="回饋此單字記憶法或圖片" title="回饋記憶法／圖片">📝</button>
                <button type="button" class="fs-ctrl-btn ${flagged ? 'flagged' : ''}" data-modal-action="fs-flag" title="點擊切換：非常不熟 🔴 ➔ 很不熟 🟠 ➔ 已會移出" aria-label="切換弱點分級">${weakLv === 2 ? '🔴' : weakLv === 1 ? '🟠' : '🚩'}</button>
              `
                : ''
            }
          </div>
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
    onAudioStart?.();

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
        onAudioFlush?.({ keepRunning: false });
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
        onAudioFlush?.({ keepRunning: false });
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


  return {
    BLIND_CHUNK_SIZE,
    requestWakeLock,
    releaseWakeLock,
    shuffleItems,
    stopBlindPlayback,
    updatePlayingHighlight,
    updateBlindPlayButtons,
    handleSpeakSingle,
    openFullscreenPlayerModal,
    getBlindModeLabel,
    getSentenceModeLabel,
    getChunkRoundsLabel,
    getNextChunkRounds,
    getBlindChunkWindow,
    renderFullscreenPlayerModal,
    getNextSpeechRate,
    getSpeechRateMeta,
    cycleGlobalSpeechRate,
    runBlindPlaybackFrom,
    startBlindPlayback,
    startSentencePlayback,
    startDialoguePlayback,
  };
}
