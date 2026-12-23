/**
 * 每日 30 分鐘固定練習系統（預設 22:00–22:30）
 * - 真實有效計時（鎖屏／背景聽語音用時間戳差值精準計算，互動練習逾 45 秒自動暫停）
 * - 雙層獎勵機制：🌟 準時赴約、🔥 5 分鐘保底火苗、🏆 30 分鐘滿額大寶箱
 * - 4 段式一鍵導航菜單（暖身快篩 → 5 詞循環盲聽 → 打怪清剿 → 對話收尾）
 * - 番茄鐘／定時結束倒數、近 14 天熱力圖、.ics 行事曆每日提醒匯出與 iPhone 捷徑引導
 */

import { getTodayDateStr } from './storage.js';
import { playCoinJingle, playVictoryFanfare, playBubblePop, playUltimateReady, playWrongThud, spawnConfetti } from './sfx.js';
import { isSequenceActive, speakText, isSpeechSupported } from './speech.js';

export const FRAGMENT_DAILY_GOAL_SEC = 20 * 60; // 1200 秒
export const DEEP_FOCUS_DURATION_SEC = 30 * 60; // 1800 秒
export const DEEP_FOCUS_GRACE_MS = 3000; // 唯一 1 次 3 秒內誤觸寬限

const APP_LIVE_URL = 'https://apsice2002.github.io/jp30-life-medical/';
const RING_RADIUS = 32;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~201.06

