/**
 * localStorage 狀態管理與 JSON 匯出／匯入模組
 */

const STORAGE_KEY = 'jp30_life_medical_v1';

export function getDefaultState() {
  return {
    version: 1,
    currentDay: 1,
    completedDays: [],
    weakVocabIds: [],
    weakPatternIds: [],
    settings: {
      showKanji: false,
      speechRate: 1.0,
      voiceURI: '',
      vocabViewMode: 'compact', // 'compact' | 'card'
    },
    updatedAt: new Date().toISOString(),
  };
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

  return {
    version: 1,
    currentDay,
    completedDays,
    weakVocabIds,
    weakPatternIds,
    settings: {
      showKanji: Boolean(rawSettings.showKanji),
      speechRate,
      voiceURI: typeof rawSettings.voiceURI === 'string' ? rawSettings.voiceURI : '',
      vocabViewMode,
    },
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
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
