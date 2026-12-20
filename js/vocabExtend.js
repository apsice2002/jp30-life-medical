/**
 * 單字延伸學習引擎（純前端零後端）
 * - 自動分析音拍（拍數、長音、促音、拗音發音提醒）
 * - 智慧判斷詞性並生成 3–4 句 N5 / 醫療實戰變化句（可一鍵朗讀）
 * - 跨天數串聯課程關聯單字與出現過的對話／句型
 * - 產生該單字專屬 AI 深度學習提問詞與免費字典直連
 */

const GREETING_KEYWORDS = [
  'はじめまして',
  'よろしく',
  'おはよう',
  'こんにちは',
  'こんばんは',
  'ありがとう',
  'すみません',
  'しつれいします',
  'おねがいします',
  'おだいじに',
  'ごめんなさい',
  'いただきます',
  'ごちそうさま',
  'おつかれさま',
  'いらっしゃいませ',
  'おやすみなさい',
  'さようなら',
  'またね',
  'どうぞ',
  'どうも',
  'いいえ',
  'はい',
  'わかりました',
  'だいじょうぶです',
  'きをつけて',
  'おまたせしました',
  'かしこまりました',
  'ちょっとまって',
  'どうされましたか',
  'おなまえを',
];

const NA_ADJECTIVES = new Set([
  'げんき',
  'きれい',
  'しずか',
  'にぎやか',
  'ゆうめい',
  'しんせつ',
  'べんり',
  'ふべん',
  'だいじょうぶ',
  'たいへん',
  'すき',
  'きらい',
  'じょうず',
  'へた',
  'ひま',
  'あんしん',
  'しんぱい',
  'ひつよう',
  'たいせつ',
  'かんたん',
  'むり',
  'だいじ',
  'じゅうぶん',
  'きけん',
  'あんぜん',
  'ていねい',
  'らく',
  'まじめ',
  'ひつよう',
]);

const I_ENDING_NOUNS = new Set([
  'せんせい',
  'がいらい',
  'かいけい',
  'とけい',
  'けいたい',
  'めまい',
  'たいおんけい',
  'けつあつけい',
  'しゅじゅつだい',
  'おみまい',
  'おねがい',
  'おてあらい',
  'ちゅうしゃだい',
  'やくざい',
  'くすりだい',
  'しんさつだい',
  'せかい',
  'しゃかい',
  'かいがい',
  'みらい',
  'きのう',
  'おととい',
  'あさって',
  'まいにち',
  'けさ',
  'きょうだい',
  'しまいたい',
  'やさい',
  'くだもの',
  'おちゃ',
  'コーヒー',
  'がいしゅつ',
  'にゅういん',
  'たいいん',
  'けんこう',
  'けが',
  'くしゃみ',
  'はきけ',
  'あれるぎー',
  'たい',
  'はい',
  'いいえ',
]);

const QUESTION_WORDS = new Set([
  'なに',
  'なん',
  'だれ',
  'どなた',
  'どこ',
  'どちら',
  'いつ',
  'どう',
  'いかが',
  'どれ',
  'どの',
  'いくら',
  'いくつ',
  'どうして',
  'なぜ',
  'どのくらい',
  'なんじ',
  'なんようび',
  'なんかい',
  'なんにち',
]);

const SMALL_KANA = new Set(['ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ャ', 'ュ', 'ョ', 'ァ', 'ィ', 'ゥ', 'ェ', 'ォ']);

/**
 * 將日文假名拆解為音拍（Mora），並產出實用的發音節奏提醒
 */
export function analyzeMorae(rawKana = '') {
  const clean = String(rawKana || '')
    .replace(/[\s　・、。！？?()（）「」]/g, '')
    .trim();

  const morae = [];
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (SMALL_KANA.has(ch) && morae.length > 0) {
      morae[morae.length - 1] += ch;
    } else {
      morae.push(ch);
    }
  }

  const tips = [];
  if (clean.includes('っ') || clean.includes('ッ')) {
    tips.push('含促音「っ」：遇到小 っ 時停頓一拍再發下一個音。');
  }
  if (clean.includes('ー') || /(おう|ょう|えい|うう|ああ|いい)/.test(clean)) {
    tips.push('含長音節奏：母音拉滿兩拍長度，避免唸太短造成詞意混淆。');
  }
  if (clean.includes('ん') || clean.includes('ン')) {
    tips.push('含撥音「ん」：獨佔完整一拍，不要急著吞掉尾音。');
  }
  if (/[ゃゅょャュョ]/.test(clean)) {
    tips.push('含拗音（如 きゃ・びょ・しょ）：兩字合唸成一拍，輕快滑過去。');
  }
  if (tips.length === 0) {
    tips.push('每個假名平均分配一拍長度，語氣保持平穩清楚即可。');
  }

  return {
    morae,
    count: morae.length,
    tips,
  };
}

