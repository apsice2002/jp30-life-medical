/**
 * 弱點池 A4 單字表（2×8）列印預覽與批次綠點 +1 控制器
 */

import { getVocabIcon } from './iconMapper.js';

export function createPrintController(ctx) {
  const {
    appState,
    elModalRoot,
    elPrintSheetRoot,
    escapeHtml,
    showToast,
    persistUser,
    loadAllAvailableDays,
    getAllLoadedVocab,
    getWeakLevel,
    isWeakVocab,
    advanceWeakWordProgress,
    touchActivityAndNotify,
  } = ctx;

  /* ---------- 🖨️ 弱點池 A4 單字表（2×8）預覽與列印 Modal ---------- */

  function getSortedWeakVocabForPrint({ onlyVery = false } = {}) {
    const allVocab = getAllLoadedVocab();
    const byId = new Map(allVocab.map((v) => [v.id, v]));

    // weakVocabIds 採 unshift 紀錄，index 越小代表越近期加入
    let weakItems = appState.user.weakVocabIds
      .map((id, weakIdx) => {
        const v = byId.get(id);
        if (!v) return null;
        const lv = getWeakLevel(id);
        const hits = Math.min(1, appState.user.weakProgress[id] || 0);
        return { ...v, _weakLv: lv, _hits: hits, _weakIdx: weakIdx, _isWeak: true };
      })
      .filter(Boolean);

    if (onlyVery) {
      weakItems = weakItems.filter((v) => v._weakLv === 2);
    }

    weakItems.sort((a, b) => {
      if (b._weakLv !== a._weakLv) return b._weakLv - a._weakLv; // 🔴 非常不熟 (2) > 🟠 很不熟 (1)
      if (a._hits !== b._hits) return a._hits - b._hits; // 0 綠點 > 1 綠點
      const medA = a.track === 'medical' ? 0 : 1;
      const medB = b.track === 'medical' ? 0 : 1;
      if (medA !== medB) return medA - medB; // 醫療詞優先
      return a._weakIdx - b._weakIdx; // 最近加入優先
    });

    return weakItems.slice(0, 16);
  }

  function pickRandomFillerVocab(excludeIds, neededCount) {
    if (neededCount <= 0) return [];
    const studiedDays = new Set([...appState.user.completedDays, appState.user.currentDay]);
    const allLoaded = getAllLoadedVocab();

    let pool = allLoaded.filter((v) => studiedDays.has(v.day) && !excludeIds.has(v.id));
    if (pool.length < neededCount) {
      pool = allLoaded.filter((v) => !excludeIds.has(v.id));
    }

    // Fisher-Yates 洗牌
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, neededCount).map((v) => ({
      ...v,
      _weakLv: 0,
      _hits: 0,
      _isWeak: false,
    }));
  }

  function buildA4SheetHtml(items, opts) {
    const now = new Date();
    const dateLabel = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    const headerTitle = opts.onlyVery
      ? '弱點急救單字表（🔴 非常不熟專攻 16 詞）'
      : '弱點急救單字表（優先 🔴非常不熟＋綠點最少 16 詞）';

    const slots = [];
    for (let i = 0; i < 16; i++) {
      const v = items[i] || null;
      if (!v) {
        slots.push('<div class="a4-card empty"><span>（空白筆記格）</span></div>');
        continue;
      }

      const icon = getVocabIcon(v);
      const isMed = v.track === 'medical';
      const hits = v._hits || 0;
      const tierTag =
        v._weakLv === 2
          ? '<span class="a4-track-tag" style="background:#FFE4E6;color:#BE123C;">非常不熟</span>'
          : v._weakLv === 1
            ? '<span class="a4-track-tag" style="background:#FFEDD5;color:#C2410C;">很不熟</span>'
            : '';
      const kanjiHtml =
        opts.showKanji && v.kanji && v.kanji !== v.kana
          ? `<span class="a4-kanji">（${escapeHtml(v.kanji)}）</span>`
          : '';

      const dotsHtml = `
        <span class="a4-dots" aria-label="進度 ${hits}/2">
          <span class="a4-dot ${hits >= 1 ? 'filled' : ''}"></span>
          <span class="a4-dot ${hits >= 2 ? 'filled' : ''}"></span>
        </span>
      `;

      slots.push(`
        <div class="a4-card ${isMed ? 'medical' : 'life'}">
          <div class="a4-card-meta">
            ${dotsHtml}
            ${tierTag}
            <span class="a4-track-tag ${isMed ? 'medical' : 'life'}">${isMed ? '醫療' : '生活'}</span>
          </div>
          <div class="a4-icon" aria-hidden="true">${icon}</div>
          <div class="a4-body">
            <div class="a4-kana-line">
              <span class="a4-kana">${escapeHtml(v.kana)}</span>
              ${kanjiHtml}
            </div>
            ${opts.showMeaning ? `<div class="a4-meaning">${escapeHtml(v.meaning)}</div>` : ''}
            <div class="a4-note">${escapeHtml(v.memoryTip ? `🧠 ${v.memoryTip}` : v.note)}</div>
          </div>
        </div>
      `);
    }

    return `
      <div class="a4-sheet ${opts.mono ? 'mono' : ''}">
        <div class="a4-header">
          <div class="a4-header-title">${headerTitle}</div>
          <div class="a4-header-date">${dateLabel}</div>
        </div>
        <div class="a4-grid">
          ${slots.join('')}
        </div>
      </div>
    `;
  }

  function refreshPrintWeakBaseList(onlyVery) {
    const baseWeak = getSortedWeakVocabForPrint({ onlyVery });
    const excludeIds = new Set(baseWeak.map((v) => v.id));
    const fillerWords = pickRandomFillerVocab(excludeIds, Math.max(0, 16 - baseWeak.length));
    return { baseWeak, fillerWords };
  }

  async function openPrintWeakModal() {
    await loadAllAvailableDays();
    const hasVeryWeak = appState.user.weakVocabIds.some((id) => getWeakLevel(id) === 2);
    const defaultOnlyVery = appState.weakFilterTier === 'very' && hasVeryWeak;
    const { baseWeak, fillerWords } = refreshPrintWeakBaseList(defaultOnlyVery);

    appState.activeModal = 'print';
    appState.printModal = {
      showKanji: appState.user.settings.showKanji,
      showMeaning: true,
      mono: false,
      onlyVery: defaultOnlyVery,
      autoFill: false,
      printedOnce: false,
      appliedBatchGreen: false,
      baseWeak,
      fillerWords,
    };

    renderPrintWeakModal();
    elModalRoot.classList.remove('hidden');
  }

  function applyPrintBatchGreenPoints() {
    const pm = appState.printModal;
    if (!pm || pm.appliedBatchGreen || pm.baseWeak.length === 0) return;

    let updatedCount = 0;
    let demotedCount = 0;
    let masteredCount = 0;
    let xpEarned = 0;

    for (const item of pm.baseWeak) {
      if (!isWeakVocab(item.id)) continue;
      updatedCount += 1;
      const res = advanceWeakWordProgress(item.id, { rewardCoins: false });
      xpEarned += res.xpGain;
      if (res.status === 'mastered') {
        masteredCount += 1;
        item._weakLv = 0;
        item._hits = 2;
      } else if (res.status === 'demoted') {
        demotedCount += 1;
        item._weakLv = 1;
        item._hits = 0;
      } else {
        item._hits = res.progress;
      }
    }

    pm.appliedBatchGreen = true;

    if (updatedCount > 0) {
      touchActivityAndNotify();
      persistUser();
    }

    renderPrintWeakModal();

    const parts = [];
    if (demotedCount > 0) parts.push(`${demotedCount} 個降級為很不熟`);
    if (masteredCount > 0) parts.push(`${masteredCount} 個完全掌握`);
    if (xpEarned > 0) parts.push(`+${xpEarned} XP 🎉`);

    if (parts.length > 0) {
      showToast(`已為 ${updatedCount} 個單字綠點 +1！（${parts.join('、')}）`, 4200);
    } else {
      showToast(`已為 ${updatedCount} 個單字綠點 +1！`, 3000);
    }
  }

  function renderPrintWeakModal() {
    const pm = appState.printModal;
    if (!pm) return;

    const displayItems = pm.autoFill
      ? [...pm.baseWeak, ...pm.fillerWords].slice(0, 16)
      : pm.baseWeak.slice(0, 16);

    const sheetHtml = buildA4SheetHtml(displayItems, pm);

    // 同步寫入專用列印容器（@media print 時獨佔單頁 A4 輸出，確保 100% 不換頁）
    if (elPrintSheetRoot) {
      elPrintSheetRoot.innerHTML = sheetHtml;
    }

    const weakCount = pm.baseWeak.length;
    const needsFillOption = weakCount < 16;
    const confirmDisabled = pm.appliedBatchGreen || weakCount === 0;
    const confirmHighlight = pm.printedOnce && !pm.appliedBatchGreen && weakCount > 0;
    const confirmLabel = pm.appliedBatchGreen
      ? '✔ 已套用綠點 +1'
      : `✅ 已印出（這 ${weakCount} 個弱點詞綠點 +1）`;

    elModalRoot.innerHTML = `
      <div class="modal-sheet modal-print">
        <div class="modal-header no-print">
          <h2 class="modal-title">🖨️ A4 弱點單字表預覽（${displayItems.length}/16 詞）</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
        </div>
        <div class="print-toolbar no-print">
          <div class="print-toggles">
            <button type="button" class="print-toggle-chip ${pm.onlyVery ? 'active' : ''}" data-modal-action="print-toggle-only-very">
              ${pm.onlyVery ? '🔴 只印非常不熟' : '🚩 印全部弱點'}
            </button>
            <button type="button" class="print-toggle-chip ${pm.showKanji ? 'active' : ''}" data-modal-action="print-toggle-kanji">
              ${pm.showKanji ? '✓' : '○'} 顯示漢字
            </button>
            <button type="button" class="print-toggle-chip ${pm.showMeaning ? 'active' : ''}" data-modal-action="print-toggle-meaning">
              ${pm.showMeaning ? '✓' : '○'} 顯示中文意思
            </button>
            <button type="button" class="print-toggle-chip ${pm.mono ? 'active' : ''}" data-modal-action="print-toggle-mono">
              ${pm.mono ? '✓' : '○'} 省墨黑白樣式
            </button>
          </div>
          ${
            needsFillOption
              ? `
            <label class="print-fill-row">
              <input type="checkbox" id="print-autofill-checkbox" data-modal-action="print-toggle-fill" ${pm.autoFill ? 'checked' : ''} />
              <span>不足 16 詞（目前 ${weakCount} 詞），自動從近期已學天數隨機補滿</span>
            </label>
          `
              : ''
          }
          <div class="print-actions-row">
            <button type="button" class="btn btn-primary" style="flex:1 1 160px;" data-modal-action="print-now">🖨️ 立即列印 / 存成 PDF</button>
            <button
              type="button"
              class="btn btn-print-confirm ${confirmHighlight ? 'highlight' : ''} ${pm.appliedBatchGreen ? 'applied' : ''}"
              style="flex:1 1 200px;"
              data-modal-action="print-apply-green"
              ${confirmDisabled ? 'disabled' : ''}
            >${confirmLabel}</button>
            <button type="button" class="btn btn-secondary" data-modal-action="close">關閉</button>
          </div>
        </div>
        <div class="print-preview-wrap">
          ${sheetHtml}
        </div>
      </div>
    `;
  }


  return {
    getSortedWeakVocabForPrint,
    refreshPrintWeakBaseList,
    openPrintWeakModal,
    applyPrintBatchGreenPoints,
    renderPrintWeakModal,
  };
}
