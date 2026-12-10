/**
 * 動物森友會 3D 箱庭沙盒｜「こもれび診所 ＆ さくら町街區」
 * 支援：點擊地板自由走動、方向鍵／WASD 控制、夥伴跟隨、深度前後遮擋（Y-Sort）、
 *       傢俱拖曳／點選擺放、左右翻轉、收納倉庫、狸克風日幣商店、點擊唸出日語單字
 */

export const FURNITURE_CATALOG = [
  // ======================== 🏥 診所傢俱 (clinic) ========================
  {
    id: 'c_counter',
    category: 'clinic',
    kana: 'うけつけ',
    kanji: '受付カウンター',
    meaning: '掛號櫃檯',
    price: 0,
    w: 78,
    h: 64,
    phraseKana: 'こんにちは！きょうは しょしんですか。',
    phraseZh: '你好！請問今天是初診嗎？',
  },
  {
    id: 'c_desk',
    category: 'clinic',
    kana: 'しんさつづくえ',
    kanji: '診察デスク',
    meaning: '醫師看診桌',
    price: 0,
    w: 76,
    h: 62,
    phraseKana: 'きょうは どうされましたか。',
    phraseZh: '請問今天哪裡不舒服呢？',
  },
  {
    id: 'c_plant',
    category: 'clinic',
    kana: 'かんようしょくぶつ',
    kanji: '観葉植物',
    meaning: '療癒龜背芋盆栽',
    price: 0,
    w: 52,
    h: 64,
    phraseKana: 'みどりを みると ほっと しますね。',
    phraseZh: '看著綠色植物心情真放鬆呢。',
  },
  {
    id: 'c_sofa',
    category: 'clinic',
    kana: 'まちあいそふぁ',
    kanji: '待合ソファ',
    meaning: '候診柔軟沙發',
    price: 150,
    w: 80,
    h: 58,
    phraseKana: 'まちあいしつで すこし やすみましょう。',
    phraseZh: '在候診室稍微休息一下吧。',
  },
  {
    id: 'c_bp',
    category: 'clinic',
    kana: 'けつあつけい',
    kanji: '血圧計',
    meaning: '自動血壓計桌',
    price: 180,
    w: 60,
    h: 60,
    phraseKana: 'うでを いれて けつあつを はかります。',
    phraseZh: '把手伸進去量血壓喔。',
  },
  {
    id: 'c_bed',
    category: 'clinic',
    kana: 'しんさつべっど',
    kanji: '診察ベッド',
    meaning: '診療檢查床',
    price: 260,
    w: 88,
    h: 58,
    phraseKana: 'ここに よこに なってください。',
    phraseZh: '請在這裡躺下來。',
  },
  {
    id: 'c_shelf',
    category: 'clinic',
    kana: 'くすりだな',
    kanji: '薬棚',
    meaning: '木製藥品櫃',
    price: 240,
    w: 68,
    h: 76,
    phraseKana: 'おくすりは しょくごに のんでくださいね。',
    phraseZh: '藥請在飯後服用喔。',
  },
  {
    id: 'c_scale',
    category: 'clinic',
    kana: 'たいじゅうけい',
    kanji: '体重計',
    meaning: '身高體重計',
    price: 160,
    w: 48,
    h: 72,
    phraseKana: 'くつを ぬいで のってください。',
    phraseZh: '請脫掉鞋子站上去。',
  },
  {
    id: 'c_water',
    category: 'clinic',
    kana: 'うぉーたーさーばー',
    kanji: '給水機',
    meaning: '溫水飲水機',
    price: 190,
    w: 48,
    h: 70,
    phraseKana: 'おみずを のんで のどを うるおしましょう。',
    phraseZh: '喝口水潤潤喉嚨吧。',
  },
  {
    id: 'c_purifier',
    category: 'clinic',
    kana: 'くうきせいじょうき',
    kanji: '空気清浄機',
    meaning: '空氣清淨機',
    price: 220,
    w: 50,
    h: 64,
    phraseKana: 'くうきが きれいで きもちいいですね。',
    phraseZh: '空氣乾淨真舒服呢。',
  },
  {
    id: 'c_screen',
    category: 'clinic',
    kana: 'ついたて',
    kanji: '医療スクリーン',
    meaning: '薄荷綠屏風',
    price: 170,
    w: 66,
    h: 70,
    phraseKana: 'お着替えは こちらで どうぞ。',
    phraseZh: '請在這邊更換衣服。',
  },
  {
    id: 'c_maneki',
    category: 'clinic',
    kana: 'まねきねこ',
    kanji: '招き猫',
    meaning: '開運金鈴招財貓',
    price: 320,
    w: 50,
    h: 56,
    phraseKana: 'げんきと こううんを まねきますよ！',
    phraseZh: '為你招來健康與好運喔！',
  },

  // ======================== 🌸 小鎮街區 (town) ========================
  {
    id: 't_sakura',
    category: 'town',
    kana: 'さくらのき',
    kanji: '桜の木',
    meaning: '滿開櫻花樹',
    price: 0,
    w: 94,
    h: 98,
    phraseKana: 'さくらが きれいに さいて いますね！',
    phraseZh: '櫻花開得好漂亮呢！',
  },
  {
    id: 't_vending',
    category: 'town',
    kana: 'じどうはんばいき',
    kanji: '自動販売機',
    meaning: '街角自動販賣機',
    price: 0,
    w: 56,
    h: 76,
    phraseKana: 'あたたかい おちゃを いっぽん かおうかな。',
    phraseZh: '來買一瓶熱茶吧。',
  },
  {
    id: 't_bench',
    category: 'town',
    kana: 'べんち',
    kanji: '木のベンチ',
    meaning: '公園木長椅',
    price: 0,
    w: 78,
    h: 54,
    phraseKana: 'ここで すわって ひなたぼっこ しよう。',
    phraseZh: '坐在這裡曬曬太陽吧。',
  },
  {
    id: 't_pharmacy',
    category: 'town',
    kana: 'やっきょく',
    kanji: '薬局の看板',
    meaning: '綠十字藥局燈箱',
    price: 180,
    w: 54,
    h: 72,
    phraseKana: 'しょほうせんは となりの やっきょくへ どうぞ。',
    phraseZh: '處方箋請拿到隔壁藥局領藥。',
  },
  {
    id: 't_postbox',
    category: 'town',
    kana: 'ゆうびんぽすと',
    kanji: '郵便ポスト',
    meaning: '日本紅色郵筒',
    price: 160,
    w: 48,
    h: 68,
    phraseKana: 'たいわんの かぞくに はがきを だしました。',
    phraseZh: '寄了明信片給台灣的家人。',
  },
  {
    id: 't_busstop',
    category: 'town',
    kana: 'ばすてい',
    kanji: 'バス停',
    meaning: '復古圓牌公車站',
    price: 170,
    w: 48,
    h: 78,
    phraseKana: 'つぎの ばすは なんじに きますか。',
    phraseZh: '請問下一班公車幾點會來？',
  },
  {
    id: 't_bicycle',
    category: 'town',
    kana: 'じてんしゃ',
    kanji: '自転車',
    meaning: '薄荷色買菜腳踏車',
    price: 210,
    w: 70,
    h: 56,
    phraseKana: 'じてんしゃで えきまで ごふんです。',
    phraseZh: '騎腳踏車到車站只要五分鐘。',
  },
  {
    id: 't_lantern',
    category: 'town',
    kana: 'いしどうろう',
    kanji: '石灯籠',
    meaning: '和風庭園石燈籠',
    price: 230,
    w: 54,
    h: 72,
    phraseKana: 'あたたかい あかりが ともって います。',
    phraseZh: '點亮著溫暖的燈光。',
  },
  {
    id: 't_taiyaki',
    category: 'town',
    kana: 'たいやきや',
    kanji: 'たい焼き屋台',
    meaning: '紅豆鯛魚燒小攤',
    price: 290,
    w: 82,
    h: 76,
    phraseKana: 'あつあつの たいやき、ひとつ ください！',
    phraseZh: '請給我一個熱騰騰的鯛魚燒！',
  },
  {
    id: 't_ramen',
    category: 'town',
    kana: 'らーめんやたい',
    kanji: 'ラーメン屋台',
    meaning: '暖簾拉麵屋台',
    price: 380,
    w: 92,
    h: 82,
    phraseKana: 'いらっしゃい！しょうゆらーめん おまちどうさま！',
    phraseZh: '歡迎光臨！醬油拉麵久等囉！',
  },
  {
    id: 't_doghouse',
    category: 'town',
    kana: 'いぬごや',
    kanji: '柴犬ハウス',
    meaning: '紅屋頂柴柴木屋',
    price: 270,
    w: 66,
    h: 64,
    phraseKana: 'しばいぬの お気に入り スポットです。',
    phraseZh: '這是柴犬最喜歡的秘密基地。',
  },
  {
    id: 't_torii',
    category: 'town',
    kana: 'とりい',
    kanji: '赤い鳥居',
    meaning: '合格祈願朱紅鳥居',
    price: 450,
    w: 88,
    h: 88,
    phraseKana: 'N5 まんてん ごうかくを おいのり しましょう！',
    phraseZh: '一起祈求 N5 滿分合格吧！',
  },
];

