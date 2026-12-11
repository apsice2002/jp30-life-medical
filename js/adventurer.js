/**
 * 動物森友會 3D 黏土療癒風｜主角捏臉系統、日語單字裝備（含戰鬥被動技能）與互動語錄
 */

export const EQUIPMENT_SLOTS = [
  { id: 'head', label: '頭飾' },
  { id: 'outfit', label: '服裝' },
  { id: 'hand', label: '手持道具' },
  { id: 'buddy', label: '隨行夥伴' },
];

export const APPEARANCE_OPTIONS = {
  genders: [
    {
      id: 'female',
      label: '👧 女生造型',
      preset: { hairStyle: 'bob_cute', hairColor: 'chestnut', eyeStyle: 'round', mouthStyle: 'smile', glasses: true, blush: true },
    },
    {
      id: 'male',
      label: '👦 男生造型',
      preset: { hairStyle: 'short_fluffy', hairColor: 'midnight', eyeStyle: 'gentle', mouthStyle: 'grin', glasses: false, blush: false },
    },
    {
      id: 'neutral',
      label: '✨ 自由混搭',
      preset: { hairStyle: 'curly_soft', hairColor: 'honey', eyeStyle: 'sparkle', mouthStyle: 'cat', glasses: false, blush: true },
    },
  ],
  hairStyles: [
    { id: 'short_fluffy', label: '蓬鬆短髮' },
    { id: 'bob_cute', label: '可愛鮑伯' },
    { id: 'ponytail', label: '活力馬尾' },
    { id: 'twintail', label: '雙丸子頭' },
    { id: 'parted_neat', label: '清爽旁分' },
    { id: 'curly_soft', label: '微捲羊毛' },
  ],
  hairColors: [
    { id: 'chestnut', label: '栗子暖棕', light: '#9C715B', base: '#6F4B3A', dark: '#4A3023' },
    { id: 'honey', label: '蜂蜜奶茶', light: '#F0C78A', base: '#CE9850', dark: '#9B6B2B' },
    { id: 'midnight', label: '夜空柔黑', light: '#575A6B', base: '#30323F', dark: '#1B1C26' },
    { id: 'sakura', label: '櫻花珊瑚', light: '#F9B4C7', base: '#DF7F99', dark: '#AD536D' },
    { id: 'matcha', label: '森林抹茶', light: '#8BB995', base: '#5B8C67', dark: '#3B6245' },
    { id: 'ash', label: '霧感銀灰', light: '#C7C2BC', base: '#968F87', dark: '#68615A' },
  ],
  skinTones: [
    { id: 'fair', label: '牛奶白皙', light: '#FFF3E8', base: '#FFE2CC', shadow: '#EAC0A2', nose: '#E59678' },
    { id: 'warm', label: '自然暖膚', light: '#FFE9D6', base: '#FAD2B4', shadow: '#DFAD89', nose: '#DC8768' },
    { id: 'tan', label: '陽光小麥', light: '#F3C7A1', base: '#E3AC80', shadow: '#C3895D', nose: '#C77252' },
    { id: 'bronze', label: '健康古銅', light: '#DCA57C', base: '#C5895E', shadow: '#9F6841', nose: '#A8583B' },
  ],
  eyeStyles: [
    { id: 'round', label: '動森圓亮眼' },
    { id: 'smile', label: '彎彎笑咪咪' },
    { id: 'sparkle', label: '星光閃亮眼' },
    { id: 'gentle', label: '溫柔療癒眼' },
  ],
  mouthStyles: [
    { id: 'smile', label: '溫柔微笑' },
    { id: 'grin', label: '開心大笑' },
    { id: 'cat', label: '可愛貓咪嘴' },
    { id: 'o', label: '呆萌小圓嘴' },
  ],
};

