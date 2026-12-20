/**
 * 擬真電子雞日語夥伴資料、飼料零食商店目錄、分支進化計算與精緻 SVG 繪製
 * - 3 種夥伴（柴犬 / 招財貓 / 溫泉水豚），各 4 階段：蛋 → 幼年 → 成長 → 醫療/生活分支究極體
 * - 6 種日文飼料與補給（含扭蛋盒與打怪支援技充能營養劑）
 * - 真實時間衰減飽食度與元氣（最低保留 10/15，不會死亡，只會打瞌睡或餓肚子催你 22:00 來練）
 */

export const PET_EVOLUTION_THRESHOLDS = [40, 140, 320];

export const PET_SPECIES = [
  {
    id: 'shiba',
    defaultName: '小柴',
    emoji: '🐕',
    label: '柴犬',
    stages: {
      0: {
        name: '神秘柴犬蛋',
        kana: 'たまご',
        title: '孵化準備中',
        desc: '摸摸牠或餵一顆飯糰，親密度滿 40 就會破殼囉！',
      },
      1: {
        name: '小奶柴',
        kana: 'こいぬ',
        title: '見習小夥伴',
        desc: '對日文聲音超好奇，常在診所門口等著你 22:00 來練習。',
      },
      2: {
        name: '紅領巾柴',
        kana: 'しばいぬ',
        title: '診所小幫手',
        desc: '餵食傾向會決定牠進化成「白衣名醫柴」還是「拉麵職人柴」！',
      },
      3: {
        medical: {
          name: '白衣名醫柴',
          kana: 'めいいしば',
          title: '醫療系究極體',
          desc: '披著迷你白袍掛著聽診器，專精症狀聽力與問診節奏！',
          battlePerkText: '暴擊判定 +1.2 秒・開局必殺技 +1',
          perks: { critSec: 1.2, startUlt: 1 },
        },
        life: {
          name: '拉麵職人柴',
          kana: 'らーめんしば',
          title: '生活系究極體',
          desc: '綁上熱血頭帶，熟悉日本生活街頭點餐與購物會話！',
          battlePerkText: '日幣掉落 +25%・第 1 題自動刪錯選項',
          perks: { coinPct: 25, autoEliminate: 1 },
        },
      },
    },
  },
  {
    id: 'cat',
    defaultName: '麻糬貓',
    emoji: '🐱',
    label: '招財貓',
    stages: {
      0: {
        name: '鈴鐺貓蛋',
        kana: 'すずたまご',
        title: '孵化準備中',
        desc: '輕輕晃動就會發出鈴鐺聲，親密度滿 40 立即孵化！',
      },
      1: {
        name: '招財小貓',
        kana: 'こねこ',
        title: '見習招財貓',
        desc: '喜歡趴在暖暖的診所櫃檯上聽你唸單字。',
      },
      2: {
        name: '福氣三花貓',
        kana: 'みけねこ',
        title: '夜間櫃檯長',
        desc: '多餵維他命橘子會進化為「漢方藥師貓」，多吃甜點則變成「抹茶甜點師貓」！',
      },
      3: {
        medical: {
          name: '漢方藥師貓',
          kana: 'やくしねこ',
          title: '醫療系究極體',
          desc: '戴著藥師帽調配溫和處方，默默守護你的戰鬥生命值！',
          battlePerkText: '打怪生命 ❤️ +1・開局必殺技 +1',
          perks: { extraHeart: 1, startUlt: 1 },
        },
        life: {
          name: '抹茶甜點師貓',
          kana: 'まっちゃねこ',
          title: '生活系究極體',
          desc: '拿著茶筅在京都茶屋學徒修行，超會幫你招來日幣！',
          battlePerkText: '日幣掉落 +30%・暴擊判定 +1.0 秒',
          perks: { coinPct: 30, critSec: 1.0 },
        },
      },
    },
  },
  {
    id: 'capybara',
    defaultName: '柚子豚',
    emoji: '🦫',
    label: '溫泉水豚',
    stages: {
      0: {
        name: '柚子溫泉蛋',
        kana: 'ゆずたまご',
        title: '孵化準備中',
        desc: '散發淡淡柚子香氣，親密度滿 40 就能孵出水豚寶寶！',
      },
      1: {
        name: '迷你水豚',
        kana: 'かぴばら',
        title: '療癒見習生',
        desc: '情緒超級穩定，每天 22:00 陪你放鬆睡前學日語。',
      },
      2: {
        name: '毛巾水豚',
        kana: 'おんせんかぴ',
        title: '值班舒壓員',
        desc: '頭頂折好小毛巾，準備依你的餵食偏好進化成專屬職人！',
      },
      3: {
        medical: {
          name: '療癒護理師水豚',
          kana: 'かんごかぴ',
          title: '醫療系究極體',
          desc: '戴上柔和護理師帽，讓你在打怪考驗時冷靜又安心！',
          battlePerkText: '打怪生命 ❤️ +1・作答時間 +2 秒',
          perks: { extraHeart: 1, timerSec: 2 },
        },
        life: {
          name: '溫泉旅館老闆水豚',
          kana: 'おかみかぴ',
          title: '生活系究極體',
          desc: '經營著深夜溫馨旅館，超擅長款待遠道而來的旅人！',
          battlePerkText: 'XP 獲得 +25%・作答時間 +3 秒',
          perks: { xpPct: 25, timerSec: 3 },
        },
      },
    },
  },
];

