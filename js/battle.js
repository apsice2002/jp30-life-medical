/**
 * 回合制打怪 ＆ 醫療／N5 Boss 戰｜怪物圖鑑與 3D 黏土風怪物渲染器
 */

export const MONSTER_CATALOG = [
  {
    id: 'm_fever_slime',
    isBoss: false,
    kana: 'はつねつぷるん',
    kanji: '発熱ぷるん',
    nameZh: '發燒暖暖果凍',
    tag: '醫療症狀怪',
    maxHp: 300,
    coinReward: 90,
    xpReward: 25,
    tip: '看診必背：「ねつが あります（有發燒）」，額頭貼退熱貼也要記得量幾度（〜ど）喔！',
  },
  {
    id: 'm_lost_ghost',
    isBoss: false,
    kana: 'まいごふわまる',
    kanji: '迷子ふわ丸',
    nameZh: '迷路棉花幽靈',
    tag: '生活問路怪',
    maxHp: 300,
    coinReward: 90,
    xpReward: 25,
    tip: '問路萬用句：「すみません、〜は どこですか」，搭配「みぎ・ひだり・まっすぐ」就不怕迷路！',
  },
  {
    id: 'm_sniffle_cloud',
    isBoss: false,
    kana: 'はなみずもこもこ',
    kanji: '鼻水もこもこ',
    nameZh: '流鼻水雲朵怪',
    tag: '醫療症狀怪',
    maxHp: 310,
    coinReward: 95,
    xpReward: 25,
    tip: '鼻水流不停叫「はなみずが でます」，喉嚨痛則是「のどが いたいです」！',
  },
  {
    id: 'm_kanji_tanuki',
    isBoss: false,
    kana: 'かんじたぬき',
    kanji: '漢字たぬき',
    nameZh: '漢字葉っぱ狸',
    tag: 'N5 漢字特訓怪',
    maxHp: 320,
    coinReward: 105,
    xpReward: 30,
    tip: 'N5 漢字讀音最愛考「長短音（びょういん vs びょいん）」與「促音／濁音」，看清楚假名就能秒殺！',
  },
  {
    id: 'm_particle_kappa',
    isBoss: false,
    kana: 'じょしかっぱ',
    kanji: '助詞かっぱ',
    nameZh: '助詞小河童',
    tag: 'N5 文法特訓怪',
    maxHp: 320,
    coinReward: 105,
    xpReward: 30,
    tip: 'N5 助詞口訣：主題用「は」、移動方向用「へ／に」、動作場所用「で」、受詞用「を」、自然狀態／喜好用「が」！',
  },
  {
    id: 'm_sleepy_owl',
    isBoss: false,
    kana: 'ねぶそくふくろう',
    kanji: '寝不足ふくろう',
    nameZh: '熬夜愛睏貓頭鷹',
    tag: '時間作息怪',
    maxHp: 310,
    coinReward: 95,
    xpReward: 25,
    tip: 'N5 時間必記：具體幾點幾分後要加「に」（しちじに おきます），但「きょう・あした・まいにち」不加「に」喔！',
  },
  {
    id: 'm_revenge_shadow',
    isBoss: false,
    isRevenge: true,
    kana: 'じゃくてんりべんじ',
    kanji: '弱点リベンジ丸',
    nameZh: '紅燈弱點小惡魔',
    tag: '弱點池復仇怪',
    maxHp: 340,
    coinReward: 120,
    xpReward: 30,
    tip: '把曾經答錯的紅燈單字連續答對 3 次，就能徹底淨化弱點並賺取豐厚日幣！',
  },
  {
    id: 'boss_day05',
    isBoss: true,
    bossDay: 5,
    kana: 'しょしんかるてだいおう',
    kanji: '初診カルテ大王',
    nameZh: '初診病歷機械狸王',
    tag: '👑 第一關 Boss',
    maxHp: 460,
    coinReward: 220,
    xpReward: 60,
    tip: '恭喜擊敗第一關魔王！你已經掌握自我介紹、時間起迄、問路科別、身體部位與形容詞感受了！',
  },
  {
    id: 'boss_day10',
    isBoss: true,
    bossDay: 10,
    kana: 'きゅうきゅうしょうぐん',
    kanji: '救急バイキン将軍',
    nameZh: '急診皇冠細菌將軍',
    tag: '👑 第二關 Boss',
    maxHp: 520,
    coinReward: 260,
    xpReward: 75,
    tip: '存在句、動詞四態、て形請求與ない形醫囑全都難不倒你，初診全流程順利過關！',
  },
  {
    id: 'boss_n5_guardian',
    isBoss: true,
    bossDay: 15,
    kana: 'まんてんだるましん',
    kanji: 'N5満点だるま神',
    nameZh: 'N5 滿分黃金達磨神',
    tag: '👑 傳說 Boss',
    maxHp: 580,
    coinReward: 320,
    xpReward: 90,
    tip: '傳說級的 N5 守護神！聽力、漢字讀音與助詞文法三刀流全制霸！',
  },
];

