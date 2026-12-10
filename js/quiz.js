/**
 * 戰鬥題組與 N5 滿分特訓出題引擎
 * 支援：
 *  1. 🎧 聽音斬擊（純聽力 4 選 1）
 *  2. 🈯 B1 漢字讀音特訓（JLPT N5 長短音／清濁音／促音高擬真干擾項）
 *  3. 🧩 B2 助詞／文法填空（含完整白話詳解）
 *  4. ⚔️ 綜合三刀流牌組（聽音＋漢字＋文法混合出擊）
 */

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function hasKanjiChar(str) {
  return typeof str === 'string' && /[\u4e00-\u9faf\u3400-\u4dbf]/.test(str);
}

/**
 * 為 N5 漢字讀音題自動產生高擬真平假名陷阱（長短音、清濁音、促音、拗音）
 */
function buildPhoneticTraps(correctKana) {
  const clean = String(correctKana || '').trim();
  const traps = new Set();

  const rules = [
    // 長短音陷阱
    [/ょう/g, 'ょ'],
    [/ょ(?!う)/g, 'ょう'],
    [/ゅう/g, 'ゅ'],
    [/ゅ(?!う)/g, 'ゅう'],
    [/おう/g, 'お'],
    [/こう/g, 'こ'],
    [/そう/g, 'そ'],
    [/とう/g, 'と'],
    [/ほう/g, 'ほ'],
    [/えい/g, 'え'],
    [/せい/g, 'せ'],
    [/けい/g, 'け'],
    // 拗音大小字陷阱
    [/びょう/g, 'びよう'],
    [/しゃ/g, 'しや'],
    [/しゅ/g, 'しゆ'],
    [/しょ/g, 'しよ'],
    [/ちゃ/g, 'ちや'],
    [/ちゅう/g, 'ちゆう'],
    // 促音陷阱
    [/っ/g, ''],
    [/([きくけこたつてとぱぴぷぺぽ])/g, 'っ$1'],
    // 清濁音陷阱
    [/か/g, 'が'],
    [/が/g, 'か'],
    [/さ/g, 'ざ'],
    [/ざ/g, 'さ'],
    [/し/g, 'じ'],
    [/じ/g, 'し'],
    [/た/g, 'だ'],
    [/だ/g, 'た'],
    [/て/g, 'で'],
    [/で/g, 'て'],
    [/は/g, 'ば'],
    [/ば/g, 'ぱ'],
    [/び/g, 'ひ'],
    [/ぷ/g, 'ふ'],
  ];

  for (const [pattern, replacement] of rules) {
    if (pattern.test(clean)) {
      // 只替換第一個命中處，讓干擾項自然不誇張
      const single = clean.replace(new RegExp(pattern.source), replacement);
      if (single && single !== clean && single.length >= 2 && !single.startsWith('っ')) {
        traps.add(single);
      }
    }
    if (traps.size >= 6) break;
  }

  return [...traps];
}

/**
 * 產生純聽力 4 選 1 題組（向下相容既有結構並附帶戰鬥屬性）
 */
export function buildAudioQuizQuestions(targetVocab, distractorPool, count = 8) {
  const pool = shuffle(targetVocab || []);
  const selected = pool.slice(0, Math.min(count, pool.length));
  const fallbackPool = distractorPool && distractorPool.length >= 4 ? distractorPool : targetVocab || [];

  return selected.map((item) => {
    const others = shuffle(
      fallbackPool.filter((other) => other.id !== item.id && other.meaning !== item.meaning)
    ).slice(0, 3);

    const options = shuffle([
      { id: item.id, meaning: item.meaning, label: item.meaning, isCorrect: true },
      ...others.map((o) => ({ id: o.id, meaning: o.meaning, label: o.meaning, isCorrect: false })),
    ]);

    return {
      type: 'audio',
      attackLabel: '🎧 聽音斬擊',
      vocab: item,
      options,
    };
  });
}

/**
 * 產生 B1「N5 漢字讀音特訓」4 選 1 題組（看漢字選平假名）
 */