export function getFurnitureById(itemId) {
  return FURNITURE_CATALOG.find((f) => f.id === itemId) || null;
}

/**
 * 渲染動森 3D 圓潤立體傢俱／街景小物 SVG
 */
export function renderFurnitureSVG(itemId) {
  switch (itemId) {
    case 'c_counter':
      return `
        <svg viewBox="0 0 90 76" class="furn-svg">
          <ellipse cx="45" cy="69" rx="38" ry="6" fill="rgba(66,46,28,0.2)"/>
          <rect x="10" y="26" width="70" height="40" rx="8" fill="#D9A773" stroke="#9C6B3F" stroke-width="2"/>
          <rect x="14" y="34" width="62" height="28" rx="5" fill="#F3D5B5"/>
          <rect x="7" y="21" width="76" height="10" rx="5" fill="#FFFDF7" stroke="#CBD5E1" stroke-width="1.8"/>
          <!-- 櫃檯小立牌與呼叫鈴 -->
          <rect x="20" y="10" width="22" height="13" rx="3" fill="#2DD4BF" stroke="#0F766E" stroke-width="1.5"/>
          <line x1="25" y1="16" x2="37" y2="16" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M58 21 C58 15 68 15 68 21 Z" fill="#FBBF24" stroke="#B45309" stroke-width="1.4"/>
          <circle cx="63" cy="14" r="1.8" fill="#B45309"/>
          <!-- 綠十字標誌 -->
          <path d="M42 42 H48 V54 H42 Z M39 45 H51 V51 H39 Z" fill="#10B981"/>
        </svg>
      `;
    case 'c_desk':
      return `
        <svg viewBox="0 0 90 74" class="furn-svg">
          <ellipse cx="45" cy="67" rx="36" ry="6" fill="rgba(66,46,28,0.2)"/>
          <rect x="16" y="38" width="9" height="27" rx="4" fill="#A47148"/>
          <rect x="65" y="38" width="9" height="27" rx="4" fill="#A47148"/>
          <rect x="10" y="28" width="70" height="13" rx="6" fill="#E6B88A" stroke="#9C6B3F" stroke-width="2"/>
          <!-- 電腦螢幕與病歷夾 -->
          <rect x="24" y="9" width="26" height="18" rx="4" fill="#E2E8F0" stroke="#475569" stroke-width="1.8"/>
          <rect x="27" y="12" width="20" height="12" rx="2" fill="#7DD3FC"/>
          <rect x="34" y="27" width="6" height="4" fill="#64748B"/>
          <rect x="57" y="19" width="14" height="10" rx="2" fill="#FEF3C7" stroke="#D97706" stroke-width="1.4"/>
        </svg>
      `;
    case 'c_plant':
      return `
        <svg viewBox="0 0 64 78" class="furn-svg">
          <ellipse cx="32" cy="71" rx="20" ry="5" fill="rgba(66,46,28,0.2)"/>
          <path d="M18 46 L46 46 L42 69 C41 71 23 71 22 69 Z" fill="#E09F7D" stroke="#A86443" stroke-width="1.8"/>
          <rect x="16" y="42" width="32" height="6" rx="3" fill="#F2B89A" stroke="#A86443" stroke-width="1.6"/>
          <path d="M32 43 Q22 28 13 24 C11 14 24 11 30 24 Z" fill="#22C55E" stroke="#15803D" stroke-width="1.5"/>
          <path d="M32 43 Q42 26 51 22 C53 12 39 10 34 24 Z" fill="#4ADE80" stroke="#15803D" stroke-width="1.5"/>
          <ellipse cx="32" cy="18" rx="10" ry="13" fill="#16A34A" stroke="#14532D" stroke-width="1.5"/>
        </svg>
      `;
    case 'c_sofa':
      return `
        <svg viewBox="0 0 94 70" class="furn-svg">
          <ellipse cx="47" cy="63" rx="39" ry="6" fill="rgba(66,46,28,0.2)"/>
          <rect x="18" y="54" width="7" height="9" rx="3" fill="#8C5A3C"/>
          <rect x="69" y="54" width="7" height="9" rx="3" fill="#8C5A3C"/>
          <rect x="14" y="16" width="66" height="32" rx="12" fill="#5EEAD4" stroke="#0D9488" stroke-width="2"/>
          <rect x="8" y="28" width="14" height="27" rx="7" fill="#2DD4BF" stroke="#0D9488" stroke-width="1.8"/>
          <rect x="72" y="28" width="14" height="27" rx="7" fill="#2DD4BF" stroke="#0D9488" stroke-width="1.8"/>
          <rect x="16" y="38" width="62" height="17" rx="7" fill="#99F6E4" stroke="#0D9488" stroke-width="1.8"/>
        </svg>
      `;
    case 'c_bp':
      return `
        <svg viewBox="0 0 72 72" class="furn-svg">
          <ellipse cx="36" cy="65" rx="25" ry="5" fill="rgba(66,46,28,0.2)"/>
          <rect x="14" y="36" width="44" height="27" rx="6" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.8"/>
          <rect x="11" y="32" width="50" height="7" rx="3.5" fill="#E2E8F0" stroke="#64748B" stroke-width="1.5"/>
          <rect x="20" y="13" width="32" height="20" rx="6" fill="#FFFFFF" stroke="#0EA5E9" stroke-width="2"/>
          <circle cx="30" cy="23" r="6" fill="#38BDF8"/>
          <rect x="40" y="18" width="8" height="10" rx="2" fill="#BAE6FD"/>
        </svg>
      `;
    case 'c_bed':
      return `
        <svg viewBox="0 0 100 68" class="furn-svg">
          <ellipse cx="50" cy="61" rx="44" ry="6" fill="rgba(66,46,28,0.2)"/>
          <rect x="14" y="42" width="7" height="18" rx="3" fill="#94A3B8"/>
          <rect x="79" y="42" width="7" height="18" rx="3" fill="#94A3B8"/>
          <rect x="9" y="26" width="82" height="20" rx="8" fill="#6EE7B7" stroke="#059669" stroke-width="2"/>
          <rect x="14" y="20" width="20" height="11" rx="5" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.6"/>
          <line x1="12" y1="36" x2="88" y2="36" stroke="#A7F3D0" stroke-width="3" stroke-linecap="round"/>
        </svg>
      `;
    case 'c_shelf':
      return `
        <svg viewBox="0 0 80 88" class="furn-svg">
          <ellipse cx="40" cy="82" rx="30" ry="5" fill="rgba(66,46,28,0.2)"/>
          <rect x="14" y="10" width="52" height="70" rx="7" fill="#D9A773" stroke="#8C5A3C" stroke-width="2"/>
          <rect x="19" y="16" width="42" height="17" rx="3" fill="#FFFBEB"/>
          <rect x="19" y="38" width="42" height="17" rx="3" fill="#FFFBEB"/>
          <!-- 小藥罐 -->
          <rect x="23" y="21" width="8" height="11" rx="2" fill="#38BDF8"/>
          <rect x="35" y="21" width="8" height="11" rx="2" fill="#FB7185"/>
          <rect x="47" y="21" width="8" height="11" rx="2" fill="#34D399"/>
          <rect x="25" y="43" width="11" height="11" rx="2" fill="#FBBF24"/>
          <rect x="41" y="43" width="13" height="11" rx="2" fill="#A78BFA"/>
          <rect x="21" y="60" width="17" height="14" rx="2.5" fill="#F3D5B5" stroke="#8C5A3C" stroke-width="1.4"/>
          <rect x="42" y="60" width="17" height="14" rx="2.5" fill="#F3D5B5" stroke="#8C5A3C" stroke-width="1.4"/>
        </svg>
      `;
    case 'c_scale':
      return `
        <svg viewBox="0 0 60 84" class="furn-svg">
          <ellipse cx="30" cy="77" rx="20" ry="5" fill="rgba(66,46,28,0.2)"/>
          <rect x="14" y="62" width="32" height="13" rx="5" fill="#E2E8F0" stroke="#64748B" stroke-width="1.8"/>
          <rect x="27" y="14" width="6" height="50" rx="3" fill="#CBD5E1" stroke="#64748B" stroke-width="1.5"/>
          <circle cx="30" cy="18" r="10" fill="#FFFFFF" stroke="#0EA5E9" stroke-width="2.2"/>
          <line x1="30" y1="18" x2="35" y2="14" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `;
    case 'c_water':
      return `
        <svg viewBox="0 0 60 84" class="furn-svg">
          <ellipse cx="30" cy="77" rx="20" ry="5" fill="rgba(66,46,28,0.2)"/>
          <rect x="16" y="34" width="28" height="42" rx="6" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.8"/>
          <rect x="20" y="43" width="20" height="13" rx="3" fill="#F1F5F9"/>
          <circle cx="26" cy="48" r="2.5" fill="#EF4444"/>
          <circle cx="34" cy="48" r="2.5" fill="#38BDF8"/>
          <rect x="18" y="10" width="24" height="25" rx="8" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.8" opacity="0.9"/>
          <line x1="23" y1="16" x2="23" y2="28" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
      `;
    case 'c_purifier':
      return `
        <svg viewBox="0 0 62 76" class="furn-svg">
          <ellipse cx="31" cy="69" rx="21" ry="5" fill="rgba(66,46,28,0.2)"/>
          <rect x="14" y="16" width="34" height="52" rx="11" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.8"/>
          <circle cx="31" cy="34" r="9" fill="#DCFCE7" stroke="#22C55E" stroke-width="2"/>
          <line x1="21" y1="52" x2="41" y2="52" stroke="#CBD5E1" stroke-width="2.5" stroke-linecap="round"/>
          <line x1="21" y1="58" x2="41" y2="58" stroke="#CBD5E1" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
      `;
    case 'c_screen':
      return `
        <svg viewBox="0 0 78 82" class="furn-svg">
          <ellipse cx="39" cy="75" rx="30" ry="5" fill="rgba(66,46,28,0.2)"/>
          <rect x="12" y="12" width="26" height="56" rx="4" fill="#A7F3D0" stroke="#0D9488" stroke-width="1.8"/>
          <rect x="40" y="15" width="26" height="56" rx="4" fill="#6EE7B7" stroke="#0D9488" stroke-width="1.8"/>
          <line x1="25" y1="68" x2="25" y2="75" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>
          <line x1="53" y1="71" x2="53" y2="76" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>
        </svg>
      `;
    case 'c_maneki':
      return `
        <svg viewBox="0 0 64 68" class="furn-svg">
          <ellipse cx="32" cy="61" rx="22" ry="5" fill="rgba(66,46,28,0.2)"/>
          <rect x="14" y="51" width="36" height="9" rx="4" fill="#EF4444" stroke="#991B1B" stroke-width="1.4"/>
          <ellipse cx="32" cy="38" rx="16" ry="15" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.6"/>
          <polygon points="18,22 20,10 28,19" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.4"/>
          <polygon points="46,22 44,10 36,19" fill="#F59E0B" stroke="#B45309" stroke-width="1.4"/>
          <ellipse cx="32" cy="25" rx="15" ry="13" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.6"/>
          <circle cx="27" cy="24" r="2" fill="#1E293B"/>
          <circle cx="37" cy="24" r="2" fill="#1E293B"/>
          <rect x="21" y="34" width="22" height="4" rx="2" fill="#EF4444"/>
          <circle cx="32" cy="37" r="3.2" fill="#FBBF24"/>
          <ellipse cx="32" cy="46" rx="6" ry="8" fill="#FCD34D" stroke="#B45309" stroke-width="1.3"/>
        </svg>
      `;

    // ======================== 🌸 小鎮街區 SVG ========================
    case 't_sakura':
      return `
        <svg viewBox="0 0 110 112" class="furn-svg">
          <ellipse cx="55" cy="102" rx="34" ry="8" fill="rgba(66,46,28,0.22)"/>
          <path d="M47 58 L44 100 L66 100 L63 58 Z" fill="#8C5A3C" stroke="#5C3A24" stroke-width="2"/>
          <circle cx="32" cy="46" r="22" fill="#F9A8D4"/>
          <circle cx="78" cy="46" r="22" fill="#F472B6"/>
          <circle cx="55" cy="30" r="26" fill="#FBCFE8"/>
          <circle cx="44" cy="52" r="20" fill="#F9A8D4"/>
          <circle cx="67" cy="53" r="19" fill="#FBCFE8"/>
          <circle cx="42" cy="26" r="6" fill="#FFFFFF" opacity="0.55"/>
          <circle cx="66" cy="36" r="4" fill="#FFFFFF" opacity="0.55"/>
        </svg>
      `;
    case 't_vending':
      return `
        <svg viewBox="0 0 68 88" class="furn-svg">
          <ellipse cx="34" cy="81" rx="24" ry="5.5" fill="rgba(66,46,28,0.22)"/>
          <rect x="12" y="10" width="44" height="70" rx="7" fill="#38BDF8" stroke="#0284C7" stroke-width="2"/>
          <rect x="17" y="16" width="34" height="29" rx="4" fill="#FFFDF7"/>
          <!-- 彩色飲料罐 -->
          <rect x="21" y="21" width="6" height="9" rx="1.5" fill="#22C55E"/>
          <rect x="31" y="21" width="6" height="9" rx="1.5" fill="#F97316"/>
          <rect x="41" y="21" width="6" height="9" rx="1.5" fill="#EF4444"/>
          <rect x="21" y="33" width="6" height="9" rx="1.5" fill="#3B82F6"/>
          <rect x="31" y="33" width="6" height="9" rx="1.5" fill="#FACC15"/>
          <rect x="41" y="33" width="6" height="9" rx="1.5" fill="#EC4899"/>
          <rect x="19" y="62" width="30" height="11" rx="3" fill="#0369A1"/>
          <rect x="40" y="50" width="9" height="6" rx="2" fill="#FDE047"/>
        </svg>
      `;
    case 't_bench':
      return `
        <svg viewBox="0 0 92 64" class="furn-svg">
          <ellipse cx="46" cy="57" rx="38" ry="5.5" fill="rgba(66,46,28,0.2)"/>
          <rect x="18" y="42" width="6" height="15" rx="2" fill="#475569"/>
          <rect x="68" y="42" width="6" height="15" rx="2" fill="#475569"/>
          <rect x="12" y="16" width="68" height="9" rx="4" fill="#D99B66" stroke="#8C5A3C" stroke-width="1.8"/>
          <rect x="12" y="27" width="68" height="8" rx="4" fill="#D99B66" stroke="#8C5A3C" stroke-width="1.8"/>
          <rect x="9" y="37" width="74" height="9" rx="4.5" fill="#E6B17E" stroke="#8C5A3C" stroke-width="1.8"/>
        </svg>
      `;
    case 't_pharmacy':
      return `
        <svg viewBox="0 0 64 84" class="furn-svg">
          <ellipse cx="32" cy="77" rx="20" ry="5" fill="rgba(66,46,28,0.2)"/>
          <rect x="20" y="66" width="24" height="10" rx="4" fill="#64748B"/>
          <rect x="29" y="44" width="6" height="24" fill="#94A3B8"/>
          <rect x="12" y="10" width="40" height="36" rx="8" fill="#FFFFFF" stroke="#10B981" stroke-width="3"/>
          <path d="M28 17 H36 V39 H28 Z M21 24 H43 V32 H21 Z" fill="#10B981"/>
        </svg>
      `;
    case 't_postbox':
      return `
        <svg viewBox="0 0 60 80" class="furn-svg">
          <ellipse cx="30" cy="73" rx="18" ry="5" fill="rgba(66,46,28,0.22)"/>
          <rect x="24" y="54" width="12" height="19" rx="3" fill="#991B1B"/>
          <rect x="14" y="16" width="32" height="40" rx="8" fill="#EF4444" stroke="#991B1B" stroke-width="2"/>
          <rect x="11" y="12" width="38" height="8" rx="4" fill="#DC2626" stroke="#991B1B" stroke-width="1.6"/>
          <rect x="20" y="25" width="20" height="5" rx="2" fill="#7F1D1D"/>
          <path d="M25 40 H35 M30 40 V48 M24 44 H36" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
        </svg>
      `;
    case 't_busstop':
      return `
        <svg viewBox="0 0 60 90" class="furn-svg">
          <ellipse cx="30" cy="83" rx="17" ry="4.5" fill="rgba(66,46,28,0.22)"/>
          <rect x="21" y="75" width="18" height="8" rx="3" fill="#64748B"/>
          <rect x="28" y="32" width="4" height="44" fill="#94A3B8"/>
          <circle cx="30" cy="20" r="15" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.5"/>
          <rect x="22" y="14" width="16" height="11" rx="3" fill="#FFFFFF"/>
          <circle cx="25" cy="27" r="2" fill="#FEF08A"/>
          <circle cx="35" cy="27" r="2" fill="#FEF08A"/>
          <rect x="21" y="42" width="18" height="20" rx="2" fill="#FFFDF7" stroke="#CBD5E1" stroke-width="1.4"/>
        </svg>
      `;
    case 't_bicycle':
      return `
        <svg viewBox="0 0 84 68" class="furn-svg">
          <ellipse cx="42" cy="60" rx="34" ry="5" fill="rgba(66,46,28,0.2)"/>
          <circle cx="22" cy="45" r="13" fill="none" stroke="#334155" stroke-width="3.5"/>
          <circle cx="62" cy="45" r="13" fill="none" stroke="#334155" stroke-width="3.5"/>
          <path d="M22 45 L38 45 L50 28 L30 28 Z M38 45 L32 23 M50 28 L62 45 L52 18 L46 18" fill="none" stroke="#2DD4BF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="53" y="21" width="13" height="11" rx="2.5" fill="#D99B66" stroke="#8C5A3C" stroke-width="1.5"/>
          <ellipse cx="31" cy="22" rx="6" ry="3" fill="#78350F"/>
        </svg>
      `;
    case 't_lantern':
      return `
        <svg viewBox="0 0 64 84" class="furn-svg">
          <ellipse cx="32" cy="77" rx="21" ry="5" fill="rgba(66,46,28,0.22)"/>
          <rect x="20" y="68" width="24" height="8" rx="3" fill="#94A3B8" stroke="#64748B" stroke-width="1.6"/>
          <rect x="26" y="44" width="12" height="25" rx="3" fill="#CBD5E1" stroke="#64748B" stroke-width="1.6"/>
          <rect x="20" y="26" width="24" height="18" rx="3" fill="#E2E8F0" stroke="#64748B" stroke-width="1.6"/>
          <rect x="25" y="30" width="14" height="10" rx="2" fill="#FEF08A"/>
          <path d="M12 27 L32 12 L52 27 Z" fill="#94A3B8" stroke="#475569" stroke-width="1.8" stroke-linejoin="round"/>
        </svg>
      `;
    case 't_taiyaki':
      return `
        <svg viewBox="0 0 96 88" class="furn-svg">
          <ellipse cx="48" cy="81" rx="38" ry="6" fill="rgba(66,46,28,0.22)"/>
          <rect x="14" y="44" width="68" height="34" rx="6" fill="#D99B66" stroke="#8C5A3C" stroke-width="2"/>
          <line x1="20" y1="20" x2="20" y2="45" stroke="#8C5A3C" stroke-width="3"/>
          <line x1="76" y1="20" x2="76" y2="45" stroke="#8C5A3C" stroke-width="3"/>
          <path d="M10 22 L86 22 L80 10 L16 10 Z" fill="#FB7185" stroke="#BE123C" stroke-width="1.8"/>
          <rect x="24" y="22" width="48" height="14" rx="2" fill="#FFF1F2"/>
          <!-- 可愛鯛魚燒圖案 -->
          <ellipse cx="46" cy="60" rx="12" ry="8" fill="#F59E0B" stroke="#B45309" stroke-width="1.5"/>
          <polygon points="56,60 64,54 64,66" fill="#F59E0B" stroke="#B45309" stroke-width="1.5"/>
          <circle cx="41" cy="58" r="1.5" fill="#451A03"/>
        </svg>
      `;
    case 't_ramen':
      return `
        <svg viewBox="0 0 106 94" class="furn-svg">
          <ellipse cx="53" cy="86" rx="44" ry="6.5" fill="rgba(66,46,28,0.24)"/>
          <rect x="14" y="48" width="78" height="34" rx="6" fill="#C68B59" stroke="#7C4D2B" stroke-width="2"/>
          <circle cx="26" cy="82" r="7" fill="#475569" stroke="#1E293B" stroke-width="2"/>
          <circle cx="80" cy="82" r="7" fill="#475569" stroke="#1E293B" stroke-width="2"/>
          <line x1="18" y1="20" x2="18" y2="48" stroke="#7C4D2B" stroke-width="3.5"/>
          <line x1="88" y1="20" x2="88" y2="48" stroke="#7C4D2B" stroke-width="3.5"/>
          <path d="M8 22 L98 22 L90 9 L16 9 Z" fill="#7C2D12" stroke="#451A03" stroke-width="2"/>
          <!-- 紅色暖簾與提燈 -->
          <rect x="22" y="22" width="18" height="14" rx="2" fill="#EF4444"/>
          <rect x="44" y="22" width="18" height="14" rx="2" fill="#EF4444"/>
          <rect x="66" y="22" width="18" height="14" rx="2" fill="#EF4444"/>
          <ellipse cx="15" cy="32" rx="6" ry="8" fill="#FEF08A" stroke="#DC2626" stroke-width="1.6"/>
          <!-- 拉麵碗 -->
          <path d="M43 44 C43 51 63 51 63 44 Z" fill="#FFFFFF" stroke="#DC2626" stroke-width="1.6"/>
        </svg>
      `;
    case 't_doghouse':
      return `
        <svg viewBox="0 0 78 76" class="furn-svg">
          <ellipse cx="39" cy="69" rx="30" ry="5.5" fill="rgba(66,46,28,0.22)"/>
          <rect x="18" y="32" width="42" height="35" rx="4" fill="#FDE68A" stroke="#B45309" stroke-width="1.8"/>
          <path d="M29 67 V46 C29 39 49 39 49 46 V67 Z" fill="#5C3A24"/>
          <path d="M10 35 L39 11 L68 35 Z" fill="#EF4444" stroke="#991B1B" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      `;
    case 't_torii':
    default:
      return `
        <svg viewBox="0 0 100 98" class="furn-svg">
          <ellipse cx="50" cy="90" rx="38" ry="6" fill="rgba(66,46,28,0.22)"/>
          <rect x="24" y="24" width="9" height="65" rx="2" fill="#EF4444" stroke="#991B1B" stroke-width="1.8"/>
          <rect x="67" y="24" width="9" height="65" rx="2" fill="#EF4444" stroke="#991B1B" stroke-width="1.8"/>
          <rect x="21" y="83" width="15" height="7" rx="2" fill="#334155"/>
          <rect x="64" y="83" width="15" height="7" rx="2" fill="#334155"/>
          <rect x="15" y="28" width="70" height="7" rx="2" fill="#EF4444" stroke="#991B1B" stroke-width="1.6"/>
          <path d="M8 15 Q50 22 92 15 L89 23 Q50 28 11 23 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="1.8"/>
          <rect x="45" y="20" width="10" height="10" rx="1.5" fill="#1E293B" stroke="#FBBF24" stroke-width="1.4"/>
        </svg>
      `;
  }
}