export const EQUIPMENT_CATALOG = [
  // ======================== 頭飾 (head) ========================
  {
    id: 'head_none',
    slot: 'head',
    kana: 'すがお',
    kanji: '素顔',
    meaning: '清爽原貌（無頭飾）',
    desc: '露出精心整理的動森髮型，神清氣爽出發！',
    perkText: '基礎輕裝：走路輕快自在',
    perk: {},
    unlockType: 'default',
    unlockValue: 0,
    unlockText: '初始裝備',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'head_cap',
    slot: 'head',
    kana: 'かんごぼう',
    kanji: '看護帽',
    meaning: '護理帽',
    desc: '戴上它就像診所裡最溫柔可靠的幫手。',
    perkText: '戰鬥技能：醫療單字傷害 +15%',
    perk: { medDmgPct: 15 },
    unlockType: 'xp',
    unlockValue: 50,
    unlockText: '累計 50 XP 解鎖',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'head_straw',
    slot: 'head',
    kana: 'むぎわらぼうし',
    kanji: '麦わら帽子',
    meaning: '草帽',
    desc: '週末逛日本小鎮與車站問路的必備旅人草帽。',
    perkText: '戰鬥技能：勝利日幣獎勵 +15%',
    perk: { coinPct: 15 },
    unlockType: 'days',
    unlockValue: 2,
    unlockText: '完成 2 天打卡解鎖',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'head_mirror',
    slot: 'head',
    kana: 'がくたいきょう',
    kanji: '額帯鏡',
    meaning: '醫師額鏡',
    desc: '耳鼻喉科經典配備，戴上瞬間看穿所有陷阱選項！',
    perkText: '戰鬥技能：暴擊秒答時間放寬 +1.2 秒',
    perk: { critSec: 1.2 },
    unlockType: 'xp',
    unlockValue: 250,
    unlockText: '累計 250 XP 解鎖',
    hidden: false,
    rarity: 'rare',
  },
  {
    id: 'head_hidden_kitsune',
    slot: 'head',
    kana: 'きつねのおめん',
    kanji: '狐のお面',
    meaning: '狐狸面具',
    desc: '夏日祭典傳說掉落的神秘面具，據說能提升聽力直覺。',
    perkText: '神秘技能：暴擊傷害提升至 1.8 倍',
    perk: { critMultBonus: 0.3 },
    unlockType: 'hidden',
    unlockValue: 0,
    unlockText: '神秘寶箱限定',
    hidden: true,
    rarity: 'mystery',
  },
  {
    id: 'head_hidden_crown',
    slot: 'head',
    kana: 'おうかん',
    kanji: '王冠',
    meaning: '黃金小王冠',
    desc: '專屬於聽音快篩高手的閃亮榮譽頭飾！',
    perkText: '神秘技能：勝利獲得日幣與 XP +25%',
    perk: { coinPct: 25, xpPct: 25 },
    unlockType: 'hidden',
    unlockValue: 0,
    unlockText: '神秘寶箱限定',
    hidden: true,
    rarity: 'mystery',
  },

  // ======================== 服裝 (outfit) ========================
  {
    id: 'outfit_basic',
    slot: 'outfit',
    kana: 'りょこうふく',
    kanji: '旅行服',
    meaning: '動森針織外套',
    desc: '溫暖的湖水綠針織開襟衫，散步學日語最舒服的穿搭。',
    perkText: '基礎穿搭：全題型均衡發揮',
    perk: {},
    unlockType: 'default',
    unlockValue: 0,
    unlockText: '初始裝備',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'outfit_scrub',
    slot: 'outfit',
    kana: 'すくらぶ',
    kanji: 'スクラブ',
    meaning: '醫療刷手服',
    desc: '臨床薄荷綠刷手服，活動俐落又專業。',
    perkText: '戰鬥技能：答題思考時間 +2 秒',
    perk: { timerSec: 2 },
    unlockType: 'xp',
    unlockValue: 100,
    unlockText: '累計 100 XP 解鎖',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'outfit_coat',
    slot: 'outfit',
    kana: 'はくい',
    kanji: '白衣',
    meaning: '醫師白袍',
    desc: '穿上白袍，問診聽力與 N5 文法氣場全開！',
    perkText: '戰鬥技能：開局生命值上限 +1 顆心',
    perk: { extraHeart: 1 },
    unlockType: 'days',
    unlockValue: 3,
    unlockText: '完成 3 天打卡解鎖',
    hidden: false,
    rarity: 'rare',
  },
  {
    id: 'outfit_yukata',
    slot: 'outfit',
    kana: 'ゆかた',
    kanji: '浴衣',
    meaning: '日式浴衣',
    desc: '泡完溫泉去小鎮商店街散步的悠閒穿搭。',
    perkText: '戰鬥技能：勝利日幣獎勵 +20%',
    perk: { coinPct: 20 },
    unlockType: 'xp',
    unlockValue: 350,
    unlockText: '累計 350 XP 解鎖',
    hidden: false,
    rarity: 'rare',
  },
  {
    id: 'outfit_hidden_haori',
    slot: 'outfit',
    kana: 'はおり',
    kanji: '羽織',
    meaning: '和風深藍羽織',
    desc: '藏在寶箱裡的職人羽織，散發沉穩的日語達人光環。',
    perkText: '神秘技能：開局 +1 顆心且全傷害 +20%',
    perk: { extraHeart: 1, allDmgPct: 20 },
    unlockType: 'hidden',
    unlockValue: 0,
    unlockText: '神秘寶箱限定',
    hidden: true,
    rarity: 'mystery',
  },

  // ======================== 手持道具 (hand) ========================
  {
    id: 'hand_none',
    slot: 'hand',
    kana: 'てぶら',
    kanji: '手ぶら',
    meaning: '空手輕裝',
    desc: '兩手空空，隨時準備跟鄰居打招呼！',
    perkText: '基礎狀態：自由互動',
    perk: {},
    unlockType: 'default',
    unlockValue: 0,
    unlockText: '初始裝備',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'hand_thermometer',
    slot: 'hand',
    kana: 'たいおんけい',
    kanji: '体温計',
    meaning: '體溫計',
    desc: '量體溫必備！嗶嗶聲響起就能報出幾度。',
    perkText: '戰鬥技能：普通攻擊傷害 +12%',
    perk: { allDmgPct: 12 },
    unlockType: 'xp',
    unlockValue: 75,
    unlockText: '累計 75 XP 解鎖',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'hand_notebook',
    slot: 'hand',
    kana: 'おくすりてちょう',
    kanji: 'お薬手帳',
    meaning: '用藥手冊',
    desc: '日本看診領藥必帶的神奇小本本。',
    perkText: '戰鬥技能：漢字與文法題傷害 +20%',
    perk: { n5DmgPct: 20 },
    unlockType: 'days',
    unlockValue: 1,
    unlockText: '完成 1 天打卡解鎖',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'hand_stethoscope',
    slot: 'hand',
    kana: 'ちょうしんき',
    kanji: '聴診器',
    meaning: '聽診器',
    desc: '不只聽心跳，也幫你把日語連音聽得一清二楚！',
    perkText: '戰鬥技能：開局必殺技量表直接 +1 格',
    perk: { startUlt: 1 },
    unlockType: 'xp',
    unlockValue: 200,
    unlockText: '累計 200 XP 解鎖',
    hidden: false,
    rarity: 'rare',
  },
  {
    id: 'hand_matcha',
    slot: 'hand',
    kana: 'まっちゃらて',
    kanji: '抹茶ラテ',
    meaning: '抹茶拿鐵',
    desc: '點餐練習成功後的療癒下午茶獎勵。',
    perkText: '戰鬥技能：戰鬥經驗值 XP +20%',
    perk: { xpPct: 20 },
    unlockType: 'xp',
    unlockValue: 300,
    unlockText: '累計 300 XP 解鎖',
    hidden: false,
    rarity: 'rare',
  },
  {
    id: 'hand_hidden_omamori',
    slot: 'hand',
    kana: 'おまもり',
    kanji: 'お守り',
    meaning: '神社御守',
    desc: '保佑聽力開竅、N5 滿分合格的幸運御守！',
    perkText: '神秘技能：開局必殺技 +2 格且暴擊放寬 +1 秒',
    perk: { startUlt: 2, critSec: 1.0 },
    unlockType: 'hidden',
    unlockValue: 0,
    unlockText: '神秘寶箱限定',
    hidden: true,
    rarity: 'mystery',
  },

  // ======================== 隨行夥伴 (buddy) ========================
  {
    id: 'buddy_none',
    slot: 'buddy',
    kana: 'ひとりたび',
    kanji: '一人旅',
    meaning: '獨自散步（無夥伴）',
    desc: '享受安靜專注的單人小鎮散步時光。',
    perkText: '單人模式：專注聆聽',
    perk: {},
    unlockType: 'default',
    unlockValue: 0,
    unlockText: '初始裝備',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'buddy_shiba',
    slot: 'buddy',
    kana: 'しばいぬ',
    kanji: '柴犬',
    meaning: '柴犬豆助',
    desc: '戴著紅領巾跟著你在診所和小鎮跑來跑去的忠實柴柴！',
    perkText: '夥伴助陣：每回合柴柴幫你追加 +15% 追擊傷害',
    perk: { allDmgPct: 15 },
    unlockType: 'xp',
    unlockValue: 150,
    unlockText: '累計 150 XP 解鎖',
    hidden: false,
    rarity: 'common',
  },
  {
    id: 'buddy_cat',
    slot: 'buddy',
    kana: 'まねきねこ',
    kanji: '招き猫',
    meaning: '三花招財貓',
    desc: '幫你的小診所招來滿滿日幣與滿分好運！',
    perkText: '夥伴助陣：所有戰鬥日幣獎勵 +30%',
    perk: { coinPct: 30 },
    unlockType: 'days',
    unlockValue: 4,
    unlockText: '完成 4 天打卡解鎖',
    hidden: false,
    rarity: 'rare',
  },
  {
    id: 'buddy_hidden_daruma',
    slot: 'buddy',
    kana: 'だるま',
    kanji: '達磨',
    meaning: '必勝不倒翁',
    desc: '答錯也能立刻站起來！象徵 N5 滿分必勝的神秘吉祥物。',
    perkText: '神秘助陣：開局生命 +1 顆心且 XP +25%',
    perk: { extraHeart: 1, xpPct: 25 },
    unlockType: 'hidden',
    unlockValue: 0,
    unlockText: '神秘寶箱限定',
    hidden: true,
    rarity: 'mystery',
  },
];

const LEVEL_TITLES = [
  { minLevel: 1, title: '小鎮見習旅人' },
  { minLevel: 2, title: '診所報到新手' },
  { minLevel: 4, title: '雙軌聽力探險家' },
  { minLevel: 6, title: '問診溝通實習生' },
  { minLevel: 9, title: 'さくら町名譽島民' },
  { minLevel: 12, title: '臨床聽說特派員' },
  { minLevel: 16, title: 'N5 滿分診所院長' },
];

