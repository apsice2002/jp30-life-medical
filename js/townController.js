/**
 * 動物森友會 3D 微縮診所＆小鎮沙盒控制器（自由走動、圓形搖桿、傢俱拖曳與全螢幕橫幅模式）
 */

import {
  getLevelInfo,
  getActiveTitle,
  pickAdventurerLine,
  renderVillagerSVG,
  renderBuddySpriteSVG,
} from './adventurer.js';
import { playFootstep, playFurniturePlace, playBubblePop } from './sfx.js';
import { getFurnitureById, renderFurnitureSVG, renderZoneBackdropSVG } from './town.js';

export function createTownController(ctx) {
  const {
    appState,
    elTownFsRoot,
    escapeHtml,
    persistUser,
    handleSpeakSingle,
    renderTodayTab,
  } = ctx;

  /* ==========================================================================
     動物森友會 3D 箱庭沙盒：自由走動、夥伴跟隨、傢俱擺設與互動引擎
     ========================================================================== */

  function getCurrentZone() {
    return appState.user.town?.currentZone === 'town' ? 'town' : 'clinic';
  }

  function getZonePlacements(zone = getCurrentZone()) {
    return appState.user.town.placements[zone] || [];
  }

  function getUnplacedOwnedFurniture() {
    const placedSet = new Set([
      ...(appState.user.town.placements.clinic || []).map((p) => p.itemId),
      ...(appState.user.town.placements.town || []).map((p) => p.itemId),
    ]);
    return appState.user.town.ownedFurnitureIds
      .filter((id) => !placedSet.has(id))
      .map((id) => getFurnitureById(id))
      .filter(Boolean);
  }

  function getActiveTownStageEl() {
    if (appState.townFullscreen) {
      return document.getElementById('ac-fs-stage');
    }
    return document.getElementById('ac-stage-frame');
  }

  /**
   * 將螢幕點擊／拖曳座標換算成舞台內的百分比座標（自動支援手機 90° 橫幅旋轉）
   */
  function getStagePercentCoords(clientX, clientY, stageEl) {
    const rect = stageEl.getBoundingClientRect();
    const isRotated = Boolean(stageEl.closest('.ac-fs-viewport.is-rotated'));
    if (isRotated) {
      const xPct = ((clientY - rect.top) / Math.max(1, rect.height)) * 100;
      const yPct = ((rect.right - clientX) / Math.max(1, rect.width)) * 100;
      return { xPct, yPct, visualW: rect.height, visualH: rect.width };
    }
    const xPct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const yPct = ((clientY - rect.top) / Math.max(1, rect.height)) * 100;
    return { xPct, yPct, visualW: rect.width, visualH: rect.height };
  }

  /**
   * 依傢俱寬高動態夾緊於安全邊界內，防止任何物件超出舞台或遮擋頂部 HUD
   */
  function clampFurniturePos(xPct, yPct, itemMeta, visualW, visualH) {
    const halfWPct = itemMeta ? ((itemMeta.w * 0.5) / Math.max(240, visualW)) * 100 : 8;
    const minX = Math.max(10, Math.min(26, halfWPct + 2));
    const maxX = 100 - minX;
    const topHPct = itemMeta ? ((itemMeta.h * 0.85) / Math.max(200, visualH)) * 100 : 18;
    const minY = Math.max(46, Math.min(58, topHPct + 14));
    const maxY = 89;
    return {
      x: +Math.max(minX, Math.min(maxX, xPct)).toFixed(1),
      y: +Math.max(minY, Math.min(maxY, yPct)).toFixed(1),
    };
  }

  function showStageBubble({ tag = '', kana = '', zh = '' }) {
    appState.advBubble = { tag, kana, zh };
    const stage = getActiveTownStageEl();
    if (!stage) return;
    let bubbleEl = stage.querySelector('.ac-stage-bubble');
    if (!bubbleEl) {
      bubbleEl = document.createElement('div');
      bubbleEl.className = 'ac-stage-bubble';
      bubbleEl.dataset.action = 'dismiss-stage-bubble';
      stage.appendChild(bubbleEl);
    }
    bubbleEl.innerHTML = `
      ${tag ? `<span class="ac-bubble-tag">${escapeHtml(tag)}</span>` : ''}
      <div class="ac-bubble-jp">🔊 ${escapeHtml(kana)}</div>
      <div class="ac-bubble-zh">${escapeHtml(zh)}</div>
    `;
  }

  function inspectFurnitureItem(itemId, furnNodeEl = null) {
    const furn = getFurnitureById(itemId);
    if (!furn) return;
    const showKanji = appState.user.settings.showKanji;
    const titleLabel =
      showKanji && furn.kanji ? `${furn.kanji}（${furn.kana}）＝ ${furn.meaning}` : `${furn.kana} ＝ ${furn.meaning}`;

    playBubblePop();
    if (furnNodeEl) {
      furnNodeEl.classList.remove('ac-furn-pop');
      void furnNodeEl.offsetWidth;
      furnNodeEl.classList.add('ac-furn-pop');
    }
    showStageBubble({
      tag: titleLabel,
      kana: furn.phraseKana,
      zh: furn.phraseZh,
    });
    handleSpeakSingle(furn.kana, null);
  }

  function inspectNearestFurniture() {
    const zone = getCurrentZone();
    const pos = appState.user.town.playerPos[zone];
    const placements = getZonePlacements(zone);
    if (placements.length === 0) {
      triggerVillagerGreeting();
      return;
    }
    let best = null;
    let bestDist = Infinity;
    for (const p of placements) {
      const d = Math.hypot(p.x - pos.x, p.y - pos.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    const stage = getActiveTownStageEl();
    if (best && bestDist <= 28) {
      const el = stage?.querySelector(`.ac-furn-node[data-uid="${best.uid}"]`);
      inspectFurnitureItem(best.itemId, el);
    } else {
      triggerVillagerGreeting();
    }
  }

  function triggerVillagerGreeting() {
    const now = Date.now();
    appState.advTapTimestamps = appState.advTapTimestamps.filter((ts) => now - ts < 3500);
    appState.advTapTimestamps.push(now);

    const line = pickAdventurerLine({
      rapidTapCount: appState.advTapTimestamps.length,
    });
    if (line.isEasterEgg) {
      appState.advTapTimestamps = [];
    }

    appState.advMood = line.mood || 'happy';
    const stage = getActiveTownStageEl();
    const innerEl = stage?.querySelector('.ac-actor-inner');
    if (innerEl) {
      innerEl.innerHTML = renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, {
        mood: appState.advMood,
      });
    }
    if (appState.advMoodTimer) {
      clearTimeout(appState.advMoodTimer);
    }
    appState.advMoodTimer = setTimeout(() => {
      appState.advMood = 'normal';
      appState.advMoodTimer = null;
      const activeStage = getActiveTownStageEl();
      const curInner = activeStage?.querySelector('.ac-actor-inner');
      if (curInner) {
        curInner.innerHTML = renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, {
          mood: 'normal',
        });
      }
    }, 2600);

    playBubblePop();
    showStageBubble({
      tag: `${appState.user.appearance?.name || '旅人'} 的悄悄話`,
      kana: line.kana,
      zh: line.zh,
    });
    handleSpeakSingle(line.kana, null);
  }

  function syncActorDomNodes(isWalking = false) {
    const zone = getCurrentZone();
    const pos = appState.user.town.playerPos[zone];
    const stage = getActiveTownStageEl();
    if (!stage) return;

    const playerEl = stage.querySelector('.ac-actor-node');
    if (playerEl) {
      playerEl.style.left = `${pos.x}%`;
      playerEl.style.top = `${pos.y}%`;
      playerEl.style.zIndex = String(Math.round(pos.y * 10));
      playerEl.classList.toggle('face-left', pos.dir === -1);
      playerEl.classList.toggle('is-walking', isWalking);
    }

    const buddyEl = stage.querySelector('.ac-buddy-node');
    if (buddyEl) {
      const bp = appState.buddyPos;
      buddyEl.style.left = `${bp.x}%`;
      buddyEl.style.top = `${bp.y}%`;
      buddyEl.style.zIndex = String(Math.max(1, Math.round(bp.y * 10) - 1));
      buddyEl.classList.toggle('face-left', bp.dir === -1);
      buddyEl.classList.toggle('is-walking', isWalking);
    }
  }

  function refreshActiveTownView() {
    if (appState.townFullscreen) {
      renderTownFullscreen();
    } else if (appState.activeTab === 'today') {
      renderTodayTab();
    }
  }

  function switchTownZone(nextZone) {
    const target = nextZone === 'town' ? 'town' : 'clinic';
    if (appState.user.town.currentZone === target) return;
    stopTownWalkLoop();
    appState.user.town.currentZone = target;
    appState.selectedFurnUid = null;
    appState.advBubble = null;
    const p = appState.user.town.playerPos[target];
    appState.buddyPos = { x: Math.max(10, p.x - 9 * p.dir), y: Math.min(88, p.y + 2), dir: p.dir };
    playFurniturePlace();
    persistUser();
    refreshActiveTownView();
  }

  function stopTownWalkLoop() {
    appState.walkTarget = null;
    appState.heldDirs.clear();
    appState.joystickVec = { x: 0, y: 0 };
    if (appState.walkRafId) {
      cancelAnimationFrame(appState.walkRafId);
      appState.walkRafId = null;
    }
    syncActorDomNodes(false);
  }

  function ensureTownWalkLoop() {
    if (appState.walkRafId) return;
    appState.lastWalkTs = performance.now();

    const step = (now) => {
      const canWalk =
        (appState.townFullscreen || (appState.activeTab === 'today' && !appState.user.settings.stageCollapsed)) &&
        !appState.townEditMode;
      if (!canWalk) {
        appState.walkRafId = null;
        syncActorDomNodes(false);
        return;
      }

      const dt = Math.min(0.05, (now - appState.lastWalkTs) / 1000);
      appState.lastWalkTs = now;

      const zone = getCurrentZone();
      const pos = appState.user.town.playerPos[zone];
      const speedPctPerSec = 38;
      let vx = 0;
      let vy = 0;
      let moving = false;

      const jx = appState.joystickVec?.x || 0;
      const jy = appState.joystickVec?.y || 0;
      const jMag = Math.hypot(jx, jy);

      if (jMag > 0.08) {
        appState.walkTarget = null;
        const clampedMag = Math.min(1, jMag);
        const nx = jx / jMag;
        const ny = jy / jMag;
        vx = nx * clampedMag * speedPctPerSec * dt;
        vy = ny * clampedMag * speedPctPerSec * 0.84 * dt;
        moving = true;
      } else if (appState.heldDirs.size > 0) {
        appState.walkTarget = null;
        if (appState.heldDirs.has('left')) vx -= 1;
        if (appState.heldDirs.has('right')) vx += 1;
        if (appState.heldDirs.has('up')) vy -= 0.78;
        if (appState.heldDirs.has('down')) vy += 0.78;
        const len = Math.hypot(vx, vy);
        if (len > 0) {
          vx = (vx / len) * speedPctPerSec * dt;
          vy = (vy / len) * speedPctPerSec * 0.8 * dt;
          moving = true;
        }
      } else if (appState.walkTarget) {
        const dx = appState.walkTarget.x - pos.x;
        const dy = appState.walkTarget.y - pos.y;
        const dist = Math.hypot(dx, dy);
        const maxStep = speedPctPerSec * dt;
        if (dist <= Math.max(0.8, maxStep)) {
          pos.x = appState.walkTarget.x;
          pos.y = appState.walkTarget.y;
          const arrivedTarget = appState.walkTarget;
          appState.walkTarget = null;
          persistUser();
          syncActorDomNodes(false);

          if (arrivedTarget.portalZone) {
            switchTownZone(arrivedTarget.portalZone);
            return;
          }
          appState.walkRafId = null;
          return;
        } else {
          vx = (dx / dist) * maxStep;
          vy = (dy / dist) * maxStep;
          moving = true;
        }
      }

      if (moving) {
        if (Math.abs(vx) > 0.04) {
          pos.dir = vx < 0 ? -1 : 1;
        }
        pos.x = Math.max(10, Math.min(90, +(pos.x + vx).toFixed(2)));
        pos.y = Math.max(46, Math.min(88, +(pos.y + vy).toFixed(2)));

        const desiredBx = Math.max(9, Math.min(91, pos.x - pos.dir * 9.5));
        const desiredBy = Math.max(46, Math.min(89, pos.y + 1.8));
        const bdx = desiredBx - appState.buddyPos.x;
        const bdy = desiredBy - appState.buddyPos.y;
        appState.buddyPos.x += bdx * Math.min(1, dt * 7.5);
        appState.buddyPos.y += bdy * Math.min(1, dt * 7.5);
        if (Math.abs(bdx) > 0.15) {
          appState.buddyPos.dir = bdx < 0 ? -1 : 1;
        } else {
          appState.buddyPos.dir = pos.dir;
        }

        playFootstep(zone);
        syncActorDomNodes(true);
        appState.walkRafId = requestAnimationFrame(step);
      } else {
        persistUser();
        syncActorDomNodes(false);
        appState.walkRafId = null;
      }
    };

    appState.walkRafId = requestAnimationFrame(step);
  }

  function initTownStageInteractions(stageEl = null) {
    const stage = stageEl || getActiveTownStageEl();
    if (!stage) return;

    const zone = getCurrentZone();
    const p = appState.user.town.playerPos[zone];
    if (!appState.buddyPos || Math.hypot(appState.buddyPos.x - p.x, appState.buddyPos.y - p.y) > 35) {
      appState.buddyPos = {
        x: Math.max(10, Math.min(90, p.x - p.dir * 9.5)),
        y: Math.min(88, p.y + 1.8),
        dir: p.dir,
      };
    }
    syncActorDomNodes(false);

    // 連續 360° 圓形類比虛擬搖桿（支援全螢幕 90° 旋轉橫幅與無段速度控制）
    const joyBase = stage.querySelector('.ac-joystick-base');
    const joyKnob = joyBase?.querySelector('.ac-joystick-knob');
    if (joyBase && joyKnob) {
      let activePointerId = null;

      const updateStick = (clientX, clientY) => {
        const rect = joyBase.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const isRotated = Boolean(stage.closest('.ac-fs-viewport.is-rotated'));
        let dx = isRotated ? clientY - cy : clientX - cx;
        let dy = isRotated ? -(clientX - cx) : clientY - cy;
        const maxR = Math.max(20, (joyBase.offsetWidth || 82) * 0.34);
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        appState.joystickVec = { x: dx / maxR, y: dy / maxR };
      };

      const releaseStick = (ev) => {
        if (activePointerId !== null && ev && ev.pointerId !== undefined && ev.pointerId !== activePointerId) {
          return;
        }
        activePointerId = null;
        joyBase.classList.remove('is-active');
        joyKnob.style.transform = 'translate(0px, 0px)';
        appState.joystickVec = { x: 0, y: 0 };
      };

      joyBase.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        activePointerId = ev.pointerId;
        joyBase.setPointerCapture?.(ev.pointerId);
        joyBase.classList.add('is-active');
        updateStick(ev.clientX, ev.clientY);
        ensureTownWalkLoop();
      });

      joyBase.addEventListener('pointermove', (ev) => {
        if (activePointerId !== ev.pointerId) return;
        ev.preventDefault();
        ev.stopPropagation();
        updateStick(ev.clientX, ev.clientY);
        ensureTownWalkLoop();
      });

      joyBase.addEventListener('pointerup', releaseStick);
      joyBase.addEventListener('pointercancel', releaseStick);
      joyBase.addEventListener('lostpointercapture', releaseStick);
    }

    // 舞台點擊走動 ＆ 佈置模式傢俱自由拖曳擺放（支援 90° 橫幅旋轉與安全邊界夾緊）
    stage.addEventListener('pointerdown', (ev) => {
      if (
        ev.target.closest('.ac-hud-pill') ||
        ev.target.closest('.ac-joystick-base') ||
        ev.target.closest('.ac-interact-fab') ||
        ev.target.closest('.ac-stage-bubble') ||
        ev.target.closest('.ac-fs-edit-bar')
      ) {
        return;
      }

      const portalEl = ev.target.closest('.ac-portal-tag');
      if (portalEl) {
        ev.preventDefault();
        ev.stopPropagation();
        const toZone = portalEl.dataset.portal;
        if (appState.townEditMode) {
          switchTownZone(toZone);
        } else {
          const doorPos = toZone === 'town' ? { x: 86, y: 47 } : { x: 18, y: 47 };
          appState.walkTarget = { ...doorPos, portalZone: toZone };
          ensureTownWalkLoop();
        }
        return;
      }

      const coords = getStagePercentCoords(ev.clientX, ev.clientY, stage);

      // 🛠️ 佈置模式：拖曳或點擊地板擺放傢俱
      if (appState.townEditMode) {
        const furnEl = ev.target.closest('.ac-furn-node[data-uid]');
        const placements = getZonePlacements(zone);
        if (furnEl) {
          ev.preventDefault();
          ev.stopPropagation();
          const uid = furnEl.dataset.uid;
          appState.selectedFurnUid = uid;
          stage.querySelectorAll('.ac-furn-node').forEach((n) => n.classList.toggle('selected', n.dataset.uid === uid));
          refreshEditDockToolbar();

          furnEl.setPointerCapture?.(ev.pointerId);
          const targetEntry = placements.find((item) => item.uid === uid);
          if (!targetEntry) return;
          const itemMeta = getFurnitureById(targetEntry.itemId);

          const onMove = (mev) => {
            const mc = getStagePercentCoords(mev.clientX, mev.clientY, stage);
            const safe = clampFurniturePos(mc.xPct, mc.yPct, itemMeta, mc.visualW, mc.visualH);
            targetEntry.x = safe.x;
            targetEntry.y = safe.y;
            furnEl.style.left = `${targetEntry.x}%`;
            furnEl.style.top = `${targetEntry.y}%`;
            furnEl.style.zIndex = String(Math.round(targetEntry.y * 10));
          };
          const onUp = () => {
            furnEl.removeEventListener('pointermove', onMove);
            furnEl.removeEventListener('pointerup', onUp);
            furnEl.removeEventListener('pointercancel', onUp);
            playFurniturePlace();
            persistUser();
          };
          furnEl.addEventListener('pointermove', onMove);
          furnEl.addEventListener('pointerup', onUp);
          furnEl.addEventListener('pointercancel', onUp);
          return;
        }

        if (appState.selectedFurnUid && coords.yPct >= 40) {
          const entry = placements.find((item) => item.uid === appState.selectedFurnUid);
          const node = stage.querySelector(`.ac-furn-node[data-uid="${appState.selectedFurnUid}"]`);
          if (entry && node) {
            const itemMeta = getFurnitureById(entry.itemId);
            const safe = clampFurniturePos(coords.xPct, coords.yPct, itemMeta, coords.visualW, coords.visualH);
            entry.x = safe.x;
            entry.y = safe.y;
            node.style.left = `${entry.x}%`;
            node.style.top = `${entry.y}%`;
            node.style.zIndex = String(Math.round(entry.y * 10));
            playFurniturePlace();
            persistUser();
          }
        }
        return;
      }

      // 一般走動互動模式
      if (ev.target.closest('.ac-actor-node')) {
        ev.preventDefault();
        ev.stopPropagation();
        triggerVillagerGreeting();
        return;
      }

      const furnEl = ev.target.closest('.ac-furn-node[data-uid]');
      if (furnEl) {
        ev.preventDefault();
        ev.stopPropagation();
        const placements = getZonePlacements(zone);
        const entry = placements.find((item) => item.uid === furnEl.dataset.uid);
        if (entry) {
          inspectFurnitureItem(entry.itemId, furnEl);
          appState.walkTarget = {
            x: Math.max(10, Math.min(90, entry.x + (posSideOffset(entry.x) || 6))),
            y: Math.min(88, Math.max(46, entry.y + 4)),
          };
          ensureTownWalkLoop();
        }
        return;
      }

      // 點擊地板任意處走過去
      const clampedX = Math.max(10, Math.min(90, coords.xPct));
      const clampedY = Math.max(46, Math.min(88, coords.yPct));
      const ripple = document.createElement('span');
      ripple.className = 'ac-walk-ripple';
      ripple.style.left = `${clampedX}%`;
      ripple.style.top = `${clampedY}%`;
      stage.appendChild(ripple);
      setTimeout(() => ripple.remove(), 580);

      appState.walkTarget = { x: clampedX, y: clampedY };
      ensureTownWalkLoop();
    });
  }

  function posSideOffset(targetX) {
    const zone = getCurrentZone();
    const curX = appState.user.town.playerPos[zone].x;
    return curX < targetX ? -8 : 8;
  }

  function refreshEditDockToolbar() {
    const dockEl = appState.townFullscreen
      ? document.getElementById('ac-fs-edit-dock-container')
      : document.getElementById('ac-edit-dock-container');
    if (dockEl) {
      dockEl.innerHTML = renderTownEditDockHtml();
    }
  }

  /* ---------- 🖥️ 全螢幕橫幅模式（Fullscreen Landscape Clinic & Town） ---------- */

  function openTownFullscreen() {
    stopTownWalkLoop();
    appState.townFullscreen = true;
    // 若螢幕本身已是橫向（電腦或橫拿手機），不需額外旋轉；直拿手機時預設啟用 90° 橫幅模式
    appState.townFsRotate = window.innerHeight > window.innerWidth;
    document.body.style.overflow = 'hidden';
    elTownFsRoot.classList.remove('hidden');
    renderTownFullscreen();
    playBubblePop();
  }

  function closeTownFullscreen() {
    stopTownWalkLoop();
    appState.townFullscreen = false;
    appState.advBubble = null;
    document.body.style.overflow = '';
    elTownFsRoot.classList.add('hidden');
    elTownFsRoot.innerHTML = '';
    if (appState.activeTab === 'today') {
      renderTodayTab();
    }
  }

  function renderTownFullscreen() {
    if (!appState.townFullscreen || !elTownFsRoot) return;
    const zone = getCurrentZone();
    const pos = appState.user.town.playerPos[zone];
    const placements = getZonePlacements(zone);
    const buddyId = appState.user.rpg.equipped.buddy;
    const coins = appState.user.coins || 0;
    const isPortraitDevice = window.innerHeight > window.innerWidth;
    const shouldRotate = isPortraitDevice && appState.townFsRotate;

    const furnNodesHtml = placements
      .map((p) => {
        const meta = getFurnitureById(p.itemId);
        if (!meta) return '';
        const isSel = appState.townEditMode && appState.selectedFurnUid === p.uid;
        const scaledW = Math.round(meta.w * 1.18);
        const scaledH = Math.round(meta.h * 1.18);
        return `
          <div
            class="ac-furn-node ${p.flip ? 'flipped' : ''} ${isSel ? 'selected' : ''}"
            data-uid="${escapeHtml(p.uid)}"
            data-item-id="${escapeHtml(p.itemId)}"
            style="left:${p.x}%;top:${p.y}%;width:${scaledW}px;height:${scaledH}px;z-index:${Math.round(p.y * 10)};"
          >
            ${renderFurnitureSVG(p.itemId)}
          </div>
        `;
      })
      .join('');

    const bubble = appState.advBubble;
    const bubbleHtml = bubble
      ? `
        <div class="ac-stage-bubble" data-action="dismiss-stage-bubble">
          ${bubble.tag ? `<span class="ac-bubble-tag">${escapeHtml(bubble.tag)}</span>` : ''}
          <div class="ac-bubble-jp">🔊 ${escapeHtml(bubble.kana)}</div>
          <div class="ac-bubble-zh">${escapeHtml(bubble.zh)}</div>
        </div>
      `
      : '';

    elTownFsRoot.innerHTML = `
      <div class="ac-fs-viewport ${shouldRotate ? 'is-rotated' : ''}">
        <div id="ac-fs-stage" class="ac-fs-stage ${appState.townEditMode ? 'edit-mode' : ''}">
          ${renderZoneBackdropSVG(zone)}
          ${appState.townEditMode ? '<div class="ac-floor-grid"></div>' : ''}
          ${
            zone === 'town'
              ? '<span class="ac-petal" style="left:12%;"></span><span class="ac-petal p2"></span><span class="ac-petal p3"></span><span class="ac-petal p4"></span>'
              : ''
          }

          <div class="ac-stage-hud-top">
            <div class="ac-hud-group">
              <button type="button" class="ac-hud-pill ${zone === 'clinic' ? 'active' : ''}" data-action="switch-zone" data-zone="clinic">🏥 小診所</button>
              <button type="button" class="ac-hud-pill ${zone === 'town' ? 'active' : ''}" data-action="switch-zone" data-zone="town">🌸 小鎮街區</button>
              <span class="ac-coin-pill" style="background:rgba(254,243,199,0.95);">💰 ${coins} 円</span>
            </div>
            <div class="ac-hud-group">
              <button type="button" class="ac-hud-pill ${appState.townEditMode ? 'edit-active' : ''}" data-action="toggle-town-edit">
                ${appState.townEditMode ? '✓ 完成佈置' : '🛠️ 佈置傢俱'}
              </button>
              <button type="button" class="ac-hud-pill" data-action="open-shop">🏪 商店</button>
              <button type="button" class="ac-hud-pill" data-action="open-creator">🪞 捏臉</button>
              ${
                isPortraitDevice
                  ? `<button type="button" class="ac-hud-pill" data-action="toggle-fs-rotate">${shouldRotate ? '📱 直向' : '🔄 橫幅'}</button>`
                  : ''
              }
              <button type="button" class="ac-hud-pill exit-btn" data-action="close-town-fs">✕ 退出</button>
            </div>
          </div>

          ${
            zone === 'clinic'
              ? '<button type="button" class="ac-portal-tag to-town" data-portal="town">🌸 出門去街區 ➔</button>'
              : '<button type="button" class="ac-portal-tag to-clinic" data-portal="clinic">🏥 走進小診所</button>'
          }

          ${furnNodesHtml}

          ${
            buddyId && buddyId !== 'buddy_none'
              ? `
            <div
              class="ac-buddy-node ${appState.buddyPos.dir === -1 ? 'face-left' : ''}"
              style="left:${appState.buddyPos.x}%;top:${appState.buddyPos.y}%;z-index:${Math.round(appState.buddyPos.y * 10)};"
            >
              ${renderBuddySpriteSVG(buddyId)}
            </div>
          `
              : ''
          }

          <div
            class="ac-actor-node ${pos.dir === -1 ? 'face-left' : ''}"
            style="left:${pos.x}%;top:${pos.y}%;z-index:${Math.round(pos.y * 10)};"
          >
            <div class="ac-actor-inner">
              ${renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, { mood: appState.advMood })}
            </div>
          </div>

          ${
            !appState.townEditMode
              ? `
            <div class="ac-dpad-overlay">
              <div class="ac-joystick-base" role="application" aria-label="全螢幕 360 度圓形類比搖桿（拖曳自由走動）">
                <div class="ac-joystick-knob"></div>
              </div>
              <button type="button" class="ac-interact-fab" data-action="town-inspect-near">💬 調查旁邊日語</button>
            </div>
          `
              : `
            <div class="ac-fs-edit-bar">
              <div id="ac-fs-edit-dock-container">${renderTownEditDockHtml()}</div>
            </div>
          `
          }

          ${bubbleHtml}
        </div>
      </div>
    `;

    initTownStageInteractions(document.getElementById('ac-fs-stage'));
  }

  function renderTownEditDockHtml() {
    if (!appState.townEditMode) return '';
    const zone = getCurrentZone();
    const placements = getZonePlacements(zone);
    const selectedEntry = placements.find((p) => p.uid === appState.selectedFurnUid) || placements[0] || null;
    if (selectedEntry && !appState.selectedFurnUid) {
      appState.selectedFurnUid = selectedEntry.uid;
    }
    const selectedFurn = selectedEntry ? getFurnitureById(selectedEntry.itemId) : null;
    const unplaced = getUnplacedOwnedFurniture();

    const storageChipsHtml =
      unplaced.length > 0
        ? unplaced
            .map(
              (f) => `
            <button type="button" class="ac-storage-chip" data-action="town-place-owned" data-item-id="${escapeHtml(f.id)}">
              <span>➕ ${escapeHtml(f.kanji || f.kana)}</span>
              <span style="color:var(--ink-muted);font-size:11px;">(${escapeHtml(f.meaning)})</span>
            </button>
          `
            )
            .join('')
        : '<span style="font-size:11.5px;color:#6B5B4D;">倉庫中沒有閒置傢俱，可去「🏪 狸克商店」添購新擺設！</span>';

    return `
      <div class="ac-edit-dock">
        <div class="ac-edit-toolbar">
          <span class="ac-edit-selected-name">
            ${
              selectedFurn
                ? `🛠️ 已選取：${escapeHtml(selectedFurn.kanji)}（${escapeHtml(selectedFurn.meaning)}）`
                : '🛠️ 點選或拖曳場景中的傢俱調整位置'
            }
          </span>
          ${
            selectedEntry
              ? `
            <div class="ac-edit-btns">
              <button type="button" class="ac-mini-icon-btn" data-action="town-furn-speak" data-uid="${escapeHtml(selectedEntry.uid)}">🔊 唸單字</button>
              <button type="button" class="ac-mini-icon-btn" data-action="town-furn-flip" data-uid="${escapeHtml(selectedEntry.uid)}">↔️ 翻轉</button>
              <button type="button" class="ac-mini-icon-btn" data-action="town-furn-store" data-uid="${escapeHtml(selectedEntry.uid)}">📦 收回倉庫</button>
            </div>
          `
              : ''
          }
        </div>
        <div style="font-size:11px;font-weight:800;color:#4A3525;margin-bottom:4px;">📦 倉庫傢俱（點擊立即擺進目前場景）：</div>
        <div class="ac-storage-strip">${storageChipsHtml}</div>
      </div>
    `;
  }

  function renderAdventurerCardHtml() {
    const lv = getLevelInfo(appState.user.xp);
    const title = getActiveTitle(appState.user);
    const streak = appState.user.streak;
    const coins = appState.user.coins || 0;
    const sfxOn = appState.user.settings.soundEnabled !== false;
    const collapsed = Boolean(appState.user.settings.stageCollapsed);
    const zone = getCurrentZone();
    const pos = appState.user.town.playerPos[zone];
    const placements = getZonePlacements(zone);
    const buddyId = appState.user.rpg.equipped.buddy;
    const villagerName = appState.user.appearance?.name || '旅人';

    const furnNodesHtml = placements
      .map((p) => {
        const meta = getFurnitureById(p.itemId);
        if (!meta) return '';
        const isSel = appState.townEditMode && appState.selectedFurnUid === p.uid;
        return `
          <div
            class="ac-furn-node ${p.flip ? 'flipped' : ''} ${isSel ? 'selected' : ''}"
            data-uid="${escapeHtml(p.uid)}"
            data-item-id="${escapeHtml(p.itemId)}"
            style="left:${p.x}%;top:${p.y}%;width:${meta.w}px;height:${meta.h}px;z-index:${Math.round(p.y * 10)};"
            title="${escapeHtml(meta.kanji)}（${escapeHtml(meta.meaning)}）"
          >
            ${renderFurnitureSVG(p.itemId)}
          </div>
        `;
      })
      .join('');

    const bubble = appState.advBubble;
    const bubbleHtml = bubble
      ? `
        <div id="ac-stage-bubble" class="ac-stage-bubble" data-action="dismiss-stage-bubble">
          ${bubble.tag ? `<span class="ac-bubble-tag">${escapeHtml(bubble.tag)}</span>` : ''}
          <div class="ac-bubble-jp">🔊 ${escapeHtml(bubble.kana)}</div>
          <div class="ac-bubble-zh">${escapeHtml(bubble.zh)}</div>
        </div>
      `
      : '';

    return `
      <section class="ac-hero-shell" id="adventurer-card">
        <div class="ac-status-bar">
          <div class="ac-passport-pill">
            <span class="ac-lv-leaf">🍃 Lv.${lv.level}</span>
            <span class="ac-villager-title">${escapeHtml(villagerName)}｜${escapeHtml(title)}</span>
          </div>
          <div class="ac-top-right-pills">
            <span class="ac-coin-pill" title="學習、微任務與打怪可賺取日幣購買診所與小鎮傢俱">💰 ${coins} 円</span>
            <button type="button" class="ac-mini-icon-btn" data-action="toggle-sfx" title="開關遊戲音效">${sfxOn ? '🔊' : '🔇'}</button>
            <button type="button" class="ac-mini-icon-btn" data-action="toggle-stage-collapse">${collapsed ? '展開小鎮 ▾' : '收合 ▴'}</button>
          </div>
        </div>

        <div class="ac-sub-stats">
          <div class="ac-xp-bar-wrap" title="累計 ${lv.totalXp} XP">
            <div class="ac-xp-track">
              <div class="ac-xp-fill" style="width:${lv.pct}%"></div>
            </div>
            <span class="ac-xp-label">${lv.currentXp}/100 XP</span>
          </div>
          <span class="adv-stat-pill streak">🔥 ${streak.count} 天</span>
          <span class="adv-stat-pill shield" title="每連續學習 5 天送 1 張護盾">🛡️ ${streak.shields}</span>
        </div>

        ${
          collapsed
            ? ''
            : `
          <div
            id="ac-stage-frame"
            class="ac-stage-frame ${appState.townExpanded ? 'expanded' : ''} ${appState.townEditMode ? 'edit-mode' : ''}"
          >
            ${renderZoneBackdropSVG(zone)}

            ${appState.townEditMode ? '<div class="ac-floor-grid"></div>' : ''}

            ${
              zone === 'town'
                ? '<span class="ac-petal" style="left:12%;"></span><span class="ac-petal p2"></span><span class="ac-petal p3"></span><span class="ac-petal p4"></span>'
                : ''
            }

            <div class="ac-stage-hud-top">
              <div class="ac-hud-group">
                <button type="button" class="ac-hud-pill ${zone === 'clinic' ? 'active' : ''}" data-action="switch-zone" data-zone="clinic">🏥 小診所</button>
                <button type="button" class="ac-hud-pill ${zone === 'town' ? 'active' : ''}" data-action="switch-zone" data-zone="town">🌸 小鎮街區</button>
              </div>
              <div class="ac-hud-group">
                <button type="button" class="ac-hud-pill ${appState.townEditMode ? 'edit-active' : ''}" data-action="toggle-town-edit">
                  ${appState.townEditMode ? '✓ 完成佈置' : '🛠️ 佈置位置'}
                </button>
                <button type="button" class="ac-hud-pill active" data-action="open-town-fs">
                  🖥️ 全螢幕橫幅
                </button>
              </div>
            </div>

            <!-- 門口傳送標籤 -->
            ${
              zone === 'clinic'
                ? '<button type="button" class="ac-portal-tag to-town" data-portal="town">🌸 出門去街區 ➔</button>'
                : '<button type="button" class="ac-portal-tag to-clinic" data-portal="clinic">🏥 走進小診所</button>'
            }

            <!-- 已擺設的 3D 傢俱層 -->
            ${furnNodesHtml}

            <!-- 隨行小夥伴 -->
            ${
              buddyId && buddyId !== 'buddy_none'
                ? `
              <div
                id="ac-buddy-node"
                class="ac-buddy-node ${appState.buddyPos.dir === -1 ? 'face-left' : ''}"
                style="left:${appState.buddyPos.x}%;top:${appState.buddyPos.y}%;z-index:${Math.round(appState.buddyPos.y * 10)};"
              >
                ${renderBuddySpriteSVG(buddyId)}
              </div>
            `
                : ''
            }

            <!-- 玩家自訂動森主角 -->
            <div
              id="ac-player-node"
              class="ac-actor-node ${pos.dir === -1 ? 'face-left' : ''}"
              style="left:${pos.x}%;top:${pos.y}%;z-index:${Math.round(pos.y * 10)};"
              title="點我說話！點擊地板可自由走動"
            >
              <div class="ac-actor-inner">
                ${renderVillagerSVG(appState.user.appearance, appState.user.rpg.equipped, { mood: appState.advMood })}
              </div>
            </div>

            ${
              !appState.townEditMode
                ? `
              <div class="ac-dpad-overlay">
                <div class="ac-joystick-base compact" role="application" aria-label="360 度圓形類比搖桿（拖曳自由走動）">
                  <div class="ac-joystick-knob"></div>
                </div>
                <button type="button" class="ac-interact-fab" data-action="town-inspect-near">💬 調查旁邊日語</button>
              </div>
            `
                : ''
            }

            ${bubbleHtml}
          </div>

          <div class="ac-stage-hint">
            ${
              appState.townEditMode
                ? '👆 直接用手指／滑鼠「拖曳傢俱」或點地板即可調整擺放位置！'
                : '🕹️ 拖曳左下「圓形搖桿」360° 連續走動，或點擊地板／傢俱聽日語單字'
            }
          </div>

          <div id="ac-edit-dock-container">${renderTownEditDockHtml()}</div>

          <div class="ac-action-dock">
            <button type="button" class="ac-dock-btn" data-action="open-creator">
              <span class="ac-dock-icon">🪞</span>
              <span>男女捏臉</span>
            </button>
            <button type="button" class="ac-dock-btn" data-action="open-bag">
              <span class="ac-dock-icon">🎒</span>
              <span>裝備技能</span>
            </button>
            <button type="button" class="ac-dock-btn" data-action="open-shop">
              <span class="ac-dock-icon">🏪</span>
              <span>狸克商店</span>
            </button>
            <button type="button" class="ac-dock-btn" data-action="open-dex">
              <span class="ac-dock-icon">📖</span>
              <span>怪物圖鑑</span>
            </button>
          </div>
        `
        }
      </section>
    `;
  }


  return {
    getCurrentZone,
    getZonePlacements,
    getUnplacedOwnedFurniture,
    inspectNearestFurniture,
    triggerVillagerGreeting,
    refreshActiveTownView,
    switchTownZone,
    stopTownWalkLoop,
    ensureTownWalkLoop,
    initTownStageInteractions,
    openTownFullscreen,
    closeTownFullscreen,
    renderTownFullscreen,
    renderAdventurerCardHtml,
  };
}