export const PET_FOOD_CATALOG = [
  {
    id: 'onigiri',
    emoji: '🍙',
    kana: 'おにぎり',
    kanji: 'お握り',
    nameZh: '鮭魚飯糰',
    price: 30,
    hunger: 30,
    energy: 10,
    bond: 12,
    medPts: 0,
    lifePts: 1,
    supportCharges: 0,
    tag: '生活',
    effectText: '飽食+30・元氣+10・親密+12',
  },
  {
    id: 'yakizakana',
    emoji: '🐟',
    kana: 'やきざかな',
    kanji: '焼き魚定食',
    nameZh: '烤鮭魚定食',
    price: 60,
    hunger: 50,
    energy: 15,
    bond: 26,
    medPts: 0,
    lifePts: 3,
    supportCharges: 0,
    tag: '生活路線',
    effectText: '飽食+50・親密+26・生活進化值+3',
  },
  {
    id: 'mikan',
    emoji: '🍊',
    kana: 'みかん',
    kanji: '蜜柑',
    nameZh: '維他命橘子',
    price: 60,
    hunger: 35,
    energy: 40,
    bond: 26,
    medPts: 3,
    lifePts: 0,
    supportCharges: 0,
    tag: '醫療路線',
    effectText: '飽食+35・元氣+40・醫療進化值+3',
  },
  {
    id: 'matcha_parfait',
    emoji: '🍵',
    kana: 'まっちゃパフェ',
    kanji: '抹茶パフェ',
    nameZh: '宇治抹茶聖代',
    price: 120,
    hunger: 30,
    energy: 45,
    bond: 60,
    medPts: 0,
    lifePts: 4,
    supportCharges: 0,
    tag: '大升親密',
    effectText: '元氣+45・親密+60・生活進化值+4',
  },
  {
    id: 'eiyouzai',
    emoji: '💊',
    kana: 'えいようざい',
    kanji: '栄養剤',
    nameZh: '元氣營養劑',
    price: 140,
    hunger: 15,
    energy: 55,
    bond: 45,
    medPts: 4,
    lifePts: 0,
    supportCharges: 1,
    tag: '戰鬥支援',
    effectText: '元氣+55・親密+45・充能1次「刪錯選項」',
  },
  {
    id: 'gacha_box',
    emoji: '🎁',
    kana: 'しんやガチャ',
    kanji: '深夜ガチャ',
    nameZh: '深夜零食扭蛋盒',
    price: 160,
    hunger: 0,
    energy: 0,
    bond: 30,
    medPts: 0,
    lifePts: 0,
    supportCharges: 0,
    isGacha: true,
    tag: '隨機驚喜',
    effectText: '開出 2–3 樣隨機零食或營養劑・親密+30',
  },
];