export const MYSTERY_TITLES = [
  '⚡ 順風耳問診王',
  '🍀 幸運紅燈清道夫',
  '🌟 深夜不懈語感師',
];

export function getLevelInfo(xp = 0) {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 100) + 1;
  const currentXp = safeXp % 100;
  let defaultTitle = LEVEL_TITLES[0].title;
  for (const t of LEVEL_TITLES) {
    if (level >= t.minLevel) defaultTitle = t.title;
  }
  return {
    level,
    totalXp: safeXp,
    currentXp,
    nextXp: 100,
    pct: currentXp,
    defaultTitle,
  };
}

export function getActiveTitle(userState) {
  if (userState.rpg?.selectedTitle && userState.rpg.unlockedTitles?.includes(userState.rpg.selectedTitle)) {
    return userState.rpg.selectedTitle;
  }
  if (userState.rpg?.unlockedTitles?.length > 0) {
    return userState.rpg.unlockedTitles[userState.rpg.unlockedTitles.length - 1];
  }
  return getLevelInfo(userState.xp).defaultTitle;
}

export function isItemUnlocked(item, userState) {
  if (item.unlockType === 'default') return true;
  if (item.unlockType === 'xp') return (userState.xp || 0) >= item.unlockValue;
  if (item.unlockType === 'days') return (userState.completedDays?.length || 0) >= item.unlockValue;
  if (item.unlockType === 'hidden') {
    return Boolean(userState.rpg?.unlockedHiddenIds?.includes(item.id));
  }
  return false;
}

export function getEquipmentById(id) {
  return EQUIPMENT_CATALOG.find((item) => item.id === id) || null;
}

/**
 * 彙整玩家目前穿戴裝備的戰鬥被動加成
 */
export function getEquipmentPerks(equipped = {}) {
  const summary = {
    extraHeart: 0,
    timerSec: 0,
    critSec: 0,
    critMultBonus: 0,
    allDmgPct: 0,
    medDmgPct: 0,
    n5DmgPct: 0,
    coinPct: 0,
    xpPct: 0,
    startUlt: 0,
  };
  for (const slot of ['head', 'outfit', 'hand', 'buddy']) {
    const item = getEquipmentById(equipped[slot]);
    if (!item || !item.perk) continue;
    for (const [k, v] of Object.entries(item.perk)) {
      if (typeof summary[k] === 'number' && typeof v === 'number') {
        summary[k] += v;
      }
    }
  }
  return summary;
}

/**
 * 神秘寶箱掉落機制
 */
export function rollMysteryChest(userState, triggerType = 'quiz') {
  const unownedHidden = EQUIPMENT_CATALOG.filter(
    (item) => item.hidden && !userState.rpg.unlockedHiddenIds.includes(item.id)
  );
  const unownedTitles = MYSTERY_TITLES.filter((t) => !userState.rpg.unlockedTitles.includes(t));

  const hasAnySecret =
    userState.rpg.unlockedHiddenIds.length > 0 || userState.rpg.unlockedTitles.length > 0;
  const chance = !hasAnySecret ? 1.0 : triggerType === 'daily' ? 0.85 : 0.65;

  if (Math.random() > chance) {
    return null;
  }

  if (unownedHidden.length > 0) {
    const picked = unownedHidden[Math.floor(Math.random() * unownedHidden.length)];
    userState.rpg.unlockedHiddenIds.push(picked.id);
    return { type: 'equipment', item: picked };
  }

  if (unownedTitles.length > 0) {
    const title = unownedTitles[Math.floor(Math.random() * unownedTitles.length)];
    userState.rpg.unlockedTitles.push(title);
    userState.rpg.selectedTitle = title;
    return { type: 'title', title };
  }

  userState.xp += 35;
  userState.coins = (userState.coins || 0) + 120;
  return { type: 'bonus_xp', amount: 35, coins: 120 };
}

/* ==========================================================================
   時間問候、24 句生活＋醫療鼓勵語錄、與連點隱藏彩蛋
   ========================================================================== */

const TIME_GREETINGS = {
  morning: [
    { kana: 'おはようございます！きょうも いっしょに がんばりましょう。', zh: '早安！今天也一起加油吧。' },
    { kana: 'あさの くうきは きもちいいですね。きょうも いっぽずつ！', zh: '早上的空氣真舒服呢。今天也一步一步前進！' },
  ],
  daytime: [
    { kana: 'こんにちは！すこしだけ みみを ならしましょうか。', zh: '你好！我們來稍微暖身一下耳朵吧？' },
    { kana: 'こんにちは！きょうの ちょうしは いかがですか。', zh: '你好！今天身體狀況還好嗎？' },
  ],
  evening: [
    { kana: 'こんばんは！おしごと おつかれさまでした。', zh: '晚上好！工作辛苦了。' },
    { kana: 'ゆうがたですね。ごふんだけ もういちど ききましょう！', zh: '傍晚了呢。我們再聽個五分鐘吧！' },
  ],
  lateNight: [
    { kana: 'よる おそくまで えらいですね！むりしないでくださいね。', zh: '這麼晚還在學真了不起！別太勉強自己喔。' },
    { kana: 'ねるまえの さんぷん、あたまに よく のこりますよ。', zh: '睡前三分鐘複習，記憶會留得很牢喔。' },
  ],
};

const ENCOURAGEMENT_POOL = [
  { kana: 'きょうも よく きましたね！', zh: '今天也很棒地來報到了呢！' },
  { kana: 'ゆっくりで だいじょうぶですよ。', zh: '慢慢來也沒關係喔。' },
  { kana: 'おとで おぼえると、わすれにくいですよ！', zh: '用聲音記的話，比較不容易忘記喔！' },
  { kana: 'まちがえても だいじょうぶ。つぎは できます！', zh: '答錯也沒關係，下一次一定可以！' },
  { kana: 'せんせい、よろしく おねがいします！', zh: '醫師，麻煩您了！' },
  { kana: 'きょうは どうされましたか。', zh: '請問您今天哪裡不舒服？' },
  { kana: 'すこし つかれましたか。おみずを のみましょう。', zh: '有點累了嗎？喝口水吧。' },
  { kana: 'みみが どんどん なれて きましたね！', zh: '耳朵越來越習慣日語了呢！' },
  { kana: 'すごい！その ちょうしですよ！', zh: '好厲害！保持這個節奏喔！' },
  { kana: 'ほけんしょうは おもちですか。', zh: '請問您有帶健保卡嗎？' },
  { kana: 'まいにち すこしずつ、それが いちばん つよいです。', zh: '每天一點點，那才是最強的累積。' },
  { kana: 'もういちど ゆっくり おねがいします！', zh: '請再慢一點說一次！（超實用救命句）' },
  { kana: 'のどは いたくないですか。あたたかく してね。', zh: '喉嚨不會痛嗎？要注意保暖喔。' },
  { kana: 'きょうの たんご、いくつ おぼえましたか。', zh: '今天的單字記住幾個了呢？' },
  { kana: 'あわてなくて いいですよ。しんこきゅう！', zh: '不用慌張喔，深呼吸！' },
  { kana: 'おだいじに してくださいね。', zh: '請多保重身體喔。' },
  { kana: 'ちょっと むずかしい？いっしょに きこう！', zh: '有點難嗎？我們一起再聽一次！' },
  { kana: 'つぎの かんじゃさん、どうぞー！', zh: '下一位病患請進～！' },
  { kana: 'にほんごが どんどん じょうずに なっていますよ。', zh: '你的日語正越來越進步喔！' },
  { kana: 'おくすりは しょくごに のみましょうね。', zh: '藥要在飯後吃喔。' },
  { kana: 'こんびにで おちゃを かって ひといき つこう。', zh: '去超商買瓶茶喘口氣吧。' },
  { kana: 'きゅうけいも べんきょうの うちですよ。', zh: '休息也是學習的一部分喔。' },
  { kana: 'こえに だすと、くちが おぼえて くれますよ！', zh: '唸出聲音的話，嘴巴會幫你記住喔！' },
  { kana: 'きょうも ここまで できて えらい！', zh: '今天也能做到這裡，太棒了！' },
];