const classifyCache = new Map();

/**
 * 智慧判斷單字詞性與語意分類（附快取避免重複執行正則比對）
 */
export function classifyVocab(v) {
  const cacheKey = `${v?.id || ''}|${v?.kana || ''}|${v?.track || ''}`;
  const cached = classifyCache.get(cacheKey);
  if (cached) return cached;

  const kana = String(v?.kana || '').trim();
  const kanji = String(v?.kanji || '').trim();
  const meaning = String(v?.meaning || '').trim();
  const isMed = v?.track === 'medical';

  let result;
  if (GREETING_KEYWORDS.some((kw) => kana.includes(kw)) || /[。？！?]$/.test(kana) || kana.includes('、')) {
    result = { type: 'greeting', label: '挨拶／實戰慣用句', shortLabel: '慣用句', badgeColor: '#7C3AED' };
  } else if (QUESTION_WORDS.has(kana) || /^(なに|なん|どこ|いつ|だれ|いくら|いくつ|どう)/.test(kana)) {
    result = { type: 'question', label: '疑問詞', shortLabel: '疑問詞', badgeColor: '#D97706' };
  } else if (kana.endsWith('ます') && kana.length >= 3) {
    result = { type: 'verb_masu', label: 'ます形動詞', shortLabel: 'ます動詞', badgeColor: '#0284C7' };
  } else if (NA_ADJECTIVES.has(kana) || (kana.endsWith('な') && meaning.includes('的'))) {
    result = { type: 'adj_na', label: 'な形容詞', shortLabel: 'な形容詞', badgeColor: '#EA580C' };
  } else {
    const looksLikeIAdj =
      kana.endsWith('い') &&
      kana.length >= 2 &&
      !I_ENDING_NOUNS.has(kana) &&
      !kana.endsWith('さい') &&
      !kana.endsWith('かい') &&
      !kana.endsWith('だい') &&
      !kana.endsWith('けい') &&
      (kanji.endsWith('い') ||
        /[痛熱冷大小高低好壞新舊多少長短快慢近遠重輕難易甜辣苦鹹貴便宜累睏癢酸暖涼暗亮吵靜早晚舒服難受]/.test(
          meaning
        ));

    if (looksLikeIAdj) {
      result = { type: 'adj_i', label: 'い形容詞', shortLabel: 'い形容詞', badgeColor: '#DB2777' };
    } else if (
      /[院室局所場店駅口館園校社屋]|ホテル|トイレ|クリニック|スーパー|コンビニ|レストラン|うけつけ|くうこう/.test(
        `${kanji}${kana}`
      ) ||
      /(醫院|診所|藥局|車站|機場|飯店|廁所|櫃檯|診間|候診|超商|超市|餐廳|銀行|郵局|學校|公司|入口|出口|房間)/.test(
        meaning
      )
    ) {
      result = {
        type: 'place',
        label: isMed ? '醫療場所名詞' : '生活場所名詞',
        shortLabel: '場所名詞',
        badgeColor: '#0F766E',
      };
    } else if (
      /(今天|明天|昨天|現在|每天|早上|中午|晚上|週末|星期|點鐘|分鐘|小時|昨天|前天|後天|上週|下週|今年|明年|去年|飯前|飯後|睡前)/.test(
        meaning
      )
    ) {
      result = { type: 'time', label: '時間／頻率詞', shortLabel: '時間名詞', badgeColor: '#2563EB' };
    } else if (
      /(水|茶|咖啡|飯|麵包|肉|魚|菜|水果|蘋果|便當|拉麵|壽司|湯|牛奶|酒|票|錢|日圓|衣服|鞋|傘|手機|護照|行李|鑰匙|書|筆|菜單|結帳)/.test(
        meaning
      )
    ) {
      result = { type: 'shop_food', label: '飲食／購物名詞', shortLabel: '飲食名詞', badgeColor: '#16A34A' };
    } else if (isMed) {
      result = { type: 'medical_noun', label: '醫療問診名詞', shortLabel: '醫療名詞', badgeColor: '#0F766E' };
    } else {
      result = { type: 'noun', label: '生活核心名詞', shortLabel: '名詞', badgeColor: '#0369A1' };
    }
  }

  classifyCache.set(cacheKey, result);
  return result;
}

