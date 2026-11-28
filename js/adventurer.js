/**
 * RPG 冒險者互動紙娃娃、日文單字裝備系統與驚喜彩蛋池
 */

export const EQUIPMENT_SLOTS = [
  { id: 'head', label: '頭飾' },
  { id: 'outfit', label: '服裝' },
  { id: 'hand', label: '手持道具' },
  { id: 'buddy', label: '小夥伴' },
];

export const EQUIPMENT_CATALOG = [
  // ======================== 頭飾 (head) ========================
  {
    id: 'head_none',
    slot: 'head',
    kana: 'すがお',
    kanji: '素顔',
    meaning: "清爽原貌（無頭飾）",
    desc: '輕鬆出發，什麼都沒戴也很有精神！',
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
    desc: '週末逛日本商店街與車站問路的必備旅人裝備。',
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
    desc: '耳鼻喉科經典配備，戴上瞬間專業感滿點！',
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
    meaning: '旅人便服',
    desc: '輕便好走的藍白穿搭，適合每天通勤練聽力。',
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
    desc: '臨床青綠色刷手服，活動俐落又專業。',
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
    desc: '穿上白袍，問診聽力與衛教說明氣場全開！',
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
    desc: '泡完溫泉去商店街散步的悠閒穿搭。',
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
    desc: '兩手空空，隨時準備擊掌慶祝！',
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
    desc: '保佑聽力開竅、看診溝通順利的幸運御守！',
    unlockType: 'hidden',
    unlockValue: 0,
    unlockText: '神秘寶箱限定',
    hidden: true,
    rarity: 'mystery',
  },

  // ======================== 小夥伴 (buddy) ========================
  {
    id: 'buddy_none',
    slot: 'buddy',
    kana: 'ひとりたび',
    kanji: '一人旅',
    meaning: '獨自冒險（無夥伴）',
    desc: '享受安靜專注的單人盲聽時光。',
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
    meaning: '柴犬助手',
    desc: '每次答對聽音快篩都會開心搖尾巴的忠實夥伴。',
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
    meaning: '招財貓',
    desc: '幫你招來滿滿語感與滿分好運！',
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
    desc: '答錯也能立刻站起來！象徵 30 天完賽的神秘吉祥物。',
    unlockType: 'hidden',
    unlockValue: 0,
    unlockText: '神秘寶箱限定',
    hidden: true,
    rarity: 'mystery',
  },
];