const RAPID_TAP_REACTIONS = [
  { kana: 'わわっ！くすぐったいですよ〜！', zh: '哇哇！好癢啦～！', mood: 'shy' },
  { kana: 'えっ、そんなに おされたら てれますよ…！', zh: '咦，一直點我會害羞啦……！', mood: 'shy' },
  { kana: 'ちょっとまって！しんぞうが どきどき してます！', zh: '等一下！心跳撲通撲通跳好快！', mood: 'shy' },
  { kana: 'こらこら！たんごも それくらい タップしてね！', zh: '喂喂！單字也要像這樣多點幾次啦！', mood: 'shy' },
  { kana: 'ぴーっ！たいおんが あがっちゃいましたよ〜！', zh: '嗶——！體溫都上升了啦～！', mood: 'shy' },
  { kana: 'うわぁ、いそがしい！でも かまってくれて うれしいです。', zh: '嗚哇好忙！不過謝謝你陪我玩。', mood: 'shy' },
];

function getTimeSlot() {
  const h = new Date().getHours();
  if (h >= 5 && h < 9) return 'morning';
  if (h >= 9 && h < 17) return 'daytime';
  if (h >= 17 && h < 21) return 'evening';
  return 'lateNight';
}

export function pickAdventurerLine({ rapidTapCount = 0, forceTimeGreeting = false } = {}) {
  if (rapidTapCount >= 5) {
    const picked = RAPID_TAP_REACTIONS[Math.floor(Math.random() * RAPID_TAP_REACTIONS.length)];
    return { ...picked, isEasterEgg: true };
  }

  if (forceTimeGreeting || Math.random() < 0.28) {
    const slot = getTimeSlot();
    const list = TIME_GREETINGS[slot];
    const picked = list[Math.floor(Math.random() * list.length)];
    return { ...picked, mood: 'happy', isEasterEgg: false };
  }

  const picked = ENCOURAGEMENT_POOL[Math.floor(Math.random() * ENCOURAGEMENT_POOL.length)];
  return { ...picked, mood: 'happy', isEasterEgg: false };
}

/* ==========================================================================
   動物森友會 3D 黏土質感（Clay-Shaded SVG）全身角色與夥伴渲染器
   ========================================================================== */

let svgSeq = 0;

function getHairPalette(colorId) {
  return APPEARANCE_OPTIONS.hairColors.find((c) => c.id === colorId) || APPEARANCE_OPTIONS.hairColors[0];
}

function getSkinPalette(skinId) {
  return APPEARANCE_OPTIONS.skinTones.find((s) => s.id === skinId) || APPEARANCE_OPTIONS.skinTones[1];
}

function renderBackHair(hairStyle, gradId, darkColor) {
  switch (hairStyle) {
    case 'bob_cute':
      return `
        <path d="M38 66 C34 86 38 105 49 109 C56 111 104 111 111 109 C122 105 126 86 122 66 Z" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.4"/>
      `;
    case 'ponytail':
      return `
        <g transform="translate(106, 44) rotate(16)">
          <path d="M0 10 C16 2 28 18 22 36 C18 46 6 48 2 36 Z" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.4"/>
          <circle cx="3" cy="14" r="5" fill="#F472B6"/>
        </g>
      `;
    case 'twintail':
      return `
        <circle cx="37" cy="48" r="14" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.4"/>
        <circle cx="123" cy="48" r="14" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.4"/>
        <circle cx="44" cy="54" r="4" fill="#FBBF24"/>
        <circle cx="116" cy="54" r="4" fill="#FBBF24"/>
      `;
    case 'curly_soft':
      return `
        <circle cx="42" cy="74" r="14" fill="url(#${gradId})"/>
        <circle cx="118" cy="74" r="14" fill="url(#${gradId})"/>
        <circle cx="46" cy="90" r="11" fill="url(#${gradId})"/>
        <circle cx="114" cy="90" r="11" fill="url(#${gradId})"/>
      `;
    default:
      return '';
  }
}

function renderFrontHair(hairStyle, gradId, lightColor, darkColor) {
  switch (hairStyle) {
    case 'bob_cute':
      return `
        <path d="M40 72 C38 38 56 27 80 27 C104 27 122 38 120 72 C116 57 109 53 103 58 C98 48 89 48 84 58 C78 48 68 48 62 58 C55 52 46 57 40 72 Z" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.3"/>
        <path d="M56 38 Q80 31 103 38" fill="none" stroke="${lightColor}" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
      `;
    case 'ponytail':
      return `
        <path d="M41 68 C41 37 58 27 80 27 C103 27 119 38 119 68 C113 54 102 48 90 55 C82 45 68 46 59 56 C51 50 45 56 41 68 Z" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.3"/>
        <path d="M58 37 Q80 30 100 37" fill="none" stroke="${lightColor}" stroke-width="3.8" stroke-linecap="round" opacity="0.55"/>
      `;
    case 'twintail':
      return `
        <path d="M41 70 C40 38 58 28 80 28 C102 28 120 38 119 70 C112 56 100 50 88 57 C80 48 70 49 62 58 C53 51 45 57 41 70 Z" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.3"/>
        <path d="M57 38 Q80 31 102 38" fill="none" stroke="${lightColor}" stroke-width="3.8" stroke-linecap="round" opacity="0.55"/>
      `;
    case 'parted_neat':
      return `
        <path d="M40 68 C39 36 56 26 80 26 C104 26 121 36 120 68 C115 54 106 48 93 48 C83 48 73 53 62 60 C55 48 46 53 40 68 Z" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.3"/>
        <path d="M92 31 Q95 41 90 49" fill="none" stroke="${darkColor}" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M55 37 Q75 30 92 34" fill="none" stroke="${lightColor}" stroke-width="3.6" stroke-linecap="round" opacity="0.55"/>
      `;
    case 'curly_soft':
      return `
        <path d="M40 69 C36 42 54 25 80 25 C106 25 124 42 120 69 C114 57 105 56 99 61 C93 51 83 51 78 60 C71 50 61 52 56 61 C49 55 43 59 40 69 Z" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.3"/>
        <circle cx="58" cy="34" r="9" fill="url(#${gradId})"/>
        <circle cx="80" cy="31" r="10" fill="url(#${gradId})"/>
        <circle cx="101" cy="34" r="9" fill="url(#${gradId})"/>
        <path d="M60 35 Q80 29 99 35" fill="none" stroke="${lightColor}" stroke-width="3.5" stroke-linecap="round" opacity="0.45"/>
      `;
    case 'short_fluffy':
    default:
      return `
        <path d="M40 68 C39 36 57 25 80 25 C103 25 121 36 120 68 C114 54 105 50 97 57 C92 46 82 46 77 57 C70 46 59 48 54 57 C47 51 43 56 40 68 Z" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.3"/>
        <path d="M72 26 Q80 14 90 25" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.3"/>
        <path d="M84 25 Q93 17 97 27" fill="url(#${gradId})" stroke="${darkColor}" stroke-width="1.2"/>
        <path d="M57 37 Q80 30 102 37" fill="none" stroke="${lightColor}" stroke-width="3.8" stroke-linecap="round" opacity="0.55"/>
      `;
  }
}