export function parseScheduleMinutes(hhmm = '22:00') {
  const m = String(hhmm || '').match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!m) return 22 * 60;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function formatMinutesHHMM(totalMin) {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(norm / 60)).padStart(2, '0');
  const mm = String(norm % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatScheduleRange(scheduleStart = '22:00', goalMinutes = 30) {
  const startMin = parseScheduleMinutes(scheduleStart);
  const endMin = startMin + (Number(goalMinutes) || 30);
  return `${formatMinutesHHMM(startMin)}–${formatMinutesHHMM(endMin)}`;
}

export function formatMmSs(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function getScheduleWindowStatus(scheduleStart = '22:00', goalMinutes = 30, nowDate = new Date()) {
  const startMin = parseScheduleMinutes(scheduleStart);
  const dur = Number(goalMinutes) || 30;
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();

  // 允許跨午夜安全比對（例如 23:45–00:15）
  let diff = nowMin - startMin;
  if (diff < -720) diff += 1440;
  if (diff > 720) diff -= 1440;

  if (diff >= -10 && diff <= dur + 5) return 'now';
  if (diff >= -60 && diff < -10) return 'upcoming';
  return 'idle';
}

function getStageDurations(goalMinutes = 30) {
  const g = Number(goalMinutes) || 30;
  if (g === 15) return [2, 6, 4, 3];
  if (g === 45) return [6, 18, 12, 9];
  if (g === 50) return [6, 20, 14, 10];
  return [4, 12, 8, 6];
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatIcsLocalDateTime(dateObj) {
  return (
    `${dateObj.getFullYear()}${pad2(dateObj.getMonth() + 1)}${pad2(dateObj.getDate())}` +
    `T${pad2(dateObj.getHours())}${pad2(dateObj.getMinutes())}00`
  );
}

export function buildDailyIcsContent({
  scheduleStart = '22:00',
  goalMinutes = 30,
  appUrl = APP_LIVE_URL,
} = {}) {
  const startMin = parseScheduleMinutes(scheduleStart);
  const startH = Math.floor(startMin / 60);
  const startM = startMin % 60;
  const dur = Number(goalMinutes) || 30;

  const startDate = new Date();
  startDate.setHours(startH, startM, 0, 0);
  const endDate = new Date(startDate.getTime() + dur * 60 * 1000);

  const [d1, d2, d3, d4] = getStageDurations(dur);
  const r1 = `${formatMinutesHHMM(startMin)}-${formatMinutesHHMM(startMin + d1)}`;
  const r2 = `${formatMinutesHHMM(startMin + d1)}-${formatMinutesHHMM(startMin + d1 + d2)}`;
  const r3 = `${formatMinutesHHMM(startMin + d1 + d2)}-${formatMinutesHHMM(startMin + d1 + d2 + d3)}`;
  const r4 = `${formatMinutesHHMM(startMin + d1 + d2 + d3)}-${formatMinutesHHMM(startMin + dur)}`;

  const dtStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const uid = `jp30-daily-${pad2(startH)}${pad2(startM)}-${dur}m@jp30-life-medical`;

  const description = [
    `今日 ${dur} 分鐘日語節奏：`,
    `① ${r1} 暖身快篩單字（挑出非常不熟）`,
    `② ${r2} 5 詞循環盲聽（鎖定紅燈弱點）`,
    `③ ${r3} 弱點打怪／N5 文法實戰`,
    `④ ${r4} 實境對話盲聽收尾`,
    ``,
    `點此立即開啟練習：${appUrl}`,
  ].join('\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JP30 Life Medical//Daily Habit Reminder//ZH-HANT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${formatIcsLocalDateTime(startDate)}`,
    `DTEND:${formatIcsLocalDateTime(endDate)}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:🇯🇵 JP30 日語 ${dur} 分鐘特訓（生活＋醫療＋N5）`,
    `URL:${appUrl}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT5M',
    'ACTION:DISPLAY',
    `DESCRIPTION:還有 5 分鐘就是 JP30 日語固定練習時段囉！`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:開始囉！點開 JP30 完成今天的 ${dur} 分鐘能量環 🔥`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];

  return lines.join('\r\n');
}

function getDateStrOffsetDays(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function createHabitController(ctx) {
  const {
    appState,
    escapeHtml,
    showToast,
    persistUser,
    touchActivityAndNotify,
    getWeakLevel,
    getDayTasks,
    stopBlindPlayback,
    renderTodayTab,
    elModalRoot = null,
    closeModal = null,
    elFocusTimerBanner = null,
    elFocusTimerBannerText = null,
    elBtnFocusBannerAction = null,
  } = ctx;

  let audioStartedAt = null;
  let lastInteractiveAt = 0;
  let pendingPersistSecs = 0;
  let focusCountdownEndAt = null;
  let focusCountdownMinutes = 0;
  let tickIntervalId = null;

  // 零碎時間 20 分倒數狀態（可隨時暫停續算、當日自動存檔、隔日無論是否達成一律重置為 20:00）
  let fragmentRunningSince = null;
  let fragmentSessionDate = '';
  let fragmentTickCreditedSec = 0;
  let lastObservedDate = getTodayDateStr();

  // 連續專注 30 分鎖定狀態（禁止切換視窗、唯一 1 次 3 秒內誤觸寬限）
  let deepFocusStartedAt = null;
  let deepFocusEndAt = null;
  let deepFocusLeftAt = null;
  let deepFocusLeftReason = '';
  let deepFocusStrikes = 0;
  let deepFocusBlurCheckTimer = null;
  let deepFocusWakeLock = null;
  const originalDocTitle = typeof document !== 'undefined' ? document.title : '';

  function ensureHabitState() {
    if (!appState.user.habit || typeof appState.user.habit !== 'object') {
      appState.user.habit = {
        dailyGoalMinutes: 30,
        floorMinutes: 5,
        scheduleStart: '22:00',
        scheduleCustomized: false,
        dailySeconds: {},
        dailyFragmentSeconds: {},
        fragmentCompletedDates: [],
        deepFocusCompletedDates: [],
        deepFocusTotalCount: 0,
        goalRewardedDates: [],
        floorRewardedDates: [],
        onTimeBonusDates: [],
      };
    }
    const h = appState.user.habit;
    if (!h.dailySeconds || typeof h.dailySeconds !== 'object') h.dailySeconds = {};
    if (!h.dailyFragmentSeconds || typeof h.dailyFragmentSeconds !== 'object') h.dailyFragmentSeconds = {};
    if (!Array.isArray(h.fragmentCompletedDates)) h.fragmentCompletedDates = [];
    if (!Array.isArray(h.deepFocusCompletedDates)) h.deepFocusCompletedDates = [];
    if (typeof h.deepFocusTotalCount !== 'number' || !Number.isFinite(h.deepFocusTotalCount) || h.deepFocusTotalCount < 0) {
      h.deepFocusTotalCount = h.deepFocusCompletedDates.length;
    }
    if (!Array.isArray(h.goalRewardedDates)) h.goalRewardedDates = [];
    if (!Array.isArray(h.floorRewardedDates)) h.floorRewardedDates = [];
    if (!Array.isArray(h.onTimeBonusDates)) h.onTimeBonusDates = [];
    if (![15, 30, 45, 50].includes(Number(h.dailyGoalMinutes))) h.dailyGoalMinutes = 30;
    if (!h.floorMinutes) h.floorMinutes = 5;
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(h.scheduleStart || ''))) h.scheduleStart = '22:00';
    return h;
  }

  function getTodayStudySeconds() {
    const h = ensureHabitState();
    const today = getTodayDateStr();
    const saved = Math.max(0, Math.floor(Number(h.dailySeconds[today]) || 0));
    const liveAudio = audioStartedAt
      ? Math.min(14400, Math.max(0, Math.floor((Date.now() - audioStartedAt) / 1000)))
      : 0;
    return saved + liveAudio;
  }

  function addStudySeconds(secs, { persistNow = false } = {}) {
    const inc = Math.max(0, Math.floor(Number(secs) || 0));
    const h = ensureHabitState();
    const today = getTodayDateStr();
    if (inc > 0) {
      h.dailySeconds[today] = Math.min(86400, (h.dailySeconds[today] || 0) + inc);
      pendingPersistSecs += inc;
    }

    const todayTotal = h.dailySeconds[today] || 0;
    let shouldPersist = persistNow || pendingPersistSecs >= 15;

    // 🌟 準時赴約獎勵：在固定時段內累計滿 10 秒即發放（每日一次）
    if (
      todayTotal >= 10 &&
      getScheduleWindowStatus(h.scheduleStart, h.dailyGoalMinutes) === 'now' &&
      !h.onTimeBonusDates.includes(today)
    ) {
      h.onTimeBonusDates.push(today);
      appState.user.coins = (appState.user.coins || 0) + 30;
      appState.user.xp = (appState.user.xp || 0) + 15;
      playCoinJingle();
      showToast('🌟 準時在固定時段開練！獲得準時獎勵 +30 円・+15 XP', 3800);
      shouldPersist = true;
    }

    // 🔥 5 分鐘保底火苗（守住連勝不斷線）
    if (todayTotal >= h.floorMinutes * 60 && !h.floorRewardedDates.includes(today)) {
      h.floorRewardedDates.push(today);
      touchActivityAndNotify();
      appState.user.coins = (appState.user.coins || 0) + 20;
      appState.user.xp = (appState.user.xp || 0) + 15;
      playCoinJingle();
      showToast('🔥 已達 5 分鐘保底火苗！今日連勝已穩穩守住（+20 円・+15 XP）', 3800);
      shouldPersist = true;
    }

    // 🏆 30 分鐘滿額達標大獎
    if (todayTotal >= h.dailyGoalMinutes * 60 && !h.goalRewardedDates.includes(today)) {
      h.goalRewardedDates.push(today);
      touchActivityAndNotify();
      appState.user.coins = (appState.user.coins || 0) + 150;
      appState.user.xp = (appState.user.xp || 0) + 50;
      playVictoryFanfare();
      spawnConfetti();
      showToast(`🏆 今日 ${h.dailyGoalMinutes} 分鐘滿額達標！獲得大獎 +150 円・+50 XP 🎉`, 4600);
      if (!isSequenceActive() && isSpeechSupported()) {
        speakText('おつかれさまでした！今日の30分、完了です！', {
          rate: appState.user.settings?.speechRate || 1.0,
          voiceURI: appState.user.settings?.voiceURI || '',
        });
      }
      shouldPersist = true;
    }

    if (shouldPersist) {
      pendingPersistSecs = 0;
      persistUser();
    }
  }

  function startAudioStudySession() {
    if (!audioStartedAt) {
      audioStartedAt = Date.now();
    }
    ensureTickLoop();
    syncHabitLiveDom();
  }

  function flushAudioStudySession({ keepRunning = false } = {}) {
    if (!audioStartedAt) return;
    const delta = Math.min(14400, Math.max(0, Math.floor((Date.now() - audioStartedAt) / 1000)));
    audioStartedAt = keepRunning ? Date.now() : null;
    if (delta > 0) {
      addStudySeconds(delta, { persistNow: !keepRunning || delta >= 15 });
    }
    syncHabitLiveDom();
  }

  function markInteractiveStudyActivity(bonusSec = 0) {
    lastInteractiveAt = Date.now();
    ensureTickLoop();
    if (bonusSec > 0) {
      addStudySeconds(bonusSec);
      syncHabitLiveDom();
    }
  }

  function getModalRoot() {
    if (elModalRoot) return elModalRoot;
    return typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('modal-root')
      : null;
  }

  function restoreDocTitle() {
    if (typeof document !== 'undefined') {
      document.title = originalDocTitle || '30 天日語｜生活溝通＋醫療問診聽力';
    }
  }

  /* ==========================================================================
     ⏱️ 零碎時間 20 分鐘倒數計時器（可暫停續算、當日自動存檔、跨日自動重置）
     ========================================================================== */

  function getFragmentUsedSeconds(nowMs = Date.now()) {
    const h = ensureHabitState();
    const today = getTodayDateStr();
    const saved = Math.max(0, Math.min(FRAGMENT_DAILY_GOAL_SEC, Math.floor(Number(h.dailyFragmentSeconds[today]) || 0)));
    if (!fragmentRunningSince || fragmentSessionDate !== today) {
      return saved;
    }
    const live = Math.max(0, Math.floor((nowMs - fragmentRunningSince) / 1000));
    return Math.min(FRAGMENT_DAILY_GOAL_SEC, saved + live);
  }

  function getFragmentRemainingSeconds(nowMs = Date.now()) {
    return Math.max(0, FRAGMENT_DAILY_GOAL_SEC - getFragmentUsedSeconds(nowMs));
  }

  function isFragmentTimerRunning() {
    return Boolean(fragmentRunningSince);
  }

  function completeFragmentTimer(nowMs = Date.now()) {
    const h = ensureHabitState();
    const today = getTodayDateStr();
    const prevSaved = Math.max(0, Math.floor(Number(h.dailyFragmentSeconds[today]) || 0));
    if (fragmentRunningSince && fragmentSessionDate === today && !audioStartedAt) {
      const liveDelta = Math.max(0, Math.floor((nowMs - fragmentRunningSince) / 1000));
      const remToGoal = Math.max(0, FRAGMENT_DAILY_GOAL_SEC - prevSaved);
      const uncredited = Math.max(0, Math.min(liveDelta, remToGoal) - fragmentTickCreditedSec);
      if (uncredited > 0) {
        addStudySeconds(uncredited, { persistNow: false });
      }
    }
    h.dailyFragmentSeconds[today] = FRAGMENT_DAILY_GOAL_SEC;
    fragmentRunningSince = null;
    fragmentSessionDate = '';
    fragmentTickCreditedSec = 0;

    if (!h.fragmentCompletedDates.includes(today)) {
      h.fragmentCompletedDates.push(today);
      touchActivityAndNotify();
      appState.user.coins = (appState.user.coins || 0) + 60;
      appState.user.xp = (appState.user.xp || 0) + 25;
      playVictoryFanfare();
      spawnConfetti();
      showToast('🎉 今日 20 分鐘零碎時間倒數達標！獲得 +60 円・+25 XP', 4500);
      if (!isSequenceActive() && isSpeechSupported()) {
        speakText('おつかれさま！すきま時間20分、達成です！', {
          rate: appState.user.settings?.speechRate || 1.0,
          voiceURI: appState.user.settings?.voiceURI || '',
        });
      }
    }

    persistUser();
    syncHabitLiveDom();
    if (appState.activeTab === 'today') {
      renderTodayTab();
    }
  }

  function flushFragmentSeconds({ keepRunning = false, nowMs = Date.now() } = {}) {
    if (!fragmentRunningSince) return;
    const h = ensureHabitState();
    const today = getTodayDateStr();
    const targetDate = fragmentSessionDate || today;
    const delta = Math.min(FRAGMENT_DAILY_GOAL_SEC, Math.max(0, Math.floor((nowMs - fragmentRunningSince) / 1000)));
    const prevSaved = Math.max(0, Math.floor(Number(h.dailyFragmentSeconds[targetDate]) || 0));

    if (delta > 0) {
      h.dailyFragmentSeconds[targetDate] = Math.min(FRAGMENT_DAILY_GOAL_SEC, prevSaved + delta);
      if (!audioStartedAt) {
        const uncredited = Math.max(0, delta - fragmentTickCreditedSec);
        if (uncredited > 0) {
          addStudySeconds(uncredited, { persistNow: false });
        }
      }
    }
    fragmentTickCreditedSec = 0;

    if (targetDate === today && h.dailyFragmentSeconds[today] >= FRAGMENT_DAILY_GOAL_SEC) {
      completeFragmentTimer(nowMs);
      return;
    }

    if (keepRunning) {
      fragmentRunningSince = nowMs;
      fragmentSessionDate = today;
    } else {
      fragmentRunningSince = null;
      fragmentSessionDate = '';
    }

    if (!keepRunning || delta >= 5) {
      persistUser();
    }
  }

  function startFragmentTimer(nowMs = Date.now()) {
    if (isDeepFocusRunning()) {
      showToast('🔒 目前正在 30 分鐘連續專注中，完成後再使用零碎計時喔！', 3400);
      return { ok: false, reason: 'deep_focus_active' };
    }
    if (getFragmentRemainingSeconds(nowMs) <= 0) {
      showToast('✅ 今日 20 分鐘零碎時間已全部完成！明天會自動重置為 20:00', 3400);
      return { ok: false, reason: 'already_done' };
    }
    fragmentRunningSince = nowMs;
    fragmentSessionDate = getTodayDateStr();
    fragmentTickCreditedSec = 0;
    ensureTickLoop();
    playBubblePop();
    showToast(`⏱️ 零碎倒數開始，今日剩餘 ${formatMmSs(getFragmentRemainingSeconds(nowMs))}（隨時可暫停續算）`, 3200);
    syncHabitLiveDom();
    return { ok: true };
  }

  function pauseFragmentTimer({ silent = false, nowMs = Date.now() } = {}) {
    if (!fragmentRunningSince) return { ok: false };
    flushFragmentSeconds({ keepRunning: false, nowMs });
    persistUser();
    if (!silent) {
      showToast(`⏸ 零碎倒數已暫停，今日剩餘 ${formatMmSs(getFragmentRemainingSeconds(nowMs))}（已自動存檔）`, 3000);
    }
    syncHabitLiveDom();
    return { ok: true };
  }

  function toggleFragmentTimer() {
    if (isFragmentTimerRunning()) {
      return pauseFragmentTimer();
    }
    return startFragmentTimer();
  }

  function resetTodayFragmentTimer() {
    const h = ensureHabitState();
    const today = getTodayDateStr();
    fragmentRunningSince = null;
    fragmentSessionDate = '';
    fragmentTickCreditedSec = 0;
    h.dailyFragmentSeconds[today] = 0;
    persistUser();
    syncHabitLiveDom();
    if (appState.activeTab === 'today') {
      renderTodayTab();
    }
    showToast('↻ 已重置今日 20 分鐘零碎倒數為 20:00', 2800);
  }

  /* ==========================================================================
     🔒 連續專注 30 分鐘計時器（防切換視窗鎖定・唯一 1 次 3 秒誤觸寬限）
     ========================================================================== */

  async function requestDeepFocusWakeLock() {
    try {
      if (typeof navigator !== 'undefined' && 'wakeLock' in navigator && !deepFocusWakeLock) {
        deepFocusWakeLock = await navigator.wakeLock.request('screen');
        deepFocusWakeLock.addEventListener('release', () => {
          deepFocusWakeLock = null;
        });
      }
    } catch {
      // 瀏覽器不支援或省電模式略過
    }
  }

  function releaseDeepFocusWakeLock() {
    try {
      if (deepFocusWakeLock) {
        deepFocusWakeLock.release();
        deepFocusWakeLock = null;
      }
    } catch {
      deepFocusWakeLock = null;
    }
  }

  function isDeepFocusRunning() {
    return Boolean(deepFocusEndAt);
  }

  function getDeepFocusRemainingSeconds(nowMs = Date.now()) {
    if (!deepFocusEndAt) return DEEP_FOCUS_DURATION_SEC;
    return Math.max(0, Math.ceil((deepFocusEndAt - nowMs) / 1000));
  }

  function getDeepFocusElapsedSeconds(nowMs = Date.now()) {
    if (!deepFocusStartedAt) return 0;
    return Math.max(0, Math.min(DEEP_FOCUS_DURATION_SEC, Math.floor((nowMs - deepFocusStartedAt) / 1000)));
  }

  function renderDeepFocusModal({ mode, elapsedSec = 0, remainingSec = 0, awaySec = 0, alreadyDoneToday = false, coins = 0, xp = 0, totalCount = 0 }) {
    const modalRoot = getModalRoot();
    if (!modalRoot) return;
    let html = '';

    if (mode === 'confirm-abort') {
      html = `
        <div class="modal-sheet deep-focus-modal" role="alertdialog" aria-modal="true" aria-label="確認放棄連續專注">
          <div class="deep-focus-modal-icon">🔒</div>
          <h3 class="deep-focus-modal-title">確定要放棄這輪 30 分鐘專注嗎？</h3>
          <p class="deep-focus-modal-desc">
            你已經專心撐過了 <strong>${formatMmSs(elapsedSec)}</strong>，距離完成只剩 <strong>${formatMmSs(remainingSec)}</strong>。<br/>
            放棄後本輪會直接歸零，不會算作完成紀錄喔！
          </p>
          <div class="deep-focus-modal-actions">
            <button type="button" class="btn btn-primary" data-modal-action="close">💪 繼續專注</button>
            <button type="button" class="btn btn-secondary deep-focus-danger-btn" data-modal-action="deep-focus-abort-confirm">確定放棄並歸零</button>
          </div>
        </div>
      `;
    } else if (mode === 'broken') {
      html = `
        <div class="modal-sheet deep-focus-modal is-broken" role="alertdialog" aria-modal="true" aria-label="連續專注已中斷">
          <div class="deep-focus-modal-icon">💔</div>
          <h3 class="deep-focus-modal-title">連續專注已中斷歸零</h3>
          <p class="deep-focus-modal-desc">
            偵測到切換視窗／離開畫面（離開約 <strong>${awaySec} 秒</strong>），未滿連續 30 分鐘，本輪不計入完成紀錄。
          </p>
          <div class="deep-focus-stat-box">
            <div><span>本輪已撐過</span><strong>${formatMmSs(elapsedSec)}</strong></div>
            <div><span>下次重來</span><strong>30:00</strong></div>
          </div>
          <div class="deep-focus-modal-actions">
            <button type="button" class="btn btn-primary" data-modal-action="deep-focus-restart">🔄 立即重來 30 分鐘</button>
            <button type="button" class="btn btn-secondary" data-modal-action="close">先休息一下</button>
          </div>
        </div>
      `;
    } else if (mode === 'complete') {
      html = `
        <div class="modal-sheet deep-focus-modal is-complete" role="dialog" aria-modal="true" aria-label="連續專注完成">
          <div class="deep-focus-modal-icon">🏆</div>
          <h3 class="deep-focus-modal-title">太強了！連續 30 分鐘專注達成！</h3>
          <p class="deep-focus-modal-desc">
            全程沒有切換視窗，穩穩完成 30 分鐘深度學習！${alreadyDoneToday ? '（今日加碼挑戰成功）' : '（今日連續專注已蓋章 ✅）'}
          </p>
          <div class="deep-focus-stat-box is-success">
            <div><span>獲得獎勵</span><strong>+${coins} 円 / +${xp} XP</strong></div>
            <div><span>累計完成</span><strong>${totalCount} 次</strong></div>
          </div>
          <div class="deep-focus-modal-actions">
            <button type="button" class="btn btn-primary" data-modal-action="close">收下獎勵</button>
          </div>
        </div>
      `;
    }

    if (!html) return;
    modalRoot.innerHTML = html;
    modalRoot.classList.remove('hidden');
  }

  function openDeepFocusAbortConfirmModal() {
    if (!isDeepFocusRunning()) return;
    appState.activeModal = 'deep-focus-confirm-abort';
    renderDeepFocusModal({
      mode: 'confirm-abort',
      elapsedSec: getDeepFocusElapsedSeconds(),
      remainingSec: getDeepFocusRemainingSeconds(),
    });
  }

  function failDeepFocus({ reason = 'hidden', awaySec = 0, nowMs = Date.now() } = {}) {
    if (!deepFocusEndAt) return null;
    const elapsedSec = getDeepFocusElapsedSeconds(nowMs);
    if (deepFocusBlurCheckTimer) {
      clearTimeout(deepFocusBlurCheckTimer);
      deepFocusBlurCheckTimer = null;
    }
    deepFocusStartedAt = null;
    deepFocusEndAt = null;
    deepFocusLeftAt = null;
    deepFocusLeftReason = '';
    deepFocusStrikes = 0;

    releaseDeepFocusWakeLock();
    restoreDocTitle();
    playWrongThud();
    persistUser();
    syncHabitLiveDom();

    if (!appState.activeModal || appState.activeModal === 'deep-focus-confirm-abort') {
      appState.activeModal = 'deep-focus-broken';
      renderDeepFocusModal({ mode: 'broken', elapsedSec, awaySec });
    } else {
      showToast(`💔 偵測到切換視窗（離開 ${awaySec} 秒），30 分鐘連續專注已中斷歸零！`, 5500);
    }

    if (appState.activeTab === 'today') {
      renderTodayTab();
    }
    return { status: 'broken', elapsedSec, awaySec, reason };
  }

  function abortDeepFocus() {
    if (!deepFocusEndAt) return;
    const elapsedSec = getDeepFocusElapsedSeconds();
    if (deepFocusBlurCheckTimer) {
      clearTimeout(deepFocusBlurCheckTimer);
      deepFocusBlurCheckTimer = null;
    }
    deepFocusStartedAt = null;
    deepFocusEndAt = null;
    deepFocusLeftAt = null;
    deepFocusLeftReason = '';
    deepFocusStrikes = 0;
    releaseDeepFocusWakeLock();
    restoreDocTitle();
    persistUser();
    showToast(`🔓 已放棄本次 30 分鐘連續專注（已撐過 ${formatMmSs(elapsedSec)}，計時已歸零）`, 3500);
    syncHabitLiveDom();
    if (appState.activeTab === 'today') {
      renderTodayTab();
    }
  }

  function completeDeepFocus(nowMs = Date.now()) {
    const h = ensureHabitState();
    const today = getTodayDateStr();
    if (deepFocusBlurCheckTimer) {
      clearTimeout(deepFocusBlurCheckTimer);
      deepFocusBlurCheckTimer = null;
    }
    deepFocusStartedAt = null;
    deepFocusEndAt = null;
    deepFocusLeftAt = null;
    deepFocusLeftReason = '';
    deepFocusStrikes = 0;

    releaseDeepFocusWakeLock();
    restoreDocTitle();

    const alreadyDoneToday = h.deepFocusCompletedDates.includes(today);
    if (!alreadyDoneToday) {
      h.deepFocusCompletedDates.push(today);
    }
    h.deepFocusTotalCount = (Number(h.deepFocusTotalCount) || 0) + 1;
    const coins = alreadyDoneToday ? 50 : 150;
    const xp = alreadyDoneToday ? 20 : 60;
    appState.user.coins = (appState.user.coins || 0) + coins;
    appState.user.xp = (appState.user.xp || 0) + xp;
    if (appState.user.pet && typeof appState.user.pet === 'object') {
      appState.user.pet.energy = Math.min(100, (Number(appState.user.pet.energy) || 85) + 20);
    }

    touchActivityAndNotify();
    persistUser();
    playVictoryFanfare();
    spawnConfetti();
    if (!isSequenceActive() && isSpeechSupported()) {
      speakText('すばらしい！30分の連続集中、かんぺきです！', {
        rate: appState.user.settings?.speechRate || 1.0,
        voiceURI: appState.user.settings?.voiceURI || '',
      });
    }

    if (!appState.activeModal || appState.activeModal === 'deep-focus-confirm-abort') {
      appState.activeModal = 'deep-focus-complete';
      renderDeepFocusModal({
        mode: 'complete',
        alreadyDoneToday,
        coins,
        xp,
        totalCount: h.deepFocusTotalCount,
      });
    } else {
      showToast(`🏆 連續 30 分鐘專注達成！獲得 +${coins} 円・+ ${xp} XP`, 5000);
    }

    syncHabitLiveDom();
    if (appState.activeTab === 'today') {
      renderTodayTab();
    }
    return { status: 'completed', alreadyDoneToday, coins, xp, totalCount: h.deepFocusTotalCount };
  }

  function startDeepFocus({ nowMs = Date.now() } = {}) {
    if (deepFocusEndAt) {
      return { ok: false, reason: 'already_running' };
    }
    const hadFragment = isFragmentTimerRunning();
    if (hadFragment) {
      pauseFragmentTimer({ silent: true, nowMs });
    }
    deepFocusStartedAt = nowMs;
    deepFocusEndAt = nowMs + DEEP_FOCUS_DURATION_SEC * 1000;
    deepFocusLeftAt = null;
    deepFocusLeftReason = '';
    deepFocusStrikes = 0;

    requestDeepFocusWakeLock();
    ensureTickLoop();
    playUltimateReady();
    showToast(
      `🔒 30 分鐘連續專注開始！期間請勿切換視窗或分頁，否則計時歸零重來${hadFragment ? '（已自動暫停零碎倒數）' : ''}`,
      4200
    );
    syncHabitLiveDom();
    return { ok: true, endAt: deepFocusEndAt };
  }

  function handleDeepFocusWindowLeave(reason = 'hidden', nowMs = Date.now()) {
    if (!deepFocusEndAt) return { action: 'ignored' };
    if (deepFocusLeftAt) {
      if (reason === 'hidden') deepFocusLeftReason = 'hidden';
      return { action: 'already_left' };
    }
    deepFocusLeftAt = nowMs;
    deepFocusLeftReason = reason;
    if (deepFocusStrikes >= 1) {
      failDeepFocus({ reason, awaySec: 1, nowMs });
      return { action: 'failed' };
    }
    if (typeof document !== 'undefined') {
      document.title = '⚠️ 快回來！30分專注即將歸零｜JP30';
    }
    playWrongThud();
    syncHabitLiveDom();
    return { action: 'grace_started' };
  }

  function handleDeepFocusWindowReturn(nowMs = Date.now()) {
    if (deepFocusBlurCheckTimer) {
      clearTimeout(deepFocusBlurCheckTimer);
      deepFocusBlurCheckTimer = null;
    }
    if (!deepFocusEndAt) return { action: 'ignored' };
    requestDeepFocusWakeLock();
    if (!deepFocusLeftAt) return { action: 'active' };

    const awayMs = Math.max(0, nowMs - deepFocusLeftAt);
    const reason = deepFocusLeftReason;
    deepFocusLeftAt = null;
    deepFocusLeftReason = '';

    if (awayMs > DEEP_FOCUS_GRACE_MS || deepFocusStrikes >= 1) {
      failDeepFocus({ reason, awaySec: Math.max(1, Math.round(awayMs / 1000)), nowMs });
      return { action: 'failed', awayMs };
    }

    deepFocusStrikes = 1;
    playWrongThud();
    showToast(
      `⚠️ 偵測到切換視窗（離開 ${Math.max(1, Math.round(awayMs / 1000))} 秒）！唯一一次 3 秒誤觸寬限已用完，再切換視窗將立刻歸零重算！`,
      5000
    );
    if (typeof document !== 'undefined') {
      document.title = `🔒 ${formatMmSs(getDeepFocusRemainingSeconds(nowMs))} 專注中｜JP30`;
    }
    syncHabitLiveDom();
    return { action: 'warned', awayMs };
  }

  function handleHabitModalAction(act) {
    if (act === 'deep-focus-abort-confirm') {
      closeModal?.();
      abortDeepFocus();
      return true;
    }
    if (act === 'deep-focus-restart') {
      closeModal?.();
      startDeepFocus();
      return true;
    }
    return false;
  }

  /* ==========================================================================
     原有睡前定時結束倒數（供全螢幕盲聽播放器使用）
     ========================================================================== */

  function getFocusCountdownRemainingSec() {
    if (deepFocusEndAt) return getDeepFocusRemainingSeconds();
    if (fragmentRunningSince) return getFragmentRemainingSeconds();
    if (!focusCountdownEndAt) return 0;
    return Math.max(0, Math.ceil((focusCountdownEndAt - Date.now()) / 1000));
  }

  function getFocusCountdownLabel() {
    if (deepFocusEndAt) return `🔒 專注 ${formatMmSs(getDeepFocusRemainingSeconds())}`;
    if (fragmentRunningSince) return `⏱️ 零碎 ${formatMmSs(getFragmentRemainingSeconds())}`;
    const rem = focusCountdownEndAt ? Math.max(0, Math.ceil((focusCountdownEndAt - Date.now()) / 1000)) : 0;
    return rem > 0 ? `⏱ ${formatMmSs(rem)}` : '⏱ 不定時';
  }

  function startFocusCountdown(minutes) {
    const mins = Math.max(1, Math.min(120, Math.round(Number(minutes) || 30)));
    focusCountdownMinutes = mins;
    focusCountdownEndAt = Date.now() + mins * 60 * 1000;
    ensureTickLoop();
    syncHabitLiveDom();
  }

  function stopFocusCountdown() {
    focusCountdownEndAt = null;
    focusCountdownMinutes = 0;
    syncHabitLiveDom();
  }

  function cycleFocusCountdown() {
    const order = [0, 10, 15, 30];
    const idx = order.indexOf(focusCountdownMinutes);
    const next = order[(idx + 1) % order.length];
    if (next === 0) {
      stopFocusCountdown();
    } else {
      startFocusCountdown(next);
    }
    return next;
  }

  function syncHabitLiveDom() {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    const h = ensureHabitState();
    const today = getTodayDateStr();
    const todaySec = getTodayStudySeconds();
    const goalSec = h.dailyGoalMinutes * 60;
    const ratio = Math.min(1, todaySec / Math.max(1, goalSec));
    const pct = Math.min(100, Math.round(ratio * 100));
    const dashOffset = RING_CIRCUMFERENCE * (1 - ratio);

    const ringFg = document.getElementById('habit-ring-progress');
    if (ringFg) {
      ringFg.style.strokeDashoffset = String(dashOffset.toFixed(2));
      ringFg.classList.toggle('goal-done', todaySec >= goalSec);
      ringFg.classList.toggle('floor-done', todaySec >= h.floorMinutes * 60 && todaySec < goalSec);
    }

    const timeEl = document.getElementById('habit-ring-time');
    if (timeEl) timeEl.textContent = formatMmSs(todaySec);

    const pctEl = document.getElementById('habit-ring-pct');
    if (pctEl) pctEl.textContent = `${pct}%`;

    // 里程碑膠囊
    const fragUsed = getFragmentUsedSeconds();
    const fragRem = Math.max(0, FRAGMENT_DAILY_GOAL_SEC - fragUsed);
    const fragDone = fragUsed >= FRAGMENT_DAILY_GOAL_SEC || h.fragmentCompletedDates.includes(today);
    const fragRunning = isFragmentTimerRunning();
    const fragPct = Math.min(100, Math.round((fragUsed / FRAGMENT_DAILY_GOAL_SEC) * 100));

    const deepRunning = isDeepFocusRunning();
    const deepRem = getDeepFocusRemainingSeconds();
    const deepElapsed = deepRunning ? getDeepFocusElapsedSeconds() : 0;
    const deepDoneToday = h.deepFocusCompletedDates.includes(today);
    const deepPct = deepRunning ? Math.min(100, Math.round((deepElapsed / DEEP_FOCUS_DURATION_SEC) * 100)) : deepDoneToday ? 100 : 0;
    const deepWarn = deepRunning && (Boolean(deepFocusLeftAt) || deepFocusStrikes >= 1);

    const chipFrag = document.getElementById('habit-chip-frag');
    if (chipFrag) chipFrag.classList.toggle('done', fragDone);
    const chipDeep = document.getElementById('habit-chip-deep');
    if (chipDeep) chipDeep.classList.toggle('done', deepDoneToday);

    // 零碎 20 分卡片
    const fragCard = document.getElementById('habit-frag-card');
    if (fragCard) {
      fragCard.classList.toggle('is-running', fragRunning);
      fragCard.classList.toggle('is-done', fragDone && !fragRunning);
    }
    const fragTime = document.getElementById('habit-frag-time');
    if (fragTime) fragTime.textContent = formatMmSs(fragRem);
    const fragBar = document.getElementById('habit-frag-bar');
    if (fragBar) fragBar.style.width = `${fragPct}%`;
    const fragMeta = document.getElementById('habit-frag-meta');
    if (fragMeta) {
      fragMeta.textContent = fragDone
        ? '今日已達標 ✅（明日重算 20:00）'
        : fragRunning
          ? `計時中・已用 ${formatMmSs(fragUsed)}（未滿隔日重算）`
          : fragUsed > 0
            ? `已累 ${formatMmSs(fragUsed)}・未滿隔日重算 20:00`
            : '每日必達｜未滿隔日重算 20:00';
    }
    const fragBtn = document.getElementById('habit-frag-btn');
    if (fragBtn) {
      fragBtn.textContent = fragDone ? '✅ 今日已完成' : fragRunning ? '⏸ 暫停倒數' : fragUsed > 0 ? '▶️ 繼續倒數' : '▶️ 開始 20:00';
      fragBtn.disabled = fragDone && !fragRunning;
    }

    // 連續專注 30 分卡片
    const deepCard = document.getElementById('habit-deep-card');
    if (deepCard) {
      deepCard.classList.toggle('is-running', deepRunning);
      deepCard.classList.toggle('is-warn', deepWarn);
      deepCard.classList.toggle('is-done', deepDoneToday && !deepRunning);
    }
    const deepTime = document.getElementById('habit-deep-time');
    if (deepTime) deepTime.textContent = formatMmSs(deepRem);
    const deepBar = document.getElementById('habit-deep-bar');
    if (deepBar) deepBar.style.width = `${deepPct}%`;
    const deepMeta = document.getElementById('habit-deep-meta');
    if (deepMeta) {
      deepMeta.textContent = deepRunning
        ? deepFocusStrikes >= 1
          ? '⚠️ 寬限已用完！再切視窗立即歸零'
          : '鎖定中・請勿切換視窗或分頁'
        : deepDoneToday
          ? `今日已完成 ✅（累計 ${h.deepFocusTotalCount} 次）`
          : `禁切視窗｜累計完成 ${h.deepFocusTotalCount} 次`;
    }
    const deepBtn = document.getElementById('habit-deep-btn');
    if (deepBtn) {
      deepBtn.textContent = deepRunning ? '🔓 放棄本輪（歸零）' : deepDoneToday ? '🔒 再挑戰 30:00' : '🔒 開始專注 30:00';
    }

    // 頂部常駐跨分頁狀態列
    const banner = elFocusTimerBanner || document.getElementById('focus-timer-banner');
    const bannerText = elFocusTimerBannerText || document.getElementById('focus-timer-banner-text');
    const bannerBtn = elBtnFocusBannerAction || document.getElementById('btn-focus-banner-action');
    if (banner && bannerText && bannerBtn) {
      if (deepRunning) {
        banner.classList.remove('hidden', 'is-fragment');
        banner.classList.add('is-deep');
        banner.classList.toggle('is-warn', deepWarn);
        bannerText.textContent = deepFocusLeftAt
          ? '⚠️ 快回來！30分專注即將歸零'
          : deepFocusStrikes >= 1
            ? `🔒 連續專注 ${formatMmSs(deepRem)}｜再切視窗歸零！`
            : `🔒 連續專注中 ${formatMmSs(deepRem)}｜請勿切換視窗`;
        bannerBtn.textContent = '放棄';
      } else if (fragRunning) {
        banner.classList.remove('hidden', 'is-deep', 'is-warn');
        banner.classList.add('is-fragment');
        bannerText.textContent = `⏱️ 零碎時間倒數 ${formatMmSs(fragRem)}`;
        bannerBtn.textContent = '暫停';
      } else {
        banner.classList.add('hidden');
        banner.classList.remove('is-fragment', 'is-deep', 'is-warn');
      }
    }

    const fsTimer = document.getElementById('fs-timer-chip');
    if (fsTimer) {
      const rem = getFocusCountdownRemainingSec();
      fsTimer.textContent = getFocusCountdownLabel();
      fsTimer.classList.toggle('active', rem > 0);
    }
  }

  function checkDateRollover(nowMs = Date.now()) {
    const today = getTodayDateStr();
    let rolled = false;
    // 跨日自動結算前一日零碎計時並停止，確保新的一天無論前日是否達成，都從滿額 20:00 重新開始
    if (fragmentRunningSince && fragmentSessionDate && fragmentSessionDate !== today) {
      flushFragmentSeconds({ keepRunning: false, nowMs });
      rolled = true;
    }
    if (today !== lastObservedDate) {
      lastObservedDate = today;
      rolled = true;
    }
    if (rolled) {
      syncHabitLiveDom();
      if (appState.activeTab === 'today') {
        renderTodayTab();
      }
    }
    return rolled;
  }

  function ensureTickLoop() {
    if (tickIntervalId || typeof setInterval === 'undefined' || typeof document === 'undefined') return;
    tickIntervalId = setInterval(() => {
      const nowMs = Date.now();
      checkDateRollover(nowMs);
      const hasAudio = Boolean(audioStartedAt);
      const hasCountdown = Boolean(focusCountdownEndAt);
      const hasFragment = Boolean(fragmentRunningSince);
      const hasDeep = Boolean(deepFocusEndAt);
      const recentlyInteractive =
        document.visibilityState === 'visible' && nowMs - lastInteractiveAt <= 45000;

      // 零碎 20 分倒數檢查（完成／每 5 秒落盤）
      if (hasFragment) {
        if (getFragmentRemainingSeconds(nowMs) <= 0) {
          completeFragmentTimer(nowMs);
        } else if (nowMs - fragmentRunningSince >= 5000) {
          flushFragmentSeconds({ keepRunning: true, nowMs });
        }
      }

      // 連續專注 30 分鎖定檢查（寬限逾時／完成／更新分頁標題）
      if (hasDeep) {
        if (deepFocusLeftAt && nowMs - deepFocusLeftAt > DEEP_FOCUS_GRACE_MS) {
          failDeepFocus({
            reason: deepFocusLeftReason || 'hidden',
            awaySec: Math.max(1, Math.round((nowMs - deepFocusLeftAt) / 1000)),
            nowMs,
          });
        } else if (nowMs >= deepFocusEndAt) {
          completeDeepFocus(nowMs);
        } else {
          document.title = deepFocusLeftAt
            ? '⚠️ 快回來！30分專注即將歸零｜JP30'
            : `🔒 ${formatMmSs(getDeepFocusRemainingSeconds(nowMs))} 專注中｜JP30`;
        }
      }

      // 統一記入今日學習能量環（避免重複加秒）
      if (hasAudio) {
        const liveElapsed = Math.floor((nowMs - audioStartedAt) / 1000);
        if (liveElapsed >= 15) {
          flushAudioStudySession({ keepRunning: true });
        }
      } else if (deepFocusEndAt && !deepFocusLeftAt) {
        addStudySeconds(1);
      } else if (fragmentRunningSince) {
        addStudySeconds(1);
        fragmentTickCreditedSec += 1;
      } else if (recentlyInteractive) {
        addStudySeconds(1);
      }

      if (hasCountdown && nowMs >= focusCountdownEndAt) {
        focusCountdownEndAt = null;
        focusCountdownMinutes = 0;
        flushAudioStudySession({ keepRunning: false });
        if (isSequenceActive()) {
          stopBlindPlayback();
        }
        playVictoryFanfare();
        if (isSpeechSupported()) {
          speakText('おつかれさまでした！今日の練習、完了です！', {
            rate: appState.user.settings?.speechRate || 1.0,
            voiceURI: appState.user.settings?.voiceURI || '',
          });
        }
        showToast('⏰ 定時練習時間到！本次學習已完整記入今日能量環 🎉', 4500);
        if (appState.activeTab === 'today') {
          renderTodayTab();
        }
      }

      syncHabitLiveDom();
    }, 1000);
  }

  // 監聽視窗切換／切分頁／關閉行為（嚴格防切換＋安全過濾誤判）
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (fragmentRunningSince) {
          flushFragmentSeconds({ keepRunning: true });
        }
        if (deepFocusEndAt) {
          handleDeepFocusWindowLeave('hidden');
        }
      } else if (document.visibilityState === 'visible') {
        const rolled = checkDateRollover();
        if (!rolled && fragmentRunningSince) {
          flushFragmentSeconds({ keepRunning: true });
        }
        if (deepFocusEndAt) {
          handleDeepFocusWindowReturn();
        }
        syncHabitLiveDom();
      }
    });
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('blur', () => {
      if (!deepFocusEndAt) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (deepFocusBlurCheckTimer) clearTimeout(deepFocusBlurCheckTimer);
      deepFocusBlurCheckTimer = setTimeout(() => {
        deepFocusBlurCheckTimer = null;
        if (!deepFocusEndAt) return;
        if (typeof document !== 'undefined') {
          if (document.visibilityState === 'hidden') return;
          if (typeof document.hasFocus === 'function' && document.hasFocus()) return;
          if (appState.activeModal === 'print') return;
          const tag = document.activeElement?.tagName;
          if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
        }
        handleDeepFocusWindowLeave('blur', Date.now() - 250);
      }, 250);
    });

    window.addEventListener('focus', () => {
      if (deepFocusBlurCheckTimer) {
        clearTimeout(deepFocusBlurCheckTimer);
        deepFocusBlurCheckTimer = null;
      }
      checkDateRollover();
      if (deepFocusEndAt) {
        handleDeepFocusWindowReturn();
      }
    });

    window.addEventListener('pagehide', () => {
      if (fragmentRunningSince) {
        flushFragmentSeconds({ keepRunning: false });
      }
    });

    window.addEventListener('beforeunload', (e) => {
      if (fragmentRunningSince) {
        flushFragmentSeconds({ keepRunning: false });
      }
      if (deepFocusEndAt) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }


  function computeGuidedRoutine(dayData) {
    const h = ensureHabitState();
    const goalMin = h.dailyGoalMinutes;
    const startMin = parseScheduleMinutes(h.scheduleStart);
    const [d1, d2, d3, d4] = getStageDurations(goalMin);
    const todaySec = getTodayStudySeconds();
    const dayNum = dayData?.day || appState.user.currentDay || 1;
    const tasks = getDayTasks(dayNum);

    const vocabList = Array.isArray(dayData?.vocab) ? dayData.vocab : [];
    const veryWeakCount = vocabList.filter((v) => getWeakLevel(v.id) === 2).length;
    const anyWeakCount = vocabList.filter((v) => getWeakLevel(v.id) > 0).length;

    const gqList = Array.isArray(dayData?.grammarQuizzes) ? dayData.grammarQuizzes : [];
    const answeredSet = new Set(appState.user.n5Progress?.answeredGrammarIds || []);
    const allGrammarDone = gqList.length > 0 && gqList.every((g) => answeredSet.has(g.id));

    const stages = [
      {
        id: 'triage',
        shortTitle: '快篩弱點',
        title: `① 30秒快篩今日單字（${d1} 分）`,
        timeRange: `${formatMinutesHHMM(startMin)}–${formatMinutesHHMM(startMin + d1)}`,
        startClock: formatMinutesHHMM(startMin),
        cta: '⚡ 開始 ① 暖身快篩今日單字',
        done: anyWeakCount > 0 || todaySec >= d1 * 60 || Boolean(tasks.lifeVocab),
      },
      {
        id: 'listen',
        shortTitle: '5詞盲聽',
        title: `② ${veryWeakCount > 0 ? `5詞循環紅詞（${veryWeakCount} 詞）` : '5詞循環盲聽'}（${d2} 分）`,
        timeRange: `${formatMinutesHHMM(startMin + d1)}–${formatMinutesHHMM(startMin + d1 + d2)}`,
        startClock: formatMinutesHHMM(startMin + d1),
        cta:
          veryWeakCount > 0
            ? `🎧 開始 ② 5詞循環聽紅詞（${veryWeakCount} 詞）`
            : '🎧 開始 ② 今日 5 詞循環盲聽',
        done: todaySec >= (d1 + d2) * 60 * 0.7 || (Boolean(tasks.lifeVocab) && Boolean(tasks.medVocab)),
      },
      {
        id: 'battle',
        shortTitle: '打怪清剿',
        title: `③ 弱點打怪／文法（${d3} 分）`,
        timeRange: `${formatMinutesHHMM(startMin + d1 + d2)}–${formatMinutesHHMM(startMin + d1 + d2 + d3)}`,
        startClock: formatMinutesHHMM(startMin + d1 + d2),
        cta:
          anyWeakCount > 0
            ? `⚔️ 開始 ③ 弱點打怪清剿（${anyWeakCount} 詞）`
            : '⚔️ 開始 ③ 今日綜合打怪戰',
        done: Boolean(tasks.quizPassed) || allGrammarDone,
      },
      {
        id: 'dialogue',
        shortTitle: '對話收尾',
        title: `④ 實境對話盲聽（${d4} 分）`,
        timeRange: `${formatMinutesHHMM(startMin + d1 + d2 + d3)}–${formatMinutesHHMM(startMin + goalMin)}`,
        startClock: formatMinutesHHMM(startMin + d1 + d2 + d3),
        cta: '🎭 開始 ④ 實境對話盲聽收尾',
        done: todaySec >= goalMin * 60 || Boolean(tasks.aiCopied),
      },
    ];

    const nextStage = stages.find((s) => !s.done) || null;
    return { stages, nextStage, veryWeakCount, anyWeakCount };
  }

  function downloadDailyIcs() {
    const h = ensureHabitState();
    const content = buildDailyIcsContent({
      scheduleStart: h.scheduleStart,
      goalMinutes: h.dailyGoalMinutes,
    });
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = h.scheduleStart.replace(':', '');
    a.href = url;
    a.download = `jp30-daily-${slug}-reminder.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    playBubblePop();
    showToast(
      `📅 已產生每日 ${formatScheduleRange(h.scheduleStart, h.dailyGoalMinutes)} 行事曆提醒！點開檔案即可加入 iPhone 行事曆`,
      4200
    );
  }

  function renderHabitCoachCardHtml(dayData) {
    const h = ensureHabitState();
    const today = getTodayDateStr();
    const todaySec = getTodayStudySeconds();
    const goalSec = h.dailyGoalMinutes * 60;
    const floorSec = h.floorMinutes * 60;
    const ratio = Math.min(1, todaySec / Math.max(1, goalSec));
    const pct = Math.min(100, Math.round(ratio * 100));
    const dashOffset = (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2);
    const winStatus = getScheduleWindowStatus(h.scheduleStart, h.dailyGoalMinutes);
    const rangeLabel = formatScheduleRange(h.scheduleStart, h.dailyGoalMinutes);

    const floorDone = todaySec >= floorSec || h.floorRewardedDates.includes(today);
    const goalDone = todaySec >= goalSec || h.goalRewardedDates.includes(today);
    const onTimeDone = h.onTimeBonusDates.includes(today);

    const fragUsed = getFragmentUsedSeconds();
    const fragRem = Math.max(0, FRAGMENT_DAILY_GOAL_SEC - fragUsed);
    const fragDone = fragUsed >= FRAGMENT_DAILY_GOAL_SEC || h.fragmentCompletedDates.includes(today);
    const fragRunning = isFragmentTimerRunning();
    const fragPct = Math.min(100, Math.round((fragUsed / FRAGMENT_DAILY_GOAL_SEC) * 100));

    const deepRunning = isDeepFocusRunning();
    const deepRem = getDeepFocusRemainingSeconds();
    const deepElapsed = deepRunning ? getDeepFocusElapsedSeconds() : 0;
    const deepDoneToday = h.deepFocusCompletedDates.includes(today);
    const deepPct = deepRunning ? Math.min(100, Math.round((deepElapsed / DEEP_FOCUS_DURATION_SEC) * 100)) : deepDoneToday ? 100 : 0;
    const deepWarn = deepRunning && (Boolean(deepFocusLeftAt) || deepFocusStrikes >= 1);

    const { stages, nextStage } = computeGuidedRoutine(dayData);

    const statusBadge =
      winStatus === 'now'
        ? `<span class="habit-schedule-pill is-now">🔔 練習時間到了！${rangeLabel}</span>`
        : winStatus === 'upcoming'
          ? `<span class="habit-schedule-pill is-soon">⏰ 即將開始：${rangeLabel}</span>`
          : `<span class="habit-schedule-pill">⏰ 固定時段 ${rangeLabel}</span>`;

    const ringCls = goalDone ? 'goal-done' : floorDone ? 'floor-done' : '';

    // 近 14 天熱力圖統計
    const cells = [];
    let weekSec = 0;
    let goalDays14 = 0;
    for (let offset = -13; offset <= 0; offset++) {
      const ds = getDateStrOffsetDays(offset);
      const sec = offset === 0 ? todaySec : Math.max(0, Number(h.dailySeconds[ds]) || 0);
      if (offset >= -6) weekSec += sec;
      const lv = sec >= goalSec ? 2 : sec >= floorSec ? 1 : 0;
      if (lv === 2) goalDays14++;
      const label = `${ds.slice(5).replace('-', '/')}：${Math.round(sec / 60)} 分鐘`;
      cells.push(
        `<div class="habit-hm-cell lv-${lv} ${offset === 0 ? 'is-today' : ''}" title="${escapeHtml(label)}">${Number(ds.slice(8))}</div>`
      );
    }
    const weekHrs = (weekSec / 3600).toFixed(1);

    const ctaHtml = nextStage
      ? `
        <button type="button" class="habit-autopilot-btn" data-action="habit-next-step" data-stage="${nextStage.id}">
          <span class="habit-autopilot-title">${escapeHtml(nextStage.cta)}</span>
          <span class="habit-autopilot-sub">建議時段 ${nextStage.timeRange}・可搭配下方雙計時器</span>
        </button>
      `
      : `
        <button type="button" class="habit-autopilot-btn is-done" data-action="habit-run-stage" data-stage="listen">
          <span class="habit-autopilot-title">🏆 今日 ${h.dailyGoalMinutes} 分鐘節奏已完成！</span>
          <span class="habit-autopilot-sub">想再衝刺可點此繼續 5 詞循環聽弱點</span>
        </button>
      `;

    const stagePillsHtml = stages
      .map(
        (s) => `
        <button type="button" class="habit-stage-pill ${s.done ? 'done' : nextStage?.id === s.id ? 'current' : ''}" data-action="habit-run-stage" data-stage="${s.id}" title="${escapeHtml(s.title)}">
          <span class="habit-stage-clock">${s.done ? '✓' : s.startClock}</span>
          <span class="habit-stage-name">${escapeHtml(s.shortTitle)}</span>
        </button>
      `
      )
      .join('');

    return `
      <section class="habit-coach-card ${winStatus === 'now' ? 'is-golden-window' : ''}" aria-label="每日固定練習儀表板">
        <div class="habit-head">
          ${statusBadge}
          <span class="habit-streak-mini">🔥 連勝 ${appState.user.streak?.count || 0} 天</span>
        </div>

        <div class="habit-main-row">
          <div class="habit-ring-wrap" aria-label="今日練習進度 ${pct}%">
            <svg class="habit-ring-svg" viewBox="0 0 76 76">
              <circle class="habit-ring-bg" cx="38" cy="38" r="${RING_RADIUS}" />
              <circle
                id="habit-ring-progress"
                class="habit-ring-fg ${ringCls}"
                cx="38"
                cy="38"
                r="${RING_RADIUS}"
                stroke-dasharray="${RING_CIRCUMFERENCE.toFixed(2)}"
                stroke-dashoffset="${dashOffset}"
              />
            </svg>
            <div class="habit-ring-center">
              <span id="habit-ring-time" class="habit-ring-time">${formatMmSs(todaySec)}</span>
              <span id="habit-ring-pct" class="habit-ring-pct">${pct}%</span>
            </div>
          </div>

          <div class="habit-cta-col">
            <div class="habit-milestones">
              <span class="habit-m-chip ${onTimeDone ? 'done' : ''}">🌟 準時</span>
              <span id="habit-chip-frag" class="habit-m-chip ${fragDone ? 'done' : ''}">⏱️ 零碎20分</span>
              <span id="habit-chip-deep" class="habit-m-chip ${deepDoneToday ? 'done' : ''}">🔒 連續30分</span>
              <span class="habit-m-chip ${floorDone ? 'done' : ''}">🔥 5分保底</span>
            </div>
            ${ctaHtml}
          </div>
        </div>

        <div class="habit-stages-grid">
          ${stagePillsHtml}
        </div>

        <div class="habit-dual-timers" aria-label="每日雙模式學習計時器">
          <div id="habit-frag-card" class="habit-timer-box is-fragment ${fragRunning ? 'is-running' : ''} ${fragDone && !fragRunning ? 'is-done' : ''}">
            <div class="habit-timer-head">
              <span class="habit-timer-tag">⏱️ 零碎倒數 20分</span>
            </div>
            <div id="habit-frag-time" class="habit-timer-digits">${formatMmSs(fragRem)}</div>
            <div class="habit-timer-track">
              <div id="habit-frag-bar" class="habit-timer-fill" style="width:${fragPct}%"></div>
            </div>
            <div id="habit-frag-meta" class="habit-timer-meta">${
              fragDone
                ? '今日已達標 ✅（明日重算 20:00）'
                : fragRunning
                  ? `計時中・已用 ${formatMmSs(fragUsed)}（未滿隔日重算）`
                  : fragUsed > 0
                    ? `已累 ${formatMmSs(fragUsed)}・未滿隔日重算 20:00`
                    : '每日必達｜未滿隔日重算 20:00'
            }</div>
            <button type="button" id="habit-frag-btn" class="habit-timer-btn" data-action="habit-toggle-fragment" ${fragDone && !fragRunning ? 'disabled' : ''}>${
              fragDone ? '✅ 今日已完成' : fragRunning ? '⏸ 暫停倒數' : fragUsed > 0 ? '▶️ 繼續倒數' : '▶️ 開始 20:00'
            }</button>
          </div>

          <div id="habit-deep-card" class="habit-timer-box is-deep ${deepRunning ? 'is-running' : ''} ${deepWarn ? 'is-warn' : ''} ${deepDoneToday && !deepRunning ? 'is-done' : ''}">
            <div class="habit-timer-head">
              <span class="habit-timer-tag">🔒 連續專注 30分</span>
            </div>
            <div id="habit-deep-time" class="habit-timer-digits">${formatMmSs(deepRem)}</div>
            <div class="habit-timer-track">
              <div id="habit-deep-bar" class="habit-timer-fill" style="width:${deepPct}%"></div>
            </div>
            <div id="habit-deep-meta" class="habit-timer-meta">${
              deepRunning
                ? deepFocusStrikes >= 1
                  ? '⚠️ 寬限已用完！再切視窗立即歸零'
                  : '鎖定中・請勿切換視窗或分頁'
                : deepDoneToday
                  ? `今日已完成 ✅（累計 ${h.deepFocusTotalCount} 次）`
                  : `禁切視窗｜累計完成 ${h.deepFocusTotalCount} 次`
            }</div>
            <button type="button" id="habit-deep-btn" class="habit-timer-btn" data-action="habit-toggle-deep-focus">${
              deepRunning ? '🔓 放棄本輪（歸零）' : deepDoneToday ? '🔒 再挑戰 30:00' : '🔒 開始專注 30:00'
            }</button>
          </div>
        </div>

        <div class="habit-util-row single">
          <button type="button" class="habit-util-btn" data-action="habit-download-ics">
            📅 加入每日提醒 (.ics)
          </button>
        </div>

        <details class="habit-details">
          <summary>
            <span>📊 近 14 天熱力圖（本週 ${weekHrs}h・達標 ${goalDays14} 天）＆ 時段設定</span>
            <span aria-hidden="true">▾</span>
          </summary>
          <div class="habit-details-body">
            <div class="habit-heatmap-grid" role="list" aria-label="近 14 天練習熱力圖">
              ${cells.join('')}
            </div>
            <div class="habit-heatmap-legend">
              <span><i class="hm-dot lv-0"></i>未練</span>
              <span><i class="hm-dot lv-1"></i>5–${h.dailyGoalMinutes - 1} 分保底</span>
              <span><i class="hm-dot lv-2"></i>≥${h.dailyGoalMinutes} 分滿額</span>
            </div>

            <div class="habit-settings-row">
              <span class="habit-settings-label">固定時段：</span>
              <button type="button" class="filter-pill ${h.scheduleStart === '22:00' ? 'active' : ''}" data-action="habit-set-schedule" data-time="22:00">晚上 22:00</button>
              <button type="button" class="filter-pill ${h.scheduleStart === '10:00' ? 'active' : ''}" data-action="habit-set-schedule" data-time="10:00">上午 10:00</button>
              <input type="time" id="habit-time-input" class="habit-time-input" value="${escapeHtml(h.scheduleStart)}" aria-label="自訂每日練習開始時間" />
            </div>

            <div class="habit-settings-row">
              <span class="habit-settings-label">每日目標：</span>
              ${[15, 30, 45, 50]
                .map(
                  (m) =>
                    `<button type="button" class="filter-pill ${h.dailyGoalMinutes === m ? 'active' : ''}" data-action="habit-set-goal" data-min="${m}">${m} 分鐘</button>`
                )
                .join('')}
            </div>

            <div class="habit-settings-row">
              <button type="button" class="habit-reset-frag-btn" data-action="habit-reset-fragment">↻ 重置今日 20 分零碎倒數</button>
            </div>

            <div class="habit-shortcut-tip">
              <strong>📱 iPhone「捷徑」每天 ${escapeHtml(h.scheduleStart)} 自動開網頁（超有效）：</strong><br/>
              1. 打開「捷徑」App →「自動化」→ 右上角「＋」→ 選「特定時間 ${escapeHtml(h.scheduleStart)}・每天」。<br/>
              2. 勾選「立即執行」（或「確認後執行」），新增動作「打開 URL」。<br/>
              3. 貼上 <code>${APP_LIVE_URL}</code>，時間一到手機就會自動幫你打開開始倒數！
            </div>
          </div>
        </details>
      </section>
    `;
  }

  return {
    startAudioStudySession,
    flushAudioStudySession,
    markInteractiveStudyActivity,
    getTodayStudySeconds,
    // 零碎 20 分倒數
    getFragmentUsedSeconds,
    getFragmentRemainingSeconds,
    isFragmentTimerRunning,
    startFragmentTimer,
    pauseFragmentTimer,
    toggleFragmentTimer,
    flushFragmentSeconds,
    completeFragmentTimer,
    resetTodayFragmentTimer,
    // 連續專注 30 分鎖定
    isDeepFocusRunning,
    getDeepFocusRemainingSeconds,
    getDeepFocusElapsedSeconds,
    startDeepFocus,
    handleDeepFocusWindowLeave,
    handleDeepFocusWindowReturn,
    failDeepFocus,
    abortDeepFocus,
    completeDeepFocus,
    openDeepFocusAbortConfirmModal,
    handleHabitModalAction,
    // 原有睡前定時結束倒數
    startFocusCountdown,
    stopFocusCountdown,
    cycleFocusCountdown,
    getFocusCountdownRemainingSec,
    getFocusCountdownLabel,
    syncHabitLiveDom,
    downloadDailyIcs,
    renderHabitCoachCardHtml,
    computeGuidedRoutine,
  };
}
