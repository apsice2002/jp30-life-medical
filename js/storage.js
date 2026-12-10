/**
 * localStorage 狀態管理與 JSON 匯出／匯入模組
 * 與既有的 jp30_life_medical_v1 完全向下相容，不清空原有打卡與弱點紀錄
 */

const STORAGE_KEY = 'jp30_life_medical_v1';

export function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultState() {
  return {
    version: 2,
    currentDay: 1,
    completedDays: [],
    weakVocabIds: [],
    weakPatternIds: [],
    weakProgress: {}, // { [vocabId]: 0..2 }
    xp: 0,
    streak: {
      count: 0,
      lastActiveDate: '',
      shields: 0,
      milestoneAwarded: 0,
    },
    dailyTasks: {}, // { [day]: { lifeVocab, medVocab, quizPassed, aiCopied } }
    rpg: {
      equipped: {
        head: 'head_none',
        outfit: 'outfit_basic',
        hand: 'hand_none',
        buddy: 'buddy_none',
      },
      unlockedHiddenIds: [],
      unlockedTitles: [],
      selectedTitle: '',
    },
    settings: {
      showKanji: false,
      speechRate: 1.0,
      voiceURI: '',
      vocabViewMode: 'compact', // 'compact' | 'card'
      aiSpeedPreset: 'ultra_slow', // 'ultra_slow' | 'slow_clear' | 'natural'
      blindMode: 'ja2', // 'ja2' | 'ja_zh' | 'ja2_zh'
      blindShuffle: false,
      sentencePlayMode: 'ja_zh_ex', // 'ja_zh_ex' | 'ja2_zh_ex'
    },
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeDailyTasks(rawTasks) {
  const out = {};
  if (!rawTasks || typeof rawTasks !== 'object') return out;
  for (const [k, val] of Object.entries(rawTasks)) {
    const dayNum = Number(k);
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 30) continue;
    if (!val || typeof val !== 'object') continue;
    out[String(dayNum)] = {
      lifeVocab: Boolean(val.lifeVocab),
      medVocab: Boolean(val.medVocab),
      quizPassed: Boolean(val.quizPassed),
      aiCopied: Boolean(val.aiCopied),
    };
  }
  return out;
}

function sanitizeWeakProgress(rawProg, weakVocabIds) {
  const out = {};
  if (!rawProg || typeof rawProg !== 'object') return out;
  const validSet = new Set(weakVocabIds);
  for (const [id, count] of Object.entries(rawProg)) {
    if (!validSet.has(id)) continue;
    const n = Number(count);
    if (Number.isFinite(n) && n >= 0 && n <= 2) {
      out[id] = Math.floor(n);
    }
  }
  return out;
}

function sanitizeState(raw) {
  const def = getDefaultState();
  if (!raw || typeof raw !== 'object') return def;

  const currentDay =
    typeof raw.currentDay === 'number' && raw.currentDay >= 1 && raw.currentDay <= 30
      ? Math.floor(raw.currentDay)
      : def.currentDay;

  const completedDays = Array.isArray(raw.completedDays)
    ? [...new Set(raw.completedDays.filter((d) => typeof d === 'number' && d >= 1 && d <= 30))].sort((a, b) => a - b)
    : [];

  const weakVocabIds = Array.isArray(raw.weakVocabIds)
    ? [...new Set(raw.weakVocabIds.filter((id) => typeof id === 'string' && id.trim()))]
    : [];

  const weakPatternIds = Array.isArray(raw.weakPatternIds)
    ? [...new Set(raw.weakPatternIds.filter((id) => typeof id === 'string' && id.trim()))]
    : [];

  const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const speechRate = rawSettings.speechRate === 0.75 ? 0.75 : 1.0;
  const vocabViewMode = rawSettings.vocabViewMode === 'card' ? 'card' : 'compact';
  const validPresets = ['ultra_slow', 'slow_clear', 'natural'];
  const aiSpeedPreset = validPresets.includes(rawSettings.aiSpeedPreset)
    ? rawSettings.aiSpeedPreset
    : def.settings.aiSpeedPreset;

  // 向下相容舊版：若原資料沒有 xp 欄位，依已完成天數自動補給初始 XP（每天 100 XP）
  const xp =
    typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0
      ? Math.floor(raw.xp)
      : completedDays.length * 100;

  const rawStreak = raw.streak && typeof raw.streak === 'object' ? raw.streak : {};
  const streakCount =
    typeof rawStreak.count === 'number' && rawStreak.count >= 0
      ? Math.floor(rawStreak.count)
      : completedDays.length > 0
        ? Math.min(completedDays.length, 1)
        : 0;

  const streak = {
    count: streakCount,
    lastActiveDate: typeof rawStreak.lastActiveDate === 'string' ? rawStreak.lastActiveDate : '',
    shields: typeof rawStreak.shields === 'number' && rawStreak.shields >= 0 ? Math.floor(rawStreak.shields) : 0,
    milestoneAwarded:
      typeof rawStreak.milestoneAwarded === 'number' && rawStreak.milestoneAwarded >= 0
        ? Math.floor(rawStreak.milestoneAwarded)
        : Math.floor(streakCount / 5),
  };

  const rawRpg = raw.rpg && typeof raw.rpg === 'object' ? raw.rpg : {};
  const rawEq = rawRpg.equipped && typeof rawRpg.equipped === 'object' ? rawRpg.equipped : {};
  const rpg = {
    equipped: {
      head: typeof rawEq.head === 'string' && rawEq.head ? rawEq.head : def.rpg.equipped.head,
      outfit: typeof rawEq.outfit === 'string' && rawEq.outfit ? rawEq.outfit : def.rpg.equipped.outfit,
      hand: typeof rawEq.hand === 'string' && rawEq.hand ? rawEq.hand : def.rpg.equipped.hand,
      buddy: typeof rawEq.buddy === 'string' && rawEq.buddy ? rawEq.buddy : def.rpg.equipped.buddy,
    },
    unlockedHiddenIds: Array.isArray(rawRpg.unlockedHiddenIds)
      ? [...new Set(rawRpg.unlockedHiddenIds.filter((id) => typeof id === 'string' && id.trim()))]
      : [],
    unlockedTitles: Array.isArray(rawRpg.unlockedTitles)
      ? [...new Set(rawRpg.unlockedTitles.filter((t) => typeof t === 'string' && t.trim()))]
      : [],
    selectedTitle: typeof rawRpg.selectedTitle === 'string' ? rawRpg.selectedTitle : '',
  };

  return {
    version: 2,
    currentDay,
    completedDays,
    weakVocabIds,
    weakPatternIds,
    weakProgress: sanitizeWeakProgress(raw.weakProgress, weakVocabIds),
    xp,
    streak,
    dailyTasks: sanitizeDailyTasks(raw.dailyTasks),
    rpg,
    settings: {
      showKanji: Boolean(rawSettings.showKanji),
      speechRate,
      voiceURI: typeof rawSettings.voiceURI === 'string' ? rawSettings.voiceURI : '',
      vocabViewMode,
      aiSpeedPreset,
      blindMode: ['ja2', 'ja_zh', 'ja2_zh'].includes(rawSettings.blindMode) ? rawSettings.blindMode : 'ja2',
      blindShuffle: Boolean(rawSettings.blindShuffle),
      sentencePlayMode: rawSettings.sentencePlayMode === 'ja2_zh_ex' ? 'ja2_zh_ex' : 'ja_zh_ex',
    },
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

/**
 * 記錄今日學習活躍，計算連勝（Streak）與休診護盾（每 5 天送 1 張，斷簽自動消耗保護）
 */
export function recordDailyActivity(state) {
  const today = getTodayDateStr();
  const s = state.streak;
  if (s.lastActiveDate === today) {
    return { shieldUsed: false, shieldEarned: false };
  }

  let shieldUsed = false;
  let shieldEarned = false;

  if (!s.lastActiveDate) {
    s.count = Math.max(1, s.count);
  } else {
    const prev = new Date(`${s.lastActiveDate}T00:00:00`);
    const curr = new Date(`${today}T00:00:00`);
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      s.count += 1;
    } else if (diffDays > 1) {
      if (s.shields > 0) {
        s.shields -= 1;
        s.count += 1;
        shieldUsed = true;
      } else {
        s.count = 1;
        s.milestoneAwarded = 0;
      }
    }
  }

  s.lastActiveDate = today;

  const newMilestone = Math.floor(s.count / 5);
  if (newMilestone > s.milestoneAwarded) {
    s.shields += newMilestone - s.milestoneAwarded;
    s.milestoneAwarded = newMilestone;
    shieldEarned = true;
  }

  return { shieldUsed, shieldEarned };
}

export function loadState() {
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    if (!text) return getDefaultState();
    return sanitizeState(JSON.parse(text));
  } catch {
    return getDefaultState();
  }
}

export function saveState(state) {
  const clean = sanitizeState({ ...state, updatedAt: new Date().toISOString() });
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // 忽略無痕模式或空間不足錯誤
  }
  return clean;
}

export function exportStateJSON(state) {
  const payload = {
    app: 'jp30-life-medical',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    data: sanitizeState(state),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedJSON(rawText) {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON 格式無效');
  }
  const source = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!Array.isArray(source.completedDays) && !Array.isArray(source.weakVocabIds) && !source.settings) {
    throw new Error('找不到有效的學習進度欄位');
  }
  return sanitizeState(source);
}

export function resetState() {
  const def = getDefaultState();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return def;
}