/**
 * 渲染動森 3D 微縮場景底圖（こもれび診所室內 / さくら町街區戶外）
 */
export function renderZoneBackdropSVG(zone = 'clinic') {
  if (zone === 'clinic') {
    return `
      <svg viewBox="0 0 480 280" preserveAspectRatio="none" class="town-backdrop-svg" aria-hidden="true">
        <defs>
          <linearGradient id="clinic_wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFDF8"/>
            <stop offset="68%" stop-color="#F6F2E7"/>
            <stop offset="68.5%" stop-color="#A7D7C5"/>
            <stop offset="100%" stop-color="#88C4AE"/>
          </linearGradient>
          <linearGradient id="clinic_floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#E7C294"/>
            <stop offset="100%" stop-color="#D4A672"/>
          </linearGradient>
          <linearGradient id="sun_ray" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stop-color="#FFFBEB" stop-opacity="0.48"/>
            <stop offset="100%" stop-color="#FFFBEB" stop-opacity="0"/>
          </linearGradient>
        </defs>

        <!-- 溫暖診所牆面與薄荷綠腰牆 -->
        <rect x="0" y="0" width="480" height="106" fill="url(#clinic_wall)"/>
        <rect x="0" y="71" width="480" height="4" fill="#D4A373"/>
        <rect x="0" y="102" width="480" height="6" fill="#A47148"/>

        <!-- 左側陽光木窗（外頭有櫻花與藍天） -->
        <g transform="translate(48, 14)">
          <rect x="0" y="0" width="84" height="54" rx="7" fill="#BAE6FD" stroke="#A47148" stroke-width="4"/>
          <circle cx="22" cy="18" r="14" fill="#F9A8D4" opacity="0.9"/>
          <circle cx="36" cy="14" r="11" fill="#FBCFE8" opacity="0.9"/>
          <circle cx="65" cy="20" r="8" fill="#FFFFFF" opacity="0.85"/>
          <line x1="42" y1="0" x2="42" y2="54" stroke="#A47148" stroke-width="3"/>
          <line x1="0" y1="27" x2="84" y2="27" stroke="#A47148" stroke-width="3"/>
        </g>

        <!-- 中間診所綠十字圓鐘與視力表 -->
        <circle cx="195" cy="34" r="15" fill="#FFFFFF" stroke="#8C5A3C" stroke-width="2.5"/>
        <path d="M195 25 V34 L201 37" fill="none" stroke="#334155" stroke-width="2" stroke-linecap="round"/>
        <rect x="236" y="16" width="28" height="40" rx="3" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.8"/>
        <circle cx="250" cy="26" r="4" fill="none" stroke="#334155" stroke-width="1.8"/>
        <circle cx="245" cy="37" r="2.5" fill="none" stroke="#334155" stroke-width="1.4"/>
        <circle cx="255" cy="37" r="2.5" fill="none" stroke="#334155" stroke-width="1.4"/>

        <!-- 右側陽光木窗 -->
        <g transform="translate(296, 14)">
          <rect x="0" y="0" width="74" height="54" rx="7" fill="#BAE6FD" stroke="#A47148" stroke-width="4"/>
          <circle cx="56" cy="16" r="14" fill="#F9A8D4" opacity="0.9"/>
          <line x1="37" y1="0" x2="37" y2="54" stroke="#A47148" stroke-width="3"/>
          <line x1="0" y1="27" x2="74" y2="27" stroke="#A47148" stroke-width="3"/>
        </g>

        <!-- 右側通往小鎮的木門 -->
        <g transform="translate(402, 20)">
          <rect x="0" y="0" width="52" height="86" rx="8" fill="#B87D4B" stroke="#7C4D2B" stroke-width="3"/>
          <rect x="8" y="10" width="36" height="30" rx="4" fill="#BAE6FD"/>
          <circle cx="42" cy="52" r="3.5" fill="#FBBF24"/>
        </g>

        <!-- 蜂蜜橡木地板 -->
        <rect x="0" y="108" width="480" height="172" fill="url(#clinic_floor)"/>
        <!-- 木地板柔和紋理線 -->
        <g stroke="#C69563" stroke-width="1.2" opacity="0.55">
          <line x1="0" y1="136" x2="480" y2="136"/>
          <line x1="0" y1="168" x2="480" y2="168"/>
          <line x1="0" y1="204" x2="480" y2="204"/>
          <line x1="0" y1="242" x2="480" y2="242"/>
          <line x1="95" y1="108" x2="65" y2="280"/>
          <line x1="210" y1="108" x2="195" y2="280"/>
          <line x1="325" y1="108" x2="340" y2="280"/>
          <line x1="420" y1="108" x2="450" y2="280"/>
        </g>

        <!-- 窗戶灑落的溫暖陽光光束 -->
        <polygon points="52,108 134,108 175,220 75,220" fill="url(#sun_ray)"/>
        <polygon points="300,108 370,108 408,215 320,215" fill="url(#sun_ray)"/>
      </svg>
    `;
  }

  // 🌸 さくら町街區（戶外小鎮）
  return `
    <svg viewBox="0 0 480 280" preserveAspectRatio="none" class="town-backdrop-svg" aria-hidden="true">
      <defs>
        <linearGradient id="town_sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#7DD3FC"/>
          <stop offset="100%" stop-color="#E0F2FE"/>
        </linearGradient>
        <linearGradient id="town_grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#9AE68A"/>
          <stop offset="100%" stop-color="#68B964"/>
        </linearGradient>
      </defs>

      <!-- 晴朗天空與軟綿綿黏土雲朵 -->
      <rect x="0" y="0" width="480" height="110" fill="url(#town_sky)"/>
      <g fill="#FFFFFF" opacity="0.92">
        <ellipse cx="95" cy="30" rx="26" ry="13"/>
        <ellipse cx="112" cy="26" rx="18" ry="14"/>
        <ellipse cx="78" cy="32" rx="16" ry="10"/>
        <ellipse cx="355" cy="26" rx="28" ry="13"/>
        <ellipse cx="375" cy="23" rx="18" ry="13"/>
      </g>

      <!-- 遠處圓潤小山丘與山手線風高架電車 -->
      <ellipse cx="150" cy="112" rx="170" ry="38" fill="#86D97A"/>
      <ellipse cx="380" cy="112" rx="150" ry="34" fill="#74C868"/>
      <rect x="215" y="76" width="265" height="8" fill="#94A3B8"/>
      <g transform="translate(265, 58)">
        <rect x="0" y="0" width="155" height="18" rx="5" fill="#F8FAFC" stroke="#64748B" stroke-width="1.4"/>
        <rect x="2" y="9" width="151" height="4" fill="#84CC16"/>
        <rect x="12" y="4" width="18" height="6" rx="1.5" fill="#BAE6FD"/>
        <rect x="38" y="4" width="18" height="6" rx="1.5" fill="#BAE6FD"/>
        <rect x="64" y="4" width="18" height="6" rx="1.5" fill="#BAE6FD"/>
        <rect x="90" y="4" width="18" height="6" rx="1.5" fill="#BAE6FD"/>
        <rect x="116" y="4" width="18" height="6" rx="1.5" fill="#BAE6FD"/>
      </g>

      <!-- 左後方可愛木造小診所外觀（門口可走進診所） -->
      <g transform="translate(22, 24)">
        <rect x="10" y="34" width="112" height="56" rx="5" fill="#FFF8EC" stroke="#8C5A3C" stroke-width="2.5"/>
        <path d="M0 38 L66 6 L132 38 Z" fill="#C98A5B" stroke="#7C4D2B" stroke-width="2.5" stroke-linejoin="round"/>
        <rect x="52" y="50" width="28" height="40" rx="4" fill="#B87D4B" stroke="#7C4D2B" stroke-width="2"/>
        <rect x="22" y="48" width="20" height="18" rx="3" fill="#BAE6FD" stroke="#8C5A3C" stroke-width="2"/>
        <rect x="90" y="48" width="20" height="18" rx="3" fill="#BAE6FD" stroke="#8C5A3C" stroke-width="2"/>
        <circle cx="66" cy="25" r="8" fill="#FFFFFF" stroke="#10B981" stroke-width="1.8"/>
        <path d="M64 21 H68 V29 H64 Z M62 23 H70 V27 H62 Z" fill="#10B981"/>
      </g>

      <!-- 木柵欄 -->
      <g fill="#C68B59" stroke="#8C5A3C" stroke-width="1.2">
        <rect x="165" y="96" width="305" height="4" rx="2"/>
        <rect x="180" y="88" width="7" height="22" rx="2"/>
        <rect x="225" y="88" width="7" height="22" rx="2"/>
        <rect x="270" y="88" width="7" height="22" rx="2"/>
        <rect x="315" y="88" width="7" height="22" rx="2"/>
        <rect x="360" y="88" width="7" height="22" rx="2"/>
        <rect x="405" y="88" width="7" height="22" rx="2"/>
        <rect x="450" y="88" width="7" height="22" rx="2"/>
      </g>

      <!-- 動森風圓潤草地與石板步道廣場 -->
      <rect x="0" y="108" width="480" height="172" fill="url(#town_grass)"/>
      <path d="M62 108 L114 108 L155 182 L440 182 L455 232 L115 232 L72 162 Z" fill="#E5DFD5" stroke="#CFC7B8" stroke-width="2"/>
      <!-- 可愛圓石板紋路 -->
      <g fill="#D6CFC2">
        <ellipse cx="98" cy="134" rx="14" ry="7"/>
        <ellipse cx="122" cy="162" rx="16" ry="7"/>
        <ellipse cx="168" cy="204" rx="18" ry="8"/>
        <ellipse cx="226" cy="208" rx="19" ry="8"/>
        <ellipse cx="288" cy="203" rx="18" ry="8"/>
        <ellipse cx="352" cy="208" rx="19" ry="8"/>
        <ellipse cx="408" cy="205" rx="17" ry="8"/>
      </g>
    </svg>
  `;
}
