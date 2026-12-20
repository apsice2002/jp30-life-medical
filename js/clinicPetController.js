/**
 * 暖木深夜小診所主控模組：
 * - 自動／手動深夜暖燈主題切換（21:00–06:00 自動開啟護眼暖燈模式）
 * - 擬真電子雞日語夥伴互動、餵食、扭蛋、分支進化、打怪支援技充能與戰利品掉落
 * - 《22:00 深夜診所》每日病患 3 回合聽力問診與康復感謝明信片日誌
 */

import { getTodayDateStr } from './storage.js';
import {
  PET_SPECIES,
  PET_FOOD_CATALOG,
  getFoodById,
  getSpeciesById,
  getPetStageMeta,
  computeLivePetVitals,
  renderPetSVG,
  renderClinicDeskBackdropSVG,
} from './petData.js';
import {
  PATIENT_CASES,
  getPatientCaseForDay,
  getPatientCaseById,
  renderPatientPortraitSVG,
} from './clinicStoryData.js';
import {
  playBubblePop,
  playCoinJingle,
  playComboChime,
  playVictoryFanfare,
  playWrongThud,
  spawnConfetti,
} from './sfx.js';

export function resolveEffectiveTheme(themeMode = 'auto', nowDate = new Date()) {
  if (themeMode === 'night') return 'night';
  if (themeMode === 'day') return 'day';
  const h = nowDate.getHours();
  return h >= 21 || h < 6 ? 'night' : 'day';
}

export function getThemeModeLabel(themeMode = 'auto') {
  if (themeMode === 'night') return '🌙 常駐深夜暖燈';
  if (themeMode === 'day') return '☀️ 常駐暖木和紙';
  return '🏮 自動（21:00 暖燈）';
}

