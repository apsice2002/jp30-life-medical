/**
 * 回合制打怪、醫療／N5 Boss 戰與神秘寶箱 Modal 控制器
 */

import { speakText } from './speech.js';
import { getEquipmentPerks, rollMysteryChest, renderVillagerSVG } from './adventurer.js';
import { buildBattleDeck } from './quiz.js';
import {
  playComboChime,
  playCritHit,
  playWrongThud,
  playUltimateReady,
  playUltimateCast,
  playVictoryFanfare,
  spawnFloatingText,
  spawnConfetti,
} from './sfx.js';
import { pickBattleMonster, renderMonsterSVG } from './battle.js';
import { getMnemonicImageUrl } from './mnemonicMedia.js';

export function createBattleController(ctx) {
  const {
    appState,
    elModalRoot,
    escapeHtml,
    showToast,
    persistUser,
    getAllLoadedGrammarQuizzes,
    getWeakLevel,
    addWeakVocabAuto,
    advanceWeakWordProgress,
    touchActivityAndNotify,
    completeMicroTask,
    stopBlindPlayback,
    stopTownWalkLoop,
    getPetBattleBonus,
    consumePetSupportCharge,
    awardBattleFoodDrop,
  } = ctx;

  function clearQuizTimer() {
    if (appState.quiz?.timerId) {
      clearInterval(appState.quiz.timerId);
      appState.quiz.timerId = null;
    }
  }


  /* ---------- ⚔️ 回合制打怪 ＆ 醫療／N5 Boss 戰 Modal ---------- */

  async function startBattleModal({
    mode = 'daily', // 'daily' | 'weak' | 'vocab' | 'boss'
    style = 'mixed', // 'mixed' | 'audio' | 'kanji' | 'grammar'
    targetVocab = [],
    distractorPool = [],
    grammarPool = [],
    bossId = '',
  } = {}) {
    stopBlindPlayback();
    stopTownWalkLoop();

    const count = bossId ? 10 : 8;
    const questions = buildBattleDeck({
      style,
      targetVocab,
      distractorPool,
      grammarPool,
      count,
    });

    if (!questions || questions.length === 0) {
      showToast('目前沒有可出題的資料');
      return;
    }

    const equipPerks = getEquipmentPerks(appState.user.rpg.equipped);
    const petBonus = getPetBattleBonus?.() || {};
    const perks = {
      ...equipPerks,
      extraHeart: (equipPerks.extraHeart || 0) + (petBonus.extraHeart || 0),
      timerSec: (equipPerks.timerSec || 0) + (petBonus.timerSec || 0),
      critSec: (equipPerks.critSec || 0) + (petBonus.critSec || 0),
      startUlt: (equipPerks.startUlt || 0) + (petBonus.startUlt || 0),
      coinPct: (equipPerks.coinPct || 0) + (petBonus.coinPct || 0),
      xpPct: (equipPerks.xpPct || 0) + (petBonus.xpPct || 0),
    };
    const monster = pickBattleMonster({
      mode,
      style,
      dayNum: appState.user.currentDay,
      bossId,
    });

    const maxHearts = 3 + perks.extraHeart;
    const maxTime = 12 + perks.timerSec;
    const critWindow = 3.8 + perks.critSec;

    const firstElim = [];
    if ((petBonus.autoEliminate || 0) > 0 && questions[0]?.options) {
      const wrongIdx = questions[0].options.findIndex((o) => !o.isCorrect);
      if (wrongIdx >= 0) firstElim.push(wrongIdx);
    }

    appState.activeModal = 'quiz';
    appState.quiz = {
      mode,
      style,
      monster,
      monsterHp: monster.maxHp,
      monsterMaxHp: monster.maxHp,
      hearts: maxHearts,
      maxHearts,
      ultCharge: Math.min(3, perks.startUlt),
      eliminatedIndices: firstElim,
      perks,
      petSupportLeft: petBonus.supportCharges || 0,
      petLabel: petBonus.petLabel || '',
      droppedFood: null,
      maxTime,
      critWindow,
      questionStartedAt: Date.now(),
      lastDamage: 0,
      lastWasCrit: false,
      questions,
      index: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      answered: false,
      selectedIdx: -1,
      lastMasteredWord: null,
      masteredCount: 0,
      finished: false,
      monsterDefeated: false,
      newlyCaptured: false,
      earnedCoins: 0,
      earnedXp: 0,
      pendingChest: null,
      timeLeft: maxTime,
      timerId: null,
    };

    elModalRoot.classList.remove('hidden');
    renderQuizModal();
    autoPlayBattleQuestionAudio();
    startQuizTimer();
  }

  // 向下相容舊呼叫
  function startQuizModal(mode, targetVocab, distractorPool) {
    const dayData = appState.daysCache.get(appState.user.currentDay);
    startBattleModal({
      mode,
      style: mode === 'weak' ? 'audio' : 'mixed',
      targetVocab,
      distractorPool,
      grammarPool: dayData?.grammarQuizzes || getAllLoadedGrammarQuizzes(),
    });
  }

  function autoPlayBattleQuestionAudio() {
    const q = appState.quiz?.questions[appState.quiz.index];
    if (!q) return;
    if (q.type === 'audio') {
      playCurrentQuizAudio(appState.user.settings.speechRate);
    }
  }

  function startQuizTimer() {
    clearQuizTimer();
    if (!appState.quiz || appState.quiz.finished || appState.quiz.answered) return;
    const maxT = appState.quiz.maxTime || 12;
    appState.quiz.timeLeft = maxT;
    appState.quiz.questionStartedAt = Date.now();
    appState.quiz.timerId = setInterval(() => {
      if (!appState.quiz || appState.quiz.answered || appState.quiz.finished) {
        clearQuizTimer();
        return;
      }
      appState.quiz.timeLeft = Math.max(0, +(appState.quiz.timeLeft - 0.2).toFixed(1));
      const fill = document.getElementById('quiz-timer-fill');
      if (fill) {
        fill.style.width = `${Math.round((appState.quiz.timeLeft / maxT) * 100)}%`;
      }
      if (appState.quiz.timeLeft <= 0) {
        clearQuizTimer();
        submitQuizAnswer(-1); // 逾時視同受擊
      }
    }, 200);
  }

  function playCurrentQuizAudio(rate) {
    const q = appState.quiz?.questions[appState.quiz.index];
    if (!q) return;
    const textToSpeak = q.vocab ? q.vocab.kana : q.grammar ? q.grammar.questionKana.replace(/（[^）]*）/g, ' ') : '';
    if (!textToSpeak) return;
    speakText(textToSpeak, {
      rate: rate || appState.user.settings.speechRate,
      voiceURI: appState.user.settings.voiceURI,
    });
  }

  function castBattleUltimate() {
    const quiz = appState.quiz;
    if (!quiz || quiz.answered || quiz.finished || quiz.ultCharge < 3) return;
    const current = quiz.questions[quiz.index];
    const wrongIndices = current.options
      .map((opt, idx) => (!opt.isCorrect ? idx : -1))
      .filter((idx) => idx >= 0 && !quiz.eliminatedIndices.includes(idx));

    quiz.ultCharge = 0;
    quiz.eliminatedIndices = wrongIndices.slice(0, 2);
    if (quiz.hearts < quiz.maxHearts) {
      quiz.hearts += 1;
    }
    playUltimateCast();
    renderQuizModal();
    const arena = document.getElementById('battle-arena');
    if (arena) {
      spawnFloatingText(arena, '✨ 名醫聽診！排除 2 錯項 ＋1 ❤️', 'crit', 50, 38);
    }
  }

  function usePetBattleSupport() {
    const quiz = appState.quiz;
    if (!quiz || quiz.answered || (quiz.petSupportLeft || 0) <= 0) return;
    const current = quiz.questions[quiz.index];
    if (!current || !Array.isArray(current.options)) return;
    const candidates = current.options
      .map((opt, idx) => ({ opt, idx }))
      .filter((x) => !x.opt.isCorrect && !quiz.eliminatedIndices.includes(x.idx));
    if (candidates.length === 0) {
      showToast('這題已經刪無可刪囉！');
      return;
    }
    const consumed = consumePetSupportCharge ? consumePetSupportCharge() : true;
    if (!consumed) return;
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    quiz.eliminatedIndices.push(target.idx);
    quiz.petSupportLeft = Math.max(0, (quiz.petSupportLeft || 1) - 1);
    playComboChime(6);
    renderQuizModal();
    showToast(`🐾 ${quiz.petLabel || '夥伴'}支援發動！已幫你刪去 1 個錯誤選項 🔍`);
  }

  function submitQuizAnswer(optIndex) {
    const quiz = appState.quiz;
    if (!quiz || quiz.answered || quiz.finished) return;
    clearQuizTimer();

    const current = quiz.questions[quiz.index];
    const chosen = optIndex >= 0 ? current.options[optIndex] : null;
    const isCorrect = Boolean(chosen && chosen.isCorrect);
    const elapsedSec = (Date.now() - (quiz.questionStartedAt || Date.now())) / 1000;

    quiz.answered = true;
    quiz.selectedIdx = optIndex;
    quiz.lastMasteredWord = null;
    quiz.lastDamage = 0;
    quiz.lastWasCrit = false;

    if (isCorrect) {
      quiz.score += 1;
      quiz.combo += 1;
      quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo);
      appState.user.battle.bestCombo = Math.max(appState.user.battle.bestCombo || 0, quiz.maxCombo);

      const isCrit = elapsedSec <= quiz.critWindow;
      quiz.lastWasCrit = isCrit;

      // 計算傷害（確保約答對 75%~80% 題數即可擊敗怪物，暴擊可加速斬殺）
      const baseDmg = Math.ceil(quiz.monsterMaxHp / Math.max(1, Math.ceil(quiz.questions.length * 0.75)));
      let mult = 1 + (quiz.perks.allDmgPct || 0) / 100;
      if (current.vocab?.track === 'medical') mult += (quiz.perks.medDmgPct || 0) / 100;
      if (current.type === 'kanji' || current.type === 'grammar') mult += (quiz.perks.n5DmgPct || 0) / 100;
      if (isCrit) mult *= 1.45 + (quiz.perks.critMultBonus || 0);

      const dmg = Math.round(baseDmg * mult);
      quiz.lastDamage = dmg;
      quiz.monsterHp = Math.max(0, quiz.monsterHp - dmg);

      if (quiz.ultCharge < 3) {
        quiz.ultCharge += 1;
        if (quiz.ultCharge === 3) {
          setTimeout(() => playUltimateReady(), 180);
        }
      }

      if (isCrit) {
        playCritHit();
      } else {
        playComboChime(quiz.combo);
      }

      // 漢字題或文法題答對時自動唸出日文加深聲音記憶
      if (current.type === 'kanji' && current.vocab) {
        speakText(current.vocab.kana, {
          rate: appState.user.settings.speechRate,
          voiceURI: appState.user.settings.voiceURI,
        });
      }

      if (quiz.mode === 'weak' && current.vocab) {
        const id = current.vocab.id;
        const res = advanceWeakWordProgress(id, { rewardCoins: true });
        if (res.status === 'mastered') {
          quiz.masteredCount += 1;
          quiz.lastMasteredWord = current.vocab;
          quiz.lastDemotedWord = null;
          touchActivityAndNotify();
        } else if (res.status === 'demoted') {
          quiz.demotedCount = (quiz.demotedCount || 0) + 1;
          quiz.lastDemotedWord = current.vocab;
          quiz.lastMasteredWord = null;
          touchActivityAndNotify();
        }
        persistUser();
      }
    } else {
      quiz.combo = 0;
      quiz.hearts = Math.max(0, quiz.hearts - 1);
      playWrongThud();

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate([60, 40, 60]);
        } catch {
          // ignore
        }
      }

      if (current.vocab) {
        const nextTier = addWeakVocabAuto(current.vocab.id);
        quiz.lastEscalatedWeak = nextTier === 2;
        playCurrentQuizAudio(0.6);
      } else if (current.grammar) {
        if (!appState.user.n5Progress.weakGrammarIds.includes(current.grammar.id)) {
          appState.user.n5Progress.weakGrammarIds.push(current.grammar.id);
          persistUser();
        }
      }
    }

    renderQuizModal();

    // 觸發打擊動畫與飄浮傷害數字
    const arena = document.getElementById('battle-arena');
    const heroBox = document.getElementById('battle-hero-box');
    const monBox = document.getElementById('battle-monster-box');
    if (arena) {
      if (isCorrect) {
        heroBox?.classList.add('lunge');
        monBox?.classList.add('hit');
        if (quiz.lastWasCrit) {
          arena.classList.add('shake');
          spawnFloatingText(arena, `⚡ 会心の一撃 -${quiz.lastDamage}!`, 'crit', 70, 34);
        } else {
          spawnFloatingText(arena, `-${quiz.lastDamage} HP`, 'damage', 72, 38);
        }
      } else {
        arena.classList.add('shake');
        spawnFloatingText(arena, '💔 受擊 -1 ❤️', 'hurt', 28, 38);
      }
    }
  }

  function nextQuizStep() {
    const quiz = appState.quiz;
    if (!quiz) return;
    if (quiz.index + 1 < quiz.questions.length) {
      quiz.index += 1;
      quiz.answered = false;
      quiz.selectedIdx = -1;
      quiz.lastMasteredWord = null;
      quiz.lastDemotedWord = null;
      quiz.lastEscalatedWeak = false;
      quiz.eliminatedIndices = [];
      renderQuizModal();
      autoPlayBattleQuestionAudio();
      startQuizTimer();
    } else {
      finishQuizModal();
    }
  }

  function finishQuizModal() {
    const quiz = appState.quiz;
    if (!quiz) return;
    clearQuizTimer();
    quiz.finished = true;

    const pct = Math.round((quiz.score / quiz.questions.length) * 100);
    const won = quiz.monsterHp <= 0 || pct >= 80;
    quiz.monsterDefeated = won;
    touchActivityAndNotify();

    if (won) {
      playVictoryFanfare();
      const m = quiz.monster;
      const coinMult = 1 + (quiz.perks.coinPct || 0) / 100;
      const xpMult = 1 + (quiz.perks.xpPct || 0) / 100;
      quiz.earnedCoins = Math.round(m.coinReward * coinMult);
      quiz.earnedXp = Math.round(m.xpReward * xpMult);

      appState.user.coins = (appState.user.coins || 0) + quiz.earnedCoins;
      appState.user.xp += quiz.earnedXp;
      appState.user.battle.totalWins = (appState.user.battle.totalWins || 0) + 1;
      appState.user.battle.defeatedMonsters[m.id] = (appState.user.battle.defeatedMonsters[m.id] || 0) + 1;

      if (!appState.user.battle.capturedMonsters.includes(m.id)) {
        appState.user.battle.capturedMonsters.push(m.id);
        quiz.newlyCaptured = true;
      }
      if (m.isBoss && !appState.user.battle.bossesCleared.includes(m.id)) {
        appState.user.battle.bossesCleared.push(m.id);
      }
      quiz.droppedFood = awardBattleFoodDrop?.(true, Boolean(m.isBoss)) || null;
    } else {
      // 即使惜敗也給予鼓勵參加獎
      quiz.earnedCoins = Math.max(15, quiz.score * 10);
      quiz.earnedXp = Math.max(5, quiz.score * 3);
      appState.user.coins = (appState.user.coins || 0) + quiz.earnedCoins;
      appState.user.xp += quiz.earnedXp;
    }

    if (quiz.mode === 'daily' || quiz.mode === 'boss') {
      if (pct >= 80) {
        completeMicroTask(appState.user.currentDay, 'quizPassed', true);
      }
      if (pct >= 90) {
        quiz.pendingChest = rollMysteryChest(appState.user, 'quiz');
      }
    } else if (quiz.mode === 'weak' && pct >= 90 && quiz.questions.length >= 3) {
      quiz.pendingChest = rollMysteryChest(appState.user, 'quiz');
    }

    persistUser();
    renderQuizModal();

    if (won) {
      const resBox = document.getElementById('battle-result-confetti');
      if (resBox) spawnConfetti(resBox, 28);
    }
  }

  function renderQuizModal() {
    const quiz = appState.quiz;
    if (!quiz) return;
    const showKanji = appState.user.settings.showKanji;
    const m = quiz.monster;
    const titleText =
      quiz.mode === 'weak'
        ? '⚔️ 弱點記憶盒特訓戰'
        : m.isBoss
          ? `👑 魔王決戰｜${m.kanji}`
          : `⚔️ 打怪特訓｜${m.kanji}`;

    if (quiz.finished) {
      const pct = Math.round((quiz.score / quiz.questions.length) * 100);
      const won = quiz.monsterDefeated;
      const demotedCnt = quiz.demotedCount || 0;
      elModalRoot.innerHTML = `
        <div class="modal-sheet">
          <div class="modal-header">
            <h2 class="modal-title">${escapeHtml(titleText)}｜戰果結算</h2>
            <button type="button" class="modal-close-btn" data-modal-action="close-quiz" aria-label="關閉">✕</button>
          </div>
          <div class="modal-body">
            <div class="quiz-result-box" id="battle-result-confetti" style="position:relative;overflow:hidden;">
              <div style="width:96px;height:90px;margin:0 auto 4px;${won ? '' : 'opacity:0.75;'}">
                ${renderMonsterSVG(m.id)}
              </div>
              <div class="quiz-score-big">${won ? '🏆 討伐成功！' : `${pct}%`}</div>
              <p style="margin:4px 0 10px;font-weight:700;color:var(--ink-secondary);">
                命中 ${quiz.score} / ${quiz.questions.length} 題（${pct}%）｜最高連擊 ${quiz.maxCombo} Combo
              </p>
              <div style="display:flex;justify-content:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
                <span class="ac-coin-pill">💰 +${quiz.earnedCoins} 円</span>
                <span class="ac-lv-leaf">⚡ +${quiz.earnedXp} XP</span>
                ${quiz.newlyCaptured ? `<span class="n5-gq-tag">📖 新收服：${escapeHtml(m.kanji)}！</span>` : ''}
              </div>
              ${
                quiz.droppedFood
                  ? `<div class="quiz-feedback-box ok" style="margin-bottom:10px;">🎁 戰利品掉落：<strong>${quiz.droppedFood.emoji} ${escapeHtml(quiz.droppedFood.nameZh)}（${escapeHtml(quiz.droppedFood.kana)}）</strong> 已放進夥伴零食袋！</div>`
                  : ''
              }
              ${
                quiz.mode === 'weak' && (quiz.masteredCount > 0 || demotedCnt > 0)
                  ? `<div class="quiz-feedback-box ok" style="margin-bottom:12px;">📦 記憶盒晉升成果：${demotedCnt > 0 ? `<strong>${demotedCnt} 詞</strong>從 🔴非常不熟 降為 🟠很不熟` : ''}${demotedCnt > 0 && quiz.masteredCount > 0 ? '、' : ''}${quiz.masteredCount > 0 ? `<strong>${quiz.masteredCount} 詞</strong>徹底畢業移出 🟢` : ''}！</div>`
                  : won
                    ? `<div class="quiz-feedback-box ok" style="margin-bottom:12px;">💡 怪物圖鑑筆記：${escapeHtml(m.tip)}</div>`
                    : '<div class="quiz-feedback-box ng" style="margin-bottom:12px;">差一點就打倒牠了！答錯題目已收錄至弱點記憶盒，換上裝備再戰一場吧！</div>'
              }
              ${
                quiz.pendingChest
                  ? `<button type="button" class="btn btn-primary btn-block" style="margin-bottom:8px;" data-modal-action="open-pending-chest">🎁 怪物掉落了神秘寶箱！點我開啟</button>`
                  : ''
              }
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-secondary" style="flex:1;" data-modal-action="open-pet-shop-from-battle">🍙 去餵夥伴</button>
                <button type="button" class="btn btn-primary" style="flex:1;" data-modal-action="close-quiz">返回診所</button>
              </div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const current = quiz.questions[quiz.index];
    const hpPct = Math.max(0, Math.round((quiz.monsterHp / quiz.monsterMaxHp) * 100));
    const heartsStr =
      '❤️'.repeat(quiz.hearts) + '🖤'.repeat(Math.max(0, quiz.maxHearts - quiz.hearts));
    const maxT = quiz.maxTime || 12;

    const optionsHtml = current.options
      .map((opt, idx) => {
        let cls = '';
        const isElim = quiz.eliminatedIndices.includes(idx);
        if (isElim) cls = 'eliminated';
        if (quiz.answered) {
          if (opt.isCorrect) cls = 'correct';
          else if (idx === quiz.selectedIdx) cls = 'wrong';
        }
        return `
          <button
            type="button"
            class="quiz-opt-btn ${cls}"
            data-modal-action="quiz-answer"
            data-idx="${idx}"
            ${quiz.answered || isElim ? 'disabled' : ''}
          >
            ${escapeHtml(opt.label ?? opt.meaning)}
          </button>
        `;
      })
      .join('');

    let promptPanelHtml = '';
    if (current.type === 'kanji' && current.vocab) {
      const v = current.vocab;
      promptPanelHtml = `
        <div class="quiz-audio-panel">
          <div style="font-size:12px;font-weight:700;color:var(--life);">🈯 N5 漢字讀音特訓：請選出正確的平假名讀音</div>
          <div class="kanji-quiz-display">${escapeHtml(v.kanji)}</div>
          <div style="font-size:12.5px;color:var(--ink-secondary);">
            ${quiz.answered ? `意思：${escapeHtml(v.meaning)}` : `提示（中文意思）：${escapeHtml(v.meaning)}`}
          </div>
        </div>
      `;
    } else if (current.type === 'grammar' && current.grammar) {
      const g = current.grammar;
      promptPanelHtml = `
        <div class="quiz-audio-panel">
          <div style="font-size:12px;font-weight:700;color:#4338CA;">🧩 ${escapeHtml(g.tag)}：請選出（　）最正確的答案</div>
          <div class="grammar-quiz-display">${escapeHtml(showKanji ? g.questionJa : g.questionKana)}</div>
          <div style="font-size:12.5px;color:var(--ink-secondary);">${escapeHtml(g.questionZh)}</div>
        </div>
      `;
    } else {
      const v = current.vocab;
      const kanjiPart = showKanji && v.kanji && v.kanji !== v.kana ? `（${escapeHtml(v.kanji)}）` : '';
      promptPanelHtml = `
        <div class="quiz-audio-panel">
          <div style="font-size:13px;font-weight:700;color:var(--ink-secondary);">
            ${quiz.answered ? `${escapeHtml(v.kana)}${kanjiPart}` : '👂 仔細聽日語發音，發動聽音斬擊！'}
          </div>
          <div class="quiz-audio-btns">
            <button type="button" class="btn btn-primary" data-modal-action="quiz-replay" data-rate="1">🔊 重聽</button>
            <button type="button" class="btn btn-secondary" data-modal-action="quiz-replay" data-rate="0.6">🐢 0.6x 慢速</button>
          </div>
        </div>
      `;
    }

    let feedbackHtml = '';
    if (quiz.answered) {
      const isCorrect = quiz.selectedIdx >= 0 && current.options[quiz.selectedIdx]?.isCorrect;
      if (current.type === 'grammar' && current.grammar) {
        const g = current.grammar;
        feedbackHtml = `
          <div class="quiz-feedback-box ${isCorrect ? 'ok' : 'ng'}">
            ${isCorrect ? (quiz.lastWasCrit ? '⚡ <strong>会心の一撃！</strong>' : '✅ <strong>文法魔法命中！</strong>') : `❌ 正解：<strong>${escapeHtml(g.options[g.answerIndex])}</strong>`}<br/>
            <span style="font-size:12.5px;">💡 ${escapeHtml(g.explanation)}</span>
          </div>
        `;
      } else if (current.vocab) {
        const v = current.vocab;
        const kanjiPart = v.kanji && v.kanji !== v.kana ? `（${escapeHtml(v.kanji)}）` : '';
        const mnImg = getMnemonicImageUrl(v.id);
        const memLine = v.memoryTip
          ? `<div class="quiz-memory-tip ${mnImg ? 'quiz-memory-row' : ''}">${
              mnImg
                ? `<img src="${escapeHtml(mnImg)}" alt="${escapeHtml(v.kana)}" class="quiz-memory-img" loading="lazy" decoding="async" />`
                : ''
            }<div>🧠 記憶法：${escapeHtml(v.memoryTip)}</div></div>`
          : '';
        if (quiz.lastMasteredWord) {
          feedbackHtml = `
            <div class="quiz-feedback-box ok">
              🎉 <strong>弱點徹底畢業！</strong>「${escapeHtml(v.kana)}${kanjiPart}」通過記憶盒考驗，獲得 <strong>+15 XP・+40 円</strong>！
              ${memLine}
            </div>
          `;
        } else if (quiz.lastDemotedWord) {
          feedbackHtml = `
            <div class="quiz-feedback-box ok">
              📦 <strong>記憶盒晉升！</strong>「${escapeHtml(v.kana)}${kanjiPart}」已從 🔴非常不熟 降級為 <strong>🟠很不熟</strong>（+5 XP・+15 円）！
              ${memLine}
            </div>
          `;
        } else if (isCorrect) {
          const curLv = getWeakLevel(v.id);
          const curProg = appState.user.weakProgress[v.id] || 0;
          const weakNote =
            quiz.mode === 'weak' && curLv > 0
              ? `（${curLv === 2 ? '🔴降級進度' : '🟠畢業進度'} ${curProg}/2）`
              : '';
          feedbackHtml = `
            <div class="quiz-feedback-box ok">
              ${quiz.lastWasCrit ? '⚡ <strong>秒答暴擊！</strong>' : '✅ <strong>攻擊命中！</strong>'}
              <strong>${escapeHtml(v.kana)}${kanjiPart}</strong>＝${escapeHtml(v.meaning)} ${weakNote}
              ${memLine}
            </div>
          `;
        } else {
          feedbackHtml = `
            <div class="quiz-feedback-box ng">
              ❌ 正確答案：<strong>${escapeHtml(v.kana)}${kanjiPart}</strong>＝${escapeHtml(v.meaning)}<br/>
              <span style="font-size:12px;">${quiz.lastEscalatedWeak ? '再次答錯，已升級至「🔴 非常不熟」重點記憶盒！' : '已自動收錄至「🟠 很不熟」弱點記憶盒 🚩'}</span>
              ${memLine}
            </div>
          `;
        }
      }
    }

    const ultReady = quiz.ultCharge >= 3 && !quiz.answered;

    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">${escapeHtml(titleText)}</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close-quiz" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <!-- 3D 動森風戰鬥舞台 -->
          <div class="battle-arena" id="battle-arena">
            <div class="battle-hud-row">
              <div class="battle-hearts" title="玩家生命值">${heartsStr}</div>
              <div class="battle-monster-hp-box">
                <div class="battle-monster-name">${escapeHtml(m.kanji)}｜HP ${quiz.monsterHp}/${quiz.monsterMaxHp}</div>
                <div class="battle-hp-track">
                  <div class="battle-hp-fill" style="width:${hpPct}%"></div>
                </div>
              </div>
            </div>
            <div class="battle-fighters-row">
              <div class="battle-hero-box" id="battle-hero-box">
                ${renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, { mood: 'normal', includeBuddy: true })}
              </div>
              <div class="battle-monster-box" id="battle-monster-box">
                ${renderMonsterSVG(m.id)}
              </div>
            </div>
          </div>

          <div class="battle-ult-bar">
            <span class="battle-attack-tag">${escapeHtml(current.attackLabel || '⚔️ 攻擊')}｜第 ${quiz.index + 1}/${quiz.questions.length} 回合</span>
            <button
              type="button"
              class="battle-ult-btn ${ultReady ? 'ready' : ''}"
              data-modal-action="battle-ult"
              ${ultReady ? '' : 'disabled'}
            >
              🌟 必殺技 (${quiz.ultCharge}/3)
            </button>
            <span class="combo-pill">🔥 ${quiz.combo}</span>
          </div>
          ${
            (quiz.petSupportLeft || 0) > 0 && !quiz.answered
              ? `
            <div style="display:flex;justify-content:flex-end;margin:-4px 0 6px;">
              <button type="button" class="ac-mini-icon-btn" style="background:#FEF3C7;color:#92400E;border-color:#F59E0B;" data-modal-action="battle-pet-support">
                🐾 ${escapeHtml(quiz.petLabel || '夥伴')}支援：🔍 刪1錯選項（剩 ${quiz.petSupportLeft} 次）
              </button>
            </div>
          `
              : ''
          }

          <div class="quiz-timer-track">
            <div class="quiz-timer-fill" id="quiz-timer-fill" style="width:${Math.round((quiz.timeLeft / maxT) * 100)}%"></div>
          </div>

          ${promptPanelHtml}
          <div class="quiz-options">${optionsHtml}</div>
          ${feedbackHtml}

          ${
            quiz.answered
              ? `<button type="button" class="btn btn-primary btn-block" style="margin-top:11px;" data-modal-action="quiz-next">${quiz.index + 1 < quiz.questions.length ? '下一回合 →' : '查看討伐戰果'}</button>`
              : ''
          }
        </div>
      </div>
    `;
  }

  /* ---------- 神秘寶箱 Modal ---------- */

  function openChestModal(reward) {
    appState.activeModal = 'chest';
    appState.chestReward = { reward, opened: false };
    renderChestModal();
    elModalRoot.classList.remove('hidden');
  }

  function renderChestModal() {
    const data = appState.chestReward;
    if (!data) return;
    const showKanji = appState.user.settings.showKanji;

    if (!data.opened) {
      elModalRoot.innerHTML = `
        <div class="modal-sheet">
          <div class="modal-header">
            <h2 class="modal-title">✨ 神秘寶箱出現了！</h2>
            <button type="button" class="modal-close-btn" data-modal-action="close-chest" aria-label="關閉">✕</button>
          </div>
          <div class="modal-body">
            <div class="chest-box">
              <div class="chest-emoji">🎁</div>
              <p style="font-weight:700;margin:0 0 14px;">表現太優秀了！冒險途中發現一個發光的神秘寶箱！</p>
              <button type="button" class="btn btn-primary btn-block" data-modal-action="reveal-chest">✨ 點擊開啟寶箱</button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const r = data.reward;
    let rewardContent = '';
    if (r.type === 'equipment') {
      const it = r.item;
      const kanjiPart = showKanji && it.kanji && it.kanji !== it.kana ? `（${escapeHtml(it.kanji)}）` : '';
      rewardContent = `
        <div class="chest-emoji">🎊</div>
        <div class="phase-label">解鎖隱藏版神秘裝備！</div>
        <div style="font-family:var(--font-jp);font-size:24px;font-weight:800;margin:6px 0 2px;">${escapeHtml(it.kana)}${kanjiPart}</div>
        <div style="font-size:15px;font-weight:700;color:var(--life);margin-bottom:6px;">${escapeHtml(it.meaning)}</div>
        <p style="font-size:13px;color:var(--ink-secondary);margin:0 0 14px;">${escapeHtml(it.desc)}</p>
        <div class="backup-actions" style="margin-bottom:10px;">
          <button type="button" class="btn btn-secondary" data-modal-action="speak-item" data-text="${escapeHtml(it.kana)}">🔊 聽發音</button>
          <button type="button" class="btn btn-primary" data-modal-action="equip-chest-item" data-slot="${it.slot}" data-id="${it.id}">✨ 立刻裝備</button>
        </div>
      `;
    } else if (r.type === 'title') {
      rewardContent = `
        <div class="chest-emoji">🏅</div>
        <div class="phase-label">解鎖稀有稱號！</div>
        <div style="font-size:22px;font-weight:800;margin:10px 0 14px;">${escapeHtml(r.title)}</div>
        <p style="font-size:13px;color:var(--ink-secondary);margin:0 0 14px;">已自動為你的冒險者換上這個閃亮稱號！</p>
      `;
    } else {
      rewardContent = `
        <div class="chest-emoji">⚡</div>
        <div class="phase-label">全隱藏收集獎勵！</div>
        <div style="font-size:24px;font-weight:800;color:var(--med);margin:8px 0 14px;">+${r.amount} Bonus XP</div>
      `;
    }

    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">🎁 寶箱開啟成功</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close-chest" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <div class="chest-box">
            ${rewardContent}
            <button type="button" class="btn btn-secondary btn-block" data-modal-action="close-chest">收進背包</button>
          </div>
        </div>
      </div>
    `;
  }


  return {
    clearQuizTimer,
    startBattleModal,
    startQuizModal,
    playCurrentQuizAudio,
    castBattleUltimate,
    usePetBattleSupport,
    submitQuizAnswer,
    nextQuizStep,
    openChestModal,
    renderChestModal,
  };
}