export function getFoodById(id) {
  return PET_FOOD_CATALOG.find((f) => f.id === id) || null;
}

export function getSpeciesById(id) {
  return PET_SPECIES.find((s) => s.id === id) || PET_SPECIES[0];
}

export function getPetStageMeta(pet) {
  const sp = getSpeciesById(pet?.species);
  const stage = Math.max(0, Math.min(3, Math.floor(Number(pet?.stage) || 0)));
  const bond = Math.max(0, Number(pet?.bond) || 0);

  let branch = '';
  let info;
  if (stage >= 3) {
    branch = pet?.branch === 'life' ? 'life' : pet?.branch === 'medical' ? 'medical' : (pet?.medPoints || 0) >= (pet?.lifePoints || 0) ? 'medical' : 'life';
    info = sp.stages[3][branch];
  } else {
    info = sp.stages[stage];
  }

  const nextThreshold = stage < 3 ? PET_EVOLUTION_THRESHOLDS[stage] : null;
  const prevThreshold = stage === 0 ? 0 : PET_EVOLUTION_THRESHOLDS[stage - 1];
  const canEvolve = nextThreshold !== null && bond >= nextThreshold;
  const stageProgressPct =
    nextThreshold === null
      ? 100
      : Math.max(0, Math.min(100, Math.round(((bond - prevThreshold) / Math.max(1, nextThreshold - prevThreshold)) * 100)));

  return {
    species: sp,
    stage,
    branch,
    name: info.name,
    kana: info.kana,
    title: info.title,
    desc: info.desc,
    battlePerkText: info.battlePerkText || '',
    perks: info.perks || {},
    nextThreshold,
    prevThreshold,
    canEvolve,
    stageProgressPct,
    predictedBranch: (pet?.medPoints || 0) >= (pet?.lifePoints || 0) ? 'medical' : 'life',
  };
}

/**
 * 依真實經過時間計算電子雞飽食度／元氣與心情狀態
 */
export function computeLivePetVitals(pet, nowMs = Date.now()) {
  const baseHunger = typeof pet?.hunger === 'number' ? pet.hunger : 85;
  const baseEnergy = typeof pet?.energy === 'number' ? pet.energy : 85;
  const lastTs = pet?.lastUpdatedAt ? Date.parse(pet.lastUpdatedAt) : nowMs;
  const elapsedHours = Number.isFinite(lastTs)
    ? Math.max(0, Math.min(72, (nowMs - lastTs) / (1000 * 60 * 60)))
    : 0;

  const hunger = Math.max(10, Math.min(100, Math.round(baseHunger - elapsedHours * 3.5)));
  const energy = Math.max(15, Math.min(100, Math.round(baseEnergy - elapsedHours * 2.5)));
  const meta = getPetStageMeta(pet);

  let mood = 'happy';
  let statusLine = '元氣滿滿，隨時陪你練日語！';
  let kanaLine = 'いっしょにがんばろう！';
  let zhLine = '我們一起加油吧！';

  if (meta.canEvolve) {
    mood = 'ecstatic';
    statusLine = meta.stage === 0 ? '🥚 蛋在發光，準備破殼了！' : '✨ 進化條件達成！快點進化按鈕！';
    kanaLine = 'もうすぐ しんか するよ！';
    zhLine = '我快要進化囉！';
  } else if (meta.stage === 0) {
    mood = 'egg';
    statusLine = `還差 ${Math.max(0, meta.nextThreshold - (pet?.bond || 0))} 親密度破殼`;
    kanaLine = 'ころころ…もうすぐ うまれるよ！';
    zhLine = '滾啊滾…就快孵化出來了！';
  } else if (hunger <= 30) {
    mood = 'hungry';
    statusLine = '肚子咕嚕叫了，快去零食鋪買點吃的吧！';
    kanaLine = 'おなかが すいたよ〜！';
    zhLine = '肚子餓了啦～給我飯糰！';
  } else if (energy <= 32) {
    mood = 'sleepy';
    statusLine = '有點愛睏了…快來練習 22:00 充電吧！';
    kanaLine = 'ねむいよ…22じに あおうね！';
    zhLine = '好睏喔…晚上 10 點見！';
  } else if (hunger >= 80 && energy >= 80) {
    mood = 'ecstatic';
    statusLine = '吃飽飽超開心，今天一定能拿下暴擊！';
    kanaLine = 'きょうも だいせいこう だね！';
    zhLine = '今天也會大成功對吧！';
  }

  return {
    ...meta,
    hunger,
    energy,
    elapsedHours,
    mood,
    statusLine,
    kanaLine,
    zhLine,
  };
}