export function createClinicPetController(ctx) {
  const {
    appState,
    elModalRoot,
    escapeHtml,
    showToast,
    persistUser,
    touchActivityAndNotify,
    handleSpeakSingle,
    renderTodayTab,
    markInteractiveStudyActivity,
  } = ctx;

  let petShopTab = 'feed'; // 'feed' | 'shop' | 'evo'
  let petBubble = null; // { kana, zh }
  let petBubbleTimer = null;

  function ensurePetState() {
    if (!appState.user.pet || typeof appState.user.pet !== 'object') {
      appState.user.pet = {
        species: 'shiba',
        name: '小柴',
        stage: 0,
        branch: '',
        bond: 0,
        medPoints: 0,
        lifePoints: 0,
        hunger: 85,
        energy: 85,
        lastUpdatedAt: new Date().toISOString(),
        lastPetAt: '',
        inventory: { onigiri: 2, mikan: 1 },
        battleSupportCharges: 1,
      };
    }
    if (!appState.user.pet.inventory || typeof appState.user.pet.inventory !== 'object') {
      appState.user.pet.inventory = {};
    }
    return appState.user.pet;
  }

  function ensureClinicState() {
    if (!appState.user.clinic || typeof appState.user.clinic !== 'object') {
      appState.user.clinic = {
        healedCaseIds: [],
        lastConsultDate: '',
        totalHealed: 0,
      };
    }
    if (!Array.isArray(appState.user.clinic.healedCaseIds)) {
      appState.user.clinic.healedCaseIds = [];
    }
    return appState.user.clinic;
  }

  function isNightTheme() {
    return resolveEffectiveTheme(appState.user.settings?.themeMode || 'auto') === 'night';
  }

  function applyThemeToDocument() {
    if (typeof document === 'undefined') return;
    const eff = resolveEffectiveTheme(appState.user.settings?.themeMode || 'auto');
    document.documentElement.dataset.theme = eff;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', eff === 'night' ? '#182030' : '#0F766E');
    }
  }

  function cycleThemeMode() {
    const order = ['auto', 'night', 'day'];
    const cur = appState.user.settings.themeMode || 'auto';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    appState.user.settings.themeMode = next;
    persistUser();
    applyThemeToDocument();
    showToast(`外觀主題已切換為：${getThemeModeLabel(next)}`);
    return next;
  }

  function syncAndPersistPetDecay() {
    const pet = ensurePetState();
    const live = computeLivePetVitals(pet);
    pet.hunger = live.hunger;
    pet.energy = live.energy;
    pet.lastUpdatedAt = new Date().toISOString();
    return live;
  }

  function showPetBubble(kana, zh) {
    petBubble = { kana, zh };
    if (petBubbleTimer) clearTimeout(petBubbleTimer);
    petBubbleTimer = setTimeout(() => {
      petBubble = null;
      const b = document.getElementById('pet-stage-bubble');
      if (b) b.remove();
    }, 4000);
  }

  function interactWithPet() {
    const pet = ensurePetState();
    const live = syncAndPersistPetDecay();
    const now = Date.now();
    const lastPetMs = pet.lastPetAt ? Date.parse(pet.lastPetAt) : 0;
    const canGainBond = !Number.isFinite(lastPetMs) || now - lastPetMs >= 120000;

    if (canGainBond) {
      pet.bond = (pet.bond || 0) + 6;
      pet.energy = Math.min(100, pet.energy + 4);
      pet.lastPetAt = new Date(now).toISOString();
      persistUser();
      showToast('💖 摸摸夥伴好開心！親密度 +6・元氣 +4');
    } else {
      persistUser();
    }

    const updated = computeLivePetVitals(pet);
    const lines = updated.canEvolve
      ? [{ kana: 'もうすぐ しんか するよ！', zh: '我快要進化囉！快打開養成頁！' }]
      : updated.mood === 'hungry'
        ? [{ kana: 'おなかが すいたよ〜！', zh: '肚子餓了～買個飯糰給我嘛！' }]
        : updated.mood === 'sleepy'
          ? [{ kana: 'ねむいよ…22じに れんしゅう しよう！', zh: '好睏…晚上 22:00 一起練習充電！' }]
          : [
              { kana: 'いっしょに がんばろう！', zh: '我們一起加油！' },
              { kana: 'きょうも いい こえ だね！', zh: '今天的發音也很棒呢！' },
              { kana: 'おだいじに！えらいね！', zh: '保重身體！今天也很努力呢！' },
            ];
    const picked = lines[Math.floor(Math.random() * lines.length)];
    showPetBubble(picked.kana, picked.zh);
    playBubblePop();
    handleSpeakSingle(picked.kana, null);
    if (appState.activeTab === 'today') {
      renderTodayTab();
    }
    return { canGainBond, live: updated };
  }

  function addFoodToInventory(foodId, count = 1) {
    const pet = ensurePetState();
    pet.inventory[foodId] = Math.min(99, (pet.inventory[foodId] || 0) + count);
  }

  function buyPetFood(foodId) {
    const food = getFoodById(foodId);
    if (!food) return { ok: false };
    const coins = appState.user.coins || 0;
    if (coins < food.price) {
      playWrongThud();
      showToast(`日幣不足（還差 ${food.price - coins} 円）！去打怪或看診就能賺到囉 💪`);
      return { ok: false };
    }

    appState.user.coins = coins - food.price;
    const pet = ensurePetState();

    if (food.isGacha) {
      const pool = ['onigiri', 'mikan', 'yakizakana', 'matcha_parfait', 'eiyouzai'];
      const weights = [0.22, 0.24, 0.24, 0.16, 0.14];
      const count = Math.random() < 0.45 ? 3 : 2;
      const drops = [];
      for (let i = 0; i < count; i++) {
        let r = Math.random();
        let pickedId = pool[0];
        for (let k = 0; k < pool.length; k++) {
          r -= weights[k];
          if (r <= 0) {
            pickedId = pool[k];
            break;
          }
        }
        addFoodToInventory(pickedId, 1);
        drops.push(getFoodById(pickedId));
      }
      pet.bond = (pet.bond || 0) + (food.bond || 30);
      playVictoryFanfare();
      persistUser();
      const summary = drops.map((d) => `${d.emoji}${d.nameZh}`).join('、');
      showToast(`🎁 扭蛋開出：${summary}！（親密 +${food.bond}）`, 4200);
      handleSpeakSingle(food.kana, null);
      return { ok: true, drops };
    }

    addFoodToInventory(foodId, 1);
    playCoinJingle();
    persistUser();
    handleSpeakSingle(food.kana, null);
    showToast(`已購入 ${food.emoji} ${food.nameZh}（${food.kana}）！已放進零食袋`);
    return { ok: true, food };
  }

  function feedPetFood(foodId) {
    const food = getFoodById(foodId);
    const pet = ensurePetState();
    if (!food || (pet.inventory[foodId] || 0) <= 0) {
      showToast('零食袋裡沒有這項飼料，先去商店購買吧！');
      return { ok: false };
    }

    syncAndPersistPetDecay();
    pet.inventory[foodId] -= 1;
    if (pet.inventory[foodId] <= 0) delete pet.inventory[foodId];

    pet.hunger = Math.min(100, pet.hunger + (food.hunger || 0));
    pet.energy = Math.min(100, pet.energy + (food.energy || 0));
    pet.bond = (pet.bond || 0) + (food.bond || 0);
    pet.medPoints = (pet.medPoints || 0) + (food.medPts || 0);
    pet.lifePoints = (pet.lifePoints || 0) + (food.lifePts || 0);
    if (food.supportCharges) {
      pet.battleSupportCharges = Math.min(20, (pet.battleSupportCharges || 0) + food.supportCharges);
    }

    const meta = getPetStageMeta(pet);
    showPetBubble(`${food.kana}、おいしい！`, `好好吃！親密度 +${food.bond}`);
    playComboChime(4);
    touchActivityAndNotify();
    persistUser();
    handleSpeakSingle(`${food.kana}、おいしい`, null);

    if (meta.canEvolve) {
      showToast(`✨ ${food.emoji} 餵食成功！夥伴發光了，快點擊「進化／孵化」按鈕！`, 4200);
    } else if (food.supportCharges) {
      showToast(`💊 營養滿分！已充能 1 次打怪支援技「刪去錯選項」（共 ${pet.battleSupportCharges} 次）`, 3800);
    } else {
      showToast(`${food.emoji} 餵了「${food.nameZh}」！飽食 ${pet.hunger}%・元氣 ${pet.energy}%・親密 +${food.bond}`);
    }
    return { ok: true, canEvolve: meta.canEvolve };
  }

  function evolvePet() {
    const pet = ensurePetState();
    const meta = getPetStageMeta(pet);
    if (!meta.canEvolve) {
      showToast(`親密度還差 ${Math.max(0, (meta.nextThreshold || 0) - pet.bond)} 才能進化喔！`);
      return { ok: false };
    }
    pet.stage = Math.min(3, pet.stage + 1);
    if (pet.stage === 3) {
      pet.branch = pet.medPoints >= pet.lifePoints ? 'medical' : 'life';
    }
    pet.hunger = 100;
    pet.energy = 100;
    pet.lastUpdatedAt = new Date().toISOString();

    const nextMeta = getPetStageMeta(pet);
    playVictoryFanfare();
    persistUser();
    handleSpeakSingle(`${nextMeta.kana}に しんか したよ！`, null);
    showToast(`🎉 進化成功！成為「${nextMeta.name}」（${nextMeta.title}）！`, 4500);
    return { ok: true, meta: nextMeta };
  }

  function switchPetSpecies(speciesId) {
    const sp = getSpeciesById(speciesId);
    const pet = ensurePetState();
    if (pet.species === sp.id) return;
    pet.species = sp.id;
    pet.name = sp.defaultName;
    playBubblePop();
    persistUser();
    showToast(`已切換夥伴為 ${sp.emoji} ${sp.label}（${sp.defaultName}）！保留原有親密與進化進度`);
  }

  function getPetBattleBonus() {
    const pet = ensurePetState();
    const meta = getPetStageMeta(pet);
    const perks = meta.perks || {};
    return {
      critSec: perks.critSec || 0,
      extraHeart: perks.extraHeart || 0,
      startUlt: perks.startUlt || 0,
      coinPct: perks.coinPct || 0,
      xpPct: perks.xpPct || 0,
      timerSec: perks.timerSec || 0,
      autoEliminate: perks.autoEliminate || 0,
      supportCharges: pet.battleSupportCharges || 0,
      petLabel: `${meta.species.emoji} ${meta.name}`,
      perkSummary: meta.battlePerkText || '進化至究極體可解鎖專屬被動技能',
    };
  }

  function consumePetSupportCharge() {
    const pet = ensurePetState();
    if ((pet.battleSupportCharges || 0) <= 0) return false;
    pet.battleSupportCharges -= 1;
    persistUser();
    return true;
  }

  function awardBattleFoodDrop(won, isBoss = false) {
    if (!won) return null;
    const pet = ensurePetState();
    const pool = isBoss
      ? ['matcha_parfait', 'eiyouzai', 'yakizakana']
      : ['onigiri', 'onigiri', 'mikan', 'yakizakana'];
    const pickedId = pool[Math.floor(Math.random() * pool.length)];
    addFoodToInventory(pickedId, 1);
    pet.bond = (pet.bond || 0) + (isBoss ? 18 : 10);
    if (Math.random() < 0.5) pet.medPoints = (pet.medPoints || 0) + 1;
    else pet.lifePoints = (pet.lifePoints || 0) + 1;
    persistUser();
    return getFoodById(pickedId);
  }

  function renderClinicPetStageHtml(dayData) {
    const pet = ensurePetState();
    const clinic = ensureClinicState();
    const live = computeLivePetVitals(pet);
    const night = isNightTheme();
    const themeLabel = getThemeModeLabel(appState.user.settings?.themeMode || 'auto');
    const coins = appState.user.coins || 0;
    const totalFoodCount = Object.values(pet.inventory || {}).reduce((acc, n) => acc + (Number(n) || 0), 0);

    const dayNum = dayData?.day || appState.user.currentDay || 1;
    const todayCase = getPatientCaseForDay(dayNum);
    const caseHealed = clinic.healedCaseIds.includes(todayCase.id);

    const bubbleHtml = petBubble
      ? `
        <div id="pet-stage-bubble" class="pet-speech-bubble">
          <div class="pet-bubble-kana">${escapeHtml(petBubble.kana)}</div>
          <div class="pet-bubble-zh">${escapeHtml(petBubble.zh)}</div>
        </div>
      `
      : '';

    const evolveBannerHtml = live.canEvolve
      ? `
        <button type="button" class="pet-evolve-banner" data-action="pet-evolve-stage">
          ✨ <strong>${live.stage === 0 ? '神秘蛋快破殼了！' : '夥伴可以進化囉！'}</strong> 點此見證成長 ➔
        </button>
      `
      : '';

    return `
      <section class="clinic-pet-card" aria-label="暖木深夜小診所與夥伴互動舞台">
        <div class="clinic-top-bar">
          <div class="clinic-brand-pill">
            <span>${night ? '🏮 深夜小診所' : '☀️ 暖木小診所'}</span>
            <span class="clinic-coin-badge">💰 ${coins} 円</span>
          </div>
          <div class="clinic-top-btns">
            <button type="button" class="clinic-mini-btn" data-action="toggle-theme" title="切換深夜暖燈／暖木和紙">${night ? '🌙 暖燈' : '☀️ 和紙'}</button>
            <button type="button" class="clinic-mini-btn" data-action="open-town-fs" title="前往小鎮走動與佈置傢俱">🏘️ 小鎮</button>
            <button type="button" class="clinic-mini-btn" data-action="open-creator" title="角色外型捏臉">🪞 造型</button>
          </div>
        </div>

        <div class="pet-scene-box ${night ? 'is-night' : 'is-day'}">
          ${renderClinicDeskBackdropSVG(night)}
          <div class="pet-stage-info-left">
            <span class="pet-stage-badge">${live.species.emoji} ${escapeHtml(live.name)}</span>
            <div class="pet-stage-sub">${escapeHtml(live.title)}・Lv.${live.stage + 1}</div>
            <div class="pet-status-note">${escapeHtml(live.statusLine)}</div>
          </div>
          <button type="button" class="pet-sprite-btn" data-action="pet-interact" aria-label="摸摸夥伴互動">
            ${renderPetSVG(pet, { mood: live.mood })}
          </button>
          ${bubbleHtml}
        </div>

        ${evolveBannerHtml}

        <div class="pet-vitals-grid">
          <div class="pet-vital-item">
            <div class="pet-vital-label"><span>🍙 飽食</span><span>${live.hunger}%</span></div>
            <div class="pet-vital-track"><div class="pet-vital-fill hunger ${live.hunger <= 30 ? 'low' : ''}" style="width:${live.hunger}%"></div></div>
          </div>
          <div class="pet-vital-item">
            <div class="pet-vital-label"><span>⚡ 元氣</span><span>${live.energy}%</span></div>
            <div class="pet-vital-track"><div class="pet-vital-fill energy ${live.energy <= 32 ? 'low' : ''}" style="width:${live.energy}%"></div></div>
          </div>
          <div class="pet-vital-item">
            <div class="pet-vital-label"><span>💖 親密</span><span>${live.nextThreshold ? `${pet.bond}/${live.nextThreshold}` : 'MAX'}</span></div>
            <div class="pet-vital-track"><div class="pet-vital-fill bond" style="width:${live.stageProgressPct}%"></div></div>
          </div>
        </div>

        <div class="clinic-quick-actions">
          <button type="button" class="clinic-action-btn primary" data-action="open-pet-shop">
            <span>🍙 餵食＆商店 (${totalFoodCount})</span>
            <small>支援技 ×${pet.battleSupportCharges || 0}</small>
          </button>
          <button type="button" class="clinic-action-btn" data-action="open-clinic-log">
            <span>📖 病歷日誌 (${clinic.healedCaseIds.length}/${PATIENT_CASES.length})</span>
            <small>${escapeHtml(themeLabel)}</small>
          </button>
          <button type="button" class="clinic-action-btn" data-action="open-bag">
            <span>🎒 裝備背包</span>
            <small>打怪被動加成</small>
          </button>
        </div>

        <button type="button" class="waiting-room-strip ${caseHealed ? 'healed' : ''}" data-action="open-patient-consult" data-case-id="${escapeHtml(todayCase.id)}">
          <div class="waiting-portrait">${renderPatientPortraitSVG(todayCase)}</div>
          <div class="waiting-body">
            <div class="waiting-tag-row">
              <span class="waiting-badge ${caseHealed ? 'done' : 'new'}">${caseHealed ? '✓ 今日已結案' : '🩺 候診室新病人！'}</span>
              <span class="waiting-reward">報酬 +${todayCase.rewardCoins}円＋飼料</span>
            </div>
            <div class="waiting-title">Day ${todayCase.day}：${escapeHtml(todayCase.name)}（${escapeHtml(todayCase.role)}）</div>
            <div class="waiting-desc">主訴：${escapeHtml(todayCase.chiefComplaint)}・3 回合聽力問診</div>
          </div>
          <span class="waiting-arrow" aria-hidden="true">›</span>
        </button>
      </section>
    `;
  }

  /* ---------- 🍙 夥伴養成＆飼料商店 Modal ---------- */

  function openPetShopModal(initialTab = 'feed') {
    petShopTab = initialTab;
    appState.activeModal = 'pet-shop';
    renderPetShopModal();
    elModalRoot.classList.remove('hidden');
  }

  function renderPetShopModal() {
    const pet = ensurePetState();
    const live = computeLivePetVitals(pet);
    const coins = appState.user.coins || 0;
    const night = isNightTheme();

    let bodyHtml = '';
    if (petShopTab === 'feed') {
      const invEntries = Object.entries(pet.inventory || {}).filter(([, c]) => c > 0);
      bodyHtml =
        invEntries.length > 0
          ? `
            <div class="pet-shop-grid">
              ${invEntries
                .map(([fid, count]) => {
                  const f = getFoodById(fid);
                  if (!f) return '';
                  return `
                    <div class="food-card">
                      <div class="food-card-head">
                        <span class="food-tag">${escapeHtml(f.tag)}</span>
                        <span class="food-count-pill">持有 ×${count}</span>
                      </div>
                      <div class="food-emoji">${f.emoji}</div>
                      <div class="food-kana">${escapeHtml(f.kana)}</div>
                      <div class="food-name">${escapeHtml(f.nameZh)}</div>
                      <div class="food-effect">${escapeHtml(f.effectText)}</div>
                      <div class="food-btns">
                        <button type="button" class="ac-mini-icon-btn" data-modal-action="pet-speak-word" data-text="${escapeHtml(f.kana)}" aria-label="聽發音">🔊</button>
                        <button type="button" class="btn btn-primary" style="flex:1;padding:6px 8px;font-size:12px;" data-modal-action="pet-feed-food" data-food-id="${escapeHtml(f.id)}">餵給牠吃</button>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
          : `
            <div class="empty-state" style="padding:20px 12px;">
              <div class="empty-state-icon">🍙</div>
              <h3 class="empty-state-title">零食袋空空的！</h3>
              <p class="empty-state-desc">快去「🛒 買飼料」分頁用日幣買飯糰或橘子，或打贏怪獸拿免費掉落零食。</p>
              <button type="button" class="btn btn-primary" style="margin-top:8px;" data-modal-action="pet-shop-tab" data-tab="shop">🛒 前往零食商店</button>
            </div>
          `;
    } else if (petShopTab === 'shop') {
      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:12px;color:var(--ink-secondary);">每買一樣都會朗讀日文名稱，邊買邊記單字！</span>
          <span class="clinic-coin-badge">💰 ${coins} 円</span>
        </div>
        <div class="pet-shop-grid">
          ${PET_FOOD_CATALOG.map((f) => {
            const canAfford = coins >= f.price;
            const owned = pet.inventory[f.id] || 0;
            return `
              <div class="food-card">
                <div class="food-card-head">
                  <span class="food-tag">${escapeHtml(f.tag)}</span>
                  ${!f.isGacha ? `<span class="food-count-pill">袋內 ${owned}</span>` : ''}
                </div>
                <div class="food-emoji">${f.emoji}</div>
                <div class="food-kana">${escapeHtml(f.kana)}</div>
                <div class="food-name">${escapeHtml(f.nameZh)}</div>
                <div class="food-effect">${escapeHtml(f.effectText)}</div>
                <div class="food-btns">
                  <button type="button" class="ac-mini-icon-btn" data-modal-action="pet-speak-word" data-text="${escapeHtml(f.kana)}" aria-label="聽發音">🔊</button>
                  <button type="button" class="btn ${canAfford ? 'btn-primary' : 'btn-secondary'}" style="flex:1;padding:6px 8px;font-size:12px;" data-modal-action="pet-buy-food" data-food-id="${escapeHtml(f.id)}">
                    💰 ${f.price} 円
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      const sp = live.species;
      const medTotal = pet.medPoints || 0;
      const lifeTotal = pet.lifePoints || 0;
      const predBranch = medTotal >= lifeTotal ? 'medical' : 'life';
      bodyHtml = `
        <div class="evo-panel">
          <div style="font-size:12.5px;font-weight:800;margin-bottom:6px;">切換夥伴品種（保留原有親密度與進化階段）：</div>
          <div class="pill-group" style="margin-bottom:10px;width:100%;">
            ${PET_SPECIES.map(
              (s) =>
                `<button type="button" class="filter-pill ${s.id === pet.species ? 'active' : ''}" style="flex:1;" data-modal-action="pet-switch-species" data-species="${s.id}">${s.emoji} ${s.label}</button>`
            ).join('')}
          </div>
          <div class="evo-branch-box">
            <div style="font-size:12px;font-weight:800;margin-bottom:4px;">🔮 餵食傾向預覽（目前傾向：${predBranch === 'medical' ? '🩺 醫療系' : '🍵 生活系'}）</div>
            <div class="evo-branch-row">
              <span>🩺 醫療進化值：<strong>${medTotal}</strong>（${escapeHtml(sp.stages[3].medical.name)}）</span>
              <span>🍵 生活進化值：<strong>${lifeTotal}</strong>（${escapeHtml(sp.stages[3].life.name)}）</span>
            </div>
            <div class="evo-perk-card">
              <div><strong>🩺 醫療究極技：</strong>${escapeHtml(sp.stages[3].medical.battlePerkText)}</div>
              <div><strong>🍵 生活究極技：</strong>${escapeHtml(sp.stages[3].life.battlePerkText)}</div>
            </div>
          </div>
          <div style="font-size:11.5px;color:var(--ink-secondary);margin-top:8px;">
            💡 餵「🍊 橘子／💊 營養劑」增加醫療值；餵「🐟 烤鮭魚／🍵 抹茶聖代」增加生活值！
          </div>
        </div>
      `;
    }

    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">${live.species.emoji} 夥伴養成＆飼料商店</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <div class="pet-modal-hero ${night ? 'is-night' : ''}">
            <div class="pet-modal-avatar">${renderPetSVG(pet, { mood: live.mood })}</div>
            <div class="pet-modal-stats">
              <div style="font-size:16px;font-weight:900;">${escapeHtml(live.name)} <span class="pos-mini-tag">${escapeHtml(live.title)}</span></div>
              <div style="font-size:12px;color:var(--ink-secondary);margin:2px 0 6px;">${escapeHtml(live.desc)}</div>
              <div style="font-size:11.5px;font-weight:800;">
                🍙 飽食 ${live.hunger}% ｜ ⚡ 元氣 ${live.energy}% ｜ 💖 親密 ${pet.bond}${live.nextThreshold ? `/${live.nextThreshold}` : ' MAX'}
              </div>
              <div style="font-size:11.5px;color:#0F766E;font-weight:800;margin-top:2px;">
                🔍 打怪支援技充能：${pet.battleSupportCharges || 0} 次
              </div>
              ${
                live.canEvolve
                  ? `<button type="button" class="btn btn-primary btn-block" style="margin-top:8px;padding:7px 10px;" data-modal-action="pet-evolve">✨ 立即${live.stage === 0 ? '破殼孵化' : '進化'}！</button>`
                  : ''
              }
            </div>
          </div>

          <div class="bag-slot-tabs" style="margin-top:10px;">
            <button type="button" class="bag-slot-tab ${petShopTab === 'feed' ? 'active' : ''}" data-modal-action="pet-shop-tab" data-tab="feed">🎒 零食袋餵食</button>
            <button type="button" class="bag-slot-tab ${petShopTab === 'shop' ? 'active' : ''}" data-modal-action="pet-shop-tab" data-tab="shop">🛒 飼料商店</button>
            <button type="button" class="bag-slot-tab ${petShopTab === 'evo' ? 'active' : ''}" data-modal-action="pet-shop-tab" data-tab="evo">🧬 分支與品種</button>
          </div>

          ${bodyHtml}
        </div>
      </div>
    `;
  }

  /* ---------- 🩺《22:00 深夜診所》病患 3 回合聽力問診 Modal ---------- */

  function openPatientConsultModal(caseId) {
    const pCase = getPatientCaseById(caseId) || getPatientCaseForDay(appState.user.currentDay);
    if (!pCase) return;
    appState.activeModal = 'consult';
    appState.consultModal = {
      caseId: pCase.id,
      roundIdx: 0,
      showText: true,
      answered: false,
      selectedIdx: -1,
      correctCount: 0,
      finished: false,
    };
    renderPatientConsultModal();
    elModalRoot.classList.remove('hidden');
    handleSpeakSingle(pCase.rounds[0].patientKana, null);
  }

  function answerPatientConsult(optIdx) {
    const cm = appState.consultModal;
    if (!cm || cm.answered || cm.finished) return;
    const pCase = getPatientCaseById(cm.caseId);
    const round = pCase?.rounds[cm.roundIdx];
    const opt = round?.options[optIdx];
    if (!opt) return;

    cm.answered = true;
    cm.selectedIdx = optIdx;
    markInteractiveStudyActivity?.(15);

    if (opt.isCorrect) {
      cm.correctCount += 1;
      playComboChime(cm.correctCount + 2);
    } else {
      playWrongThud();
    }

    handleSpeakSingle(opt.replyKana, null);
    renderPatientConsultModal();
  }

  function nextPatientConsultStep() {
    const cm = appState.consultModal;
    if (!cm) return;
    const pCase = getPatientCaseById(cm.caseId);
    if (!pCase) return;

    if (cm.roundIdx + 1 < pCase.rounds.length) {
      cm.roundIdx += 1;
      cm.answered = false;
      cm.selectedIdx = -1;
      renderPatientConsultModal();
      handleSpeakSingle(pCase.rounds[cm.roundIdx].patientKana, null);
      return;
    }

    cm.finished = true;
    const clinic = ensureClinicState();
    const pet = ensurePetState();
    const alreadyHealed = clinic.healedCaseIds.includes(pCase.id);
    const rewardFood = getFoodById(pCase.rewardFoodId);

    if (!alreadyHealed) {
      clinic.healedCaseIds.push(pCase.id);
      clinic.totalHealed = Math.max(clinic.totalHealed + 1, clinic.healedCaseIds.length);
      clinic.lastConsultDate = getTodayDateStr();
      appState.user.coins = (appState.user.coins || 0) + pCase.rewardCoins;
      appState.user.xp = (appState.user.xp || 0) + 40;
      pet.bond = (pet.bond || 0) + 18;
      pet.medPoints = (pet.medPoints || 0) + 2;
      if (rewardFood) {
        if (rewardFood.isGacha) {
          addFoodToInventory('matcha_parfait', 1);
          addFoodToInventory('eiyouzai', 1);
        } else {
          addFoodToInventory(rewardFood.id, 1);
        }
      }
      playVictoryFanfare();
      touchActivityAndNotify();
      persistUser();
      cm.justRewarded = true;
    } else {
      // 重溫問診給小額複習獎勵
      appState.user.coins = (appState.user.coins || 0) + 25;
      pet.bond = (pet.bond || 0) + 5;
      playCoinJingle();
      persistUser();
      cm.justRewarded = false;
    }

    renderPatientConsultModal();
    const cf = document.getElementById('consult-confetti');
    if (cf) spawnConfetti(cf, 22);
  }

  function renderPatientConsultModal() {
    const cm = appState.consultModal;
    if (!cm) return;
    const pCase = getPatientCaseById(cm.caseId);
    if (!pCase) return;
    const showKanji = appState.user.settings.showKanji;

    if (cm.finished) {
      const rewardFood = getFoodById(pCase.rewardFoodId);
      elModalRoot.innerHTML = `
        <div class="modal-sheet">
          <div class="modal-header">
            <h2 class="modal-title">🩺 看診完成｜${escapeHtml(pCase.name)}</h2>
            <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
          </div>
          <div class="modal-body" id="consult-confetti" style="position:relative;">
            <div class="postcard-card">
              <div class="postcard-stamp">📮 康復明信片</div>
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                <div style="width:52px;height:52px;flex-shrink:0;">${renderPatientPortraitSVG(pCase)}</div>
                <div>
                  <div style="font-size:15px;font-weight:900;">${escapeHtml(pCase.postcardTitle)}</div>
                  <div style="font-size:12px;color:var(--ink-secondary);">答對 ${cm.correctCount}/${pCase.rounds.length} 題｜來自 ${escapeHtml(pCase.name)}</div>
                </div>
              </div>
              <div class="postcard-msg">
                <div style="font-family:var(--font-jp);font-weight:800;font-size:15px;">${escapeHtml(showKanji ? pCase.postcardJa : pCase.postcardKana)}</div>
                <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:4px;">${escapeHtml(pCase.postcardZh)}</div>
              </div>
              <button type="button" class="btn btn-secondary" style="padding:5px 12px;font-size:12px;margin-top:8px;" data-modal-action="pet-speak-word" data-text="${escapeHtml(pCase.postcardKana)}">🔊 聽病人感謝語音</button>
            </div>

            <div class="consult-reward-box">
              ${
                cm.justRewarded
                  ? `🎉 獲得診療費 <strong>+${pCase.rewardCoins} 円</strong>・<strong>+40 XP</strong>・夥伴親密 <strong>+18</strong>${rewardFood ? `・免費飼料 <strong>${rewardFood.emoji} ${rewardFood.nameZh}</strong>` : ''}！`
                  : `✨ 溫習完成！獲得複習小費 <strong>+25 円</strong>・夥伴親密 <strong>+5</strong>`
              }
            </div>

            <div style="display:flex;gap:8px;margin-top:12px;">
              <button type="button" class="btn btn-primary" style="flex:1;" data-modal-action="consult-open-shop">🍙 去餵夥伴</button>
              <button type="button" class="btn btn-secondary" style="flex:1;" data-modal-action="close">返回診所</button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const round = pCase.rounds[cm.roundIdx];
    const chosenOpt = cm.answered ? round.options[cm.selectedIdx] : null;
    const jpText = showKanji ? round.patientJa : round.patientKana;

    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">🩺 深夜診所｜第 ${cm.roundIdx + 1}/${pCase.rounds.length} 回合</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <div class="consult-patient-head">
            <div style="width:58px;height:58px;flex-shrink:0;">${renderPatientPortraitSVG(pCase)}</div>
            <div style="flex:1;min-width:0;">
              <div style="font-size:15.5px;font-weight:900;">${escapeHtml(pCase.name)}（${escapeHtml(pCase.role)}）</div>
              <div style="font-size:12px;color:var(--ink-secondary);">主訴：${escapeHtml(pCase.chiefComplaint)}</div>
            </div>
          </div>

          <div class="consult-dialog-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
              <button type="button" class="btn btn-primary" style="padding:5px 11px;font-size:12px;" data-modal-action="consult-replay">🔊 聽病人說話</button>
              <button type="button" class="print-toggle-chip ${cm.showText ? 'active' : ''}" data-modal-action="consult-toggle-mask">${cm.showText ? '👁 顯示字幕' : '🙈 盲聽遮罩'}</button>
            </div>
            ${
              cm.showText || cm.answered
                ? `
                  <div class="consult-jp">${escapeHtml(jpText)}</div>
                  <div class="consult-zh">${escapeHtml(round.patientZh)}</div>
                `
                : `<div class="consult-hidden-hint">👂 先專心盲聽一次，再點右上角看字幕或直接作答！</div>`
            }
          </div>

          <div class="consult-q-label">❓ ${escapeHtml(round.question)}</div>
          <div class="consult-opts">
            ${round.options
              .map((opt, idx) => {
                let cls = '';
                if (cm.answered) {
                  if (opt.isCorrect) cls = 'correct';
                  else if (idx === cm.selectedIdx) cls = 'wrong';
                }
                return `
                  <button type="button" class="comp-opt-btn ${cls}" data-modal-action="consult-answer" data-idx="${idx}" ${cm.answered ? 'disabled' : ''}>
                    ${escapeHtml(opt.label)}
                  </button>
                `;
              })
              .join('')}
          </div>

          ${
            cm.answered && chosenOpt
              ? `
                <div class="n5-explain-box ${chosenOpt.isCorrect ? '' : 'wrong'}" style="margin-top:10px;">
                  <strong>${chosenOpt.isCorrect ? '✅ 診斷正確！' : '💡 下次可以這樣說：'}</strong> ${escapeHtml(chosenOpt.feedback)}<br/>
                  <span style="font-size:12px;color:var(--ink-secondary);">病人回應：「${escapeHtml(chosenOpt.replyJa)}」</span>
                </div>
                <button type="button" class="btn btn-primary btn-block" style="margin-top:10px;" data-modal-action="consult-next">
                  ${cm.roundIdx + 1 < pCase.rounds.length ? '下一回合 ➔' : '完成看診・領診療費 📮'}
                </button>
              `
              : ''
          }
        </div>
      </div>
    `;
  }

  /* ---------- 📖 深夜診所病歷康復日誌 Modal ---------- */

  function openClinicLogModal() {
    appState.activeModal = 'clinic-log';
    renderClinicLogModal();
    elModalRoot.classList.remove('hidden');
  }

  function renderClinicLogModal() {
    const clinic = ensureClinicState();
    const healedSet = new Set(clinic.healedCaseIds);

    elModalRoot.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-header">
          <h2 class="modal-title">📖 深夜診所病歷日誌（${healedSet.size}/${PATIENT_CASES.length}）</h2>
          <button type="button" class="modal-close-btn" data-modal-action="close" aria-label="關閉">✕</button>
        </div>
        <div class="modal-body">
          <p class="setting-hint" style="margin-top:0;margin-bottom:10px;">
            每位看診過的病人都會寄來康復感謝明信片與免費飼料。點開任意病例都能再次聽力問診溫習！
          </p>
          <div class="clinic-log-list">
            ${PATIENT_CASES.map((c) => {
              const done = healedSet.has(c.id);
              const rf = getFoodById(c.rewardFoodId);
              return `
                <div class="clinic-log-item ${done ? 'done' : ''}">
                  <div style="width:46px;height:46px;flex-shrink:0;">${renderPatientPortraitSVG(c)}</div>
                  <div style="flex:1;min-width:0;">
                    <div style="font-size:13.5px;font-weight:900;">Day ${c.day}｜${escapeHtml(c.name)} ${done ? '<span class="pos-mini-tag" style="background:#DCFCE7;color:#15803D;">✓ 已康復</span>' : ''}</div>
                    <div style="font-size:11.5px;color:var(--ink-secondary);">${done ? `「${escapeHtml(c.postcardZh)}」` : `主訴：${escapeHtml(c.chiefComplaint)}（+${c.rewardCoins}円${rf ? `・${rf.emoji}` : ''}）`}</div>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:4px;">
                    <button type="button" class="ac-mini-icon-btn" data-modal-action="log-start-consult" data-case-id="${escapeHtml(c.id)}">${done ? '重溫' : '開診'}</button>
                    ${done ? `<button type="button" class="ac-mini-icon-btn" data-modal-action="log-speak-postcard" data-text="${escapeHtml(c.postcardKana)}">🔊</button>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function handleClinicPetModalAction(act, el) {
    if (act === 'pet-shop-tab') {
      petShopTab = el.dataset.tab || 'feed';
      renderPetShopModal();
      return true;
    }
    if (act === 'pet-buy-food') {
      buyPetFood(el.dataset.foodId);
      renderPetShopModal();
      if (appState.activeTab === 'today') renderTodayTab();
      return true;
    }
    if (act === 'pet-feed-food') {
      feedPetFood(el.dataset.foodId);
      renderPetShopModal();
      if (appState.activeTab === 'today') renderTodayTab();
      return true;
    }
    if (act === 'pet-evolve') {
      const res = evolvePet();
      renderPetShopModal();
      if (res.ok) {
        const sheet = elModalRoot.querySelector('.modal-body');
        if (sheet) spawnConfetti(sheet, 26);
        if (appState.activeTab === 'today') renderTodayTab();
      }
      return true;
    }
    if (act === 'pet-switch-species') {
      switchPetSpecies(el.dataset.species);
      renderPetShopModal();
      if (appState.activeTab === 'today') renderTodayTab();
      return true;
    }
    if (act === 'pet-speak-word') {
      handleSpeakSingle(el.dataset.text, el);
      return true;
    }
    if (act === 'consult-replay' && appState.consultModal) {
      const pCase = getPatientCaseById(appState.consultModal.caseId);
      const r = pCase?.rounds[appState.consultModal.roundIdx];
      if (r) handleSpeakSingle(r.patientKana, el);
      return true;
    }
    if (act === 'consult-toggle-mask' && appState.consultModal) {
      appState.consultModal.showText = !appState.consultModal.showText;
      renderPatientConsultModal();
      return true;
    }
    if (act === 'consult-answer' && appState.consultModal) {
      answerPatientConsult(Number(el.dataset.idx));
      return true;
    }
    if (act === 'consult-next' && appState.consultModal) {
      nextPatientConsultStep();
      return true;
    }
    if (act === 'consult-open-shop') {
      openPetShopModal('feed');
      return true;
    }
    if (act === 'log-start-consult') {
      openPatientConsultModal(el.dataset.caseId);
      return true;
    }
    if (act === 'log-speak-postcard') {
      handleSpeakSingle(el.dataset.text, el);
      return true;
    }
    return false;
  }

  return {
    applyThemeToDocument,
    cycleThemeMode,
    getThemeModeLabel,
    interactWithPet,
    buyPetFood,
    feedPetFood,
    evolvePet,
    switchPetSpecies,
    getPetBattleBonus,
    consumePetSupportCharge,
    awardBattleFoodDrop,
    renderClinicPetStageHtml,
    openPetShopModal,
    renderPetShopModal,
    openPatientConsultModal,
    renderPatientConsultModal,
    openClinicLogModal,
    renderClinicLogModal,
    handleClinicPetModalAction,
  };
}