function renderEyesAndFace(app, mood) {
  const isFemale = app.gender === 'female';
  const isMale = app.gender === 'male';
  const blushSvg = app.blush !== false
    ? `
      <ellipse cx="54" cy="83" rx="8" ry="4.6" fill="#FB7185" opacity="${mood === 'shy' ? '0.72' : '0.45'}"/>
      <ellipse cx="106" cy="83" rx="8" ry="4.6" fill="#FB7185" opacity="${mood === 'shy' ? '0.72' : '0.45'}"/>
    `
    : '';

  // 性別基礎眉眼細節（讓女／男／自由混搭切換時立即可見差異）
  const browSvg = isMale
    ? `
      <path d="M55 64 Q62 61.5 69 64" fill="none" stroke="#4A352A" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M91 64 Q98 61.5 105 64" fill="none" stroke="#4A352A" stroke-width="2.5" stroke-linecap="round"/>
    `
    : app.gender === 'neutral'
      ? `
        <path d="M56 64.5 Q62 63 68 64.5" fill="none" stroke="#6B4F3F" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M92 64.5 Q98 63 104 64.5" fill="none" stroke="#6B4F3F" stroke-width="1.8" stroke-linecap="round"/>
      `
      : '';

  let eyesCore = '';
  // 僅在連點害羞彩蛋 (mood === 'shy') 時暫時覆寫眼型；一般與開心互動皆忠實呈現使用者所選眼型
  if (mood === 'shy') {
    eyesCore = `
      <path d="M57 71 L66 75 L57 79" fill="none" stroke="#2D231E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M103 71 L94 75 L103 79" fill="none" stroke="#2D231E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    `;
  } else if (app.eyeStyle === 'smile') {
    eyesCore = `
      <path d="M55 76 Q62 66 69 76" fill="none" stroke="#2D231E" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M91 76 Q98 66 105 76" fill="none" stroke="#2D231E" stroke-width="3.4" stroke-linecap="round"/>
      ${isFemale ? '<path d="M54 74 L51 71 M106 74 L109 71" stroke="#2D231E" stroke-width="2" stroke-linecap="round"/>' : ''}
    `;
  } else if (app.eyeStyle === 'sparkle') {
    eyesCore = `
      <ellipse cx="62" cy="74" rx="6.2" ry="7.2" fill="#2A211D"/>
      <path d="M60 69 L61 72 L64 73 L61 74 L60 77 L59 74 L56 73 L59 72 Z" fill="#FEF08A"/>
      <circle cx="64.8" cy="77.2" r="1.4" fill="#FFFFFF"/>
      <ellipse cx="98" cy="74" rx="6.2" ry="7.2" fill="#2A211D"/>
      <path d="M96 69 L97 72 L100 73 L97 74 L96 77 L95 74 L92 73 L95 72 Z" fill="#FEF08A"/>
      <circle cx="100.8" cy="77.2" r="1.4" fill="#FFFFFF"/>
      ${isFemale ? '<path d="M54 69 L51 66 M106 69 L109 66" stroke="#2A211D" stroke-width="2.2" stroke-linecap="round"/>' : ''}
    `;
  } else if (app.eyeStyle === 'gentle') {
    eyesCore = `
      <path d="M55 72 Q62 68 69 73" fill="none" stroke="#3B2921" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="62" cy="75.8" rx="4.5" ry="4.0" fill="#2A211D"/>
      <circle cx="60.6" cy="74.4" r="1.5" fill="#FFFFFF"/>
      <path d="M105 72 Q98 68 91 73" fill="none" stroke="#3B2921" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="98" cy="75.8" rx="4.5" ry="4.0" fill="#2A211D"/>
      <circle cx="96.6" cy="74.4" r="1.5" fill="#FFFFFF"/>
    `;
  } else {
    // 經典動森圓亮豆豆眼
    eyesCore = `
      <ellipse cx="62" cy="74" rx="4.9" ry="5.9" fill="#261E1A"/>
      <circle cx="60.4" cy="71.6" r="2.0" fill="#FFFFFF"/>
      <circle cx="63.6" cy="76.4" r="1.0" fill="#FFFFFF" opacity="0.85"/>
      <ellipse cx="98" cy="74" rx="4.9" ry="5.9" fill="#261E1A"/>
      <circle cx="96.4" cy="71.6" r="2.0" fill="#FFFFFF"/>
      <circle cx="99.6" cy="76.4" r="1.0" fill="#FFFFFF" opacity="0.85"/>
      ${isFemale ? '<path d="M56 70 L52.5 67.5 M104 70 L107.5 67.5" stroke="#261E1A" stroke-width="2.1" stroke-linecap="round"/>' : ''}
    `;
  }

  const glassesSvg = app.glasses
    ? `
      <g class="ac-glasses">
        <circle cx="62" cy="74" r="11.5" fill="rgba(255,255,255,0.16)" stroke="#704B34" stroke-width="2.4"/>
        <circle cx="98" cy="74" r="11.5" fill="rgba(255,255,255,0.16)" stroke="#704B34" stroke-width="2.4"/>
        <path d="M73.5 74 Q80 71 86.5 74" fill="none" stroke="#704B34" stroke-width="2.3"/>
        <path d="M55 68 L59 65" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
        <path d="M91 68 L95 65" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
      </g>
    `
    : '';

  const mStyle = app.mouthStyle || 'smile';
  let mouthSvg = '';
  if (mood === 'shy') {
    mouthSvg = '<path d="M75 91 Q80 87.5 85 91" fill="none" stroke="#6E4435" stroke-width="2.4" stroke-linecap="round"/>';
  } else if (mStyle === 'grin' || (mood === 'happy' && mStyle === 'smile')) {
    mouthSvg = '<path d="M72.5 87.5 Q80 96.5 87.5 87.5 Z" fill="#E06D62" stroke="#6E4435" stroke-width="1.8" stroke-linejoin="round"/>';
  } else if (mStyle === 'cat') {
    mouthSvg = '<path d="M72 89.5 Q76 93.5 80 89 Q84 93.5 88 89.5" fill="none" stroke="#6E4435" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
  } else if (mStyle === 'o') {
    mouthSvg = '<ellipse cx="80" cy="90.5" rx="3.8" ry="4.4" fill="#E06D62" stroke="#6E4435" stroke-width="1.8"/>';
  } else {
    mouthSvg = '<path d="M74 89 Q80 94 86 89" fill="none" stroke="#6E4435" stroke-width="2.5" stroke-linecap="round"/>';
  }

  return `${blushSvg}${browSvg}${eyesCore}${glassesSvg}${mouthSvg}`;
}