export function getMonsterById(id) {
  return MONSTER_CATALOG.find((m) => m.id === id) || MONSTER_CATALOG[0];
}

/**
 * 依戰鬥模式與天數自動挑選最適合的對手怪物
 */
export function pickBattleMonster({ mode = 'daily', style = 'mixed', dayNum = 1, bossId = '' } = {}) {
  if (bossId) {
    return getMonsterById(bossId);
  }
  if (mode === 'weak') {
    return getMonsterById('m_revenge_shadow');
  }
  if (style === 'kanji') {
    return getMonsterById('m_kanji_tanuki');
  }
  if (style === 'grammar') {
    return getMonsterById('m_particle_kappa');
  }
  if (dayNum % 5 === 0) {
    if (dayNum === 5) return getMonsterById('boss_day05');
    if (dayNum === 10) return getMonsterById('boss_day10');
    return getMonsterById('boss_n5_guardian');
  }
  const pool = ['m_fever_slime', 'm_lost_ghost', 'm_sniffle_cloud', 'm_sleepy_owl'];
  return getMonsterById(pool[(dayNum - 1) % pool.length]);
}

let monSeq = 0;

/**
 * 渲染動森風圓潤 3D 黏土怪物 SVG
 */
export function renderMonsterSVG(monsterId, className = 'battle-monster-svg') {
  const uid = `mon_${++monSeq}`;

  switch (monsterId) {
    case 'm_fever_slime':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="發燒暖暖果凍">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#FDBA74"/>
              <stop offset="55%" stop-color="#FB7185"/>
              <stop offset="100%" stop-color="#E11D48"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="115" rx="44" ry="9" fill="rgba(66,46,28,0.22)"/>
          <path d="M26 86 C24 44 46 28 70 28 C94 28 116 44 114 86 C113 108 96 114 70 114 C44 114 27 108 26 86 Z" fill="url(#${uid}_g)" stroke="#BE123C" stroke-width="2"/>
          <!-- 額頭退熱貼 -->
          <rect x="47" y="34" width="46" height="15" rx="6" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.8" transform="rotate(-4 70 41)"/>
          <ellipse cx="47" cy="54" rx="7" ry="4" fill="#FFFFFF" opacity="0.45"/>
          <!-- 暈呼呼表情 -->
          <circle cx="53" cy="72" r="5" fill="#261E1A"/>
          <circle cx="51.5" cy="70.5" r="1.8" fill="#FFFFFF"/>
          <circle cx="87" cy="72" r="5" fill="#261E1A"/>
          <circle cx="85.5" cy="70.5" r="1.8" fill="#FFFFFF"/>
          <ellipse cx="42" cy="82" rx="7" ry="4" fill="#FECDD3" opacity="0.8"/>
          <ellipse cx="98" cy="82" rx="7" ry="4" fill="#FECDD3" opacity="0.8"/>
          <path d="M61 85 Q66 80 70 85 Q74 90 79 85" fill="none" stroke="#261E1A" stroke-width="2.6" stroke-linecap="round"/>
          <!-- 小溫度計 -->
          <g transform="translate(96, 56) rotate(25)">
            <rect x="0" y="0" width="8" height="26" rx="4" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
            <circle cx="4" cy="21" r="2.2" fill="#EF4444"/>
          </g>
        </svg>
      `;

    case 'm_lost_ghost':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="迷路棉花幽靈">
          <defs>
            <radialGradient id="${uid}_g" cx="38%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#FFFFFF"/>
              <stop offset="65%" stop-color="#E0E7FF"/>
              <stop offset="100%" stop-color="#A5B4FC"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="116" rx="34" ry="7" fill="rgba(66,46,28,0.18)"/>
          <path d="M36 74 C36 38 52 24 70 24 C88 24 104 38 104 74 L106 104 Q97 96 88 104 Q79 111 70 103 Q61 111 52 104 Q43 96 34 104 Z" fill="url(#${uid}_g)" stroke="#6366F1" stroke-width="1.8"/>
          <!-- 頭頂問號呆毛 -->
          <text x="65" y="19" font-size="18" font-weight="900" fill="#F59E0B">?</text>
          <circle cx="56" cy="63" r="4.8" fill="#1E1B4B"/>
          <circle cx="54.6" cy="61.4" r="1.7" fill="#FFFFFF"/>
          <circle cx="84" cy="63" r="4.8" fill="#1E1B4B"/>
          <circle cx="82.6" cy="61.4" r="1.7" fill="#FFFFFF"/>
          <ellipse cx="70" cy="74" rx="4.5" ry="5.5" fill="#F43F5E"/>
          <!-- 手拿小地圖 -->
          <rect x="84" y="74" width="24" height="18" rx="3" fill="#FEF3C7" stroke="#D97706" stroke-width="1.6" transform="rotate(-12 96 83)"/>
        </svg>
      `;

    case 'm_sniffle_cloud':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="流鼻水雲朵怪">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#FFFFFF"/>
              <stop offset="65%" stop-color="#BAE6FD"/>
              <stop offset="100%" stop-color="#38BDF8"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="115" rx="44" ry="8" fill="rgba(66,46,28,0.2)"/>
          <circle cx="42" cy="74" r="24" fill="url(#${uid}_g)"/>
          <circle cx="98" cy="74" r="24" fill="url(#${uid}_g)"/>
          <circle cx="70" cy="56" r="30" fill="url(#${uid}_g)"/>
          <rect x="38" y="66" width="64" height="36" rx="16" fill="url(#${uid}_g)"/>
          <path d="M51 66 Q57 61 63 66 M77 66 Q83 61 89 66" fill="none" stroke="#0F172A" stroke-width="2.8" stroke-linecap="round"/>
          <!-- 可愛水滴鼻涕泡 -->
          <path d="M74 74 C84 74 88 88 78 91 C71 93 69 81 74 74 Z" fill="#7DD3FC" stroke="#0284C7" stroke-width="1.5"/>
          <circle cx="79" cy="83" r="2" fill="#FFFFFF"/>
        </svg>
      `;

    case 'm_kanji_tanuki':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="漢字葉っぱ狸">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#D9A773"/>
              <stop offset="60%" stop-color="#A47148"/>
              <stop offset="100%" stop-color="#6F4B3A"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="115" rx="40" ry="8" fill="rgba(66,46,28,0.22)"/>
          <circle cx="43" cy="36" r="12" fill="#6F4B3A"/>
          <circle cx="97" cy="36" r="12" fill="#6F4B3A"/>
          <ellipse cx="70" cy="72" rx="40" ry="38" fill="url(#${uid}_g)" stroke="#5C3A24" stroke-width="1.8"/>
          <!-- 狸貓眼罩與肚皮 -->
          <ellipse cx="70" cy="89" rx="24" ry="17" fill="#FEF3C7"/>
          <ellipse cx="54" cy="61" rx="12" ry="9" fill="#4A3023"/>
          <ellipse cx="86" cy="61" rx="12" ry="9" fill="#4A3023"/>
          <circle cx="54" cy="61" r="3.5" fill="#FFFFFF"/>
          <circle cx="54" cy="61" r="1.8" fill="#1E293B"/>
          <circle cx="86" cy="61" r="3.5" fill="#FFFFFF"/>
          <circle cx="86" cy="61" r="1.8" fill="#1E293B"/>
          <!-- 頭頂變身綠葉 -->
          <path d="M62 31 C68 18 86 20 84 32 C78 38 66 36 62 31 Z" fill="#22C55E" stroke="#15803D" stroke-width="1.5"/>
          <!-- 漢字卷軸 -->
          <rect x="55" y="80" width="30" height="20" rx="3" fill="#FFFBEB" stroke="#D97706" stroke-width="1.6"/>
          <text x="70" y="95" text-anchor="middle" font-size="13" font-weight="800" fill="#B45309">漢</text>
        </svg>
      `;

    case 'm_particle_kappa':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="助詞小河童">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#A7F3D0"/>
              <stop offset="60%" stop-color="#34D399"/>
              <stop offset="100%" stop-color="#059669"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="115" rx="38" ry="8" fill="rgba(66,46,28,0.22)"/>
          <ellipse cx="70" cy="72" rx="37" ry="38" fill="url(#${uid}_g)" stroke="#047857" stroke-width="1.8"/>
          <!-- 頭頂河童水盤 -->
          <ellipse cx="70" cy="36" rx="22" ry="7" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.8"/>
          <!-- 黃色鴨嘴 -->
          <ellipse cx="70" cy="73" rx="12" ry="7" fill="#FBBF24" stroke="#B45309" stroke-width="1.6"/>
          <circle cx="54" cy="61" r="4.5" fill="#1E293B"/>
          <circle cx="52.8" cy="59.6" r="1.6" fill="#FFFFFF"/>
          <circle cx="86" cy="61" r="4.5" fill="#1E293B"/>
          <circle cx="84.8" cy="59.6" r="1.6" fill="#FFFFFF"/>
          <!-- 助詞泡泡 -->
          <circle cx="26" cy="48" r="12" fill="#FFFBEB" stroke="#10B981" stroke-width="1.6"/>
          <text x="26" y="52" text-anchor="middle" font-size="11" font-weight="800" fill="#047857">は</text>
          <circle cx="114" cy="48" r="12" fill="#FFFBEB" stroke="#10B981" stroke-width="1.6"/>
          <text x="114" y="52" text-anchor="middle" font-size="11" font-weight="800" fill="#047857">を</text>
        </svg>
      `;

    case 'm_sleepy_owl':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="熬夜愛睏貓頭鷹">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#DDD6FE"/>
              <stop offset="60%" stop-color="#A78BFA"/>
              <stop offset="100%" stop-color="#6D28D9"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="115" rx="38" ry="8" fill="rgba(66,46,28,0.22)"/>
          <polygon points="40,40 34,20 54,32" fill="#7C3AED"/>
          <polygon points="100,40 106,20 86,32" fill="#7C3AED"/>
          <ellipse cx="70" cy="72" rx="38" ry="39" fill="url(#${uid}_g)" stroke="#5B21B6" stroke-width="1.8"/>
          <circle cx="55" cy="62" r="12" fill="#FFFBEB"/>
          <circle cx="85" cy="62" r="12" fill="#FFFBEB"/>
          <line x1="46" y1="60" x2="64" y2="60" stroke="#4C1D95" stroke-width="3" stroke-linecap="round"/>
          <line x1="76" y1="60" x2="94" y2="60" stroke="#4C1D95" stroke-width="3" stroke-linecap="round"/>
          <circle cx="55" cy="64" r="3.5" fill="#1E1B4B"/>
          <circle cx="85" cy="64" r="3.5" fill="#1E1B4B"/>
          <polygon points="65,71 75,71 70,79" fill="#F59E0B"/>
        </svg>
      `;

    case 'm_revenge_shadow':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="紅燈弱點小惡魔">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#FDA4AF"/>
              <stop offset="55%" stop-color="#E11D48"/>
              <stop offset="100%" stop-color="#881337"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="115" rx="40" ry="8" fill="rgba(66,46,28,0.25)"/>
          <polygon points="42,38 35,16 55,30" fill="#FBBF24" stroke="#B45309" stroke-width="1.6"/>
          <polygon points="98,38 105,16 85,30" fill="#FBBF24" stroke="#B45309" stroke-width="1.6"/>
          <circle cx="70" cy="71" r="38" fill="url(#${uid}_g)" stroke="#881337" stroke-width="2"/>
          <path d="M48 56 L62 63 M92 56 L78 63" stroke="#FFF1F2" stroke-width="3" stroke-linecap="round"/>
          <circle cx="56" cy="67" r="4.5" fill="#FFFBEB"/>
          <circle cx="84" cy="67" r="4.5" fill="#FFFBEB"/>
          <path d="M56 84 Q70 76 84 84" fill="none" stroke="#FFF1F2" stroke-width="2.8" stroke-linecap="round"/>
        </svg>
      `;

    case 'boss_day05':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="初診病歷機械狸王">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#99F6E4"/>
              <stop offset="55%" stop-color="#0D9488"/>
              <stop offset="100%" stop-color="#115E59"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="116" rx="48" ry="9" fill="rgba(66,46,28,0.26)"/>
          <!-- 黃金王冠 -->
          <path d="M48 30 L52 12 L63 22 L70 9 L77 22 L88 12 L92 30 Z" fill="#FBBF24" stroke="#B45309" stroke-width="2"/>
          <rect x="28" y="30" width="84" height="78" rx="26" fill="url(#${uid}_g)" stroke="#134E4A" stroke-width="2.4"/>
          <rect x="40" y="45" width="60" height="28" rx="10" fill="#0F172A"/>
          <circle cx="56" cy="59" r="6" fill="#38BDF8"/>
          <circle cx="84" cy="59" r="6" fill="#38BDF8"/>
          <rect x="52" y="81" width="36" height="16" rx="4" fill="#FFFBEB"/>
          <path d="M67 84 H73 V94 H67 Z M64 87 H76 V91 H64 Z" fill="#EF4444"/>
        </svg>
      `;

    case 'boss_day10':
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="急診皇冠細菌將軍">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#C4B5FD"/>
              <stop offset="55%" stop-color="#7C3AED"/>
              <stop offset="100%" stop-color="#4C1D95"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="116" rx="48" ry="9" fill="rgba(66,46,28,0.26)"/>
          <path d="M48 29 L53 11 L63 21 L70 8 L77 21 L87 11 L92 29 Z" fill="#FBBF24" stroke="#B45309" stroke-width="2"/>
          <circle cx="27" cy="68" r="10" fill="#8B5CF6"/>
          <circle cx="113" cy="68" r="10" fill="#8B5CF6"/>
          <circle cx="70" cy="70" r="41" fill="url(#${uid}_g)" stroke="#3B0764" stroke-width="2.4"/>
          <path d="M46 54 L63 62 M94 54 L77 62" stroke="#FDE047" stroke-width="3.4" stroke-linecap="round"/>
          <circle cx="55" cy="66" r="5" fill="#FDE047"/>
          <circle cx="85" cy="66" r="5" fill="#FDE047"/>
          <path d="M52 86 L59 80 L66 86 L74 80 L81 86 L88 80" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;

    case 'boss_n5_guardian':
    default:
      return `
        <svg viewBox="0 0 140 130" class="${className}" role="img" aria-label="N5滿分黃金達磨神">
          <defs>
            <radialGradient id="${uid}_g" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#FDE047"/>
              <stop offset="50%" stop-color="#F59E0B"/>
              <stop offset="100%" stop-color="#DC2626"/>
            </radialGradient>
          </defs>
          <ellipse cx="70" cy="116" rx="48" ry="9" fill="rgba(66,46,28,0.28)"/>
          <ellipse cx="70" cy="68" rx="44" ry="45" fill="url(#${uid}_g)" stroke="#991B1B" stroke-width="2.5"/>
          <ellipse cx="70" cy="56" rx="30" ry="20" fill="#FFFBEB"/>
          <path d="M46 48 Q55 41 64 49 M76 49 Q85 41 94 48" fill="none" stroke="#1E293B" stroke-width="3.6" stroke-linecap="round"/>
          <circle cx="56" cy="57" r="5" fill="#1E293B"/>
          <circle cx="84" cy="57" r="5" fill="#1E293B"/>
          <text x="70" y="97" text-anchor="middle" font-size="18" font-weight="900" fill="#FFFBEB">合格</text>
        </svg>
      `;
  }
}