export function buildKanjiReadingQuestions(targetVocab, distractorPool, count = 8) {
  const kanjiTargets = (targetVocab || []).filter((v) => hasKanjiChar(v.kanji) && v.kanji !== v.kana);
  const allKanjiPool = (distractorPool || targetVocab || []).filter(
    (v) => hasKanjiChar(v.kanji) && v.kanji !== v.kana
  );

  const sourceList = kanjiTargets.length > 0 ? kanjiTargets : allKanjiPool;
  if (sourceList.length === 0) return [];

  const selected = shuffle(sourceList).slice(0, Math.min(count, sourceList.length));

  return selected.map((item) => {
    const phoneticTraps = shuffle(buildPhoneticTraps(item.kana));
    const distractorKanas = [];

    for (const trap of phoneticTraps) {
      if (distractorKanas.length < 3 && trap !== item.kana && !distractorKanas.includes(trap)) {
        distractorKanas.push(trap);
      }
    }

    if (distractorKanas.length < 3) {
      const backup = shuffle(
        (distractorPool || targetVocab || []).filter(
          (o) => o.id !== item.id && o.kana !== item.kana && !distractorKanas.includes(o.kana)
        )
      );
      for (const b of backup) {
        if (distractorKanas.length >= 3) break;
        distractorKanas.push(b.kana);
      }
    }

    const options = shuffle([
      { id: item.id, meaning: item.kana, label: item.kana, isCorrect: true },
      ...distractorKanas.slice(0, 3).map((k, idx) => ({
        id: `${item.id}_trap_${idx}`,
        meaning: k,
        label: k,
        isCorrect: false,
      })),
    ]);

    return {
      type: 'kanji',
      attackLabel: '🈯 漢字讀音斬',
      vocab: item,
      options,
    };
  });
}

/**
 * 產生 B2「N5 助詞／文法魔法」4 選 1 題組
 */
export function buildGrammarQuizQuestions(grammarList, count = 6) {
  if (!Array.isArray(grammarList) || grammarList.length === 0) return [];
  const selected = shuffle(grammarList).slice(0, Math.min(count, grammarList.length));

  return selected.map((g) => {
    const rawOpts = Array.isArray(g.options) ? g.options : [];
    const indexed = rawOpts.map((label, idx) => ({
      id: `${g.id}_opt_${idx}`,
      meaning: label,
      label,
      isCorrect: idx === g.answerIndex,
    }));
    const options = shuffle(indexed);

    return {
      type: 'grammar',
      attackLabel: '🧩 文法魔法',
      grammar: g,
      options,
    };
  });
}

/**
 * 組裝回合制打怪牌組
 * @param {Object} params
 * @param {'mixed'|'audio'|'kanji'|'grammar'} params.style
 */
export function buildBattleDeck({
  style = 'mixed',
  targetVocab = [],
  distractorPool = [],
  grammarPool = [],
  count = 8,
} = {}) {
  if (style === 'audio') {
    return buildAudioQuizQuestions(targetVocab, distractorPool, count);
  }
  if (style === 'kanji') {
    const kq = buildKanjiReadingQuestions(targetVocab, distractorPool, count);
    return kq.length > 0 ? kq : buildAudioQuizQuestions(targetVocab, distractorPool, count);
  }
  if (style === 'grammar') {
    const gq = buildGrammarQuizQuestions(grammarPool, count);
    return gq.length > 0 ? gq : buildAudioQuizQuestions(targetVocab, distractorPool, count);
  }

  // mixed: 綜合三刀流（聽力 4 題 ＋ 漢字讀音 2 題 ＋ 助詞文法 2 題）
  const grammarPart = buildGrammarQuizQuestions(grammarPool, Math.min(2, Math.floor(count / 3)));
  const kanjiPart = buildKanjiReadingQuestions(targetVocab, distractorPool, Math.min(2, Math.floor(count / 3)));
  const usedVocabIds = new Set(kanjiPart.map((q) => q.vocab.id));
  const remainingVocab = targetVocab.filter((v) => !usedVocabIds.has(v.id));
  const audioPool = remainingVocab.length >= 4 ? remainingVocab : targetVocab;
  const audioCount = Math.max(1, count - grammarPart.length - kanjiPart.length);
  const audioPart = buildAudioQuizQuestions(audioPool, distractorPool, audioCount);

  return shuffle([...audioPart, ...kanjiPart, ...grammarPart]);
}