function renderLegsAndBottom(outfitId, gender) {
  const isSkirt = gender === 'female' && outfitId === 'outfit_basic';
  const pantsColor =
    outfitId === 'outfit_scrub'
      ? '#115E59'
      : outfitId === 'outfit_yukata'
        ? '#0284C7'
        : outfitId === 'outfit_hidden_haori'
          ? '#1E293B'
          : '#C7A882';

  return `
    <g class="ac-leg ac-leg-left">
      <rect x="63" y="142" width="13" height="22" rx="6.5" fill="${pantsColor}"/>
      <ellipse cx="69" cy="166" rx="9" ry="6" fill="#6D452B"/>
      <ellipse cx="67" cy="164.5" rx="4" ry="1.8" fill="#A17153" opacity="0.65"/>
    </g>
    <g class="ac-leg ac-leg-right">
      <rect x="84" y="142" width="13" height="22" rx="6.5" fill="${pantsColor}"/>
      <ellipse cx="91" cy="166" rx="9" ry="6" fill="#6D452B"/>
      <ellipse cx="89" cy="164.5" rx="4" ry="1.8" fill="#A17153" opacity="0.65"/>
    </g>
    ${
      isSkirt
        ? '<path d="M53 136 L107 136 L111 151 Q80 155 49 151 Z" fill="#D4A373" stroke="#A97C50" stroke-width="1.3"/>'
        : ''
    }
  `;
}

function render3DOutfit(outfitId, uid) {
  switch (outfitId) {
    case 'outfit_scrub':
      return `
        <defs>
          <linearGradient id="${uid}_out" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2DD4BF"/>
            <stop offset="100%" stop-color="#0F766E"/>
          </linearGradient>
        </defs>
        <path d="M52 111 C52 101 64 98 80 98 C96 98 108 101 108 111 L111 146 Q80 150 49 146 Z" fill="url(#${uid}_out)" stroke="#115E59" stroke-width="1.4"/>
        <path d="M69 99 L80 114 L91 99" fill="#ECFDF5" stroke="#99F6E4" stroke-width="2"/>
        <rect x="86" y="120" width="14" height="13" rx="3" fill="#0D9488" stroke="#99F6E4" stroke-width="1"/>
        <rect x="88" y="115" width="10" height="5" rx="1.5" fill="#FFFFFF"/>
      `;
    case 'outfit_coat':
      return `
        <path d="M50 111 C50 101 64 98 80 98 C96 98 110 101 110 111 L113 148 Q80 152 47 148 Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.6"/>
        <path d="M70 99 L80 122 L90 99 Z" fill="#38BDF8"/>
        <path d="M64 99 L75 123 L70 148 M96 99 L85 123 L90 148" fill="none" stroke="#E2E8F0" stroke-width="2"/>
        <circle cx="80" cy="130" r="2.2" fill="#94A3B8"/>
        <circle cx="80" cy="139" r="2.2" fill="#94A3B8"/>
      `;
    case 'outfit_yukata':
      return `
        <defs>
          <linearGradient id="${uid}_out" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#7DD3FC"/>
            <stop offset="100%" stop-color="#0284C7"/>
          </linearGradient>
        </defs>
        <path d="M51 111 C51 101 64 98 80 98 C96 98 109 101 109 111 L111 154 Q80 157 49 154 Z" fill="url(#${uid}_out)" stroke="#0369A1" stroke-width="1.4"/>
        <path d="M68 99 L88 128 M92 99 L75 121" stroke="#FFFBEB" stroke-width="3.5" stroke-linecap="round"/>
        <rect x="50" y="128" width="60" height="12" rx="4" fill="#F59E0B" stroke="#B45309" stroke-width="1.2"/>
        <circle cx="62" cy="115" r="3" fill="#FDE68A" opacity="0.85"/>
        <circle cx="97" cy="117" r="3" fill="#FDE68A" opacity="0.85"/>
      `;
    case 'outfit_hidden_haori':
      return `
        <path d="M50 111 C50 101 64 98 80 98 C96 98 110 101 110 111 L113 150 Q80 154 47 150 Z" fill="#1E3A5F" stroke="#0F172A" stroke-width="1.5"/>
        <path d="M69 99 L80 120 L91 99 Z" fill="#FFFBEB"/>
        <line x1="68" y1="100" x2="66" y2="149" stroke="#FBBF24" stroke-width="2.5"/>
        <line x1="92" y1="100" x2="94" y2="149" stroke="#FBBF24" stroke-width="2.5"/>
        <circle cx="80" cy="126" r="4.2" fill="#F59E0B"/>
      `;
    case 'outfit_basic':
    default:
      // 動森風湖水綠針織開襟外套＋米白內搭
      return `
        <defs>
          <linearGradient id="${uid}_out" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#4DB6AC"/>
            <stop offset="100%" stop-color="#2B7A78"/>
          </linearGradient>
        </defs>
        <path d="M52 111 C52 101 64 98 80 98 C96 98 108 101 108 111 L110 144 Q80 148 50 144 Z" fill="url(#${uid}_out)" stroke="#1F5F5B" stroke-width="1.4"/>
        <path d="M71 99 L80 145 L89 99 Z" fill="#FFFDF7"/>
        <path d="M70 99 L76 144 M90 99 L84 144" stroke="#1F5F5B" stroke-width="1.6"/>
        <circle cx="73" cy="123" r="2" fill="#D97706"/>
        <circle cx="74" cy="133" r="2" fill="#D97706"/>
      `;
  }
}

function renderArmsAndProp(handId, skinBase, outfitId) {
  const sleeveColor =
    outfitId === 'outfit_coat'
      ? '#FFFFFF'
      : outfitId === 'outfit_scrub'
        ? '#14B8A6'
        : outfitId === 'outfit_yukata'
          ? '#38BDF8'
          : outfitId === 'outfit_hidden_haori'
            ? '#1E3A5F'
            : '#3AAFA9';

  let propSvg = '';
  switch (handId) {
    case 'hand_thermometer':
      propSvg = `
        <g transform="translate(113, 108) rotate(20)">
          <rect x="0" y="0" width="9" height="30" rx="4.5" fill="#FFFFFF" stroke="#64748B" stroke-width="1.6"/>
          <rect x="2.2" y="7" width="4.6" height="10" rx="1" fill="#7DD3FC"/>
          <circle cx="4.5" cy="24" r="2.4" fill="#EF4444"/>
        </g>
      `;
      break;
    case 'hand_notebook':
      propSvg = `
        <g transform="translate(108, 110) rotate(-10)">
          <rect x="0" y="0" width="21" height="26" rx="4" fill="#34D399" stroke="#047857" stroke-width="1.6"/>
          <path d="M10.5 7 V15 M6.5 11 H14.5" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
          <line x1="5" y1="20" x2="16" y2="20" stroke="#ECFDF5" stroke-width="1.8"/>
        </g>
      `;
      break;
    case 'hand_stethoscope':
      propSvg = `
        <path d="M66 101 C63 118 97 118 94 101" fill="none" stroke="#334155" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="80" y1="114" x2="80" y2="127" stroke="#334155" stroke-width="3"/>
        <circle cx="80" cy="130" r="6" fill="#E2E8F0" stroke="#475569" stroke-width="2"/>
      `;
      break;
    case 'hand_matcha':
      propSvg = `
        <g transform="translate(110, 110)">
          <path d="M2 6 L19 6 L16 25 L5 25 Z" fill="#86EFAC" stroke="#15803D" stroke-width="1.6"/>
          <rect x="1" y="2" width="19" height="4.5" rx="2.2" fill="#FFFFFF" stroke="#15803D" stroke-width="1.4"/>
          <line x1="12" y1="-5" x2="10.5" y2="3" stroke="#16A34A" stroke-width="2.4" stroke-linecap="round"/>
        </g>
      `;
      break;
    case 'hand_hidden_omamori':
      propSvg = `
        <g transform="translate(110, 108)">
          <path d="M3 6 L10 1 L17 6 L17 25 L3 25 Z" fill="#F43F5E" stroke="#9F1239" stroke-width="1.6"/>
          <line x1="10" y1="-4" x2="10" y2="4" stroke="#FBBF24" stroke-width="2.2"/>
          <rect x="7" y="10" width="6" height="9" rx="1" fill="#FEF3C7"/>
        </g>
      `;
      break;
    default:
      break;
  }

  return `
    <g class="ac-arm ac-arm-left">
      <path d="M53 106 C44 111 40 123 43 131" fill="none" stroke="${sleeveColor}" stroke-width="11" stroke-linecap="round"/>
      <circle cx="43" cy="133" r="5.8" fill="${skinBase}"/>
    </g>
    <g class="ac-arm ac-arm-right">
      <path d="M107 106 C116 111 120 123 117 131" fill="none" stroke="${sleeveColor}" stroke-width="11" stroke-linecap="round"/>
      <circle cx="117" cy="133" r="5.8" fill="${skinBase}"/>
      ${propSvg}
    </g>
  `;
}