/**
 * 依詞性與情境產生 3–4 句實用 N5 延伸變化句（皆附假名、漢字與中文）
 */
export function buildPracticalVariations(v, pos) {
  const kana = String(v?.kana || '').trim();
  const kanji = String(v?.kanji || kana).trim() || kana;
  const meaning = String(v?.meaning || '').trim();
  const shortMeaning = meaning.split(/[／/（(]/)[0].trim() || meaning;

  if (pos.type === 'verb_masu') {
    const stemKana = kana.slice(0, -2);
    const stemKanji = kanji.endsWith('ます') ? kanji.slice(0, -2) : stemKana;
    return [
      {
        label: '否定（不做）',
        kana: `${stemKana}ません。`,
        ja: `${stemKanji}ません。`,
        zh: `不${shortMeaning}。`,
      },
      {
        label: '過去（做了）',
        kana: `${stemKana}ました。`,
        ja: `${stemKanji}ました。`,
        zh: `已經${shortMeaning}了。`,
      },
      {
        label: '願望（想要）',
        kana: `${stemKana}たいです。`,
        ja: `${stemKanji}たいです。`,
        zh: `想要${shortMeaning}。`,
      },
      {
        label: '禮貌提議',
        kana: `${stemKana}ましょうか？`,
        ja: `${stemKanji}ましょうか？`,
        zh: `要一起${shortMeaning}嗎？／我來幫忙${shortMeaning}吧？`,
      },
    ];
  }

  if (pos.type === 'adj_i') {
    const isIi = kana === 'いい' || kanji === 'いい';
    const stemKana = isIi ? 'よ' : kana.slice(0, -1);
    const stemKanji = isIi ? 'よ' : kanji.endsWith('い') ? kanji.slice(0, -1) : stemKana;
    return [
      {
        label: '禮貌肯定',
        kana: `${kana}です。`,
        ja: `${kanji}です。`,
        zh: `很${shortMeaning}。`,
      },
      {
        label: '否定說法',
        kana: `${stemKana}くないです。`,
        ja: `${stemKanji}くないです。`,
        zh: `不${shortMeaning}。`,
      },
      {
        label: '過去狀態',
        kana: `${stemKana}かったです。`,
        ja: `${stemKanji}かったです。`,
        zh: `剛才／之前很${shortMeaning}。`,
      },
      {
        label: '程度副詞',
        kana: `すこし ${kana}です。`,
        ja: `少し${kanji}です。`,
        zh: `有一點${shortMeaning}。`,
      },
    ];
  }

  if (pos.type === 'adj_na') {
    const baseKana = kana.endsWith('な') ? kana.slice(0, -1) : kana;
    const baseKanji = kanji.endsWith('な') ? kanji.slice(0, -1) : kanji;
    return [
      {
        label: '禮貌肯定',
        kana: `${baseKana}です。`,
        ja: `${baseKanji}です。`,
        zh: `是${shortMeaning}的。`,
      },
      {
        label: '否定說法',
        kana: `${baseKana}じゃありません。`,
        ja: `${baseKanji}じゃありません。`,
        zh: `不是${shortMeaning}的。`,
      },
      {
        label: '過去肯定',
        kana: `${baseKana}でした。`,
        ja: `${baseKanji}でした。`,
        zh: `之前是${shortMeaning}的。`,
      },
      {
        label: '修飾名詞',
        kana: `${baseKana}な ひと／ところ`,
        ja: `${baseKanji}な人／ところ`,
        zh: `${shortMeaning}的人／地方`,
      },
    ];
  }

  if (pos.type === 'place') {
    return [
      {
        label: '問路必用',
        kana: `すみません、${kana}は どこですか？`,
        ja: `すみません、${kanji}はどこですか？`,
        zh: `不好意思，請問${shortMeaning}在哪裡？`,
      },
      {
        label: '前往地點',
        kana: `これから ${kana}へ いきます。`,
        ja: `これから${kanji}へ行きます。`,
        zh: `我現在要去${shortMeaning}。`,
      },
      {
        label: '確認位置',
        kana: `${kana}は ちかいですか？`,
        ja: `${kanji}は近いですか？`,
        zh: `${shortMeaning}離這裡近嗎？`,
      },
    ];
  }

  if (pos.type === 'medical_noun') {
    const isSymptom = /(痛|燒|咳|痰|暈|吐|噁|癢|腫|血|過敏|冷|倦|累|症狀|發炎|感冒|鼻水|拉肚子|便秘|失眠|氣喘|壓力)/.test(
      meaning
    );
    if (isSymptom) {
      return [
        {
          label: '向醫師描述',
          kana: `きのうから ${kana}が あります。`,
          ja: `昨日から${kanji}があります。`,
          zh: `從昨天開始有${shortMeaning}。`,
        },
        {
          label: '程度較輕',
          kana: `すこし ${kana}が あります。`,
          ja: `少し${kanji}があります。`,
          zh: `有一點${shortMeaning}。`,
        },
        {
          label: '確認沒有',
          kana: `${kana}は ありません。`,
          ja: `${kanji}はありません。`,
          zh: `沒有${shortMeaning}。`,
        },
      ];
    }
    return [
      {
        label: '診所請求',
        kana: `${kana}を おねがいします。`,
        ja: `${kanji}をお願いします。`,
        zh: `麻煩給我／協助辦理${shortMeaning}。`,
      },
      {
        label: '禮貌詢問',
        kana: `${kana}は ありますか？`,
        ja: `${kanji}はありますか？`,
        zh: `請問有${shortMeaning}嗎？`,
      },
      {
        label: '出示確認',
        kana: `これが ${kana}です。`,
        ja: `これが${kanji}です。`,
        zh: `這個是${shortMeaning}。`,
      },
    ];
  }

  if (pos.type === 'shop_food') {
    return [
      {
        label: '點餐／購買',
        kana: `${kana}を ください。`,
        ja: `${kanji}をください。`,
        zh: `請給我${shortMeaning}。`,
      },
      {
        label: '詢問價格',
        kana: `${kana}は いくらですか？`,
        ja: `${kanji}はいくらですか？`,
        zh: `請問${shortMeaning}多少錢？`,
      },
      {
        label: '確認有無',
        kana: `${kana}は ありますか？`,
        ja: `${kanji}はありますか？`,
        zh: `請問有${shortMeaning}嗎？`,
      },
    ];
  }

  if (pos.type === 'time') {
    return [
      {
        label: '安排看診',
        kana: `${kana}、びょういんへ いきます。`,
        ja: `${kanji}、病院へ行きます。`,
        zh: `${shortMeaning}要去醫院。`,
      },
      {
        label: '服藥提醒',
        kana: `${kana}、くすりを のみます。`,
        ja: `${kanji}、薬を飲みます。`,
        zh: `${shortMeaning}要吃藥。`,
      },
      {
        label: '確認行程',
        kana: `${kana}は だいじょうぶですか？`,
        ja: `${kanji}は大丈夫ですか？`,
        zh: `${shortMeaning}方便／可以嗎？`,
      },
    ];
  }

  if (pos.type === 'question') {
    return [
      {
        label: '客氣提問',
        kana: `すみません、${kana}ですか？`,
        ja: `すみません、${kanji}ですか？`,
        zh: `不好意思，請問是${shortMeaning}呢？`,
      },
      {
        label: '再次確認',
        kana: `もういちど おねがいします。${kana}ですか？`,
        ja: `もう一度お願いします。${kanji}ですか？`,
        zh: `不好意思請再說一次，是${shortMeaning}？`,
      },
    ];
  }

  if (pos.type === 'greeting') {
    return [
      {
        label: '自然開口練',
        kana: kana,
        ja: kanji,
        zh: `${meaning}（建議跟著語音大聲複誦 3 次！）`,
      },
      {
        label: '搭配稱呼更禮貌',
        kana: `せんせい、${kana}`,
        ja: `先生、${kanji}`,
        zh: `醫師，${shortMeaning}`,
      },
    ];
  }

  // 一般生活名詞
  return [
    {
      label: '基本確認',
      kana: `これは ${kana}です。`,
      ja: `これは${kanji}です。`,
      zh: `這個是${shortMeaning}。`,
    },
    {
      label: '禮貌詢問',
      kana: `${kana}は ありますか？`,
      ja: `${kanji}はありますか？`,
      zh: `請問有${shortMeaning}嗎？`,
    },
    {
      label: '萬用請求',
      kana: `${kana}を おねがいします。`,
      ja: `${kanji}をお願いします。`,
      zh: `麻煩您${shortMeaning}。`,
    },
  ];
}

/**
 * 跨天數搜尋課程內的關聯單字（最多 4 詞）與出現過此詞的對話／句型（最多 2 句）
 */
export function findRelatedCourseContent(targetVocab, daysMap) {
  if (!targetVocab || !daysMap || typeof daysMap.values !== 'function') {
    return { relatedVocab: [], mentions: [] };
  }

  const targetKana = String(targetVocab.kana || '').trim();
  const targetKanji = String(targetVocab.kanji || '').trim();
  const targetMeaning = String(targetVocab.meaning || '').trim();
  const targetKanjiChars = [...targetKanji].filter((ch) => /[\u4E00-\u9FFF]/.test(ch));
  const targetZhChars = [...targetMeaning].filter((ch) => /[\u4E00-\u9FFF]/.test(ch));

  const scoredVocab = [];
  const mentions = [];

  for (const dayData of daysMap.values()) {
    if (!dayData) continue;

    // 1. 關聯單字評分
    for (const item of dayData.vocab || []) {
      if (!item || item.id === targetVocab.id) continue;
      let score = 0;
      if (item.track === targetVocab.track) score += 2;
      if (dayData.day === targetVocab.day) score += 3;

      // 共享日文漢字（例如：病院・病室、体温・体温計）
      for (const ch of targetKanjiChars) {
        if ((item.kanji || '').includes(ch)) score += 6;
      }
      // 共享中文關鍵字
      let zhOverlap = 0;
      for (const ch of targetZhChars) {
        if ((item.meaning || '').includes(ch)) zhOverlap++;
      }
      if (zhOverlap >= 1) score += Math.min(4, zhOverlap * 2);

      // 例句互相出現
      if (targetKana.length >= 2 && (item.exampleKana || '').includes(targetKana)) {
        score += 5;
      }

      if (score >= 4) {
        scoredVocab.push({ item: { ...item, day: dayData.day }, score });
      }
    }

    // 2. 課程對話與句型例句交叉引用
    if (mentions.length < 2 && targetKana.length >= 2) {
      for (const dlg of dayData.dialogues || []) {
        for (const line of dlg.lines || []) {
          const hit =
            (line.kana || '').includes(targetKana) ||
            (targetKanji.length >= 2 && (line.ja || '').includes(targetKanji));
          if (hit) {
            mentions.push({
              source: `Day ${dayData.day} 對話｜${dlg.title}`,
              kana: line.kana,
              ja: line.ja || line.kana,
              zh: line.zh,
            });
            break;
          }
        }
        if (mentions.length >= 2) break;
      }
    }

    if (mentions.length < 2 && targetKana.length >= 2) {
      for (const pat of dayData.patterns || []) {
        for (const ex of pat.examples || []) {
          const hit =
            (ex.kana || '').includes(targetKana) ||
            (targetKanji.length >= 2 && (ex.ja || '').includes(targetKanji));
          if (hit) {
            mentions.push({
              source: `Day ${dayData.day} 句型｜${pat.pattern}`,
              kana: ex.kana,
              ja: ex.ja || ex.kana,
              zh: ex.zh,
            });
            break;
          }
        }
        if (mentions.length >= 2) break;
      }
    }
  }

  scoredVocab.sort((a, b) => b.score - a.score);
  const relatedVocab = scoredVocab.slice(0, 4).map((x) => x.item);

  return { relatedVocab, mentions };
}

/**
 * 產生此單字專屬的 AI 深度學習提問詞（一鍵複製貼給 ChatGPT / Gemini）
 */
export function buildVocabAiPrompt(v, pos) {
  const trackLabel = v.track === 'medical' ? '日本診所看診／醫療問診' : '日本旅遊與日常生活';
  const kanjiPart = v.kanji && v.kanji !== v.kana ? `（漢字：${v.kanji}）` : '';
  return [
    `請當我的日語 N5 一對一家教，幫我針對單字「${v.kana}」${kanjiPart}（中文：${v.meaning}｜詞性：${pos.label}）做延伸學習：`,
    `1. 用簡單好記的口訣或拆解方式幫我記住這個詞，並提醒台灣人最常搞混的近義詞或發音陷阱。`,
    `2. 給我 3 組「${trackLabel}」最常用的極簡短對話（每句請附：純平假名、日文漢字、繁體中文翻譯）。`,
    `3. 列出這個詞最常搭配的 2 個助詞（例如：が／を／に／で）與正確用法範例。`,
  ].join('\n');
}

/**
 * 取得免費外部日語辭典直連 URL
 */
export function getDictionaryLinks(v) {
  const query = encodeURIComponent(v?.kanji || v?.kana || '');
  const kanaQuery = encodeURIComponent(v?.kana || '');
  return [
    { label: '📖 Jisho 字典', url: `https://jisho.org/search/${query}` },
    { label: '🔎 Weblio 日文辭典', url: `https://www.weblio.jp/content/${query}` },
    { label: '🗣️ Forvo 真人發音', url: `https://forvo.com/word/${kanaQuery}/#ja` },
  ];
}
