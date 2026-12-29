/**
 * 記憶法與配圖回饋控制器（純前端 localStorage 保存）
 * - 每字可標記對記憶法敘述／圖片不滿意的原因與自訂建議
 * - 集中於「回饋箱」一鍵複製成 Markdown，方便貼回對話統一修改
 * - 點擊記憶法小圖可放大檢視並直接回饋
 */

import { getMnemonicImageUrl } from './mnemonicMedia.js';
import { playBubblePop } from './sfx.js';

export const MNEMONIC_FEEDBACK_REASONS = [
  { id: 'text', label: '📝 記憶法不好記／不順' },
  { id: 'image', label: '🎨 圖片不貼切／不夠誇張' },
  { id: 'garbled', label: '🚫 圖片有亂碼文字' },
  { id: 'idea', label: '💡 想換一種聯想方向' },
];

const REASON_LABEL_MAP = Object.fromEntries(MNEMONIC_FEEDBACK_REASONS.map((r) => [r.id, r.label]));

async function copyTextSafe(text) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function formatFeedbackExportText(entries, findVocabById) {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) return '';
  const lines = [
    `以下是我對記憶法與配圖的回饋（共 ${list.length} 筆），請幫我統一調整：`,
    '',
  ];
  list.forEach(([id, fb], idx) => {
    const v = typeof findVocabById === 'function' ? findVocabById(id) : null;
    const dayStr = v?.day ? `Day ${v.day}` : '未知天數';
    const wordStr = v
      ? `${v.kana}${v.kanji && v.kanji !== v.kana ? `（${v.kanji}）` : ''}＝${v.meaning}`
      : '(找不到單字資料)';
    const reasons = Array.isArray(fb?.reasons)
      ? fb.reasons.map((r) => REASON_LABEL_MAP[r] || r).join('、')
      : '';
    const hasImg = getMnemonicImageUrl(id) ? '已有圖' : '尚未生圖';
    lines.push(`${idx + 1}. **${id}**（${dayStr}）｜${wordStr}`);
    lines.push(`   - 問題類型：${reasons || '自訂建議'}`);
    if (v?.memoryTip) {
      lines.push(`   - 目前記憶法：${v.memoryTip}`);
    }
    lines.push(`   - 配圖狀態：${hasImg}`);
    if (fb?.comment && fb.comment.trim()) {
      lines.push(`   - 我的建議：${fb.comment.trim()}`);
    }
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function createMnemonicFeedbackController(ctx) {
  const {
    appState,
    elModalRoot,
    escapeHtml,
    showToast,
    persistUser,
    findVocabById,
    handleSpeakSingle,
    closeModal,
    renderCurrentTab,
    loadAllAvailableDays,
  } = ctx;

  let clearConfirmArmed = false;

  function ensureFeedbackMap() {
    if (!appState.user.mnemonicFeedback || typeof appState.user.mnemonicFeedback !== 'object') {
      appState.user.mnemonicFeedback = {};
    }
    return appState.user.mnemonicFeedback;
  }

  function getMnemonicFeedback(vocabId) {
    if (!vocabId) return null;
    const map = ensureFeedbackMap();
    return map[vocabId] || null;
  }

  function hasMnemonicFeedback(vocabId) {
    return Boolean(getMnemonicFeedback(vocabId));
  }

  function getMnemonicFeedbackCount() {
    return Object.keys(ensureFeedbackMap()).length;
  }

  function saveMnemonicFeedback(vocabId, { reasons = [], comment = '' } = {}) {
    if (!vocabId) return { ok: false };
    const map = ensureFeedbackMap();
    const validIds = new Set(MNEMONIC_FEEDBACK_REASONS.map((r) => r.id));
    const cleanReasons = [...new Set((Array.isArray(reasons) ? reasons : []).filter((r) => validIds.has(r)))];
    const cleanComment = String(comment || '').trim().slice(0, 300);
    if (cleanReasons.length === 0 && !cleanComment) {
      delete map[vocabId];
      persistUser();
      return { ok: true, deleted: true };
    }
    map[vocabId] = {
      reasons: cleanReasons,
      comment: cleanComment,
      updatedAt: new Date().toISOString(),
    };
    persistUser();
    return { ok: true, entry: map[vocabId] };
  }

  function deleteMnemonicFeedback(vocabId) {
    if (!vocabId) return false;
    const map = ensureFeedbackMap();
    if (!(vocabId in map)) return false;
    delete map[vocabId];
    persistUser();
    return true;
  }

  function clearAllMnemonicFeedback() {
    appState.user.mnemonicFeedback = {};
    clearConfirmArmed = false;
    persistUser();
  }

  function getModalRoot() {
    return elModalRoot || (typeof document !== 'undefined' ? document.getElementById('modal-root') : null);
  }

  function openMnemonicImageZoomModal(vocabId) {
    const v = findVocabById(vocabId);
    const imgUrl = getMnemonicImageUrl(vocabId);
    if (!v || !imgUrl) {
      openMnemonicFeedbackModal(vocabId);
      return;
    }
    const modalRoot = getModalRoot();
    if (!modalRoot) return;
    appState.activeModal = 'mnemonic-zoom';
    const hasFb = hasMnemonicFeedback(vocabId);
    const kanjiLine =
      v.kanji && v.kanji !== v.kana ? `<div class="mn-zoom-kanji">${escapeHtml(v.kanji)}</div>` : '';

    modalRoot.innerHTML = `
      <div class="modal-sheet mn-zoom-sheet">
        <div class="modal-header">
          <h2 class="modal-title">🎨 誇張記憶圖</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body mn-zoom-body">
          <div class="mn-zoom-img-wrap">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(v.kana)} 記憶圖" class="mn-zoom-img" />
          </div>
          <div class="mn-zoom-word">
            <div class="mn-zoom-kana">${escapeHtml(v.kana)}</div>
            ${kanjiLine}
            <div class="mn-zoom-meaning">${escapeHtml(v.meaning)}</div>
          </div>
          ${
            v.memoryTip
              ? `<div class="mn-zoom-tip"><strong>🧠 記憶法：</strong>${escapeHtml(v.memoryTip)}</div>`
              : ''
          }
          <div class="mn-zoom-actions">
            <button type="button" class="btn btn-primary" data-modal-action="mn-speak" data-text="${escapeHtml(v.kana)}" data-id="${escapeHtml(v.id)}">🔊 朗讀</button>
            <button type="button" class="btn btn-secondary ${hasFb ? 'mn-fb-active-btn' : ''}" data-modal-action="mn-open-feedback" data-id="${escapeHtml(v.id)}">
              ${hasFb ? '📝 已回饋（編輯）' : '📝 回饋此圖／記憶法'}
            </button>
          </div>
        </div>
      </div>
    `;
    modalRoot.classList.remove('hidden');
    playBubblePop();
  }

  function renderFeedbackModal() {
    const draft = appState.mnemonicFeedbackDraft;
    if (!draft) return;
    const v = findVocabById(draft.vocabId);
    const modalRoot = getModalRoot();
    if (!modalRoot) return;
    const imgUrl = getMnemonicImageUrl(draft.vocabId);
    const existing = getMnemonicFeedback(draft.vocabId);
    const hubCount = getMnemonicFeedbackCount();

    const chipsHtml = MNEMONIC_FEEDBACK_REASONS.map((r) => {
      const active = draft.reasons.includes(r.id);
      return `<button type="button" class="mn-fb-chip ${active ? 'active' : ''}" data-modal-action="mn-toggle-reason" data-reason="${r.id}" aria-pressed="${active}">${escapeHtml(r.label)}</button>`;
    }).join('');

    const previewHtml = imgUrl
      ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(v?.kana || '')}" class="mn-fb-thumb" />`
      : `<div class="mn-fb-noimg">尚未生圖<br/>可先填建議</div>`;

    modalRoot.innerHTML = `
      <div class="modal-sheet mn-fb-sheet">
        <div class="modal-header">
          <h2 class="modal-title">📝 回饋記憶法／圖片</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <div class="mn-fb-word-card">
            ${previewHtml}
            <div class="mn-fb-word-info">
              <div class="mn-fb-kana">${escapeHtml(v?.kana || draft.vocabId)} ${v?.kanji && v.kanji !== v.kana ? `<span class="mn-fb-kanji">（${escapeHtml(v.kanji)}）</span>` : ''}</div>
              <div class="mn-fb-meaning">${escapeHtml(v?.meaning || '')}</div>
              ${v?.memoryTip ? `<div class="mn-fb-tip">🧠 ${escapeHtml(v.memoryTip)}</div>` : ''}
            </div>
          </div>

          <div class="mn-fb-section-label">哪裡不滿意？（可複選）</div>
          <div class="mn-fb-chips">
            ${chipsHtml}
          </div>

          <div class="mn-fb-section-label">希望怎麼改？（選填，最多 300 字）</div>
          <textarea id="mn-feedback-comment" class="mn-fb-textarea" maxlength="300" rows="3" placeholder="例如：諧音可以改成台灣更常用的詞、圖片主角拿更大塊的阿給…">${escapeHtml(draft.comment || '')}</textarea>

          <div class="mn-fb-actions">
            <button type="button" class="btn btn-primary btn-block" data-modal-action="mn-save-feedback">💾 儲存回饋</button>
            ${
              existing
                ? `<button type="button" class="btn btn-danger-outline btn-block" data-modal-action="mn-delete-feedback" data-id="${escapeHtml(draft.vocabId)}">🗑️ 移除此筆回饋</button>`
                : ''
            }
            <button type="button" class="btn btn-secondary btn-block" data-modal-action="mn-open-hub">
              📋 查看／匯出全部回饋（${hubCount} 筆）
            </button>
          </div>
        </div>
      </div>
    `;
    modalRoot.classList.remove('hidden');
  }

  function openMnemonicFeedbackModal(vocabId) {
    if (!vocabId) return;
    const existing = getMnemonicFeedback(vocabId);
    appState.mnemonicFeedbackDraft = {
      vocabId,
      reasons: existing ? [...existing.reasons] : [],
      comment: existing ? existing.comment || '' : '',
    };
    appState.activeModal = 'mnemonic-feedback';
    renderFeedbackModal();
    playBubblePop();
  }

  function renderFeedbackHubModal() {
    const modalRoot = getModalRoot();
    if (!modalRoot) return;
    const map = ensureFeedbackMap();
    const entries = Object.entries(map).sort((a, b) =>
      String(b[1]?.updatedAt || '').localeCompare(String(a[1]?.updatedAt || ''))
    );

    const listHtml =
      entries.length === 0
        ? `<div class="mn-hub-empty">目前還沒有回饋紀錄 🎉<br/>滑單字時看到不順的記憶法或圖片，點「📝 回饋」就能先記在這裡！</div>`
        : entries
            .map(([id, fb]) => {
              const v = findVocabById(id);
              const imgUrl = getMnemonicImageUrl(id);
              const reasonTags = (fb?.reasons || [])
                .map((r) => `<span class="mn-hub-tag">${escapeHtml(REASON_LABEL_MAP[r] || r)}</span>`)
                .join('');
              return `
                <div class="mn-hub-item">
                  <div class="mn-hub-item-head">
                    ${imgUrl ? `<img src="${escapeHtml(imgUrl)}" alt="" class="mn-hub-thumb" />` : ''}
                    <div class="mn-hub-info">
                      <div class="mn-hub-title">
                        <span class="day-mini-tag">${v?.day ? `D${v.day}` : id}</span>
                        <strong>${escapeHtml(v?.kana || id)}</strong>
                        <span>${escapeHtml(v?.meaning || '')}</span>
                      </div>
                      <div class="mn-hub-tags">${reasonTags}</div>
                      ${fb?.comment ? `<div class="mn-hub-comment">💬 ${escapeHtml(fb.comment)}</div>` : ''}
                    </div>
                  </div>
                  <div class="mn-hub-item-actions">
                    <button type="button" class="mn-hub-mini-btn" data-modal-action="mn-open-feedback" data-id="${escapeHtml(id)}">✏️ 編輯</button>
                    <button type="button" class="mn-hub-mini-btn danger" data-modal-action="mn-hub-delete" data-id="${escapeHtml(id)}">移除</button>
                  </div>
                </div>
              `;
            })
            .join('');

    modalRoot.innerHTML = `
      <div class="modal-sheet mn-hub-sheet">
        <div class="modal-header">
          <h2 class="modal-title">📋 記憶法／圖片回饋箱（${entries.length}）</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          ${
            entries.length > 0
              ? `
            <div class="mn-hub-top-actions">
              <button type="button" class="btn btn-primary btn-block" data-modal-action="mn-copy-all">
                📋 一鍵複製全部回饋（貼回對話統一修改）
              </button>
              <button type="button" class="btn btn-danger-outline btn-block ${clearConfirmArmed ? 'is-confirming' : ''}" data-modal-action="mn-clear-all">
                ${clearConfirmArmed ? '⚠️ 再點一次確定清空全部回饋' : '🧹 清空全部回饋'}
              </button>
            </div>
          `
              : ''
          }
          <div class="mn-hub-list">${listHtml}</div>
        </div>
      </div>
    `;
    modalRoot.classList.remove('hidden');
  }

  async function openMnemonicFeedbackHubModal() {
    clearConfirmArmed = false;
    if (typeof loadAllAvailableDays === 'function') {
      await loadAllAvailableDays();
    }
    appState.mnemonicFeedbackDraft = null;
    appState.activeModal = 'mnemonic-feedback-hub';
    renderFeedbackHubModal();
    playBubblePop();
  }

  function syncDraftCommentFromDom() {
    const draft = appState.mnemonicFeedbackDraft;
    if (!draft || typeof document === 'undefined') return;
    const ta = document.getElementById('mn-feedback-comment');
    if (ta) draft.comment = ta.value;
  }

  async function handleMnemonicModalAction(act, el) {
    if (!act || !act.startsWith('mn-')) return false;

    if (act === 'mn-speak') {
      const text = el.dataset.text || '';
      if (text && typeof handleSpeakSingle === 'function') {
        handleSpeakSingle(text, { vocabId: el.dataset.id || '' });
      }
      return true;
    }

    if (act === 'mn-open-zoom') {
      openMnemonicImageZoomModal(el.dataset.id || '');
      return true;
    }

    if (act === 'mn-open-feedback') {
      openMnemonicFeedbackModal(el.dataset.id || '');
      return true;
    }

    if (act === 'mn-toggle-reason' && appState.mnemonicFeedbackDraft) {
      syncDraftCommentFromDom();
      const reason = el.dataset.reason;
      const list = appState.mnemonicFeedbackDraft.reasons;
      const idx = list.indexOf(reason);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(reason);
      renderFeedbackModal();
      return true;
    }

    if (act === 'mn-save-feedback' && appState.mnemonicFeedbackDraft) {
      syncDraftCommentFromDom();
      const { vocabId, reasons, comment } = appState.mnemonicFeedbackDraft;
      const res = saveMnemonicFeedback(vocabId, { reasons, comment });
      if (res.deleted) {
        showToast('未選擇問題或填寫建議，已移除此筆回饋');
      } else {
        showToast(`✅ 已記錄回饋！目前回饋箱共 ${getMnemonicFeedbackCount()} 筆`);
      }
      closeModal?.();
      await renderCurrentTab?.();
      return true;
    }

    if (act === 'mn-delete-feedback') {
      const id = el.dataset.id || appState.mnemonicFeedbackDraft?.vocabId || '';
      deleteMnemonicFeedback(id);
      showToast('已移除此筆回饋');
      closeModal?.();
      await renderCurrentTab?.();
      return true;
    }

    if (act === 'mn-open-hub') {
      await openMnemonicFeedbackHubModal();
      return true;
    }

    if (act === 'mn-hub-delete') {
      const id = el.dataset.id || '';
      clearConfirmArmed = false;
      deleteMnemonicFeedback(id);
      showToast('已移除此筆回饋');
      renderFeedbackHubModal();
      return true;
    }

    if (act === 'mn-copy-all') {
      const entries = Object.entries(ensureFeedbackMap());
      const md = formatFeedbackExportText(entries, findVocabById);
      if (!md) {
        showToast('目前沒有可複製的回饋');
        return true;
      }
      const ok = await copyTextSafe(md);
      showToast(
        ok ? `📋 已複製 ${entries.length} 筆回饋！直接貼回對話就能統一修改` : '複製失敗，請手動選取',
        3600
      );
      return true;
    }

    if (act === 'mn-clear-all') {
      if (!clearConfirmArmed) {
        clearConfirmArmed = true;
        renderFeedbackHubModal();
        showToast('再點一次即可清空全部回饋');
        return true;
      }
      clearAllMnemonicFeedback();
      renderFeedbackHubModal();
      showToast('🧹 已清空全部記憶法回饋紀錄');
      return true;
    }

    return false;
  }

  return {
    getMnemonicFeedback,
    hasMnemonicFeedback,
    getMnemonicFeedbackCount,
    saveMnemonicFeedback,
    deleteMnemonicFeedback,
    clearAllMnemonicFeedback,
    openMnemonicImageZoomModal,
    openMnemonicFeedbackModal,
    openMnemonicFeedbackHubModal,
    handleMnemonicModalAction,
  };
}