function render3DHeadgear(headId) {
  switch (headId) {
    case 'head_cap':
      return `
        <g transform="translate(0, -3)">
          <path d="M56 35 L63 18 L97 18 L104 35 Q80 39 56 35 Z" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M77 22 H83 V31 H77 Z M75 24.5 H85 V28.5 H75 Z" fill="#EF4444"/>
        </g>
      `;
    case 'head_straw':
      return `
        <g transform="translate(0, -2)">
          <ellipse cx="80" cy="34" rx="46" ry="10" fill="#FCD34D" stroke="#B45309" stroke-width="1.8"/>
          <path d="M52 33 C54 13 106 13 108 33 Z" fill="#FDE68A" stroke="#B45309" stroke-width="1.8"/>
          <path d="M53 29 Q80 34 107 29" fill="none" stroke="#EF4444" stroke-width="4"/>
        </g>
      `;
    case 'head_mirror':
      return `
        <path d="M46 43 Q80 33 114 43" fill="none" stroke="#334155" stroke-width="4.2" stroke-linecap="round"/>
        <circle cx="80" cy="36" r="11" fill="#F1F5F9" stroke="#475569" stroke-width="2.4"/>
        <circle cx="80" cy="36" r="3.5" fill="#475569"/>
        <circle cx="76.5" cy="32.5" r="2.2" fill="#FFFFFF"/>
      `;
    case 'head_hidden_kitsune':
      return `
        <g transform="translate(95, 12) rotate(15)">
          <path d="M0 17 L5 2 L14 11 L23 2 L28 17 C25 28 3 28 0 17 Z" fill="#FFFFFF" stroke="#DC2626" stroke-width="1.8"/>
          <path d="M6 15 L10 13 M18 13 L22 15" stroke="#DC2626" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="14" cy="20" r="1.8" fill="#1E293B"/>
        </g>
      `;
    case 'head_hidden_crown':
      return `
        <path d="M59 31 L63 13 L73 22 L80 10 L87 22 L97 13 L101 31 Z" fill="#FBBF24" stroke="#B45309" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="80" cy="24" r="3" fill="#EF4444"/>
        <circle cx="69" cy="25" r="2" fill="#38BDF8"/>
        <circle cx="91" cy="25" r="2" fill="#38BDF8"/>
      `;
    default:
      return '';
  }
}

/**
 * 獨立渲染隨行小夥伴 3D 黏土風精靈（可在小鎮跟隨主角走動）
 */
export function renderBuddySpriteSVG(buddyId, className = 'ac-buddy-svg') {
  if (!buddyId || buddyId === 'buddy_none') return '';
  const uid = `bdy_${++svgSeq}`;

  if (buddyId === 'buddy_shiba') {
    return `
      <svg viewBox="0 0 90 95" class="${className}" role="img" aria-label="柴犬夥伴">
        <defs>
          <radialGradient id="${uid}_fur" cx="35%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#FCD34D"/>
            <stop offset="55%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#C26D0B"/>
          </radialGradient>
        </defs>
        <ellipse cx="45" cy="86" rx="24" ry="6" fill="rgba(66,46,28,0.22)"/>
        <!-- 捲捲柴犬尾巴 -->
        <circle cx="68" cy="63" r="8.5" fill="#FEF3C7" stroke="#C26D0B" stroke-width="1.4"/>
        <!-- 圓潤身體 -->
        <ellipse cx="45" cy="67" rx="20" ry="16" fill="url(#${uid}_fur)"/>
        <ellipse cx="45" cy="70" rx="12" ry="11" fill="#FFFBEB"/>
        <!-- 紅領巾 -->
        <path d="M29 56 Q45 65 61 56 L55 64 Q45 69 35 64 Z" fill="#EF4444"/>
        <!-- 大頭與三角耳 -->
        <polygon points="21,34 25,11 39,25" fill="url(#${uid}_fur)" stroke="#B45309" stroke-width="1.2"/>
        <polygon points="25,30 27,16 35,25" fill="#FEF3C7"/>
        <polygon points="69,34 65,11 51,25" fill="url(#${uid}_fur)" stroke="#B45309" stroke-width="1.2"/>
        <polygon points="65,30 63,16 55,25" fill="#FEF3C7"/>
        <ellipse cx="45" cy="39" rx="25" ry="21" fill="url(#${uid}_fur)"/>
        <ellipse cx="45" cy="45" rx="17" ry="12" fill="#FFFBEB"/>
        <circle cx="36" cy="31" r="3" fill="#FFFBEB"/>
        <circle cx="54" cy="31" r="3" fill="#FFFBEB"/>
        <!-- 豆豆眼與笑臉 -->
        <circle cx="35" cy="37" r="3.2" fill="#261E1A"/>
        <circle cx="34.2" cy="35.9" r="1.1" fill="#FFFFFF"/>
        <circle cx="55" cy="37" r="3.2" fill="#261E1A"/>
        <circle cx="54.2" cy="35.9" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="45" cy="42" rx="3.4" ry="2.5" fill="#261E1A"/>
        <path d="M40 46 Q45 51 50 46" fill="none" stroke="#261E1A" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `;
  }

  if (buddyId === 'buddy_cat') {
    return `
      <svg viewBox="0 0 90 95" class="${className}" role="img" aria-label="招財貓夥伴">
        <defs>
          <radialGradient id="${uid}_cat" cx="35%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="75%" stop-color="#F8FAFC"/>
            <stop offset="100%" stop-color="#CBD5E1"/>
          </radialGradient>
        </defs>
        <ellipse cx="45" cy="86" rx="23" ry="6" fill="rgba(66,46,28,0.22)"/>
        <ellipse cx="45" cy="67" rx="19" ry="16" fill="url(#${uid}_cat)" stroke="#CBD5E1" stroke-width="1.2"/>
        <polygon points="22,35 25,12 39,25" fill="url(#${uid}_cat)" stroke="#CBD5E1" stroke-width="1.2"/>
        <polygon points="25,31 27,17 35,25" fill="#FDA4AF"/>
        <polygon points="68,35 65,12 51,25" fill="#F59E0B" stroke="#B45309" stroke-width="1.2"/>
        <ellipse cx="45" cy="40" rx="24" ry="20" fill="url(#${uid}_cat)" stroke="#CBD5E1" stroke-width="1.2"/>
        <circle cx="31" cy="27" r="7" fill="#334155" opacity="0.85"/>
        <circle cx="58" cy="28" r="6" fill="#F59E0B" opacity="0.85"/>
        <rect x="29" y="56" width="32" height="5" rx="2.5" fill="#EF4444"/>
        <circle cx="45" cy="61" r="4.2" fill="#FBBF24" stroke="#B45309" stroke-width="1"/>
        <circle cx="36" cy="39" r="3" fill="#261E1A"/>
        <circle cx="35.2" cy="38" r="1" fill="#FFFFFF"/>
        <circle cx="54" cy="39" r="3" fill="#261E1A"/>
        <circle cx="53.2" cy="38" r="1" fill="#FFFFFF"/>
        <polygon points="43,43 47,43 45,45.5" fill="#FB7185"/>
        <path d="M40 47 Q45 50 50 47" fill="none" stroke="#261E1A" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    `;
  }

  // buddy_hidden_daruma
  return `
    <svg viewBox="0 0 90 95" class="${className}" role="img" aria-label="達磨夥伴">
      <defs>
        <radialGradient id="${uid}_drm" cx="35%" cy="28%" r="70%">
          <stop offset="0%" stop-color="#FB7185"/>
          <stop offset="50%" stop-color="#DC2626"/>
          <stop offset="100%" stop-color="#881337"/>
        </radialGradient>
      </defs>
      <ellipse cx="45" cy="86" rx="24" ry="6" fill="rgba(66,46,28,0.24)"/>
      <ellipse cx="45" cy="54" rx="28" ry="31" fill="url(#${uid}_drm)" stroke="#7F1D1D" stroke-width="1.5"/>
      <ellipse cx="45" cy="44" rx="19" ry="14" fill="#FEF3C7"/>
      <path d="M31 37 Q37 33 42 38 M48 38 Q53 33 59 37" fill="none" stroke="#1E293B" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="37" cy="44" r="3.4" fill="#1E293B"/>
      <circle cx="53" cy="44" r="3.4" fill="#1E293B"/>
      <path d="M38 51 Q45 48 52 51" fill="none" stroke="#991B1B" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M31 66 Q45 72 59 66 M34 73 Q45 78 56 73" fill="none" stroke="#FBBF24" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `;
}