/**
 * 暖木深夜診所櫃檯背景 SVG（支援白天暖木／22:00 深夜暖燈）
 */
export function renderClinicDeskBackdropSVG(isNight = false) {
  if (isNight) {
    return `
      <svg viewBox="0 0 360 150" class="clinic-bg-svg" aria-hidden="true">
        <defs>
          <linearGradient id="nightWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1E293B"/>
            <stop offset="100%" stop-color="#273248"/>
          </linearGradient>
          <radialGradient id="lampGlow" cx="78%" cy="50%" r="48%">
            <stop offset="0%" stop-color="rgba(251,191,36,0.42)"/>
            <stop offset="60%" stop-color="rgba(251,146,60,0.12)"/>
            <stop offset="100%" stop-color="rgba(251,191,36,0)"/>
          </radialGradient>
        </defs>
        <rect width="360" height="150" fill="url(#nightWall)"/>
        <!-- 窗外星空與彎月 -->
        <rect x="22" y="16" width="108" height="74" rx="10" fill="#0F172A" stroke="#6B4F3A" stroke-width="5"/>
        <circle cx="48" cy="38" r="13" fill="#FDE68A"/>
        <circle cx="54" cy="34" r="12" fill="#0F172A"/>
        <circle cx="88" cy="30" r="1.8" fill="#FEF3C7"/>
        <circle cx="108" cy="48" r="1.5" fill="#FEF3C7"/>
        <circle cx="76" cy="58" r="1.2" fill="#FDE68A"/>
        <line x1="76" y1="16" x2="76" y2="90" stroke="#6B4F3A" stroke-width="3"/>
        <line x1="22" y1="53" x2="130" y2="53" stroke="#6B4F3A" stroke-width="3"/>
        <!-- 小藥瓶層架 -->
        <rect x="158" y="34" width="84" height="6" rx="3" fill="#8C6239"/>
        <rect x="168" y="18" width="12" height="16" rx="3" fill="#99F6E4" opacity="0.85"/>
        <rect x="184" y="21" width="10" height="13" rx="2" fill="#FDBA74" opacity="0.85"/>
        <rect x="198" y="16" width="14" height="18" rx="3" fill="#FECDD3" opacity="0.85"/>
        <rect x="218" y="22" width="11" height="12" rx="3" fill="#FDE68A" opacity="0.9"/>
        <!-- 暖木檯燈與光暈 -->
        <rect width="360" height="150" fill="url(#lampGlow)"/>
        <path d="M294 64 L322 64 L315 44 L301 44 Z" fill="#F59E0B"/>
        <rect x="306" y="64" width="4" height="36" fill="#92400E"/>
        <ellipse cx="308" cy="100" rx="14" ry="4" fill="#78350F"/>
        <!-- 暖木櫃檯桌面 -->
        <rect x="0" y="102" width="360" height="48" fill="#5C3D2E"/>
        <rect x="0" y="100" width="360" height="9" fill="#8C5F47"/>
        <rect x="0" y="108" width="360" height="3" fill="#3E271E" opacity="0.45"/>
        <!-- 小診所盆栽 -->
        <rect x="32" y="88" width="18" height="14" rx="3" fill="#B45309"/>
        <circle cx="37" cy="83" r="8" fill="#15803D"/>
        <circle cx="46" cy="81" r="7" fill="#16A34A"/>
        <circle cx="42" cy="76" r="6" fill="#22C55E"/>
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 360 150" class="clinic-bg-svg" aria-hidden="true">
      <defs>
        <linearGradient id="dayWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FDF8EE"/>
          <stop offset="100%" stop-color="#F3E8D5"/>
        </linearGradient>
      </defs>
      <rect width="360" height="150" fill="url(#dayWall)"/>
      <!-- 陽光和紙窗戶 -->
      <rect x="22" y="16" width="108" height="74" rx="10" fill="#DBEAFE" stroke="#A67C52" stroke-width="5"/>
      <circle cx="96" cy="36" r="14" fill="#FDE68A"/>
      <path d="M26 74 Q58 58 92 72 T128 70 L128 88 L26 88 Z" fill="#BBF7D0"/>
      <line x1="76" y1="16" x2="76" y2="90" stroke="#A67C52" stroke-width="3"/>
      <line x1="22" y1="53" x2="130" y2="53" stroke="#A67C52" stroke-width="3"/>
      <!-- 木頭藥架 -->
      <rect x="158" y="34" width="84" height="6" rx="3" fill="#B08968"/>
      <rect x="168" y="18" width="12" height="16" rx="3" fill="#5EEAD4"/>
      <rect x="184" y="21" width="10" height="13" rx="2" fill="#FDBA74"/>
      <rect x="198" y="16" width="14" height="18" rx="3" fill="#FDA4AF"/>
      <rect x="218" y="22" width="11" height="12" rx="3" fill="#FCD34D"/>
      <!-- 暖色桌燈 -->
      <path d="M294 64 L322 64 L315 44 L301 44 Z" fill="#F59E0B"/>
      <rect x="306" y="64" width="4" height="36" fill="#A67C52"/>
      <ellipse cx="308" cy="100" rx="14" ry="4" fill="#8C6239"/>
      <!-- 診所木頭櫃檯 -->
      <rect x="0" y="102" width="360" height="48" fill="#C99E76"/>
      <rect x="0" y="100" width="360" height="9" fill="#E3C19D"/>
      <rect x="0" y="108" width="360" height="3" fill="#A47551" opacity="0.45"/>
      <!-- 小盆栽 -->
      <rect x="32" y="88" width="18" height="14" rx="3" fill="#D97706"/>
      <circle cx="37" cy="83" r="8" fill="#16A34A"/>
      <circle cx="46" cy="81" r="7" fill="#22C55E"/>
      <circle cx="42" cy="76" r="6" fill="#4ADE80"/>
    </svg>
  `;
}

/**
 * 繪製可愛分層電子雞日語夥伴 SVG（蛋 → 幼年 → 成長 → 醫療/生活分支究極體）
 */
export function renderPetSVG(pet, { mood = 'happy' } = {}) {
  const species = pet?.species || 'shiba';
  const stage = Math.max(0, Math.min(3, Math.floor(Number(pet?.stage) || 0)));
  const branch = pet?.branch === 'life' ? 'life' : pet?.branch === 'medical' ? 'medical' : (pet?.medPoints || 0) >= (pet?.lifePoints || 0) ? 'medical' : 'life';

  const shadow = '<ellipse cx="70" cy="116" rx="34" ry="9" fill="rgba(53,39,30,0.2)"/>';

  // 狀態泡泡／表情疊加
  let moodOverlay = '';
  if (mood === 'hungry') {
    moodOverlay = `
      <g class="pet-mood-float">
        <rect x="92" y="12" width="38" height="24" rx="10" fill="#FFFDF8" stroke="#F59E0B" stroke-width="2"/>
        <text x="111" y="29" text-anchor="middle" font-size="14">🍙?</text>
      </g>
    `;
  } else if (mood === 'sleepy') {
    moodOverlay = `
      <g class="pet-mood-float">
        <text x="98" y="28" font-size="14" font-weight="900" fill="#93C5FD">Z</text>
        <text x="110" y="19" font-size="11" font-weight="900" fill="#BFDBFE">z</text>
      </g>
    `;
  } else if (mood === 'ecstatic') {
    moodOverlay = `
      <g class="pet-mood-float">
        <text x="104" y="26" font-size="16">✨</text>
        <text x="20" y="34" font-size="14">💖</text>
      </g>
    `;
  }

  // Stage 0：神秘蛋
  if (stage === 0) {
    const eggAccent = species === 'shiba' ? '#F59E0B' : species === 'cat' ? '#F472B6' : '#84CC16';
    const eggIcon = species === 'shiba' ? '🐾' : species === 'cat' ? '🔔' : '🍊';
    return `
      <svg viewBox="0 0 140 130" class="pet-svg pet-egg-wiggle" aria-hidden="true">
        ${shadow}
        <path d="M70 24 C98 24 108 62 104 88 C100 108 86 116 70 116 C54 116 40 108 36 88 C32 62 42 24 70 24 Z" fill="#FFFBEB" stroke="#78350F" stroke-width="3.5"/>
        <ellipse cx="56" cy="54" rx="10" ry="7" fill="${eggAccent}" opacity="0.45" transform="rotate(-18 56 54)"/>
        <ellipse cx="86" cy="76" rx="9" ry="7" fill="${eggAccent}" opacity="0.4" transform="rotate(14 86 76)"/>
        <path d="M52 84 Q70 72 88 84" fill="none" stroke="${eggAccent}" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round"/>
        <text x="70" y="72" text-anchor="middle" font-size="24">${eggIcon}</text>
        ${moodOverlay}
      </svg>
    `;
  }

  // 眼睛樣式
  const renderEyes = (y = 66, spread = 14) => {
    if (mood === 'sleepy') {
      return `
        <path d="M${70 - spread - 5} ${y} Q${70 - spread} ${y + 4} ${70 - spread + 5} ${y}" fill="none" stroke="#35271E" stroke-width="3" stroke-linecap="round"/>
        <path d="M${70 + spread - 5} ${y} Q${70 + spread} ${y + 4} ${70 + spread + 5} ${y}" fill="none" stroke="#35271E" stroke-width="3" stroke-linecap="round"/>
      `;
    }
    if (mood === 'ecstatic') {
      return `
        <path d="M${70 - spread - 5} ${y + 2} Q${70 - spread} ${y - 6} ${70 - spread + 5} ${y + 2}" fill="none" stroke="#35271E" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M${70 + spread - 5} ${y + 2} Q${70 + spread} ${y - 6} ${70 + spread + 5} ${y + 2}" fill="none" stroke="#35271E" stroke-width="3.2" stroke-linecap="round"/>
      `;
    }
    return `
      <circle cx="${70 - spread}" cy="${y}" r="4.5" fill="#2A1E16"/>
      <circle cx="${70 + spread}" cy="${y}" r="4.5" fill="#2A1E16"/>
      <circle cx="${70 - spread - 1.5}" cy="${y - 1.5}" r="1.5" fill="#FFFFFF"/>
      <circle cx="${70 + spread - 1.5}" cy="${y - 1.5}" r="1.5" fill="#FFFFFF"/>
    `;
  };

  // 分支究極體＆成長體裝扮
  let headgear = '';
  let outfit = '';
  if (stage === 2) {
    headgear =
      species === 'capybara'
        ? '<rect x="54" y="34" width="32" height="10" rx="5" fill="#FFFFFF" stroke="#64748B" stroke-width="2"/>'
        : '';
    outfit = '<path d="M46 92 Q70 104 94 92 L90 101 Q70 112 50 101 Z" fill="#EF4444" stroke="#991B1B" stroke-width="2"/>';
  } else if (stage >= 3) {
    if (branch === 'medical') {
      outfit = `
        <path d="M42 86 L98 86 L104 114 L36 114 Z" fill="#FFFFFF" stroke="#475569" stroke-width="2.5"/>
        <path d="M58 86 L70 104 L82 86" fill="#0F766E" opacity="0.22"/>
        <path d="M56 87 Q56 104 70 104 Q84 104 84 87" fill="none" stroke="#0F766E" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="70" cy="106" r="4" fill="#94A3B8" stroke="#0F766E" stroke-width="1.5"/>
      `;
      headgear = `
        <path d="M52 38 L88 38 L84 22 L56 22 Z" fill="#FFFFFF" stroke="#0F766E" stroke-width="2.4"/>
        <path d="M68 25 h4 v4 h4 v4 h-4 v4 h-4 v-4 h-4 v-4 h4 z" fill="#EF4444"/>
      `;
    } else {
      if (species === 'shiba') {
        headgear = '<path d="M36 47 Q70 39 104 47 L102 55 Q70 48 38 55 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="2"/><circle cx="70" cy="48" r="4" fill="#FEF08A"/>';
        outfit = '<path d="M44 88 L96 88 L100 114 L40 114 Z" fill="#1E3A5F" stroke="#0F172A" stroke-width="2.4"/>';
      } else if (species === 'cat') {
        headgear = '<ellipse cx="70" cy="34" rx="22" ry="7" fill="#15803D" stroke="#065F46" stroke-width="2"/>';
        outfit = '<path d="M44 88 L96 88 L100 114 L40 114 Z" fill="#D1FAE5" stroke="#047857" stroke-width="2.4"/>';
      } else {
        headgear = '<circle cx="70" cy="31" r="10" fill="#F97316" stroke="#9A3412" stroke-width="2"/><ellipse cx="74" cy="21" rx="5" ry="2.5" fill="#16A34A"/>';
        outfit = '<path d="M44 88 L96 88 L100 114 L40 114 Z" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="2.4"/><path d="M58 88 L70 105 L82 88" fill="#FEF3C7"/>';
      }
    }
  }

  const bodyScale = stage === 1 ? 'transform="translate(70 112) scale(0.84) translate(-70 -112)"' : '';

  if (species === 'cat') {
    return `
      <svg viewBox="0 0 140 130" class="pet-svg" aria-hidden="true">
        ${shadow}
        <g ${bodyScale}>
          <!-- 招財貓身體與耳朵 -->
          <ellipse cx="70" cy="96" rx="28" ry="22" fill="#FFFDF8" stroke="#4A3525" stroke-width="3"/>
          ${outfit}
          <polygon points="40,56 46,24 64,42" fill="#FFFDF8" stroke="#4A3525" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="100,56 94,24 76,42" fill="#FFFDF8" stroke="#4A3525" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="46,50 49,33 58,43" fill="#FDA4AF"/>
          <polygon points="94,50 91,33 82,43" fill="#FDA4AF"/>
          <ellipse cx="70" cy="66" rx="34" ry="27" fill="#FFFDF8" stroke="#4A3525" stroke-width="3"/>
          <!-- 三花額頭斑 -->
          <ellipse cx="82" cy="46" rx="10" ry="7" fill="#F59E0B" opacity="0.8"/>
          <ellipse cx="52" cy="50" rx="8" ry="6" fill="#475569" opacity="0.7"/>
          ${headgear}
          ${renderEyes(66, 13)}
          <ellipse cx="50" cy="73" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.7"/>
          <ellipse cx="90" cy="73" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.7"/>
          <polygon points="67,72 73,72 70,76" fill="#F43F5E"/>
          <path d="M64 78 Q70 83 76 78" fill="none" stroke="#4A3525" stroke-width="2.2" stroke-linecap="round"/>
          <!-- 金鈴鐺項圈 -->
          ${stage < 3 ? '<circle cx="70" cy="89" r="6" fill="#FACC15" stroke="#A16207" stroke-width="2"/>' : ''}
        </g>
        ${moodOverlay}
      </svg>
    `;
  }

  if (species === 'capybara') {
    return `
      <svg viewBox="0 0 140 130" class="pet-svg" aria-hidden="true">
        ${shadow}
        <g ${bodyScale}>
          <ellipse cx="70" cy="96" rx="32" ry="22" fill="#B07D56" stroke="#4A3525" stroke-width="3"/>
          ${outfit}
          <ellipse cx="42" cy="46" rx="8" ry="7" fill="#8C5F3C" stroke="#4A3525" stroke-width="2.8"/>
          <ellipse cx="98" cy="46" rx="8" ry="7" fill="#8C5F3C" stroke="#4A3525" stroke-width="2.8"/>
          <rect x="34" y="38" width="72" height="54" rx="26" fill="#B8865E" stroke="#4A3525" stroke-width="3"/>
          <ellipse cx="70" cy="76" rx="18" ry="12" fill="#E3C19D"/>
          ${headgear}
          ${renderEyes(60, 16)}
          <ellipse cx="46" cy="70" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.55"/>
          <ellipse cx="94" cy="70" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.55"/>
          <ellipse cx="70" cy="72" rx="5.5" ry="4" fill="#4A3525"/>
          <path d="M64 80 Q70 84 76 80" fill="none" stroke="#4A3525" stroke-width="2.2" stroke-linecap="round"/>
        </g>
        ${moodOverlay}
      </svg>
    `;
  }

  // 預設：柴犬（shiba）
  return `
    <svg viewBox="0 0 140 130" class="pet-svg" aria-hidden="true">
      ${shadow}
      <g ${bodyScale}>
        <!-- 捲捲尾巴 -->
        <circle cx="102" cy="96" r="10" fill="#E09A48" stroke="#4A3525" stroke-width="2.8"/>
        <ellipse cx="70" cy="96" rx="28" ry="22" fill="#E8A54B" stroke="#4A3525" stroke-width="3"/>
        <ellipse cx="70" cy="99" rx="17" ry="15" fill="#FFFBEB"/>
        ${outfit}
        <!-- 三角柴犬耳 -->
        <polygon points="38,58 43,26 63,43" fill="#E8A54B" stroke="#4A3525" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="102,58 97,26 77,43" fill="#E8A54B" stroke="#4A3525" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="44,52 46,36 57,44" fill="#FDE68A"/>
        <polygon points="96,52 94,36 83,44" fill="#FDE68A"/>
        <ellipse cx="70" cy="65" rx="35" ry="28" fill="#E8A54B" stroke="#4A3525" stroke-width="3"/>
        <!-- 柴犬白臉頰與豆豆眉 -->
        <ellipse cx="70" cy="75" rx="24" ry="16" fill="#FFFBEB"/>
        <ellipse cx="56" cy="54" rx="4.5" ry="3" fill="#FFFBEB"/>
        <ellipse cx="84" cy="54" rx="4.5" ry="3" fill="#FFFBEB"/>
        ${headgear}
        ${renderEyes(64, 14)}
        <ellipse cx="48" cy="73" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.72"/>
        <ellipse cx="92" cy="73" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.72"/>
        <ellipse cx="70" cy="71" rx="5.5" ry="3.8" fill="#2A1E16"/>
        <path d="M62 78 Q70 84 78 78" fill="none" stroke="#4A3525" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      ${moodOverlay}
    </svg>
  `;
}