const LEVEL_TITLES = [
  { minLevel: 1, title: '日語見習旅人' },
  { minLevel: 2, title: '診所報到新手' },
  { minLevel: 4, title: '雙軌聽力探險家' },
  { minLevel: 6, title: '問診溝通實習生' },
  { minLevel: 9, title: '生活會話領航員' },
  { minLevel: 12, title: '臨床聽說特派員' },
  { minLevel: 16, title: '30天衝刺大師' },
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
 * 神秘寶箱掉落機制（高分通關或完成每日 4 格任務時觸發）
 */
export function rollMysteryChest(userState, triggerType = 'quiz') {
  const unownedHidden = EQUIPMENT_CATALOG.filter(
    (item) => item.hidden && !userState.rpg.unlockedHiddenIds.includes(item.id)
  );
  const unownedTitles = MYSTERY_TITLES.filter((t) => !userState.rpg.unlockedTitles.includes(t));

  // 第一次達標必掉寶箱，讓使用者馬上體驗驚喜；之後依觸發類型機率掉落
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

  // 全收集後改給額外 XP 驚喜
  userState.xp += 30;
  return { type: 'bonus_xp', amount: 30 };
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
   純前端分層 SVG 可愛風格冒險者渲染
   ========================================================================== */

function renderOutfitLayer(outfitId) {
  switch (outfitId) {
    case 'outfit_scrub':
      return `
        <path d="M40 94 C40 80 54 76 70 76 C86 76 100 80 100 94 L104 128 L36 128 Z" fill="#0F766E"/>
        <path d="M58 77 L70 91 L82 77" fill="none" stroke="#99F6E4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="76" y="98" width="13" height="12" rx="2" fill="#115E59"/>
      `;
    case 'outfit_coat':
      return `
        <path d="M38 94 C38 80 54 76 70 76 C86 76 102 80 102 94 L106 128 L34 128 Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
        <path d="M59 77 L70 96 L81 77" fill="#3B82F6"/>
        <line x1="70" y1="96" x2="70" y2="128" stroke="#CBD5E1" stroke-width="2"/>
        <circle cx="75" cy="106" r="2" fill="#94A3B8"/>
        <circle cx="75" cy="116" r="2" fill="#94A3B8"/>
      `;
    case 'outfit_yukata':
      return `
        <path d="M38 94 C38 80 54 76 70 76 C86 76 102 80 102 94 L106 128 L34 128 Z" fill="#38BDF8"/>
        <path d="M56 77 L76 104" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
        <path d="M84 77 L68 97" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
        <rect x="38" y="106" width="64" height="12" rx="3" fill="#F59E0B"/>
        <circle cx="52" cy="92" r="2.5" fill="#E0F2FE"/>
        <circle cx="88" cy="94" r="2.5" fill="#E0F2FE"/>
      `;
    case 'outfit_hidden_haori':
      return `
        <path d="M38 94 C38 80 54 76 70 76 C86 76 102 80 102 94 L106 128 L34 128 Z" fill="#1E3A5F"/>
        <path d="M58 77 L70 96 L82 77" fill="#F8FAFC"/>
        <path d="M56 78 L56 128 M84 78 L84 128" stroke="#FBBF24" stroke-width="2.5"/>
        <circle cx="70" cy="102" r="4" fill="#F59E0B"/>
      `;
    case 'outfit_basic':
    default:
      return `
        <path d="M40 94 C40 80 54 76 70 76 C86 76 100 80 100 94 L104 128 L36 128 Z" fill="#2563EB"/>
        <path d="M57 77 Q70 86 83 77" fill="none" stroke="#DBEAFE" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M44 104 L96 104" stroke="#60A5FA" stroke-width="3" opacity="0.5"/>
      `;
  }
}

function renderHeadLayer(headId) {
  switch (headId) {
    case 'head_cap':
      return `
        <path d="M48 33 L55 17 L85 17 L92 33 Z" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2" stroke-linejoin="round"/>
        <path d="M67 21 H73 V29 H67 Z M65 23 H75 V27 H65 Z" fill="#EF4444"/>
      `;
    case 'head_straw':
      return `
        <ellipse cx="70" cy="31" rx="38" ry="8" fill="#FCD34D" stroke="#D97706" stroke-width="2"/>
        <path d="M47 30 C48 15 92 15 93 30 Z" fill="#FDE68A" stroke="#D97706" stroke-width="2"/>
        <path d="M48 27 Q70 31 92 27" fill="none" stroke="#EF4444" stroke-width="3.5"/>
      `;
    case 'head_mirror':
      return `
        <path d="M43 37 Q70 28 97 37" fill="none" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
        <circle cx="70" cy="31" r="10" fill="#E2E8F0" stroke="#475569" stroke-width="2.5"/>
        <circle cx="70" cy="31" r="3" fill="#475569"/>
      `;
    case 'head_hidden_kitsune':
      return `
        <g transform="translate(80, 12) rotate(14)">
          <path d="M0 16 L4 2 L12 10 L20 2 L24 16 C22 25 2 25 0 16 Z" fill="#FFFFFF" stroke="#DC2626" stroke-width="1.8"/>
          <path d="M5 14 L9 12 M15 12 L19 14" stroke="#DC2626" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="12" cy="18" r="1.5" fill="#1E293B"/>
        </g>
      `;
    case 'head_hidden_crown':
      return `
        <path d="M52 29 L55 14 L64 22 L70 11 L76 22 L85 14 L88 29 Z" fill="#FBBF24" stroke="#B45309" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="70" cy="23" r="2.5" fill="#EF4444"/>
      `;
    case 'head_none':
    default:
      return '';
  }
}

function renderHandLayer(handId) {
  switch (handId) {
    case 'hand_thermometer':
      return `
        <g transform="translate(96, 84) rotate(22)">
          <rect x="0" y="0" width="8" height="28" rx="4" fill="#FFFFFF" stroke="#64748B" stroke-width="1.8"/>
          <rect x="2" y="7" width="4" height="9" rx="1" fill="#BAE6FD"/>
          <circle cx="4" cy="23" r="2.2" fill="#EF4444"/>
        </g>
      `;
    case 'hand_notebook':
      return `
        <g transform="translate(95, 88) rotate(-8)">
          <rect x="0" y="0" width="20" height="25" rx="3" fill="#34D399" stroke="#047857" stroke-width="1.8"/>
          <path d="M10 6 V14 M6 10 H14" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="5" y1="19" x2="15" y2="19" stroke="#ECFDF5" stroke-width="1.8"/>
        </g>
      `;
    case 'hand_stethoscope':
      return `
        <path d="M56 80 C54 96 86 96 84 80" fill="none" stroke="#1E293B" stroke-width="3" stroke-linecap="round"/>
        <path d="M70 92 L70 105" stroke="#1E293B" stroke-width="3"/>
        <circle cx="70" cy="108" r="6" fill="#CBD5E1" stroke="#334155" stroke-width="2"/>
      `;
    case 'hand_matcha':
      return `
        <g transform="translate(96, 90)">
          <path d="M2 5 L18 5 L15 24 L5 24 Z" fill="#86EFAC" stroke="#15803D" stroke-width="1.8"/>
          <rect x="1" y="2" width="18" height="4" rx="2" fill="#FFFFFF" stroke="#15803D" stroke-width="1.5"/>
          <line x1="11" y1="-5" x2="10" y2="3" stroke="#16A34A" stroke-width="2.2" stroke-linecap="round"/>
        </g>
      `;
    case 'hand_hidden_omamori':
      return `
        <g transform="translate(96, 86)">
          <path d="M4 6 L10 1 L16 6 L16 24 L4 24 Z" fill="#F43F5E" stroke="#9F1239" stroke-width="1.8"/>
          <line x1="10" y1="-3" x2="10" y2="5" stroke="#FBBF24" stroke-width="2"/>
          <rect x="7" y="10" width="6" height="9" rx="1" fill="#FEF3C7"/>
        </g>
      `;
    case 'hand_none':
    default:
      return '';
  }
}

function renderBuddyLayer(buddyId) {
  switch (buddyId) {
    case 'buddy_shiba':
      return `
        <g transform="translate(8, 92)">
          <ellipse cx="16" cy="22" rx="13" ry="12" fill="#F59E0B" stroke="#B45309" stroke-width="1.6"/>
          <polygon points="6,14 9,4 14,12" fill="#F59E0B" stroke="#B45309" stroke-width="1.4"/>
          <polygon points="26,14 23,4 18,12" fill="#F59E0B" stroke="#B45309" stroke-width="1.4"/>
          <ellipse cx="16" cy="25" rx="8" ry="6" fill="#FEF3C7"/>
          <circle cx="12" cy="20" r="1.6" fill="#1E293B"/>
          <circle cx="20" cy="20" r="1.6" fill="#1E293B"/>
          <circle cx="16" cy="23" r="1.8" fill="#1E293B"/>
        </g>
      `;
    case 'buddy_cat':
      return `
        <g transform="translate(8, 90)">
          <ellipse cx="16" cy="23" rx="12" ry="13" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.6"/>
          <polygon points="7,14 9,5 14,12" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.4"/>
          <polygon points="25,14 23,5 18,12" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.4"/>
          <rect x="8" y="25" width="16" height="3.5" rx="1.5" fill="#EF4444"/>
          <circle cx="16" cy="28" r="2.5" fill="#FBBF24"/>
          <circle cx="12" cy="19" r="1.5" fill="#1E293B"/>
          <circle cx="20" cy="19" r="1.5" fill="#1E293B"/>
        </g>
      `;
    case 'buddy_hidden_daruma':
      return `
        <g transform="translate(9, 93)">
          <circle cx="15" cy="19" r="13" fill="#DC2626" stroke="#991B1B" stroke-width="1.8"/>
          <ellipse cx="15" cy="16" rx="8" ry="6" fill="#FEF3C7"/>
          <circle cx="12" cy="16" r="1.8" fill="#1E293B"/>
          <circle cx="18" cy="16" r="1.8" fill="#1E293B"/>
          <path d="M9 13 Q12 11 14 13 M16 13 Q18 11 21 13" stroke="#1E293B" stroke-width="1.5" fill="none"/>
          <path d="M10 25 H20" stroke="#FBBF24" stroke-width="2.2" stroke-linecap="round"/>
        </g>
      `;
    case 'buddy_none':
    default:
      return '';
  }
}

export function renderAdventurerSVG(equipped = {}, mood = 'normal') {
  const head = equipped.head || 'head_none';
  const outfit = equipped.outfit || 'outfit_basic';
  const hand = equipped.hand || 'hand_none';
  const buddy = equipped.buddy || 'buddy_none';

  const eyesSvg =
    mood === 'shy'
      ? `
        <path d="M55 56 L61 59 L55 62" fill="none" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M85 56 L79 59 L85 62" fill="none" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <ellipse cx="52" cy="64" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.9"/>
        <ellipse cx="88" cy="64" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.9"/>
        <path d="M65 67 Q70 63 75 67" fill="none" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round"/>
      `
      : mood === 'happy'
        ? `
        <path d="M54 58 Q58 53 62 58" fill="none" stroke="#1E293B" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M78 58 Q82 53 86 58" fill="none" stroke="#1E293B" stroke-width="2.5" stroke-linecap="round"/>
        <ellipse cx="52" cy="63" rx="4.5" ry="2.6" fill="#FDA4AF" opacity="0.75"/>
        <ellipse cx="88" cy="63" rx="4.5" ry="2.6" fill="#FDA4AF" opacity="0.75"/>
        <path d="M64 65 Q70 72 76 65" fill="none" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round"/>
      `
        : `
        <circle cx="58" cy="58" r="3.4" fill="#1E293B"/>
        <circle cx="59.2" cy="56.8" r="1.1" fill="#FFFFFF"/>
        <circle cx="82" cy="58" r="3.4" fill="#1E293B"/>
        <circle cx="83.2" cy="56.8" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="52" cy="63" rx="4.2" ry="2.4" fill="#FDA4AF" opacity="0.65"/>
        <ellipse cx="88" cy="63" rx="4.2" ry="2.4" fill="#FDA4AF" opacity="0.65"/>
        <path d="M65 65 Q70 70 75 65" fill="none" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round"/>
      `;

  return `
    <svg viewBox="0 0 140 140" class="adventurer-svg" role="img" aria-label="日語學習冒險者">
      <!-- 柔和背景圓 -->
      <circle cx="70" cy="74" r="56" fill="#E6F6F4" opacity="0.9"/>
      <circle cx="70" cy="74" r="49" fill="#FFFFFF" opacity="0.55"/>

      <!-- 身體／服裝層 -->
      ${renderOutfitLayer(outfit)}

      <!-- 頸部與頭部 -->
      <rect x="64" y="71" width="12" height="10" rx="4" fill="#FDE2C8"/>
      <circle cx="70" cy="55" r="24" fill="#FFEDD5" stroke="#E5B89B" stroke-width="1.5"/>

      <!-- 可愛頭髮 -->
      <path d="M45 53 C45 33 58 27 70 27 C82 27 95 33 95 53 C91 45 84 41 77 44 C73 39 65 39 60 44 C54 41 48 45 45 53 Z" fill="#334155"/>

      <!-- 表情 -->
      ${eyesSvg}

      <!-- 頭飾層 -->
      ${renderHeadLayer(head)}

      <!-- 手持道具層 -->
      ${renderHandLayer(hand)}

      <!-- 身旁小夥伴層 -->
      ${renderBuddyLayer(buddy)}
    </svg>
  `;
}