/**
 * 渲染動物森友會 3D 黏土風主角全身 SVG
 */
export function renderVillagerSVG(
  appearance = {},
  equipped = {},
  {
    mood = 'normal',
    showBackdrop = false,
    includeBuddy = false,
    hideHeadgear = false,
    className = 'ac-villager-svg',
  } = {}
) {
  const uid = `acv_${++svgSeq}`;
  const app = {
    gender: appearance.gender || 'female',
    hairStyle: appearance.hairStyle || 'bob_cute',
    hairColor: appearance.hairColor || 'chestnut',
    skinTone: appearance.skinTone || 'warm',
    eyeStyle: appearance.eyeStyle || 'round',
    mouthStyle: appearance.mouthStyle || 'smile',
    glasses: appearance.glasses !== undefined ? Boolean(appearance.glasses) : true,
    blush: appearance.blush !== undefined ? Boolean(appearance.blush) : true,
  };

  const hair = getHairPalette(app.hairColor);
  const skin = getSkinPalette(app.skinTone);
  const headId = hideHeadgear ? 'head_none' : equipped.head || 'head_none';
  const outfitId = equipped.outfit || 'outfit_basic';
  const handId = equipped.hand || 'hand_none';
  const buddyId = equipped.buddy || 'buddy_none';

  return `
    <svg viewBox="0 0 160 185" class="${className}" role="img" aria-label="動物森友會風日語旅人">
      <defs>
        <radialGradient id="${uid}_skin" cx="36%" cy="28%" r="70%">
          <stop offset="0%" stop-color="${skin.light}"/>
          <stop offset="62%" stop-color="${skin.base}"/>
          <stop offset="100%" stop-color="${skin.shadow}"/>
        </radialGradient>
        <radialGradient id="${uid}_hair" cx="35%" cy="25%" r="72%">
          <stop offset="0%" stop-color="${hair.light}"/>
          <stop offset="58%" stop-color="${hair.base}"/>
          <stop offset="100%" stop-color="${hair.dark}"/>
        </radialGradient>
      </defs>

      ${
        showBackdrop
          ? `
          <circle cx="80" cy="94" r="72" fill="#ECFDF5" opacity="0.9"/>
          <circle cx="80" cy="94" r="61" fill="#FFFFFF" opacity="0.65"/>
        `
          : ''
      }

      <!-- 腳底柔和環境陰影 -->
      <ellipse cx="80" cy="171" rx="34" ry="8.5" fill="rgba(66,46,28,0.22)"/>

      <!-- 後髮層 -->
      ${renderBackHair(app.hairStyle, `${uid}_hair`, hair.dark)}

      <!-- 雙腿與圓頭鞋（走路時擺動） -->
      ${renderLegsAndBottom(outfitId, app.gender)}

      <!-- 雙手與手持道具 -->
      ${renderArmsAndProp(handId, skin.base, outfitId)}

      <!-- 身體與服裝層 -->
      ${render3DOutfit(outfitId, uid)}

      <!-- 頸部 -->
      <rect x="72" y="92" width="16" height="12" rx="6" fill="${skin.shadow}"/>

      <!-- 圓潤耳朵 -->
      <circle cx="42" cy="75" r="8.5" fill="url(#${uid}_skin)"/>
      <circle cx="43" cy="75" r="4" fill="#F4A28C" opacity="0.45"/>
      <circle cx="118" cy="75" r="8.5" fill="url(#${uid}_skin)"/>
      <circle cx="117" cy="75" r="4" fill="#F4A28C" opacity="0.45"/>

      <!-- 動森風大圓頭 -->
      <ellipse cx="80" cy="70" rx="38" ry="34" fill="url(#${uid}_skin)" stroke="${skin.shadow}" stroke-width="1.2"/>

      <!-- 招牌動森圓鼻子（立體小高光） -->
      <ellipse cx="80" cy="79" rx="5.2" ry="4" fill="${skin.nose}"/>
      <ellipse cx="78.6" cy="77.7" rx="1.8" ry="1.1" fill="#FFFFFF" opacity="0.55"/>

      <!-- 表情、腮紅與圓眼鏡 -->
      ${renderEyesAndFace(app, mood)}

      <!-- 前瀏海與頂髮層 -->
      ${renderFrontHair(app.hairStyle, `${uid}_hair`, hair.light, hair.dark)}

      <!-- 頭飾層 -->
      ${render3DHeadgear(headId)}

      ${
        includeBuddy && buddyId !== 'buddy_none'
          ? `<g transform="translate(106, 114) scale(0.62)">${renderBuddySpriteSVG(buddyId).replace(/<\/?svg[^>]*>/g, '')}</g>`
          : ''
      }
    </svg>
  `;
}

/**
 * 向下相容舊呼叫點（裝備背包縮圖等）
 */
export function renderAdventurerSVG(equipped = {}, mood = 'normal', appearance = {}) {
  return renderVillagerSVG(appearance, equipped, {
    mood,
    showBackdrop: true,
    includeBuddy: true,
    className: 'adventurer-svg ac-villager-svg',
  });
}
