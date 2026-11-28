/**
 * 30 天日語「生活溝通＋醫療問診聽力」主程式
 */

import {
  loadState,
  saveState,
  exportStateJSON,
  parseImportedJSON,
  resetState,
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
  buildListeningQuizPrompt,
  buildRoleplayPrompt,
  buildWeakPoolPrompt,
  copyToClipboard,
} from './promptBuilder.js';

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
const elBtnStopBanner = document.getElementById('btn-stop-banner');
const elMain = document.getElementById('main-content');
const elBottomNav = document.getElementById('bottom-nav');
const elNavWeakBadge = document.getElementById('nav-weak-badge');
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

function toggleWeakVocab(id) {
  const list = appState.user.weakVocabIds;
  const idx = list.indexOf(id);
  if (idx >= 0) {
    list.splice(idx, 1);
    showToast('已移出弱點池');
  } else {
    list.unshift(id); // 最新標記排在最前面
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

function toggleDayCheckin(dayNum) {
  const list = appState.user.completedDays;
  const idx = list.indexOf(dayNum);
  if (idx >= 0) {
    list.splice(idx, 1);
    showToast(`已取消 Day ${dayNum} 打卡`);
  } else {
    list.push(dayNum);
    showToast(`🎉 Day ${dayNum} 學習打卡完成！`);
  }
  persistUser();
}

function stopBlindPlayback() {
  stopSpeech();
  appState.playingVocabId = null;
  elPlayerBanner.classList.add('hidden');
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
  const active = isSequenceActive();
  document.querySelectorAll('[data-action="blind-play"]').forEach((btn) => {
    btn.classList.toggle('playing', active);
    const defaultText = btn.dataset.defaultLabel || '▶ 本頁連續盲聽';
    btn.textContent = active ? '⏹ 停止盲聽播放' : defaultText;
  });
}

async function handleSpeakSingle(text, triggerBtn) {
  if (!isSpeechSupported()) {
    showToast('此瀏覽器不支援語音合成，請改用 Safari 或 Chrome 開啟', 4000);
    return;
  }
  if (isSequenceActive()) {
    stopBlindPlayback();
  }
  if (triggerBtn) triggerBtn.classList.add('speaking');
  const res = await speakText(text, {
    rate: appState.user.settings.speechRate,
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

  elPlayerBanner.classList.remove('hidden');
  updateBlindPlayButtons();

  playVocabSequence(items, {
    rate: appState.user.settings.speechRate,
    voiceURI: appState.user.settings.voiceURI,
    repeats: 2,
    intervalMs: 1500,
    onItemStart: (item, index, total) => {
      appState.playingVocabId = item.id;
      elPlayerBannerText.textContent = `盲聽 (${index + 1}/${total})：${item.kana} — ${item.meaning}`;
      updatePlayingHighlight();
      updateBlindPlayButtons();
    },
    onComplete: () => {
      appState.playingVocabId = null;
      elPlayerBanner.classList.add('hidden');
      updatePlayingHighlight();
      updateBlindPlayButtons();
      showToast('本輪連續盲聽播放完畢 🎧');
    },
    onStop: () => {
      appState.playingVocabId = null;
      elPlayerBanner.classList.add('hidden');
      updatePlayingHighlight();
      updateBlindPlayButtons();
    },
  });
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

function renderVocabItemHtml(v, { showDayTag = false, viewMode = 'compact' } = {}) {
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
        <button type="button" class="icon-btn speak-btn" data-action="speak" data-text="${escapeHtml(v.kana)}" aria-label="播放 ${escapeHtml(v.kana)} 發音">🔊</button>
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
  const formulaSub = showKanji && p.pattern !== p.kana ? `<div class="pattern-kanji-sub">${escapeHtml(p.kana)}</div>` : '';

  const examplesHtml = p.examples
    .map((ex) => {
      const isMed = ex.track === 'medical';
      const jpLine = showKanji ? ex.ja : ex.kana;
      return `
        <div class="example-box ${isMed ? 'medical' : 'life'}">
          <button type="button" class="icon-btn speak-btn" data-action="speak" data-text="${escapeHtml(ex.kana)}" aria-label="播放例句">🔊</button>
          <div class="example-body">
            <span class="track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療問診' : '生活情境'}</span>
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
      ${examplesHtml}
    </article>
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

  const listeningPrompt = buildListeningQuizPrompt(dayData);
  const roleplayPrompt = buildRoleplayPrompt(dayData);

  const availableDays = getAvailableDayNumbers();
  const prevDay = availableDays.includes(dayNum - 1) ? dayNum - 1 : null;
  const nextDay = availableDays.includes(dayNum + 1) ? dayNum + 1 : null;

  elMain.innerHTML = `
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

    <!-- 今日單字表快速入口 -->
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
    </section>

    <!-- 今日句型積木 -->
    <section class="section-block">
      <div class="section-head">
        <h3 class="section-title">🧩 今日句型積木（${dayData.patterns.length} 組）</h3>
        <span class="section-sub">生活＋醫療雙例句</span>
      </div>
      ${dayData.patterns.map((p) => renderPatternCardHtml(p)).join('')}
    </section>

    <!-- 一鍵複製 AI 語音對練區 -->
    <section class="section-block">
      <div class="section-head">
        <h3 class="section-title">🎙️ 一鍵 AI 語音對練</h3>
        <span class="section-sub">ChatGPT Voice / Gemini Live</span>
      </div>
      <div class="ai-card">
        <p class="ai-desc">點擊下方按鈕自動組裝今日詞彙與情境指令，直接貼到語音 AI 開口練習！</p>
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
            <span>預覽／展開 Prompt 原文（可手動微調）</span>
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

  const weakPromptText = allWeakVocabUnfiltered.length > 0 ? buildWeakPoolPrompt(allWeakVocabUnfiltered) : '';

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
        <button type="button" class="btn btn-primary btn-block" data-action="blind-play" data-source="weak" data-default-label="🎧 連續播放（通勤盲聽模式｜每詞 2 遍）">🎧 連續播放（通勤盲聽模式｜每詞 2 遍）</button>
        <button type="button" class="btn btn-life btn-block" data-action="copy-weak-prompt">📋 一鍵複製【弱點總複習】AI 語音 Prompt</button>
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
        <span class="section-sub">最新標記排最前</span>
      </div>
      ${
        weakVocab.length > 0
          ? `<div class="vocab-list">${weakVocab
              .map((v) => renderVocabItemHtml(v, { showDayTag: true, viewMode: appState.user.settings.vocabViewMode }))
              .join('')}</div>`
          : `
        <div class="empty-state">
          <div class="empty-state-icon">🚩</div>
          <h3 class="empty-state-title">目前沒有紅燈單字</h3>
          <p class="empty-state-desc">在「單字表」中點擊單字右側的 🚩，就能集中到這裡盲聽複習與 AI 抽考。</p>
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
            💡 手機無聲排查：① iPhone 請關閉側邊靜音鍵並用 <strong>Safari</strong> 開啟（勿用 LINE 內建瀏覽器）；② 試著把上方選單改選「系統預設 ja-JP」或本機 Kyoko / Haruka；③ Android 請至系統「文字轉語音」確認已下載日語語音包。
          </div>
        </div>
      </div>
    </section>

    <section class="section-block">
      <h2 class="section-title" style="margin-bottom:10px;">💾 進度備份與還原</h2>
      <div class="card">
        <p class="setting-hint" style="margin-top:0;">
          所有打卡紀錄（已完成 ${appState.user.completedDays.length} 天）與紅燈弱點（單字 ${appState.user.weakVocabIds.length} 詞／句型 ${appState.user.weakPatternIds.length} 組）皆保存在本機瀏覽器。建議定期匯出 JSON 備份，防止清除快取遺失進度。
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
        <p class="setting-hint" style="margin-top:0;">將清除本機所有打卡紀錄、弱點標記與偏好設定，無法復原。</p>
        <button type="button" class="btn btn-danger-outline btn-block" data-action="reset-all">清除全部學習進度</button>
      </div>
    </section>
  `;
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
   事件綁定
   ========================================================================== */

elBtnCheckin.addEventListener('click', () => {
  toggleDayCheckin(appState.user.currentDay);
  if (appState.activeTab === 'map') renderMapTab();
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

// 主內容區事件委派
elMain.addEventListener('click', async (e) => {
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  if (action === 'speak') {
    e.stopPropagation();
    const text = actionEl.dataset.text;
    handleSpeakSingle(text, actionEl);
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

  if (action === 'copy-listening-prompt') {
    const dayData = await loadDayData(appState.user.currentDay);
    if (!dayData) return;
    const ok = await copyToClipboard(buildListeningQuizPrompt(dayData));
    showToast(
      ok
        ? '已複製！請開啟 ChatGPT 語音或 Gemini Live 貼上開始練習'
        : '複製失敗，請展開下方原文手動複製',
      3400
    );
    return;
  }

  if (action === 'copy-roleplay-prompt') {
    const dayData = await loadDayData(appState.user.currentDay);
    if (!dayData) return;
    const ok = await copyToClipboard(buildRoleplayPrompt(dayData));
    showToast(
      ok
        ? '已複製！請開啟 ChatGPT 語音或 Gemini Live 貼上開始練習'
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
    const ok = await copyToClipboard(buildWeakPoolPrompt(weakList));
    showToast(
      ok
        ? '已複製弱點總複習 Prompt！請開啟 ChatGPT 語音或 Gemini Live 貼上開始練習'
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
    showToast('已下載備份檔 JSON ✅');
    return;
  }

  if (action === 'import-json') {
    elImportFileInput.value = '';
    elImportFileInput.click();
    return;
  }

  if (action === 'reset-all') {
    const ok1 = window.confirm('確定要清除所有學習打卡紀錄與弱點標記嗎？');
    if (!ok1) return;
    const ok2 = window.confirm('再次確認：此動作無法復原，確定重置？');
    if (!ok2) return;
    stopBlindPlayback();
    appState.user = resetState();
    appState.expandedVocabIds.clear();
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
    showToast('學習進度還原成功 🎉');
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
    // 背景預載其他已開放天數，讓弱點池與全域搜尋零延遲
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
