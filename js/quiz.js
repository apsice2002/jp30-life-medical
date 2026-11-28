/**
 * 聽音快篩挑戰 & 弱點池 3 連勝清剿測驗資料產生器
 */

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 產生純聽力 4 選 1 題組
 * @param {Array} targetVocab - 出題池
 * @param {Array} distractorPool - 干擾項池（可含跨天詞彙）
 * @param {number} count - 題數（預設 8–10 題）
 */
export function buildAudioQuizQuestions(targetVocab, distractorPool, count = 8) {
  const pool = shuffle(targetVocab);
  const selected = pool.slice(0, Math.min(count, pool.length));
  const fallbackPool = distractorPool && distractorPool.length >= 4 ? distractorPool : targetVocab;

  return selected.map((item) => {
    const others = shuffle(
      fallbackPool.filter((other) => other.id !== item.id && other.meaning !== item.meaning)
    ).slice(0, 3);

    const options = shuffle([
      { id: item.id, meaning: item.meaning, isCorrect: true },
      ...others.map((o) => ({ id: o.id, meaning: o.meaning, isCorrect: false })),
    ]);

    return {
      vocab: item,
      options,
    };
  });
}
