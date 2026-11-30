/**
 * AI 語音對話 Prompt 動態組裝與剪貼簿寫入模組
 * 支援 3 段式語速節奏雙重鎖定與煞車暗號
 */

export const AI_SPEED_PRESETS = {
  ultra_slow: {
    id: 'ultra_slow',
    label: '🐢 極慢初學',
    shortDesc: '每句≤10字・句尾停2秒・逐字拉長咬字',
    openingRule:
      '請嚴格採用「極慢初學節奏」：每一句日語絕不超過 10 個字、每講完一句強制停頓 2 秒鐘，像教零基礎外國人一樣逐字拉長、咬字非常清楚。',
    closingLock:
      '【重要語速重申】請全程嚴格保持「極慢初學節奏」：每句不超過 10 字、逐字清晰拉長咬字、每句結束強制停頓 2 秒，絕對不要越講越快！',
  },
  slow_clear: {
    id: 'slow_clear',
    label: '🚶 慢速清晰',
    shortDesc: '每句≤15字・句尾停1.5秒・語調溫和清楚',
    openingRule:
      '請嚴格採用「慢速清晰節奏」：每一句日語不超過 15 個字、每講完一句停頓 1.5 秒鐘，保持語調溫和、發音清楚易懂。',
    closingLock:
      '【重要語速重申】請全程保持「慢速清晰節奏」：每句不超過 15 字、每句結束停頓 1.5 秒、語調溫和清楚。',
  },
  natural: {
    id: 'natural',
    label: '🏃 自然語速',
    shortDesc: '貼近真實日本日常與診所對話速度',
    openingRule:
      '請採用「自然語速」：貼近真實日本日常生活與社區診所的自然對話節奏與語氣，維持流暢清楚。',
    closingLock:
      '【重要語速重申】請保持貼近真實日本日常與診所的「自然語速」流暢進行，若我喊停或要求放慢再即時降速。',
  },
};

const BRAKE_RULE =
  '對話中只要我說「ゆっくり」或「再一次」，請立刻放慢一半速度、逐字清晰重唸剛才那句。';

function getSpeedPreset(presetId) {
  return AI_SPEED_PRESETS[presetId] || AI_SPEED_PRESETS.ultra_slow;
}

function formatVocabEntry(v) {
  const kanjiPart = v.kanji && v.kanji !== v.kana ? `（${v.kanji}）` : '';
  return `${v.kana}${kanjiPart}＝${v.meaning}`;
}

export function buildListeningQuizPrompt(dayData, speedPresetId = 'ultra_slow') {
  const speed = getSpeedPreset(speedPresetId);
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

  return `請幫我進行「日語醫療／生活對話旁聽測驗」。
【語速與節奏設定｜${speed.label}】${speed.openingRule}

規則如下：
1. 情境設定：${lq.setting}（角色：${lq.roles}）。
2. 必含目標詞彙（請自然融入至少 5 個）：${medicalWords}、${lifeWords}。
3. 執行流程：
   - 第一步：直接用日語演出一段 4 到 6 句的真實對話（不要先唸出中文翻譯，也不要唸出角色代號，直接用不同語氣區分角色即可）。
   - 第二步：對話唸完後停下來，改用「繁體中文」問我 2 到 3 個理解問題（聚焦在：${focusPoints}）。
   - 第三步：等我用中文回答完後，告訴我答對了多少，並把剛才我漏聽的關鍵日文句子用更慢速度重唸一次。
4. 煞車暗號：${BRAKE_RULE}

準備好了就請直接開始演出第一段對話！
${speed.closingLock}`;
}

export function buildRoleplayPrompt(dayData, speedPresetId = 'ultra_slow') {
  const speed = getSpeedPreset(speedPresetId);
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
【語速與節奏設定｜${speed.label}】${speed.openingRule}

1. 你的角色：${rp.aiRole}。
2. 我的練習目標：${rp.userGoal}。
3. 難度限制：請使用 N5–N4 程度的簡單自然口語，每次回覆不超過 2 句話。
4. 引導任務：請在對話中自然引導我練習使用以下今日句型與單字：
   - 今日句型：${patternList}
   - 目標詞彙：${targetVocabSample}
5. 糾錯原則：對話進行中「絕對不要」打斷我講解文法；就算我助詞用錯，只要聽得懂就順著聊下去。等我說「結束對話」時，再用繁體中文幫我整理 3 個我剛剛可以講得更道地的說法。
6. 煞車暗號：${BRAKE_RULE}

請用這句話開場：「${rp.openingLine}」
${speed.closingLock}`;
}

export function buildWeakPoolPrompt(weakVocabList, speedPresetId = 'ultra_slow') {
  const speed = getSpeedPreset(speedPresetId);
  const selected = weakVocabList.slice(0, 15);
  const lines = selected.map((v, idx) => `${idx + 1}. ${formatVocabEntry(v)}`).join('\n');

  return `以下是我在日語聽說練習中標記「不熟」的詞彙清單，請用語音幫我做 5 分鐘的快速聽力與造句抽考：
【語速與節奏設定｜${speed.label}】${speed.openingRule}

${lines}

規則：
1. 每次挑 1 個詞，先用日語唸出一個簡短的生活或醫療問診例句（不要講中文）。
2. 問我聽懂多少；等我回答後，再用繁體中文簡短補充並進入下一題。
3. 煞車暗號：${BRAKE_RULE}

準備好就從第一題開始！
${speed.closingLock}`;
}

export function buildWeakDialoguePrompt(weakVocabList, speedPresetId = 'ultra_slow') {
  const speed = getSpeedPreset(speedPresetId);
  const selected = weakVocabList.slice(0, 12);
  const lines = selected.map((v, idx) => `${idx + 1}. ${formatVocabEntry(v)}`).join('\n');

  return `請幫我進行「弱點單字串燒對話盲聽測驗」，把以下我不熟的日語詞彙自然串進一段真實的日本生活或醫療問診對話中，直接用語音唸給我聽：
【語速與節奏設定｜${speed.label}】${speed.openingRule}

目標弱點詞彙（請盡量全部融入對話）：
${lines}

執行流程：
1. 第一步：直接用日語演出一段 6 到 8 句的連貫對話或診所情境（不要先唸中文翻譯，也不要唸出角色代號，用不同語氣區分即可）。
2. 第二步：唸完後停下來，改用「繁體中文」考我 2 到 3 個問題，確認我有沒有聽懂裡面的關鍵單字與情境。
3. 第三步：等我回答後，公布答案並把漏聽的那幾句用更慢速度重唸一次。
4. 煞車暗號：${BRAKE_RULE}

準備好就直接開始演出！
${speed.closingLock}`;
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
