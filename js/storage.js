/**
 * localStorage 狀態管理與 JSON 匯出／匯入模組
 * 與既有的 jp30_life_medical_v1 完全向下相容，不清空原有打卡、弱點與裝備紀錄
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
    version: 3,
    currentDay: 1,
    completedDays: [],
    weakVocabIds: [],
    weakPatternIds: [],
    weakLevels: {}, // { [vocabId]: 1 (🟠很不熟) | 2 (🔴非常不熟) }
    weakProgress: {}, // { [vocabId]: 0..1 (目前記憶盒連對進度，滿 2 自動降級或畢業) }
    xp: 0,
    coins: 350, // 動森小鎮日幣（円）
    streak: {
      count: 0,
      lastActiveDate: '',
      shields: 0,
      milestoneAwarded: 0,
    },
    dailyTasks: {}, // { [day]: { lifeVocab, medVocab, quizPassed, aiCopied } }
    appearance: {
      gender: 'female', // 'female' | 'male' | 'neutral'
      name: '旅人',
      hairStyle: 'bob_cute',
      hairColor: 'chestnut',
      skinTone: 'warm',
      eyeStyle: 'round',
      mouthStyle: 'smile',
      glasses: true,
      blush: true,
    },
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
    town: {
      currentZone: 'clinic', // 'clinic' | 'town'
      playerPos: {
        clinic: { x: 52, y: 74, dir: 1 },
        town: { x: 48, y: 76, dir: 1 },
      },
      ownedFurnitureIds: [
        'c_counter',
        'c_desk',
        'c_plant',
        't_sakura',
        't_vending',
        't_bench',
      ],
      placements: {
        clinic: [
          { uid: 'p_c1', itemId: 'c_counter', x: 24, y: 54, flip: false },
          { uid: 'p_c2', itemId: 'c_desk', x: 73, y: 56, flip: false },
          { uid: 'p_c3', itemId: 'c_plant', x: 14, y: 78, flip: false },
        ],
        town: [
          { uid: 'p_t1', itemId: 't_sakura', x: 78, y: 52, flip: false },
          { uid: 'p_t2', itemId: 't_vending', x: 54, y: 49, flip: false },
          { uid: 'p_t3', itemId: 't_bench', x: 28, y: 74, flip: false },
        ],
      },
    },
    battle: {
      defeatedMonsters: {}, // { [monsterId]: count }
      capturedMonsters: [], // [monsterId]
      bossesCleared: [], // [bossId]
      totalWins: 0,
      bestCombo: 0,
    },
    n5Progress: {
      answeredGrammarIds: [],
      answeredCompIds: [],
      weakGrammarIds: [],
    },
    habit: {
      dailyGoalMinutes: 30, // 15 | 30 | 45 | 50
      floorMinutes: 5, // 5 分鐘保底火苗
      scheduleStart: '22:00', // 固定時段開始時間 HH:MM（預設 22:00–22:30）
      scheduleCustomized: false,
      dailySeconds: {}, // { 'YYYY-MM-DD': seconds } 保留近 90 天
      dailyFragmentSeconds: {}, // { 'YYYY-MM-DD': 0..1200 } 零碎時間 20 分倒數已用秒數（保留近 90 天）
      fragmentCompletedDates: [], // 已完成當日 20 分零碎倒數日期
      deepFocusCompletedDates: [], // 已完成連續 30 分專注日期
      deepFocusTotalCount: 0, // 累計完成連續 30 分專注次數
      goalRewardedDates: [], // 已領 30 分鐘達標大獎日期
      floorRewardedDates: [], // 已達 5 分鐘保底日期
      onTimeBonusDates: [], // 準時在固定時段開練領獎日期
    },
    pet: {
      species: 'shiba', // 'shiba' | 'cat' | 'capybara'
      name: '小柴',
      stage: 0, // 0: 神秘蛋 | 1: 幼年體 | 2: 成長體 | 3: 究極體
      branch: '', // '' | 'medical' | 'life'
      bond: 0,
      medPoints: 0,
      lifePoints: 0,
      hunger: 85,
      energy: 85,
      lastUpdatedAt: new Date().toISOString(),
      lastPetAt: '',
      inventory: { onigiri: 2, mikan: 1 },
      battleSupportCharges: 1,
    },
    clinic: {
      healedCaseIds: [],
      lastConsultDate: '',
      totalHealed: 0,
    },
    mnemonicFeedback: {}, // { [vocabId]: { reasons: string[], comment: string, updatedAt: string } }
    settings: {
      themeMode: 'auto', // 'auto' | 'day' | 'night'
      showKanji: false,
      speechRate: 1.0,
      voiceURI: '',
      vocabViewMode: 'compact', // 'compact' | 'card'
      aiSpeedPreset: 'ultra_slow', // 'ultra_slow' | 'slow_clear' | 'natural'
      blindMode: 'ja2', // 'ja2' | 'ja_zh' | 'ja2_zh'
      blindShuffle: false,
      blindChunkLoop: false,
      blindChunkRounds: 3, // 3 | 4 | 5 | 0 (0 = 無限循環)
      sentencePlayMode: 'ja_zh_ex', // 'ja_zh_ex' | 'ja2_zh_ex'
      blindLandscape: true, // 連續盲聽預設橫幅大字模式
      soundEnabled: true,
      stageCollapsed: false,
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

function sanitizeWeakLevels(rawLevels, weakVocabIds) {
  const out = {};
  const src = rawLevels && typeof rawLevels === 'object' ? rawLevels : {};
  for (const id of weakVocabIds) {
    out[id] = Number(src[id]) === 2 ? 2 : 1;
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
    if (Number.isFinite(n) && n >= 0) {
      // 記憶盒每階 2 點晉升（向下相容舊版 2/3 進度：保留為 1/2，同樣剩 1 次答對即畢業）
      out[id] = Math.min(1, Math.floor(n));
    }
  }
  return out;
}

function clampCoord(val, min, max, fallback) {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(min, Math.min(max, Math.round(val * 10) / 10))
    : fallback;
}

function sanitizePlacements(rawList, fallbackList) {
  if (!Array.isArray(rawList)) return fallbackList;
  const out = [];
  for (let i = 0; i < rawList.length; i++) {
    const p = rawList[i];
    if (!p || typeof p !== 'object' || typeof p.itemId !== 'string' || !p.itemId.trim()) continue;
    out.push({
      uid: typeof p.uid === 'string' && p.uid.trim() ? p.uid : `p_${Date.now()}_${i}`,
      itemId: p.itemId.trim(),
      x: clampCoord(p.x, 8, 92, 50),
      y: clampCoord(p.y, 43, 88, 65),
      flip: Boolean(p.flip),
    });
  }
  return out;
}

function sanitizeAppearance(rawApp, defApp) {
  if (!rawApp || typeof rawApp !== 'object') return { ...defApp };
  const validGenders = ['female', 'male', 'neutral'];
  const validHairs = ['short_fluffy', 'bob_cute', 'ponytail', 'twintail', 'parted_neat', 'curly_soft'];
  const validColors = ['chestnut', 'honey', 'midnight', 'sakura', 'matcha', 'ash'];
  const validSkins = ['fair', 'warm', 'tan', 'bronze'];
  const validEyes = ['round', 'smile', 'sparkle', 'gentle'];
  const validMouths = ['smile', 'grin', 'cat', 'o'];

  return {
    gender: validGenders.includes(rawApp.gender) ? rawApp.gender : defApp.gender,
    name:
      typeof rawApp.name === 'string' && rawApp.name.trim()
        ? rawApp.name.trim().slice(0, 12)
        : defApp.name,
    hairStyle: validHairs.includes(rawApp.hairStyle) ? rawApp.hairStyle : defApp.hairStyle,
    hairColor: validColors.includes(rawApp.hairColor) ? rawApp.hairColor : defApp.hairColor,
    skinTone: validSkins.includes(rawApp.skinTone) ? rawApp.skinTone : defApp.skinTone,
    eyeStyle: validEyes.includes(rawApp.eyeStyle) ? rawApp.eyeStyle : defApp.eyeStyle,
    mouthStyle: validMouths.includes(rawApp.mouthStyle) ? rawApp.mouthStyle : defApp.mouthStyle,
    glasses: rawApp.glasses !== undefined ? Boolean(rawApp.glasses) : defApp.glasses,
    blush: rawApp.blush !== undefined ? Boolean(rawApp.blush) : defApp.blush,
  };
}

function sanitizeTown(rawTown, defTown) {
  if (!rawTown || typeof rawTown !== 'object') return JSON.parse(JSON.stringify(defTown));

  const currentZone = rawTown.currentZone === 'town' ? 'town' : 'clinic';
  const rawPos = rawTown.playerPos && typeof rawTown.playerPos === 'object' ? rawTown.playerPos : {};
  const cPos = rawPos.clinic && typeof rawPos.clinic === 'object' ? rawPos.clinic : {};
  const tPos = rawPos.town && typeof rawPos.town === 'object' ? rawPos.town : {};

  const starterIds = defTown.ownedFurnitureIds;
  const rawOwned = Array.isArray(rawTown.ownedFurnitureIds)
    ? rawTown.ownedFurnitureIds.filter((id) => typeof id === 'string' && id.trim())
    : [];
  const ownedFurnitureIds = [...new Set([...starterIds, ...rawOwned])];

  const rawPlace = rawTown.placements && typeof rawTown.placements === 'object' ? rawTown.placements : {};

  return {
    currentZone,
    playerPos: {
      clinic: {
        x: clampCoord(cPos.x, 10, 90, defTown.playerPos.clinic.x),
        y: clampCoord(cPos.y, 45, 88, defTown.playerPos.clinic.y),
        dir: cPos.dir === -1 ? -1 : 1,
      },
      town: {
        x: clampCoord(tPos.x, 10, 90, defTown.playerPos.town.x),
        y: clampCoord(tPos.y, 45, 88, defTown.playerPos.town.y),
        dir: tPos.dir === -1 ? -1 : 1,
      },
    },
    ownedFurnitureIds,
    placements: {
      clinic: sanitizePlacements(rawPlace.clinic, defTown.placements.clinic),
      town: sanitizePlacements(rawPlace.town, defTown.placements.town),
    },
  };
}

function sanitizeBattle(rawBattle, defBattle) {
  if (!rawBattle || typeof rawBattle !== 'object') return { ...defBattle, defeatedMonsters: {} };
  const defeated = {};
  if (rawBattle.defeatedMonsters && typeof rawBattle.defeatedMonsters === 'object') {
    for (const [k, v] of Object.entries(rawBattle.defeatedMonsters)) {
      const n = Number(v);
      if (typeof k === 'string' && Number.isFinite(n) && n > 0) {
        defeated[k] = Math.floor(n);
      }
    }
  }
  return {
    defeatedMonsters: defeated,
    capturedMonsters: Array.isArray(rawBattle.capturedMonsters)
      ? [...new Set(rawBattle.capturedMonsters.filter((x) => typeof x === 'string' && x.trim()))]
      : [],
    bossesCleared: Array.isArray(rawBattle.bossesCleared)
      ? [...new Set(rawBattle.bossesCleared.filter((x) => typeof x === 'string' && x.trim()))]
      : [],
    totalWins:
      typeof rawBattle.totalWins === 'number' && rawBattle.totalWins >= 0
        ? Math.floor(rawBattle.totalWins)
        : 0,
    bestCombo:
      typeof rawBattle.bestCombo === 'number' && rawBattle.bestCombo >= 0
        ? Math.floor(rawBattle.bestCombo)
        : 0,
  };
}

function sanitizeN5Progress(rawN5) {
  if (!rawN5 || typeof rawN5 !== 'object') {
    return { answeredGrammarIds: [], answeredCompIds: [], weakGrammarIds: [] };
  }
  const cleanArr = (arr) =>
    Array.isArray(arr) ? [...new Set(arr.filter((x) => typeof x === 'string' && x.trim()))] : [];
  return {
    answeredGrammarIds: cleanArr(rawN5.answeredGrammarIds),
    answeredCompIds: cleanArr(rawN5.answeredCompIds),
    weakGrammarIds: cleanArr(rawN5.weakGrammarIds),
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
  const speechRate =
    rawSettings.speechRate === 0.6 || rawSettings.speechRate === 0.75
      ? 0.6
      : rawSettings.speechRate === 1.3
        ? 1.3
        : 1.0;
  const vocabViewMode = rawSettings.vocabViewMode === 'card' ? 'card' : 'compact';
  const validPresets = ['ultra_slow', 'slow_clear', 'natural'];
  const aiSpeedPreset = validPresets.includes(rawSettings.aiSpeedPreset)
    ? rawSettings.aiSpeedPreset
    : def.settings.aiSpeedPreset;

  const xp =
    typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0
      ? Math.floor(raw.xp)
      : completedDays.length * 100;

  // 向下相容舊版：若尚無日幣欄位，依既有 XP 與完成天數自動發放開局建設基金
  const coins =
    typeof raw.coins === 'number' && Number.isFinite(raw.coins) && raw.coins >= 0
      ? Math.floor(raw.coins)
      : Math.max(350, xp * 2 + completedDays.length * 100);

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

  const isDateKey = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const sanitizeDateArray = (arr) =>
    Array.isArray(arr)
      ? [...new Set(arr.filter(isDateKey))].sort().slice(-90)
      : [];

  const rawHabit = raw.habit && typeof raw.habit === 'object' ? raw.habit : {};
  const dailyGoalMinutes = [15, 30, 45, 50].includes(Number(rawHabit.dailyGoalMinutes))
    ? Number(rawHabit.dailyGoalMinutes)
    : def.habit.dailyGoalMinutes;
  const scheduleCustomized = Boolean(rawHabit.scheduleCustomized);
  let scheduleStart =
    typeof rawHabit.scheduleStart === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(rawHabit.scheduleStart)
      ? rawHabit.scheduleStart
      : def.habit.scheduleStart;
  if (!scheduleCustomized && scheduleStart === '10:00') {
    scheduleStart = '22:00';
  }
  const rawDailySeconds =
    rawHabit.dailySeconds && typeof rawHabit.dailySeconds === 'object' ? rawHabit.dailySeconds : {};
  const validSecEntries = Object.entries(rawDailySeconds)
    .filter(([k, v]) => isDateKey(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-90);
  const dailySeconds = {};
  for (const [k, v] of validSecEntries) {
    dailySeconds[k] = Math.min(86400, Math.floor(v));
  }
  const rawDailyFragSeconds =
    rawHabit.dailyFragmentSeconds && typeof rawHabit.dailyFragmentSeconds === 'object'
      ? rawHabit.dailyFragmentSeconds
      : {};
  const validFragEntries = Object.entries(rawDailyFragSeconds)
    .filter(([k, v]) => isDateKey(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-90);
  const dailyFragmentSeconds = {};
  for (const [k, v] of validFragEntries) {
    dailyFragmentSeconds[k] = Math.min(1200, Math.floor(v));
  }
  const fragmentCompletedDates = sanitizeDateArray(rawHabit.fragmentCompletedDates);
  const deepFocusCompletedDates = sanitizeDateArray(rawHabit.deepFocusCompletedDates);
  const deepFocusTotalCount = Math.max(
    deepFocusCompletedDates.length,
    Math.min(99999, Math.floor(Number(rawHabit.deepFocusTotalCount) || 0))
  );
  const habit = {
    dailyGoalMinutes,
    floorMinutes: 5,
    scheduleStart,
    scheduleCustomized,
    dailySeconds,
    dailyFragmentSeconds,
    fragmentCompletedDates,
    deepFocusCompletedDates,
    deepFocusTotalCount,
    goalRewardedDates: sanitizeDateArray(rawHabit.goalRewardedDates),
    floorRewardedDates: sanitizeDateArray(rawHabit.floorRewardedDates),
    onTimeBonusDates: sanitizeDateArray(rawHabit.onTimeBonusDates),
  };

  const validSpecies = ['shiba', 'cat', 'capybara'];
  const rawPet = raw.pet && typeof raw.pet === 'object' ? raw.pet : {};
  const species = validSpecies.includes(rawPet.species) ? rawPet.species : def.pet.species;
  const stage =
    typeof rawPet.stage === 'number' && Number.isFinite(rawPet.stage)
      ? Math.max(0, Math.min(3, Math.floor(rawPet.stage)))
      : 0;
  const branch = ['medical', 'life'].includes(rawPet.branch) ? rawPet.branch : '';
  const clampNum = (val, min, max, fb) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, Math.round(val))) : fb;
  const rawInv = rawPet.inventory && typeof rawPet.inventory === 'object' ? rawPet.inventory : def.pet.inventory;
  const inventory = {};
  for (const [k, v] of Object.entries(rawInv)) {
    if (typeof k !== 'string' || !k.trim()) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) {
      inventory[k] = Math.min(99, Math.floor(n));
    }
  }
  const pet = {
    species,
    name: typeof rawPet.name === 'string' && rawPet.name.trim() ? rawPet.name.trim().slice(0, 12) : def.pet.name,
    stage,
    branch: stage >= 3 ? branch : '',
    bond: clampNum(rawPet.bond, 0, 99999, 0),
    medPoints: clampNum(rawPet.medPoints, 0, 9999, 0),
    lifePoints: clampNum(rawPet.lifePoints, 0, 9999, 0),
    hunger: clampNum(rawPet.hunger, 10, 100, def.pet.hunger),
    energy: clampNum(rawPet.energy, 15, 100, def.pet.energy),
    lastUpdatedAt:
      typeof rawPet.lastUpdatedAt === 'string' && rawPet.lastUpdatedAt
        ? rawPet.lastUpdatedAt
        : def.pet.lastUpdatedAt,
    lastPetAt: typeof rawPet.lastPetAt === 'string' ? rawPet.lastPetAt : '',
    inventory,
    battleSupportCharges: clampNum(rawPet.battleSupportCharges, 0, 20, def.pet.battleSupportCharges),
  };

  const rawClinic = raw.clinic && typeof raw.clinic === 'object' ? raw.clinic : {};
  const healedCaseIds = Array.isArray(rawClinic.healedCaseIds)
    ? [...new Set(rawClinic.healedCaseIds.filter((id) => typeof id === 'string' && id.trim()))]
    : [];
  const clinic = {
    healedCaseIds,
    lastConsultDate: typeof rawClinic.lastConsultDate === 'string' ? rawClinic.lastConsultDate : '',
    totalHealed: clampNum(rawClinic.totalHealed, healedCaseIds.length, 9999, healedCaseIds.length),
  };

  const validFbReasons = new Set(['text', 'image', 'garbled', 'idea']);
  const rawFb = raw.mnemonicFeedback && typeof raw.mnemonicFeedback === 'object' ? raw.mnemonicFeedback : {};
  const mnemonicFeedback = {};
  for (const [id, entry] of Object.entries(rawFb)) {
    if (typeof id !== 'string' || !id.trim() || !entry || typeof entry !== 'object') continue;
    const reasons = Array.isArray(entry.reasons)
      ? [...new Set(entry.reasons.filter((r) => typeof r === 'string' && validFbReasons.has(r)))]
      : [];
    const comment = typeof entry.comment === 'string' ? entry.comment.trim().slice(0, 300) : '';
    if (reasons.length === 0 && !comment) continue;
    mnemonicFeedback[id.trim()] = {
      reasons,
      comment,
      updatedAt: typeof entry.updatedAt === 'string' && entry.updatedAt ? entry.updatedAt : new Date().toISOString(),
    };
  }

  const themeMode = ['auto', 'day', 'night'].includes(rawSettings.themeMode) ? rawSettings.themeMode : 'auto';

  return {
    version: 3,
    currentDay,
    completedDays,
    weakVocabIds,
    weakPatternIds,
    weakLevels: sanitizeWeakLevels(raw.weakLevels, weakVocabIds),
    weakProgress: sanitizeWeakProgress(raw.weakProgress, weakVocabIds),
    xp,
    coins,
    streak,
    dailyTasks: sanitizeDailyTasks(raw.dailyTasks),
    appearance: sanitizeAppearance(raw.appearance, def.appearance),
    rpg,
    town: sanitizeTown(raw.town, def.town),
    battle: sanitizeBattle(raw.battle, def.battle),
    n5Progress: sanitizeN5Progress(raw.n5Progress),
    habit,
    pet,
    clinic,
    mnemonicFeedback,
    settings: {
      themeMode,
      showKanji: Boolean(rawSettings.showKanji),
      speechRate,
      voiceURI: typeof rawSettings.voiceURI === 'string' ? rawSettings.voiceURI : '',
      vocabViewMode,
      aiSpeedPreset,
      blindMode: ['ja2', 'ja_zh', 'ja2_zh'].includes(rawSettings.blindMode) ? rawSettings.blindMode : 'ja2',
      blindShuffle: Boolean(rawSettings.blindShuffle),
      blindChunkLoop: Boolean(rawSettings.blindChunkLoop),
      blindChunkRounds: [0, 3, 4, 5].includes(rawSettings.blindChunkRounds) ? rawSettings.blindChunkRounds : 3,
      sentencePlayMode: rawSettings.sentencePlayMode === 'ja2_zh_ex' ? 'ja2_zh_ex' : 'ja_zh_ex',
      blindLandscape: rawSettings.blindLandscape !== undefined ? Boolean(rawSettings.blindLandscape) : true,
      soundEnabled: rawSettings.soundEnabled !== undefined ? Boolean(rawSettings.soundEnabled) : true,
      stageCollapsed: Boolean(rawSettings.stageCollapsed),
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

let lastStorageError = { failed: false, message: '' };

export function getLastStorageError() {
  return { ...lastStorageError };
}

export function saveState(state) {
  const clean = sanitizeState({ ...state, updatedAt: new Date().toISOString() });
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    lastStorageError = { failed: false, message: '' };
  } catch (err) {
    lastStorageError = { failed: true, message: err?.name || 'StorageError' };
  }
  return clean;
}

export function exportStateJSON(state) {
  const payload = {
    app: 'jp30-life-medical',
    schemaVersion: 3,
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
