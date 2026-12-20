/**
 * 每日 30 分鐘固定練習系統（預設 22:00–22:30）
 * - 真實有效計時（鎖屏／背景聽語音用時間戳差值精準計算，互動練習逾 45 秒自動暫停）
 * - 雙層獎勵機制：🌟 準時赴約、🔥 5 分鐘保底火苗、🏆 30 分鐘滿額大寶箱
 * - 4 段式一鍵導航菜單（暖身快篩 → 5 詞循環盲聽 → 打怪清剿 → 對話收尾）
 * - 番茄鐘／定時結束倒數、近 14 天熱力圖、.ics 行事曆每日提醒匯出與 iPhone 捷徑引導
 */

import { getTodayDateStr } from './storage.js';
import { playCoinJingle, playVictoryFanfare, playBubblePop, spawnConfetti } from './sfx.js';
import { isSequenceActive, speakText, isSpeechSupported } from './speech.js';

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
  } = ctx;

  let audioStartedAt = null;
  let lastInteractiveAt = 0;
  let pendingPersistSecs = 0;
  let focusCountdownEndAt = null;
  let focusCountdownMinutes = 0;
  let tickIntervalId = null;

  function ensureHabitState() {
    if (!appState.user.habit || typeof appState.user.habit !== 'object') {
      appState.user.habit = {
        dailyGoalMinutes: 30,
        floorMinutes: 5,
        scheduleStart: '22:00',
        scheduleCustomized: false,
        dailySeconds: {},
        goalRewardedDates: [],
        floorRewardedDates: [],
        onTimeBonusDates: [],
      };
    }
    const h = appState.user.habit;
    if (!h.dailySeconds || typeof h.dailySeconds !== 'object') h.dailySeconds = {};
    if (!Array.isArray(h.goalRewardedDates)) h.goalRewardedDates = [];
    if (!Array.isArray(h.floorRewardedDates)) h.floorRewardedDates = [];
    if (!Array.isArray(h.onTimeBonusDates)) h.onTimeBonusDates = [];
    if (![15, 30, 45].includes(Number(h.dailyGoalMinutes))) h.dailyGoalMinutes = 30;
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

  function getFocusCountdownRemainingSec() {
    if (!focusCountdownEndAt) return 0;
    return Math.max(0, Math.ceil((focusCountdownEndAt - Date.now()) / 1000));
  }

  function getFocusCountdownLabel() {
    const rem = getFocusCountdownRemainingSec();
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
    if (typeof document === 'undefined') return;
    const h = ensureHabitState();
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

    const focusBtn = document.getElementById('habit-focus-btn');
    if (focusBtn) {
      const rem = getFocusCountdownRemainingSec();
      const suggestedMins =
        todaySec < goalSec ? Math.max(5, Math.ceil((goalSec - todaySec) / 60)) : h.dailyGoalMinutes;
      focusBtn.textContent =
        rem > 0 ? `🍅 倒數 ${formatMmSs(rem)}（點取消）` : `🍅 開始 ${suggestedMins}:00 倒數`;
      focusBtn.classList.toggle('is-active', rem > 0);
    }

    const fsTimer = document.getElementById('fs-timer-chip');
    if (fsTimer) {
      const rem = getFocusCountdownRemainingSec();
      fsTimer.textContent = rem > 0 ? `⏱ ${formatMmSs(rem)}` : '⏱ 不定時';
      fsTimer.classList.toggle('active', rem > 0);
    }
  }

  function ensureTickLoop() {
    if (tickIntervalId || typeof setInterval === 'undefined' || typeof document === 'undefined') return;
    tickIntervalId = setInterval(() => {
      const hasAudio = Boolean(audioStartedAt);
      const hasCountdown = Boolean(focusCountdownEndAt);
      const recentlyInteractive =
        document.visibilityState === 'visible' && Date.now() - lastInteractiveAt <= 45000;

      if (hasAudio) {
        const liveElapsed = Math.floor((Date.now() - audioStartedAt) / 1000);
        if (liveElapsed >= 15) {
          flushAudioStudySession({ keepRunning: true });
        }
      } else if (recentlyInteractive) {
        addStudySeconds(1);
      }

      if (hasCountdown && Date.now() >= focusCountdownEndAt) {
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

    const { stages, nextStage } = computeGuidedRoutine(dayData);
    const remCountdown = getFocusCountdownRemainingSec();
    const suggestedMins =
      todaySec < goalSec ? Math.max(5, Math.ceil((goalSec - todaySec) / 60)) : h.dailyGoalMinutes;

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
          <span class="habit-autopilot-sub">建議時段 ${nextStage.timeRange}・點擊自動啟動計時</span>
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
      <section class="habit-coach-card ${winStatus === 'now' ? 'is-golden-window' : ''}" aria-label="每日 30 分鐘固定練習儀表板">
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
              <span class="habit-m-chip ${onTimeDone ? 'done' : ''}">🌟 準時 +30円</span>
              <span class="habit-m-chip ${floorDone ? 'done' : ''}">🔥 5分保底</span>
              <span class="habit-m-chip ${goalDone ? 'done' : ''}">🏆 ${h.dailyGoalMinutes}分大獎</span>
            </div>
            ${ctaHtml}
          </div>
        </div>

        <div class="habit-stages-grid">
          ${stagePillsHtml}
        </div>

        <div class="habit-util-row">
          <button type="button" id="habit-focus-btn" class="habit-util-btn ${remCountdown > 0 ? 'is-active' : ''}" data-action="habit-toggle-countdown">
            ${remCountdown > 0 ? `🍅 倒數 ${formatMmSs(remCountdown)}（點取消）` : `🍅 開始 ${suggestedMins}:00 倒數`}
          </button>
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
              ${[15, 30, 45]
                .map(
                  (m) =>
                    `<button type="button" class="filter-pill ${h.dailyGoalMinutes === m ? 'active' : ''}" data-action="habit-set-goal" data-min="${m}">${m} 分鐘</button>`
                )
                .join('')}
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
