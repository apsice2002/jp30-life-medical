#!/usr/bin/env node
/**
 * 30 天日語「生活溝通＋醫療問診聽力」教材驗證腳本
 * 執行方式：node scripts/validate_data.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');

const errors = [];
const warnings = [];

function addError(file, message) {
  errors.push(`[ERROR] ${file}: ${message}`);
}

function addWarning(file, message) {
  warnings.push(`[WARN] ${file}: ${message}`);
}

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function isValidUrl(val) {
  if (!isNonEmptyString(val)) return false;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeKana(kana) {
  return String(kana).replace(/[\s　]+/g, '').trim();
}

function validateSyllabus() {
  const syllabusPath = path.join(DATA_DIR, 'syllabus.json');
  if (!fs.existsSync(syllabusPath)) {
    addError('data/syllabus.json', '缺少 syllabus.json 總課綱索引檔');
    return null;
  }

  let syllabus;
  try {
    syllabus = JSON.parse(fs.readFileSync(syllabusPath, 'utf-8'));
  } catch (err) {
    addError('data/syllabus.json', `JSON 解析失敗：${err.message}`);
    return null;
  }

  if (!Array.isArray(syllabus.phases) || syllabus.phases.length !== 3) {
    addError('data/syllabus.json', 'phases 必須為長度 3 的陣列');
  }
  if (!Array.isArray(syllabus.days) || syllabus.days.length !== 30) {
    addError('data/syllabus.json', 'days 必須包含完整 30 天課綱');
  } else {
    const seenDays = new Set();
    for (const item of syllabus.days) {
      if (typeof item.day !== 'number' || item.day < 1 || item.day > 30) {
        addError('data/syllabus.json', `無效的 day 編號：${item.day}`);
      } else if (seenDays.has(item.day)) {
        addError('data/syllabus.json', `重複的 day 編號：${item.day}`);
      } else {
        seenDays.add(item.day);
      }
      for (const field of ['phaseName', 'title', 'lifeTopic', 'medicalTopic', 'file']) {
        if (!isNonEmptyString(item[field])) {
          addError('data/syllabus.json', `Day ${item.day} 缺少必要欄位或為空字串：${field}`);
        }
      }
    }
  }
  return syllabus;
}

function validateDayFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    addError('data/', 'data 目錄不存在');
    return;
  }

  const dayFiles = fs
    .readdirSync(DATA_DIR)
    .filter((f) => /^day\d{2}\.json$/.test(f))
    .sort();

  if (dayFiles.length === 0) {
    addError('data/', '找不到任何 dayXX.json 教材檔案');
    return;
  }

  const globalKanaMap = new Map(); // normalizedKana -> { file, id, rawKana }
  const globalIdMap = new Map(); // id -> file

  let totalVocab = 0;
  let totalLife = 0;
  let totalMedical = 0;
  let totalPatterns = 0;

  for (const filename of dayFiles) {
    const filePath = path.join(DATA_DIR, filename);
    const relPath = `data/${filename}`;
    let data;
    try {
      data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (err) {
      addError(relPath, `JSON 解析失敗：${err.message}`);
      continue;
    }

    const expectedDay = Number(filename.slice(3, 5));
    if (data.day !== expectedDay) {
      addError(relPath, `day 欄位 (${data.day}) 與檔名 (${expectedDay}) 不符`);
    }
    if (typeof data.phase !== 'number' || data.phase < 1 || data.phase > 3) {
      addError(relPath, `phase 必須為 1、2 或 3，目前為 ${data.phase}`);
    }

    for (const field of ['phaseName', 'title', 'lifeTopic', 'medicalTopic']) {
      if (!isNonEmptyString(data[field])) {
        addError(relPath, `缺少頂層必要字串欄位或為空：${field}`);
      }
    }

    // 1. Validate vocab
    if (!Array.isArray(data.vocab)) {
      addError(relPath, 'vocab 必須為陣列');
    } else {
      let lifeCount = 0;
      let medicalCount = 0;

      for (let i = 0; i < data.vocab.length; i++) {
        const v = data.vocab[i];
        const ctx = `vocab[${i}] (${v?.id || 'no-id'})`;

        for (const f of ['id', 'track', 'kana', 'meaning', 'note', 'memoryTip', 'exampleJa', 'exampleKana', 'exampleZh']) {
          if (!isNonEmptyString(v?.[f])) {
            addError(relPath, `${ctx} 缺少欄位或為空字串：${f}`);
          }
        }
        if (typeof v?.kanji !== 'string') {
          addError(relPath, `${ctx} kanji 必須為字串（若無漢字可用空字串或假名）`);
        }

        if (v?.track === 'life') {
          lifeCount++;
        } else if (v?.track === 'medical') {
          medicalCount++;
        } else {
          addError(relPath, `${ctx} track 必須為 "life" 或 "medical"，目前為 "${v?.track}"`);
        }

        if (isNonEmptyString(v?.id)) {
          if (globalIdMap.has(v.id)) {
            addError(relPath, `ID 重複："${v.id}"（已出現在 ${globalIdMap.get(v.id)}）`);
          } else {
            globalIdMap.set(v.id, relPath);
          }
        }

        if (isNonEmptyString(v?.kana)) {
          const norm = normalizeKana(v.kana);
          if (globalKanaMap.has(norm)) {
            const prev = globalKanaMap.get(norm);
            addError(
              relPath,
              `單字 kana 重複："${v.kana}" (正規化: "${norm}") 與 ${prev.file} (${prev.id}: "${prev.rawKana}") 衝突`
            );
          } else {
            globalKanaMap.set(norm, { file: relPath, id: v.id, rawKana: v.kana });
          }
        }
      }

      const dayTotal = data.vocab.length;
      if (lifeCount < 25) {
        addError(relPath, `life 單字數量不足：目前 ${lifeCount} 詞，至少需要 25 詞`);
      }
      if (medicalCount < 10) {
        addError(relPath, `medical 單字數量不足：目前 ${medicalCount} 詞，至少需要 10 詞`);
      }
      if (dayTotal < 35) {
        addError(relPath, `單日總詞數不足：目前 ${dayTotal} 詞，至少需要 35 詞（建議 38 詞）`);
      } else if (dayTotal < 38) {
        addWarning(relPath, `單日總詞數為 ${dayTotal} 詞（建議 38 詞：生活 26 + 醫療 12）`);
      }

      totalVocab += dayTotal;
      totalLife += lifeCount;
      totalMedical += medicalCount;
    }

    // 2. Validate patterns
    if (!Array.isArray(data.patterns) || data.patterns.length < 2) {
      addError(relPath, `patterns 必須為陣列且至少 2 組，目前為 ${data.patterns?.length ?? 0}`);
    } else {
      for (let i = 0; i < data.patterns.length; i++) {
        const p = data.patterns[i];
        const ctx = `patterns[${i}] (${p?.id || 'no-id'})`;

        for (const f of ['id', 'pattern', 'kana', 'meaning', 'usageTip']) {
          if (!isNonEmptyString(p?.[f])) {
            addError(relPath, `${ctx} 缺少欄位或為空字串：${f}`);
          }
        }

        if (isNonEmptyString(p?.id)) {
          if (globalIdMap.has(p.id)) {
            addError(relPath, `Pattern ID 重複："${p.id}"（已出現在 ${globalIdMap.get(p.id)}）`);
          } else {
            globalIdMap.set(p.id, relPath);
          }
        }

        if (!Array.isArray(p?.examples) || p.examples.length < 2) {
          addError(relPath, `${ctx} examples 至少需要 2 句（life 與 medical 各 1 句）`);
        } else {
          let hasLife = false;
          let hasMedical = false;
          for (let j = 0; j < p.examples.length; j++) {
            const ex = p.examples[j];
            if (ex?.track === 'life') hasLife = true;
            else if (ex?.track === 'medical') hasMedical = true;
            else addError(relPath, `${ctx}.examples[${j}] track 必須為 "life" 或 "medical"`);

            for (const f of ['ja', 'kana', 'zh']) {
              if (!isNonEmptyString(ex?.[f])) {
                addError(relPath, `${ctx}.examples[${j}] 缺少欄位或為空：${f}`);
              }
            }
          }
          if (!hasLife) addError(relPath, `${ctx} 缺少 track="life" 的例句`);
          if (!hasMedical) addError(relPath, `${ctx} 缺少 track="medical" 的例句`);
        }
      }
      totalPatterns += data.patterns.length;
    }

    // 3. Validate aiScenarios
    const ai = data.aiScenarios;
    if (!ai || typeof ai !== 'object') {
      addError(relPath, '缺少 aiScenarios 物件');
    } else {
      const lq = ai.listeningQuiz;
      if (!lq || typeof lq !== 'object') {
        addError(relPath, '缺少 aiScenarios.listeningQuiz');
      } else {
        for (const f of ['setting', 'roles']) {
          if (!isNonEmptyString(lq[f])) {
            addError(relPath, `aiScenarios.listeningQuiz 缺少欄位或為空：${f}`);
          }
        }
        if (!Array.isArray(lq.focusPoints) || lq.focusPoints.length === 0 || !lq.focusPoints.every(isNonEmptyString)) {
          addError(relPath, 'aiScenarios.listeningQuiz.focusPoints 必須為非空字串陣列');
        }
      }

      const rp = ai.roleplay;
      if (!rp || typeof rp !== 'object') {
        addError(relPath, '缺少 aiScenarios.roleplay');
      } else {
        for (const f of ['aiRole', 'userGoal', 'openingLine']) {
          if (!isNonEmptyString(rp[f])) {
            addError(relPath, `aiScenarios.roleplay 缺少欄位或為空：${f}`);
          }
        }
      }
    }

    // 4. Validate shadowingResources
    if (!Array.isArray(data.shadowingResources) || data.shadowingResources.length === 0) {
      addError(relPath, 'shadowingResources 必須為非空陣列（至少 1 個跟讀資源）');
    } else {
      for (let i = 0; i < data.shadowingResources.length; i++) {
        const res = data.shadowingResources[i];
        if (!isNonEmptyString(res?.title)) {
          addError(relPath, `shadowingResources[${i}] 缺少 title`);
        }
        if (!isValidUrl(res?.url)) {
          addError(relPath, `shadowingResources[${i}] url 格式不合法："${res?.url}"`);
        }
        if (!isNonEmptyString(res?.tip)) {
          addError(relPath, `shadowingResources[${i}] 缺少 tip`);
        }
      }
    }

    // 5. Validate dialogues (optional, required for dialogue/paragraph blind listening)
    if (data.dialogues !== undefined) {
      if (!Array.isArray(data.dialogues)) {
        addError(relPath, 'dialogues 必須為陣列');
      } else {
        for (let i = 0; i < data.dialogues.length; i++) {
          const dlg = data.dialogues[i];
          const ctx = `dialogues[${i}] (${dlg?.id || 'no-id'})`;
          for (const f of ['id', 'type', 'title', 'setting']) {
            if (!isNonEmptyString(dlg?.[f])) {
              addError(relPath, `${ctx} 缺少欄位或為空：${f}`);
            }
          }
          if (dlg?.type !== 'dialogue' && dlg?.type !== 'paragraph') {
            addError(relPath, `${ctx} type 必須為 "dialogue" 或 "paragraph"`);
          }
          if (isNonEmptyString(dlg?.id)) {
            if (globalIdMap.has(dlg.id)) {
              addError(relPath, `Dialogue ID 重複："${dlg.id}"（已出現在 ${globalIdMap.get(dlg.id)}）`);
            } else {
              globalIdMap.set(dlg.id, relPath);
            }
          }
          if (!Array.isArray(dlg?.lines) || dlg.lines.length < 3) {
            addError(relPath, `${ctx} lines 至少需要 3 句`);
          } else {
            for (let j = 0; j < dlg.lines.length; j++) {
              const ln = dlg.lines[j];
              for (const f of ['role', 'ja', 'kana', 'zh']) {
                if (!isNonEmptyString(ln?.[f])) {
                  addError(relPath, `${ctx}.lines[${j}] 缺少欄位或為空：${f}`);
                }
              }
            }
          }
          if (dlg.comprehension !== undefined) {
            if (!Array.isArray(dlg.comprehension) || dlg.comprehension.length === 0) {
              addError(relPath, `${ctx}.comprehension 若提供則必須為非空陣列`);
            } else {
              for (let q = 0; q < dlg.comprehension.length; q++) {
                const cq = dlg.comprehension[q];
                const qctx = `${ctx}.comprehension[${q}]`;
                for (const f of ['id', 'question', 'explanation']) {
                  if (!isNonEmptyString(cq?.[f])) {
                    addError(relPath, `${qctx} 缺少欄位或為空：${f}`);
                  }
                }
                if (isNonEmptyString(cq?.id)) {
                  if (globalIdMap.has(cq.id)) {
                    addError(relPath, `Comprehension ID 重複："${cq.id}"（已出現在 ${globalIdMap.get(cq.id)}）`);
                  } else {
                    globalIdMap.set(cq.id, relPath);
                  }
                }
                if (!Array.isArray(cq?.options) || cq.options.length < 3 || !cq.options.every(isNonEmptyString)) {
                  addError(relPath, `${qctx}.options 必須為至少 3 個非空字串選項`);
                } else if (
                  typeof cq.answerIndex !== 'number' ||
                  cq.answerIndex < 0 ||
                  cq.answerIndex >= cq.options.length
                ) {
                  addError(relPath, `${qctx}.answerIndex 無效：${cq?.answerIndex}`);
                }
              }
            }
          }
        }
      }
    }

    // 6. Validate grammarQuizzes (B2: N5 助詞／文法選擇題)
    if (data.grammarQuizzes !== undefined) {
      if (!Array.isArray(data.grammarQuizzes) || data.grammarQuizzes.length < 3) {
        addError(relPath, 'grammarQuizzes 必須為至少 3 題的陣列');
      } else {
        for (let i = 0; i < data.grammarQuizzes.length; i++) {
          const gq = data.grammarQuizzes[i];
          const gctx = `grammarQuizzes[${i}] (${gq?.id || 'no-id'})`;
          for (const f of ['id', 'tag', 'questionJa', 'questionKana', 'questionZh', 'explanation']) {
            if (!isNonEmptyString(gq?.[f])) {
              addError(relPath, `${gctx} 缺少欄位或為空：${f}`);
            }
          }
          if (isNonEmptyString(gq?.id)) {
            if (globalIdMap.has(gq.id)) {
              addError(relPath, `GrammarQuiz ID 重複："${gq.id}"（已出現在 ${globalIdMap.get(gq.id)}）`);
            } else {
              globalIdMap.set(gq.id, relPath);
            }
          }
          if (!Array.isArray(gq?.options) || gq.options.length !== 4 || !gq.options.every(isNonEmptyString)) {
            addError(relPath, `${gctx}.options 必須為 4 個非空字串選項`);
          } else if (
            typeof gq.answerIndex !== 'number' ||
            gq.answerIndex < 0 ||
            gq.answerIndex >= gq.options.length
          ) {
            addError(relPath, `${gctx}.answerIndex 無效：${gq?.answerIndex}`);
          }
        }
      }
    }
  }

  console.log('==============================================');
  console.log(`已驗證天數：${dayFiles.length} 檔 (${dayFiles[0]} ～ ${dayFiles[dayFiles.length - 1]})`);
  console.log(`累計單字數：${totalVocab} 詞（生活 ${totalLife} / 醫療 ${totalMedical}，全域去重通過：${globalKanaMap.size} 詞）`);
  console.log(`累計句型數：${totalPatterns} 組`);
  console.log('==============================================');
}

validateSyllabus();
validateDayFiles();

if (warnings.length > 0) {
  console.warn('\n警告清單：');
  for (const w of warnings) console.warn(w);
}

if (errors.length > 0) {
  console.error(`\n驗證失敗，共發現 ${errors.length} 項錯誤：`);
  for (const e of errors) console.error(e);
  process.exit(1);
}

console.log('\n✅ 驗證全部通過（0 錯誤）！');
