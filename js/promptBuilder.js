/**
 * AI 語音對話 Prompt 動態組裝與剪貼簿寫入模組
 * 嚴格對齊 SPEC.md 第 4 節標準模板
 */

function formatVocabEntry(v) {
  const kanjiPart = v.kanji && v.kanji !== v.kana ? `（${v.kanji}）` : '';
  return `${v.kana}${kanjiPart}＝${v.meaning}`;
}

export function buildListeningQuizPrompt(dayData) {
  const lq = dayData.aiScenarios.listeningQuiz;
  const medicalWords = dayData.vocab
    .filter((v) => v.track === 'medical')
    .slice(0, 6)
    .map((v) => v.kana)
    .join('、');
  const lifeWords = dayData.vocab
    .filter((v) => v.track === 'life')
    .slice(0, 6)
    .map((v) => v.kana)
    .join('、');
  const focusPoints = lq.focusPoints.join('、');

  return `請幫我進行「日語醫療／生活對話旁聽測驗」。接下來請使用自然、偏慢一點（約母語者 0.85 倍速）的日語語音跟我互動，規則如下：

1. 情境設定：${lq.setting}（角色：${lq.roles}）。
2. 必含目標詞彙（請自然融入至少 5 個）：${medicalWords}、${lifeWords}。
3. 執行流程：
   - 第一步：直接用日語演出一段 4 到 6 句的真實對話（不要先唸出中文翻譯，也不要唸出角色代號，直接用不同語氣區分角色即可）。
   - 第二步：對話唸完後停下來，改用「繁體中文」問我 2 到 3 個理解問題（聚焦在：${focusPoints}）。
   - 第三步：等我用中文回答完後，告訴我答對了多少，並把剛才我漏聽的關鍵日文句子用慢速重唸一次。
4. 若我中途說「聽不懂」或「再一次」，請放慢速度重唸剛才那段對話。

準備好了就請直接開始演出第一段對話！`;
}

export function buildRoleplayPrompt(dayData) {
  const rp = dayData.aiScenarios.roleplay;
  const patternList = dayData.patterns
    .map((p) => `${p.kana}（${p.meaning}）`)
    .join(' ／ ');

  const medSample = dayData.vocab
    .filter((v) => v.track === 'medical')
    .slice(0, 5)
    .map((v) => v.kana);
  const lifeSample = dayData.vocab
    .filter((v) => v.track === 'life')
    .slice(0, 5)
    .map((v) => v.kana);
  const targetVocabSample = [...medSample, ...lifeSample].join('、');

  return `請當我的日語口說練習夥伴，現在開始進行角色扮演（請直接用語音跟我對話）：

1. 你的角色：${rp.aiRole}。
2. 我的練習目標：${rp.userGoal}。
3. 難度限制：請使用 N5–N4 程度的簡單自然口語，每次回覆不超過 2 句話，語速稍微放慢、咬字清楚。
4. 引導任務：請在對話中自然引導我練習使用以下今日句型與單字：
   - 今日句型：${patternList}
   - 目標詞彙：${targetVocabSample}
5. 糾錯原則：對話進行中「絕對不要」打斷我講解文法；就算我助詞用錯，只要聽得懂就順著聊下去。等我說「結束對話」時，再用繁體中文幫我整理 3 個我剛剛可以講得更道地的說法。

請用這句話開場：「${rp.openingLine}」`;
}

export function buildWeakPoolPrompt(weakVocabList) {
  const selected = weakVocabList.slice(0, 15);
  const lines = selected.map((v, idx) => `${idx + 1}. ${formatVocabEntry(v)}`).join('\n');

  return `以下是我在日語聽說練習中標記「不熟」的詞彙清單，請用語音幫我做 5 分鐘的快速聽力與造句抽考：
${lines}

規則：
1. 每次挑 1 個詞，先用日語唸出一個簡短的生活或醫療問診例句（不要講中文）。
2. 問我聽懂多少；等我回答後，再用繁體中文簡短補充並進入下一題。
3. 語速保持自然偏慢，隨時準備好就從第一題開始！`;
}

export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
