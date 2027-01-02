// =========================================================================
// 10. MODALS, SKILL BOTTOM SHEET, SMART RENDERER, EVENTS, TICKER & BOOT
// =========================================================================

// ---- Smart Render: Preserves Active Input Focus & Caret (Fixes Input Wipe Bug!) ----
let renderScheduled = false;
let deferredRenderPending = false;
function renderSmart(force = false) {
  if (!force) {
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT') && ae.closest('#app-root')) {
      deferredRenderPending = true;
      syncOverlaysOnly();
      return;
    }
  }
  deferredRenderPending = false;
  if (renderScheduled) return;
  renderScheduled = true;
  requestAnimationFrame(() => {
    renderScheduled = false;
    renderAll();
  });
}
document.addEventListener('focusout', () => {
  if (deferredRenderPending) {
    setTimeout(() => {
      const ae = document.activeElement;
      if (!ae || !['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName)) {
        if (deferredRenderPending) renderSmart(true);
      }
    }, 80);
  }
});

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme || 'dark');
  const icon = document.getElementById('icon-theme');
  if (icon) icon.setAttribute('data-lucide', state.theme === 'dark' ? 'sun' : 'moon');
  const sIcon = document.getElementById('icon-sound');
  if (sIcon) sIcon.setAttribute('data-lucide', state.soundOn ? 'volume-2' : 'volume-x');
}

let lastBoardQrUrl = '';
function renderAll() {
  applyTheme();
  document.body.classList.toggle('board-mode', isBoardDisplay);
  document.body.classList.toggle('player-mode', isStandalonePlayer);
  document.body.classList.toggle('host-mode', isHostConsole);
  document.documentElement.classList.toggle('board-html', isBoardDisplay);

  const root = document.getElementById('app-root');
  if (!root) return;

  // Header metadata
  const rCode = document.getElementById('header-room-code');
  if (rCode) rCode.textContent = state.roomCode;
  const qCnt = document.getElementById('header-q-count');
  if (qCnt) qCnt.textContent = state.questions.length;
  const tCnt = document.getElementById('header-t-count');
  if (tCnt) tCnt.textContent = state.topicQuestions.length;

  // Sync active tab highlights on BOTH desktop #host-nav AND mobile #mobile-host-nav (FIXED P0 BUG!)
  document.querySelectorAll('#host-nav [data-tab], #mobile-host-nav [data-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
  });

  if (isBoardDisplay) {
    root.innerHTML = renderBoardApp();
    // Generate LARGE TV Lobby QR when visible
    const qrBox = document.getElementById('board-lobby-qr');
    if (qrBox && typeof QRCode !== 'undefined') {
      const inviteUrl = getInviteUrl();
      qrBox.innerHTML = '';
      new QRCode(qrBox, { text: inviteUrl, width: 220, height: 220, colorDark: '#171614', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M });
      lastBoardQrUrl = inviteUrl;
    }
  } else if (isStandalonePlayer) {
    root.innerHTML = renderPlayerApp();
    autoFillBatteryIfVisible();
  } else {
    root.innerHTML = renderHostApp();
  }

  bindDynamicEvents();
  syncOverlaysOnly();
  try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch (e) {}
}

function autoFillBatteryIfVisible() {
  const inp = document.getElementById('input-battery-pct');
  if (!inp || inp.dataset.autoChecked) return;
  inp.dataset.autoChecked = '1';
  if (navigator.getBattery) {
    navigator.getBattery().then(b => {
      const pct = Math.round((b.level || 0.5) * 100);
      if (pct >= 1 && pct <= 100 && !state.activeMission.inputs[`p_${state.localPlayerId}`]) {
        inp.value = pct;
      }
    }).catch(() => {});
  }
}

// ---- Sync Mission & Roulette Overlays (NEVER blocks Host stopwatch!) ----
function syncOverlaysOnly() {
  // 1. Live Mission Overlay: Shown on TV Board & Player (for non-digital missions); Host uses inline Sidebar/Modal so stopwatch is ALWAYS clickable!
  const mOv = document.getElementById('live-mission-overlay');
  const mCard = document.getElementById('live-mission-card');
  const am = state.activeMission;
  if (mOv && mCard) {
    const showOverlay = am && am.active && (!state.activeRoulette || !state.activeRoulette.active) && (
      isBoardDisplay || (isStandalonePlayer && !am.digitalType)
    );
    if (showOverlay) {
      const remSec = am.endsAt ? Math.max(0, Math.ceil((am.endsAt - Date.now()) / 1000)) : null;
      const sw = state.stopwatch || { running: false, startedAt: 0, elapsedMs: 0, laps: [] };
      const curMs = sw.elapsedMs + (sw.running ? Date.now() - sw.startedAt : 0);
      const digRes = am.digitalType && am.revealed ? evaluateDigitalMission(am) : null;

      mCard.innerHTML = `
        <div class="flex items-center justify-center gap-3 flex-wrap">
          <span class="stamp-badge text-sm" style="color: var(--amber);">🎯 돌발 미션 · ${esc(am.tag || '미션')}</span>
          ${remSec !== null ? `<span id="mission-timer-pill" class="font-mono-kr text-2xl font-black px-3.5 py-0.5 rounded-full surface-inset" style="color:${remSec <= 10 ? 'var(--crimson)' : 'var(--amber)'};">⏱ ${remSec}초</span>` : ''}
        </div>
        <h2 class="font-serif-kr font-black text-3xl sm:text-5xl leading-tight">${esc(am.title)}</h2>
        <p class="text-base sm:text-xl leading-relaxed" style="color: var(--text-secondary);">${esc(am.desc)}</p>

        ${am.stopwatch ? `
          <div class="surface-inset rounded-2xl p-5 space-y-2">
            <div id="board-stopwatch-readout" class="font-mono-kr font-black text-5xl sm:text-6xl" style="color:var(--amber);">${(curMs / 1000).toFixed(2)}s</div>
            ${sw.laps.length ? `<div class="flex flex-wrap justify-center gap-2 pt-1">${sw.laps.map(l => `<span class="tag-pill text-sm font-mono-kr">${esc(l.label)}: <strong>${l.sec}s</strong></span>`).join('')}</div>` : ''}
          </div>
        ` : ''}

        ${am.digitalType ? renderBoardDigitalMissionPanel(am, digRes) : ''}
        <div class="text-sm font-bold pt-1" style="color: var(--accent);">성공한 팀은 원판 룰렛으로 스페셜 스킬 획득! 🎡</div>
      `;
      mOv.classList.remove('hidden'); mOv.classList.add('flex');
    } else {
      mOv.classList.add('hidden'); mOv.classList.remove('flex');
    }
  }

  // 2. Spinning Wheel Roulette Overlay (Skill Roulette OR Mission Selection Roulette — Synced Host, Board, Player)
  const rOv = document.getElementById('live-roulette-overlay');
  const ar = state.activeRoulette;
  const amr = state.activeMissionRoulette;
  if (rOv) {
    const showSkillR = !!(ar && ar.active);
    const showMissionR = !showSkillR && !!(amr && amr.active);
    if (showSkillR || showMissionR) {
      rOv.classList.remove('hidden'); rOv.classList.add('flex');
      const hostActs = document.getElementById('roulette-host-actions');
      const closeTop = document.getElementById('btn-close-roulette-overlay');
      const mLaunchBtn = document.getElementById('btn-mroulette-launch');
      const mRespinBtn = document.getElementById('btn-mroulette-respin');
      const sUndoBtn = document.getElementById('btn-roulette-undo-respin');
      const sCloseBtn = document.getElementById('btn-roulette-confirm-close');
      if (isHostConsole) {
        hostActs.classList.remove('hidden'); hostActs.classList.add('flex');
        if (closeTop) closeTop.classList.remove('hidden');
        if (mLaunchBtn) mLaunchBtn.classList.toggle('hidden', !showMissionR);
        if (mRespinBtn) mRespinBtn.classList.toggle('hidden', !showMissionR);
        if (sUndoBtn) sUndoBtn.classList.toggle('hidden', !showSkillR);
        if (sCloseBtn) sCloseBtn.textContent = showMissionR ? '닫기' : '확인 · 게임으로 돌아가기';
      } else {
        hostActs.classList.add('hidden');
        if (closeTop) closeTop.classList.add('hidden');
      }
      const canvas = document.getElementById('roulette-canvas');
      const resBox = document.getElementById('roulette-result-box');

      if (showMissionR) {
        document.getElementById('roulette-team-badge').textContent = `🎲 돌발 미션 룰렛! (후보 ${amr.pool.length}종)`;
        const win = amr.winnerPreset || { title: '미션', desc: '' };
        if (lastPlayedRouletteSpinId !== amr.spinId) {
          lastPlayedRouletteSpinId = amr.spinId;
          if (rouletteAnimFrame) cancelAnimationFrame(rouletteAnimFrame);
          const duration = 3800;
          const t0 = performance.now();
          let lastSliceTick = -1;
          resBox.innerHTML = `<div class="text-sm font-bold animate-pulse" style="color: var(--amber);">돌발 미션을 추첨하는 중...</div>`;
          const animate = (now) => {
            const p = Math.min(1, (now - t0) / duration);
            const eased = 1 - Math.pow(1 - p, 3.5);
            const curDeg = amr.finalDeg * eased;
            drawMissionRouletteWheel(canvas, amr.pool, curDeg);
            const sliceIdxNow = Math.floor(((curDeg % 360) / (360 / amr.pool.length)));
            if (sliceIdxNow !== lastSliceTick && p < 0.98) {
              lastSliceTick = sliceIdxNow;
              playSfx('click');
            }
            if (p < 1) {
              rouletteAnimFrame = requestAnimationFrame(animate);
            } else {
              playSfx('fanfare');
              try { confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 }, colors: ['#FF5E7E', '#38BDF8', '#B784FF', '#FBBF24'] }); } catch (e) {}
              resBox.innerHTML = `
                <div class="text-2xl font-serif-kr font-black" style="color: var(--amber);">${win.digitalType ? '📱 ' : win.stopwatch ? '⏱️ ' : '⚡ '}${esc(win.title)} 당첨!</div>
                <div class="text-xs sm:text-sm" style="color: var(--text-secondary);">${esc(win.desc)}</div>
              `;
            }
          };
          rouletteAnimFrame = requestAnimationFrame(animate);
        } else {
          drawMissionRouletteWheel(canvas, amr.pool, amr.finalDeg);
          resBox.innerHTML = `
            <div class="text-2xl font-serif-kr font-black" style="color: var(--amber);">${win.digitalType ? '📱 ' : win.stopwatch ? '⏱️ ' : '⚡ '}${esc(win.title)} 당첨!</div>
            <div class="text-xs sm:text-sm" style="color: var(--text-secondary);">${esc(win.desc)}</div>
          `;
        }
      } else {
        const tName = state.teams[ar.teamKey] ? state.teams[ar.teamKey].name : ar.teamKey;
        document.getElementById('roulette-team-badge').textContent = ar.isUnderdog
          ? `🎁 ${tName} 언더독 강력 보급 룰렛!`
          : `🎡 ${tName} 미션 보상 원판 룰렛!`;
        const sk = SKILL_META[ar.rewardKey] || { icon: '🎁', name: ar.rewardKey, desc: '' };

        if (lastPlayedRouletteSpinId !== ar.spinId) {
          lastPlayedRouletteSpinId = ar.spinId;
          if (rouletteAnimFrame) cancelAnimationFrame(rouletteAnimFrame);
          const duration = 3800;
          const t0 = performance.now();
          let lastSliceTick = -1;
          resBox.innerHTML = `<div class="text-sm font-bold animate-pulse" style="color: var(--amber);">원판이 돌아가는 중...</div>`;

          const animate = (now) => {
            const p = Math.min(1, (now - t0) / duration);
            const eased = 1 - Math.pow(1 - p, 3.5);
            const curDeg = ar.finalDeg * eased;
            drawRouletteWheel(canvas, ar.poolKeys, curDeg);
            const sliceIdxNow = Math.floor(((curDeg % 360) / (360 / ar.poolKeys.length)));
            if (sliceIdxNow !== lastSliceTick && p < 0.98) {
              lastSliceTick = sliceIdxNow;
              playSfx('click');
            }
            if (p < 1) {
              rouletteAnimFrame = requestAnimationFrame(animate);
            } else {
              playSfx('fanfare');
              try { confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 }, colors: ['#FF5E7E', '#38BDF8', '#B784FF', '#FBBF24'] }); } catch (e) {}
              resBox.innerHTML = `
                <div class="text-2xl font-serif-kr font-black" style="color: var(--amber);">${sk.icon} ${esc(sk.name)} 당첨!</div>
                <div class="text-xs sm:text-sm" style="color: var(--text-secondary);">${esc(sk.desc)} (${esc(tName)} +1 지급 완료)</div>
              `;
            }
          };
          rouletteAnimFrame = requestAnimationFrame(animate);
        } else {
          drawRouletteWheel(canvas, ar.poolKeys, ar.finalDeg);
          resBox.innerHTML = `
            <div class="text-2xl font-serif-kr font-black" style="color: var(--amber);">${sk.icon} ${esc(sk.name)} 당첨!</div>
            <div class="text-xs sm:text-sm" style="color: var(--text-secondary);">${esc(sk.desc)}</div>
          `;
        }
      }
    } else {
      rOv.classList.add('hidden'); rOv.classList.remove('flex');
    }
  }
}

function renderBoardDigitalMissionPanel(am, digRes) {
  const inputs = am.inputs || {};
  if (am.digitalType === 'number_1_10') {
    return `
      <div class="grid grid-cols-3 gap-4 pt-2">
        ${['A', 'B', 'C'].map(tk => {
          const tc = TEAM_COLORS[tk];
          const inp = inputs[`team_${tk}`];
          const val = am.revealed && inp ? inp.value : null;
          const dup = digRes && val != null && digRes.freq[val] > 1;
          const win = digRes && digRes.winnerTeam === tk;
          return `
            <div class="surface-inset rounded-2xl p-4 space-y-2" style="border: 2.5px solid ${win ? 'var(--correct)' : dup ? 'var(--crimson)' : tc.hex};">
              <div class="font-black text-lg" style="color:${tc.hex};">${esc(state.teams[tk].name)}</div>
              <div class="font-mono-kr font-black text-4xl">${am.revealed ? (val != null ? val : '-') : (inp ? '✅ 비밀완료' : '⏳ 고민중')}</div>
              ${am.revealed ? `<div class="text-xs font-black" style="color:${win ? 'var(--correct)' : dup ? 'var(--crimson)' : 'var(--text-muted)'};">${win ? '🏆 승리!' : dup ? '💀 중복 탈락!' : '아쉽!'}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
      ${digRes ? `<div class="text-2xl font-black pt-2" style="color:var(--correct);">${esc(digRes.summary)}</div>` : ''}
    `;
  }
  if (am.digitalType === 'battery_200') {
    return `
      <div class="grid grid-cols-3 gap-4 pt-2">
        ${['A', 'B', 'C'].map(tk => {
          const tc = TEAM_COLORS[tk];
          const members = getTeamMembers(tk);
          const cnt = Object.values(inputs).filter(x => x && x.team === tk).length;
          const ts = digRes && digRes.teamSums ? digRes.teamSums[tk] : null;
          const win = digRes && digRes.winnerTeam === tk;
          return `
            <div class="surface-inset rounded-2xl p-4 space-y-1.5" style="border:2.5px solid ${win ? 'var(--correct)' : tc.hex};">
              <div class="font-black text-lg" style="color:${tc.hex};">${esc(state.teams[tk].name)}</div>
              <div class="font-mono-kr font-black text-3xl">${am.revealed && ts ? `${ts.sum}%` : `${cnt} / ${members.length || 4}명`}</div>
              ${am.revealed && ts ? `<div class="text-xs font-bold" style="color:${win ? 'var(--correct)' : 'var(--text-muted)'};">200%와 오차 ${ts.diff}% ${win ? '🏆' : ''}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
      ${digRes ? `<div class="text-2xl font-black pt-2" style="color:var(--correct);">${esc(digRes.summary)}</div>` : ''}
    `;
  }
  return '';
}

// =========================================================================
// PLAYER SKILL BOTTOM SHEET & TARGET PICKER MODAL
// =========================================================================
function openSkillSheetModal(playerId, modeKey = 'random') {
  const pl = getPlayerById(playerId);
  if (!pl || !pl.team) return;
  const bag = state.teams[pl.team].chances[modeKey] || {};
  const needed = getSkillVoteThreshold(pl.team);
  const content = document.getElementById('skill-sheet-content');
  content.innerHTML = `
    <div class="flex items-center justify-between pb-2 border-b" style="border-color:var(--border);">
      <div>
        <div class="font-serif-kr font-black text-lg">🃏 우리 팀 스킬 카드 (${modeKey === 'topic' ? '주제' : '상식'})</div>
        <div class="text-[11px]" style="color:var(--text-muted);">누구나 제안 가능 → 팀원 ${needed}명 찬성 시 즉시 발동!</div>
      </div>
      <button id="btn-close-skill-sheet" class="btn-ghost p-1.5 rounded-lg text-xs">닫기 ✕</button>
    </div>
    <div class="space-y-2">
      ${getModeSkillKeys(modeKey).map(sk => {
        const m = SKILL_META[sk];
        const cnt = bag[sk] || 0;
        return `
          <div class="surface-inset rounded-2xl p-3 flex items-center justify-between gap-3" style="border-left: 4px solid ${m.color}; opacity:${cnt > 0 ? '1' : '0.48'};">
            <div class="min-w-0 flex-1 space-y-0.5">
              <div class="flex items-center gap-1.5">
                <span class="text-base">${m.icon}</span>
                <span class="font-bold text-sm">${esc(m.name)}</span>
                <span class="font-mono-kr text-[11px] font-black px-1.5 py-0.5 rounded-full" style="background:${m.color}28; color:${m.color};">${cnt}개</span>
              </div>
              <p class="text-[11px] leading-snug" style="color:var(--text-secondary);">${esc(m.desc)}</p>
              <div class="text-[10px]" style="color:var(--text-muted);">사용 시점: ${esc(m.timing)}</div>
            </div>
            <button data-propose-skill="${pl.id}:${sk}:${modeKey}" ${cnt <= 0 ? 'disabled' : ''} class="btn-accent px-3 py-2 rounded-xl text-xs font-black shrink-0">제안</button>
          </div>
        `;
      }).join('')}
    </div>
  `;
  const modal = document.getElementById('skill-sheet-modal');
  modal.classList.remove('hidden');
  document.getElementById('btn-close-skill-sheet').onclick = () => modal.classList.add('hidden');
  content.querySelectorAll('[data-propose-skill]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [pid, sk, mk] = btn.dataset.proposeSkill.split(':');
      modal.classList.add('hidden');
      if (SKILL_META[sk].needsTarget) {
        openTargetPickerModal(pid, pl.team, sk, mk, false);
      } else {
        proposeTeamSkill(pid, sk, null, mk);
      }
    });
  });
}

function openTargetPickerModal(actorIdOrTeam, myTeam, skillKey, modeKey = 'random', isHostDirect = false) {
  const m = SKILL_META[skillKey];
  document.getElementById('target-modal-title').textContent = `${m.icon} ${m.name} 대상 팀 선택`;
  document.getElementById('target-modal-desc').textContent = m.desc;
  const others = ['A', 'B', 'C'].filter(k => k !== myTeam);
  const btns = document.getElementById('target-modal-btns');
  btns.innerHTML = others.map(tk => `
    <button data-pick-target="${tk}" class="py-3 px-4 rounded-xl font-black text-sm text-white" style="background:${TEAM_COLORS[tk].hex};">${esc(state.teams[tk].name)}</button>
  `).join('');
  const modal = document.getElementById('target-modal');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  btns.querySelectorAll('[data-pick-target]').forEach(b => {
    b.addEventListener('click', () => {
      const tgt = b.dataset.pickTarget;
      modal.classList.add('hidden'); modal.classList.remove('flex');
      if (isHostDirect) executeSkillHost(myTeam, skillKey, tgt, modeKey);
      else proposeTeamSkill(actorIdOrTeam, skillKey, tgt, modeKey);
    });
  });
}

// =========================================================================
// HOST MODALS: MISSION CENTER, TUNING, EDIT QUESTION, QR, CLOUD, AWARDS
// =========================================================================
function openMissionModal() {
  const body = document.getElementById('mission-modal-body');
  const presets = getMissionPresets();
  if (!state.gameConfig.missionPresets) state.gameConfig.missionPresets = JSON.parse(JSON.stringify(DEFAULT_MISSION_PRESETS));
  const poolSet = new Set(getMissionPoolIds());
  const am = state.activeMission;
  body.innerHTML = `
    ${am && am.active ? renderHostActiveMissionCard(am) : ''}

    <!-- Mission Selection Roulette Panel -->
    <div class="surface-inset rounded-2xl p-3.5 space-y-2.5" style="border: 1.5px solid var(--accent-border);">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <div>
          <span class="text-xs font-black" style="color:var(--accent);">🎲 돌발 미션 추첨 룰렛 (후보 <strong class="font-mono-kr">${poolSet.size}</strong>종 선택됨)</span>
          <div class="text-[11px]" style="color:var(--text-muted);">아래 목록에서 체크박스로 룰렛에 넣을 미션을 고른 뒤 돌려보세요!</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button id="btn-mpool-rec" class="btn-ghost px-2.5 py-1 rounded-lg text-[11px] font-bold">추천 6종</button>
          <button id="btn-mpool-all" class="btn-ghost px-2.5 py-1 rounded-lg text-[11px] font-bold">전체 선택</button>
          <button id="btn-mpool-none" class="btn-ghost px-2.5 py-1 rounded-lg text-[11px] font-bold">해제</button>
          <button id="btn-spin-mission-roulette" class="btn-accent px-4 py-1.5 rounded-xl text-xs font-black">🎲 선택 미션 룰렛 돌리기!</button>
        </div>
      </div>
    </div>

    <!-- Skill Reward Roulette Panel -->
    <div class="surface-inset rounded-2xl p-3.5 space-y-2.5">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <span class="text-xs font-bold">🎡 승리 팀 스킬 보상 룰렛 / 언더독 보급</span>
        <button id="btn-modal-underdog" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-bold" style="color:var(--amber); border-color:var(--amber-border);">🎁 꼴찌 팀 언더독 보급 룰렛</button>
      </div>
      <div class="grid grid-cols-3 gap-2">
        ${['A', 'B', 'C'].map(tk => `<button data-modal-spin="${tk}" class="py-2 rounded-xl text-xs font-black text-white" style="background:${TEAM_COLORS[tk].hex};">🎡 ${esc(state.teams[tk].name)} 보상 룰렛</button>`).join('')}
      </div>
    </div>

    <!-- Editable Mission Presets Grid -->
    <div class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="text-xs font-bold">⚡ 돌발 미션 프리셋 (${presets.length}종 · 체크=룰렛 포함 · 상단 2종 디지털 연동)</div>
        <div class="flex items-center gap-1.5">
          <button id="btn-add-mission-preset" class="btn-accent px-3 py-1 rounded-lg text-[11px] font-bold">+ 새 미션 추가</button>
          <button id="btn-reset-mission-presets" class="btn-ghost px-2.5 py-1 rounded-lg text-[11px]" style="color:var(--text-muted);">기본 16종 복원</button>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${presets.map((p, idx) => {
          const checked = poolSet.has(p.id);
          return `
            <div class="surface-inset rounded-xl p-3 flex flex-col justify-between gap-2 transition" style="border: 1.5px solid ${checked ? 'var(--accent)' : p.digitalType ? 'var(--accent-border)' : 'var(--border)'}; background:${checked ? 'var(--accent-soft)' : 'var(--bg-surface-2)'};">
              <div class="space-y-1">
                <div class="flex items-start justify-between gap-2">
                  <label class="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                    <input type="checkbox" data-toggle-mpool="${esc(p.id)}" ${checked ? 'checked' : ''} class="w-4 h-4 accent-[var(--accent)] shrink-0" />
                    <span class="font-bold text-sm leading-snug">${p.digitalType ? '📱 ' : p.stopwatch ? '⏱️ ' : ''}${esc(p.title)}</span>
                  </label>
                  <span class="tag-pill text-[10px] shrink-0">${esc(p.tag)}</span>
                </div>
                <p class="text-[11px] leading-snug pl-6" style="color:var(--text-secondary);">${esc(p.desc)}</p>
              </div>
              <div class="flex items-center gap-1.5 pl-6">
                <button data-launch-preset="${idx}" class="btn-accent flex-1 py-1.5 rounded-lg text-xs font-bold">발동하기 ▶</button>
                <button data-edit-mission="${idx}" class="btn-ghost px-2.5 py-1.5 rounded-lg text-xs font-bold">✏️ 편집</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
  const m = document.getElementById('mission-modal');
  m.classList.remove('hidden'); m.classList.add('flex');

  const syncPoolConfig = (ids) => {
    state.gameConfig.missionPoolIds = ids;
    state.gameConfig.updatedAt = Date.now();
    if (state.fbUrl && fbConnected) fbWriteGlobal('gameConfig', state.gameConfig);
    saveState(true);
    openMissionModal();
  };

  const bSpinM = document.getElementById('btn-spin-mission-roulette');
  if (bSpinM) bSpinM.onclick = () => {
    if (getMissionPoolIds().length < 2) { showToast('룰렛에 넣을 미션을 최소 2개 이상 체크해 주세요!', 'error'); return; }
    m.classList.add('hidden'); m.classList.remove('flex');
    startMissionRouletteSpin();
  };
  const bRec = document.getElementById('btn-mpool-rec');
  if (bRec) bRec.onclick = () => syncPoolConfig(presets.slice(0, 6).map(p => p.id));
  const bAll = document.getElementById('btn-mpool-all');
  if (bAll) bAll.onclick = () => syncPoolConfig(presets.map(p => p.id));
  const bNone = document.getElementById('btn-mpool-none');
  if (bNone) bNone.onclick = () => syncPoolConfig([]);
  const bAddM = document.getElementById('btn-add-mission-preset');
  if (bAddM) bAddM.onclick = () => openMissionEditModal(-1);
  const bResetM = document.getElementById('btn-reset-mission-presets');
  if (bResetM) bResetM.onclick = () => {
    openConfirm('미션 기본값 복원', '편집/추가한 돌발 미션을 기본 16종으로 복원할까요?', () => {
      state.gameConfig.missionPresets = JSON.parse(JSON.stringify(DEFAULT_MISSION_PRESETS));
      state.gameConfig.missionPoolIds = DEFAULT_MISSION_PRESETS.slice(0, 6).map(p => p.id);
      state.gameConfig.updatedAt = Date.now();
      if (state.fbUrl && fbConnected) fbWriteGlobal('gameConfig', state.gameConfig);
      saveState(true);
      openMissionModal();
      showToast('기본 16종 돌발 미션으로 복원했습니다!', 'info');
    });
  };
  body.querySelectorAll('[data-toggle-mpool]').forEach(chk => {
    chk.onchange = () => {
      const id = chk.dataset.toggleMpool;
      const cur = new Set(getMissionPoolIds());
      if (chk.checked) cur.add(id); else cur.delete(id);
      syncPoolConfig(Array.from(cur));
    };
  });
  body.querySelectorAll('[data-edit-mission]').forEach(b => {
    b.onclick = () => openMissionEditModal(Number(b.dataset.editMission));
  });

  const uBtn = document.getElementById('btn-modal-underdog');
  if (uBtn) uBtn.onclick = () => { m.classList.add('hidden'); m.classList.remove('flex'); triggerUnderdogSupply(); };
  body.querySelectorAll('[data-modal-spin]').forEach(b => {
    b.onclick = () => { m.classList.add('hidden'); m.classList.remove('flex'); startRouletteSpin(b.dataset.modalSpin, false); };
  });
  body.querySelectorAll('[data-launch-preset]').forEach(b => {
    b.onclick = () => { launchMission(presets[Number(b.dataset.launchPreset)]); openMissionModal(); };
  });
  bindMissionInlineControls(body);
}

function openMissionEditModal(idx = -1) {
  const presets = state.gameConfig.missionPresets || [];
  const isNew = idx < 0 || !presets[idx];
  const p = isNew ? { id: '', title: '', tag: '현장 미션', desc: '', timerSec: 45, digitalType: '', stopwatch: false } : presets[idx];
  document.getElementById('mission-edit-title').textContent = isNew ? '+ 새 돌발 미션 추가' : `✏️ 돌발 미션 편집 (${p.id})`;
  document.getElementById('me-idx').value = String(isNew ? -1 : idx);
  document.getElementById('me-title').value = p.title || '';
  document.getElementById('me-tag').value = p.tag || '';
  document.getElementById('me-desc').value = p.desc || '';
  document.getElementById('me-timer').value = String(Number(p.timerSec) || 0);
  document.getElementById('me-digital').value = p.digitalType || '';
  document.getElementById('me-stopwatch').checked = !!p.stopwatch;
  document.getElementById('btn-delete-me').classList.toggle('hidden', isNew);
  const m = document.getElementById('mission-edit-modal');
  m.classList.remove('hidden'); m.classList.add('flex');
  setTimeout(() => { const el = document.getElementById('me-title'); if (el) el.focus(); }, 30);
}

function bindMissionInlineControls(container) {
  const closeBtn = container.querySelector('#btn-host-close-mission');
  if (closeBtn) closeBtn.onclick = () => { closeMission(); const mm = document.getElementById('mission-modal'); if (mm && !mm.classList.contains('hidden')) openMissionModal(); };
  const revBtn = container.querySelector('#btn-host-reveal-digital');
  if (revBtn) revBtn.onclick = () => { revealDigitalMission(); const mm = document.getElementById('mission-modal'); if (mm && !mm.classList.contains('hidden')) openMissionModal(); };
  const swT = container.querySelector('#btn-sw-toggle');
  if (swT) swT.onclick = () => { toggleStopwatch(); const mm = document.getElementById('mission-modal'); if (mm && !mm.classList.contains('hidden')) openMissionModal(); };
  const swL = container.querySelector('#btn-sw-lap');
  if (swL) swL.onclick = () => { lapStopwatch(); const mm = document.getElementById('mission-modal'); if (mm && !mm.classList.contains('hidden')) openMissionModal(); };
  const swR = container.querySelector('#btn-sw-reset');
  if (swR) swR.onclick = () => { resetStopwatch(); const mm = document.getElementById('mission-modal'); if (mm && !mm.classList.contains('hidden')) openMissionModal(); };
  container.querySelectorAll('[data-spin-roulette]').forEach(b => {
    b.onclick = () => {
      const mm = document.getElementById('mission-modal');
      if (mm) { mm.classList.add('hidden'); mm.classList.remove('flex'); }
      startRouletteSpin(b.dataset.spinRoulette, false);
    };
  });
}

function openTuningModal() {
  const cfg = state.gameConfig;
  const body = document.getElementById('tuning-modal-body');
  body.innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
      <div class="surface-inset rounded-2xl p-4 space-y-2.5">
        <div class="font-bold text-sm">🎛️ 게임 규칙 &amp; 역전 장치</div>
        <div class="flex justify-between items-center"><span>투표 후보 카드 수 (3~5)</span><input id="t-draft-cnt" type="number" min="3" max="5" class="input-analog w-20 text-center py-1" value="${cfg.rules.draftCount}" /></div>
        <div class="flex justify-between items-center"><span>오클릭 방지 유예 (1~3초)</span><input id="t-undo-sec" type="number" min="1" max="3" class="input-analog w-20 text-center py-1" value="${cfg.rules.undoGraceSec}" /></div>
        <div class="flex justify-between items-center"><span>리딩 타임 수동 초 (0=자동)</span><input id="t-read-sec" type="number" min="0" max="20" class="input-analog w-20 text-center py-1" value="${cfg.rules.readingTimeOverrideSec}" /></div>
        <div class="flex justify-between items-center"><span>에이스 정답 배율</span><input id="t-ace-mult" type="number" step="0.5" min="1" max="4" class="input-analog w-20 text-center py-1" value="${cfg.rules.aceMultiplier}" /></div>
        <div class="flex justify-between items-center"><span>1위 현상금 강탈 점수</span><input id="t-bounty-pts" type="number" min="20" max="300" step="10" class="input-analog w-20 text-center py-1" value="${cfg.rules.bountyStealPts}" /></div>
        <div class="flex justify-between items-center"><span>스킬 팀 찬성 기준 (명)</span><input id="t-skill-vote" type="number" min="1" max="4" class="input-analog w-20 text-center py-1" value="${cfg.rules.skillVoteThreshold}" /></div>
      </div>

      <div class="surface-inset rounded-2xl p-4 space-y-2.5">
        <div class="font-bold text-sm">📊 배점 &amp; 스킬 파라미터</div>
        <div class="flex justify-between items-center"><span>개인 정답 기본 (하 / 중 / 상)</span>
          <div class="flex gap-1"><input id="t-base-l" type="number" class="input-analog w-14 text-center py-1" value="${cfg.scoring.diffBase['하']}" /><input id="t-base-m" type="number" class="input-analog w-14 text-center py-1" value="${cfg.scoring.diffBase['중']}" /><input id="t-base-h" type="number" class="input-analog w-14 text-center py-1" value="${cfg.scoring.diffBase['상']}" /></div>
        </div>
        <div class="flex justify-between items-center"><span>개인 노힌트 보너스</span><input id="t-nohint" type="number" class="input-analog w-20 text-center py-1" value="${cfg.scoring.noHintBonus}" /></div>
        <div class="flex justify-between items-center"><span>최속 정답자 보너스</span><input id="t-speed" type="number" class="input-analog w-20 text-center py-1" value="${cfg.scoring.speedBonusCorrect}" /></div>
        <div class="flex justify-between items-center"><span>더블업 배율 / 쉴드 방어(%)</span>
          <div class="flex gap-1"><input id="t-dbl" type="number" step="0.5" class="input-analog w-16 text-center py-1" value="${cfg.skillParams.doubleMultiplier}" /><input id="t-shield" type="number" class="input-analog w-16 text-center py-1" value="${cfg.skillParams.shieldRefundPct}" /></div>
        </div>
        <div class="flex justify-between items-center"><span>저격 성공 보너스</span><input id="t-snipe" type="number" class="input-analog w-20 text-center py-1" value="${cfg.skillParams.snipeBonusPts}" /></div>
        <div class="flex justify-between items-center"><span>주제 퀴즈 (쉬움 / 보통 / 어려움)</span>
          <div class="flex gap-1"><input id="t-teasy" type="number" class="input-analog w-14 text-center py-1" value="${cfg.scoring.topicEasyBase ?? cfg.scoring.topicWarmBase ?? 100}" /><input id="t-tmid" type="number" class="input-analog w-14 text-center py-1" value="${cfg.scoring.topicMidBase ?? cfg.scoring.topicMainBase ?? 150}" /><input id="t-thard" type="number" class="input-analog w-14 text-center py-1" value="${cfg.scoring.topicHardBase ?? 200}" /></div>
        </div>
      </div>
    </div>

    <!-- Team Skill Inventory Direct +/- Control -->
    <div class="surface-inset rounded-2xl p-4 space-y-2.5 text-xs">
      <div class="font-bold text-sm">🃏 팀별 스킬 개수 직접 조절 (상식 / 주제 검색찬스)</div>
      <div class="space-y-2">
        ${['A', 'B', 'C'].map(tk => `
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-bold w-20 truncate" style="color:${TEAM_COLORS[tk].hex};">${esc(state.teams[tk].name)}</span>
            ${getModeSkillKeys('random').map(sk => `
              <div class="inline-flex items-center gap-1 surface-card rounded-lg px-2 py-1">
                <span>${SKILL_META[sk].icon}</span>
                <button data-tune-ch="${tk}:random:${sk}:-1" class="px-1 font-bold">-</button>
                <span class="font-mono-kr font-bold">${state.teams[tk].chances.random[sk] || 0}</span>
                <button data-tune-ch="${tk}:random:${sk}:1" class="px-1 font-bold">+</button>
              </div>
            `).join('')}
            <div class="inline-flex items-center gap-1 surface-card rounded-lg px-2 py-1" title="주제 퀴즈 전용 검색 찬스">
              <span>🔍</span>
              <button data-tune-ch="${tk}:topic:search:-1" class="px-1 font-bold">-</button>
              <span class="font-mono-kr font-bold">${state.teams[tk].chances.topic.search || 0}</span>
              <button data-tune-ch="${tk}:topic:search:1" class="px-1 font-bold">+</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="flex justify-between items-center pt-2">
      <button id="btn-tuning-clean-reset" class="btn-ghost px-3 py-2 rounded-xl text-xs font-bold" style="color:var(--crimson);">🧹 v27 전체 데이터 초기화</button>
      <button id="btn-save-tuning" class="btn-accent px-5 py-2.5 rounded-xl text-xs font-black">저장 &amp; 클라우드 동기화</button>
    </div>
  `;
  const m = document.getElementById('tuning-modal');
  m.classList.remove('hidden'); m.classList.add('flex');

  body.querySelectorAll('[data-tune-ch]').forEach(b => {
    b.onclick = () => {
      const [tk, mk, sk, d] = b.dataset.tuneCh.split(':');
      adjustTeamChance(tk, mk, sk, Number(d));
      openTuningModal();
    };
  });
  document.getElementById('btn-tuning-clean-reset').onclick = () => {
    openConfirm('v27 전체 초기화', '모든 점수, 플레이어, 출제 기록을 초기 상태로 되돌릴까요?', () => {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_V26_KEY);
      state = createInitialState();
      drawDraftCandidates(false);
      saveState(true);
      m.classList.add('hidden'); m.classList.remove('flex');
      renderAll();
      showToast('깔끔하게 초기화되었습니다.', 'success');
    });
  };
  document.getElementById('btn-save-tuning').onclick = () => {
    cfg.rules.draftCount = Math.max(3, Math.min(5, Number(document.getElementById('t-draft-cnt').value) || 3));
    cfg.rules.undoGraceSec = Math.max(1, Math.min(3, Number(document.getElementById('t-undo-sec').value) || 3));
    cfg.rules.readingTimeOverrideSec = Math.max(0, Math.min(20, Number(document.getElementById('t-read-sec').value) || 0));
    cfg.rules.aceMultiplier = Number(document.getElementById('t-ace-mult').value) || 2;
    cfg.rules.bountyStealPts = Number(document.getElementById('t-bounty-pts').value) || 80;
    cfg.rules.skillVoteThreshold = Math.max(1, Math.min(4, Number(document.getElementById('t-skill-vote').value) || 3));
    cfg.scoring.diffBase['하'] = Number(document.getElementById('t-base-l').value) || 30;
    cfg.scoring.diffBase['중'] = Number(document.getElementById('t-base-m').value) || 45;
    cfg.scoring.diffBase['상'] = Number(document.getElementById('t-base-h').value) || 60;
    cfg.scoring.noHintBonus = Number(document.getElementById('t-nohint').value) || 15;
    cfg.scoring.speedBonusCorrect = Number(document.getElementById('t-speed').value) || 15;
    cfg.skillParams.doubleMultiplier = Number(document.getElementById('t-dbl').value) || 2;
    cfg.skillParams.shieldRefundPct = Number(document.getElementById('t-shield').value) || 50;
    cfg.skillParams.snipeBonusPts = Number(document.getElementById('t-snipe').value) || 60;
    cfg.scoring.topicEasyBase = Number(document.getElementById('t-teasy').value) || 100;
    cfg.scoring.topicMidBase = Number(document.getElementById('t-tmid').value) || 150;
    cfg.scoring.topicHardBase = Number(document.getElementById('t-thard').value) || 200;
    cfg.scoring.topicWarmBase = cfg.scoring.topicEasyBase;
    cfg.scoring.topicMainBase = cfg.scoring.topicMidBase;
    cfg.updatedAt = Date.now();
    if (state.fbUrl && fbConnected) fbWriteGlobal('gameConfig', cfg);
    saveState(true);
    m.classList.add('hidden'); m.classList.remove('flex');
    renderAll();
    showToast('설정을 저장하고 실시간 반영했습니다!', 'success');
  };
}

function openEditModal(kind = 'random', qId = null, presetTopicName = '') {
  const isTopic = kind === 'topic';
  document.getElementById('eq-kind').value = kind;
  document.getElementById('eq-random-meta').classList.toggle('hidden', isTopic);
  document.getElementById('eq-topic-meta').classList.toggle('hidden', !isTopic);
  const q = qId ? (isTopic ? getTopicQuestionById(qId) : getQuestionById(qId)) : null;

  document.getElementById('edit-modal-title').textContent = q
    ? `${isTopic ? '주제' : '상식'} 문제 편집 (${q.id})`
    : `+ 새 ${isTopic ? '주제' : '상식'} 문제 추가`;
  document.getElementById('eq-id').value = q ? q.id : '';

  if (isTopic) {
    const dl = document.getElementById('eq-topic-datalist');
    if (dl) {
      dl.innerHTML = getAllTopicsList().map(t => `<option value="${esc(t.name)}">${esc(t.icon)} ${esc(t.cat)}</option>`).join('');
    }
    const defaultName = presetTopicName || (state.bankTab === 'topic' && state.bankTopicFilter && state.bankTopicFilter !== 'all' ? getTopicInfo(state.bankTopicFilter).name : '');
    document.getElementById('eq-topic-name').value = q ? q.topic : defaultName;
    document.getElementById('eq-topic-tier').value = q ? getTopicDiff(q) : '보통';
    document.getElementById('eq-topic-sub').value = q ? (q.sub || '') : '';
    document.getElementById('eq-topic-ans').value = q ? String(q.ansIdx) : '0';
    const tTagsEl = document.getElementById('eq-topic-tags');
    if (tTagsEl) tTagsEl.value = q ? (q.tags || []).join(', ') : '';
  } else {
    document.getElementById('eq-diff').value = q ? q.diff : '중';
    document.getElementById('eq-domain').value = q ? q.domain : '언어·문화';
    document.getElementById('eq-qtype').value = q ? q.qtype : '상식·지식형';
    document.getElementById('eq-ans').value = q ? String(q.ansIdx) : '0';
    document.getElementById('eq-teaser').value = q ? (q.teaser || '') : '';
    document.getElementById('eq-tags').value = q ? (q.tags || []).join(', ') : '';
  }

  document.getElementById('eq-q').value = q ? q.q : '';
  for (let i = 0; i < 4; i++) document.getElementById(`eq-opt${i}`).value = q ? (q.opts[i] || '') : '';
  document.getElementById('eq-hint').value = q ? q.hint : '';
  document.getElementById('eq-exp').value = q ? q.exp : '';
  document.getElementById('eq-img-url').value = q ? (q.expImg || '') : '';
  document.getElementById('btn-delete-eq').classList.toggle('hidden', !q);
  updateEditImgPreview();

  const m = document.getElementById('edit-modal');
  m.classList.remove('hidden'); m.classList.add('flex');
}

function openNewTopicModal(topicId = null) {
  const m = document.getElementById('new-topic-modal');
  if (!m) return;
  const ct = topicId ? getTopicInfo(topicId) : null;
  const isEdit = !!(ct && ct.isCustom);
  document.getElementById('new-topic-modal-title').textContent = isEdit ? `주제 편집 (${ct.name})` : '+ 새 주제 만들기';
  document.getElementById('nt-id').value = isEdit ? String(ct.id) : '';
  document.getElementById('nt-name').value = isEdit ? (ct.name || '') : '';
  document.getElementById('nt-cat').value = isEdit ? (ct.cat || '현장 추가') : '현장 추가';
  document.getElementById('nt-icon').value = isEdit ? (ct.icon || '🧩') : '🧩';
  document.getElementById('nt-open-q-wrap').classList.toggle('hidden', isEdit);
  document.getElementById('nt-open-q').checked = !isEdit;
  document.getElementById('btn-delete-nt').classList.toggle('hidden', !isEdit);
  m.classList.remove('hidden'); m.classList.add('flex');
  setTimeout(() => { const el = document.getElementById('nt-name'); if (el) el.focus(); }, 30);
}

function updateEditImgPreview() {
  const url = document.getElementById('eq-img-url').value.trim();
  const resolved = resolveExpImgSrc({ expImg: url });
  const wrap = document.getElementById('eq-img-preview-wrap');
  const img = document.getElementById('eq-img-preview');
  const clr = document.getElementById('btn-clear-eq-img');
  if (resolved) {
    img.src = resolved;
    wrap.classList.remove('hidden');
    clr.classList.remove('hidden');
  } else {
    img.src = '';
    wrap.classList.add('hidden');
    clr.classList.add('hidden');
  }
}

function openQrModal() {
  document.getElementById('qr-room-label').textContent = state.roomCode;
  const invite = getInviteUrl();
  document.getElementById('qr-url-text').textContent = invite;
  const box = document.getElementById('qr-canvas-box');
  box.innerHTML = '';
  if (typeof QRCode !== 'undefined') {
    new QRCode(box, { text: invite, width: 200, height: 200, colorDark: '#171614', colorLight: '#FFFFFF' });
  }
  const m = document.getElementById('qr-modal');
  m.classList.remove('hidden'); m.classList.add('flex');
}

function openCloudModal() {
  document.getElementById('input-fb-url').value = state.fbUrl || '';
  document.getElementById('input-room-code').value = state.roomCode || '4829';
  document.getElementById('fb-test-result').classList.add('hidden');
  const m = document.getElementById('cloud-modal');
  m.classList.remove('hidden'); m.classList.add('flex');
}

function openAwardsModal() {
  const ranked = getRankedTeams();
  const prizes = ['🥇 1위 · 상품', '🥈 2위 · 생존', '🧹 3위 · 청소 당첨'];
  const an = computeAwardsAnalytics();
  const dp = an.domainPerfects[0] || null;
  const dz = an.domainZeros[0] || null;

  document.getElementById('btn-toggle-tv-awards').textContent = state.tvAwardsActive ? '📺 TV 시상식 끄기' : '📺 TV에 시상식 띄우기';
  const pgBtn = document.getElementById('btn-toggle-tv-awards-page');
  if (pgBtn) pgBtn.textContent = state.tvAwardsPage === 2 ? '🏆 TV 포디움 페이지(1/2)' : '📊 TV 상세 통계 페이지(2/2)';

  document.getElementById('awards-content').innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      ${ranked.map((t, i) => `
        <div class="surface-inset rounded-2xl p-4 flex items-center justify-between" style="border-left: 5px solid ${t.meta.hex};">
          <div>
            <div class="text-xs font-bold" style="color:${t.meta.hex};">${prizes[i]}</div>
            <div class="font-bold text-lg">${esc(t.name)}</div>
          </div>
          <div class="font-mono-kr font-black text-2xl" style="color:${t.meta.hex};">${t.score}</div>
        </div>
      `).join('')}
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
      <div class="surface-inset rounded-xl p-3"><div class="font-bold" style="color:var(--correct);">👑 최다 정답왕</div><div class="font-bold text-sm mt-1 truncate">${an.mostCorrect ? `${esc(an.mostCorrect.emoji)} ${esc(an.mostCorrect.name)}` : '-'}</div><div class="text-[11px] font-mono-kr" style="color:var(--text-muted);">${an.mostCorrect ? `${an.mostCorrect.correctCount}정답 (${an.mostCorrect.accPct}%)` : ''}</div></div>
      <div class="surface-inset rounded-xl p-3"><div class="font-bold" style="color:var(--accent);">⚡ 평균 최속</div><div class="font-bold text-sm mt-1 truncate">${an.fastestAvg ? `${esc(an.fastestAvg.emoji)} ${esc(an.fastestAvg.name)}` : '-'}</div><div class="text-[11px] font-mono-kr" style="color:var(--text-muted);">${an.fastestAvg ? `평균 ${an.fastestAvg.avgSec}초 (최속 ${an.fastestAvg.minSec ?? '-'}초)` : ''}</div></div>
      <div class="surface-inset rounded-xl p-3"><div class="font-bold" style="color:var(--amber);">🐢 평균 최저속</div><div class="font-bold text-sm mt-1 truncate">${an.slowestAvg ? `${esc(an.slowestAvg.emoji)} ${esc(an.slowestAvg.name)}` : '-'}</div><div class="text-[11px] font-mono-kr" style="color:var(--text-muted);">${an.slowestAvg ? `평균 ${an.slowestAvg.avgSec}초` : ''}</div></div>
      <div class="surface-inset rounded-xl p-3"><div class="font-bold" style="color:#FF5E7E;">🔥 최다 연승왕</div><div class="font-bold text-sm mt-1 truncate">${an.streakKing ? `${esc(an.streakKing.emoji)} ${esc(an.streakKing.name)}` : '-'}</div><div class="text-[11px] font-mono-kr" style="color:var(--text-muted);">${an.streakKing ? `최대 ${an.streakKing.maxStreak}연승` : ''}</div></div>
      <div class="surface-inset rounded-xl p-3"><div class="font-bold" style="color:var(--correct);">${an.hasExactPerfect ? '💯 분야 만점자' : '✨ 분야 에이스'}</div><div class="font-bold text-sm mt-1 truncate">${dp ? `${esc(dp.player.emoji)} ${esc(dp.player.name)}` : '-'}</div><div class="text-[11px] font-mono-kr" style="color:var(--text-muted);">${dp ? `${esc(dp.cat)} ${dp.right}/${dp.total}` : '기록 없음'}</div></div>
      <div class="surface-inset rounded-xl p-3"><div class="font-bold" style="color:var(--crimson);">💀 분야 빵점자</div><div class="font-bold text-sm mt-1 truncate">${dz ? `${esc(dz.player.emoji)} ${esc(dz.player.name)}` : '-'}</div><div class="text-[11px] font-mono-kr" style="color:var(--text-muted);">${dz ? `${esc(dz.cat)} 0/${dz.total}` : '전원 선방!'}</div></div>
      <div class="surface-inset rounded-xl p-3"><div class="font-bold" style="color:#B784FF;">⚔️ 고난도 킬러</div><div class="font-bold text-sm mt-1 truncate">${an.hardKiller ? `${esc(an.hardKiller.emoji)} ${esc(an.hardKiller.name)}` : '-'}</div><div class="text-[11px] font-mono-kr" style="color:var(--text-muted);">${an.hardKiller ? `상/어려움 ${an.hardKiller.hardCorrect}회` : ''}</div></div>
      <div class="surface-inset rounded-xl p-3"><div class="font-bold" style="color:#38BDF8;">🎯 예측의 신</div><div class="font-bold text-sm mt-1 truncate">${an.betKing ? `${esc(an.betKing.emoji)} ${esc(an.betKing.name)}` : '-'}</div><div class="text-[11px] font-mono-kr" style="color:var(--text-muted);">${an.betKing ? `적중 ${an.betKing.betHits}회 (역배 ${an.betKing.upsetBetHits || 0})` : ''}</div></div>
    </div>

    ${(an.domainPerfects.length || an.domainZeros.length) ? `
      <div class="flex flex-wrap gap-1.5 text-[11px]">
        ${an.domainPerfects.map(d => `<span class="px-2 py-0.5 rounded-full font-bold" style="background:var(--correct-soft); color:var(--correct);">💯 ${esc(d.player.name)} · ${esc(d.cat)} ${d.right}/${d.total}</span>`).join('')}
        ${an.domainZeros.map(d => `<span class="px-2 py-0.5 rounded-full font-bold" style="background:var(--crimson-soft); color:var(--crimson);">💀 ${esc(d.player.name)} · ${esc(d.cat)} 0/${d.total}</span>`).join('')}
      </div>
    ` : ''}

    <div class="surface-inset rounded-2xl p-3 overflow-x-auto">
      <div class="text-xs font-bold mb-2">📊 개인별 전체 기여도 &amp; 상세 통계</div>
      <table class="w-full text-[11px] sm:text-xs font-mono-kr">
        <thead>
          <tr class="text-left border-b" style="color:var(--text-muted); border-color:var(--border);">
            <th class="py-1.5 pr-2">순위</th><th class="pr-2">이름</th><th class="pr-2">팀</th><th class="text-right pr-2">총기여</th><th class="text-right pr-2">정답</th><th class="text-right pr-2">평균속도</th><th class="text-right pr-2">최속</th><th class="text-right pr-2">연승</th><th class="text-right">예측</th>
          </tr>
        </thead>
        <tbody>
          ${an.scoreRanking.map((p, i) => `
            <tr class="border-b" style="border-color:var(--border);">
              <td class="py-1.5 pr-2 font-bold">${i + 1}</td>
              <td class="pr-2 font-sans font-bold">${esc(p.emoji)} ${esc(p.name)}</td>
              <td class="pr-2 font-sans font-bold" style="color:${p.team && TEAM_COLORS[p.team] ? TEAM_COLORS[p.team].hex : 'inherit'};">${p.team ? esc(state.teams[p.team].name) : '-'}</td>
              <td class="text-right pr-2 font-black">${p.score || 0}</td>
              <td class="text-right pr-2">${p.correctCount || 0}/${p.totalSubmissions || 0} (${p.accPct}%)</td>
              <td class="text-right pr-2">${p.avgSec !== null ? `${p.avgSec}s` : '-'}</td>
              <td class="text-right pr-2">${p.minSec !== null ? `${p.minSec}s` : '-'}</td>
              <td class="text-right pr-2">${p.maxStreak || 0}</td>
              <td class="text-right">${p.betHits || 0}${p.upsetBetHits ? `(역${p.upsetBetHits})` : ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
  const m = document.getElementById('awards-modal');
  m.classList.remove('hidden'); m.classList.add('flex');
  playSfx('fanfare');
}

// =========================================================================
// DYNAMIC EVENT BINDING
// =========================================================================
function bindDynamicEvents() {
  const root = document.getElementById('app-root');
  if (!root) return;

  // Lightbox image click
  root.querySelectorAll('[data-lightbox-src]').forEach(img => {
    img.onclick = () => {
      document.getElementById('lightbox-img').src = img.dataset.lightboxSrc;
      const lb = document.getElementById('lightbox-modal');
      lb.classList.remove('hidden'); lb.classList.add('flex');
    };
  });

  // ---- HOST EVENTS ----
  if (isHostConsole) {
    bindMissionInlineControls(root);
    const bindClick = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };

    bindClick('btn-demo-players', addHostDemoPlayers);
    bindClick('btn-auto-balance', autoBalanceTeams);
    bindClick('btn-lobby-start-game', completeLobbyAndStart);
    bindClick('btn-start-draft', startCaptainDraft);
    bindClick('btn-lobby-copy-board', () => copyText(getBoardUrl(), '📺 TV 보드 링크를 복사했어요!'));
    bindClick('btn-lobby-open-board', () => window.open(getBoardUrl(), '_blank'));
    bindClick('btn-lobby-qr', openQrModal);
    bindClick('btn-lobby-reset-all', () => openConfirm('점수·기록 초기화', '팀 점수, 개인 기록, 출제 이력, 스킬 가방을 초기화할까요?', resetAllScoresAndProgress));
    bindClick('btn-underdog-supply', triggerUnderdogSupply);
    bindClick('btn-undo-score', undoLastScore);

    // Lobby manual add player form
    const addPF = document.getElementById('host-add-player-form');
    if (addPF) addPF.onsubmit = (e) => {
      e.preventDefault();
      addSinglePlayerByHost(document.getElementById('input-host-p-name').value, document.getElementById('input-host-p-emoji').value);
      document.getElementById('input-host-p-name').value = '';
    };

    root.querySelectorAll('[data-set-lobby-stage]').forEach(b => b.onclick = () => { state.lobbyStage = b.dataset.setLobbyStage; saveState(true); renderAll(); });
    root.querySelectorAll('[data-cap-team]').forEach(b => b.onclick = () => { const [pid, tk] = b.dataset.capTeam.split(':'); designateCaptainForTeam(pid, tk); });
    root.querySelectorAll('[data-draft-pick]').forEach(b => b.onclick = () => { const [tk, pid] = b.dataset.draftPick.split(':'); pickDraftMember(tk, pid); });
    root.querySelectorAll('[data-save-tname]').forEach(b => b.onclick = () => { const tk = b.dataset.saveTname; submitCaptainTeamName(tk, document.getElementById(`host-tname-${tk}`).value); });
    root.querySelectorAll('[data-set-leader]').forEach(b => b.onclick = () => setTeamLeader(b.dataset.setLeader));
    root.querySelectorAll('[data-remove-player]').forEach(b => b.onclick = () => removePlayerByHost(b.dataset.removePlayer));
    root.querySelectorAll('[data-move-player]').forEach(sel => sel.onchange = () => movePlayerTeam(sel.dataset.movePlayer, sel.value));

    // Random Quiz Director Actions
    bindClick('btn-close-vote', closeVotingAndLaunch);
    bindClick('btn-redraw-draft', () => drawDraftCandidates(true));
    bindClick('btn-instant-random', launchRandomImmediately);
    bindClick('btn-launch-from-ace', () => { if (state.pendingQId) launchQuestion(state.pendingQId, true); });
    bindClick('btn-open-options-now', openOptionsNow);
    bindClick('btn-open-hint', openHint);
    bindClick('btn-extend-timer', () => extendTimer(15));
    bindClick('btn-reveal-selectors', revealSelectors);
    bindClick('btn-reveal-answer', revealAnswerAndScore);
    bindClick('btn-next-round', () => drawDraftCandidates(true));
    bindClick('btn-toggle-cheat', () => { state.showHostCheat = !state.showHostCheat; saveState(false); renderAll(); });

    const qDraftCnt = document.getElementById('quick-draft-count');
    if (qDraftCnt) qDraftCnt.onchange = () => {
      state.gameConfig.rules.draftCount = Number(qDraftCnt.value) || 3;
      if (state.phase === 'draft') drawDraftCandidates(true); else { saveState(true); renderAll(); }
    };
    bindClick('quick-toggle-reading', () => { state.gameConfig.rules.readingTimeEnabled = !state.gameConfig.rules.readingTimeEnabled; saveState(true); renderAll(); });
    const qUndo = document.getElementById('quick-undo-sec');
    if (qUndo) qUndo.onchange = () => { state.gameConfig.rules.undoGraceSec = Number(qUndo.value) || 3; saveState(true); renderAll(); };
    bindClick('quick-toggle-ace', () => { state.gameConfig.rules.acePrepEnabled = !state.gameConfig.rules.acePrepEnabled; saveState(true); renderAll(); });
    bindClick('quick-toggle-bounty', () => { state.gameConfig.rules.bountyEnabled = !state.gameConfig.rules.bountyEnabled; state.bountyTargetTeam = computeBountyTarget(); saveState(true); renderAll(); });
    root.querySelectorAll('[data-set-mult]').forEach(b => b.onclick = () => { state.gameConfig.rules.roundMultiplier = Number(b.dataset.setMult) || 1; saveState(true); renderAll(); });

    const dfDiff = document.getElementById('draft-filter-diff');
    if (dfDiff) dfDiff.onchange = () => { state.draftFilterDiff = dfDiff.value; drawDraftCandidates(true); };
    root.querySelectorAll('[data-launch-card]').forEach(b => b.onclick = () => enterAcePrepOrLaunch(b.dataset.launchCard));
    root.querySelectorAll('[data-pick-ace]').forEach(b => b.onclick = () => { const [tk, pid] = b.dataset.pickAce.split(':'); setTeamAce(tk, pid); });
    root.querySelectorAll('[data-edit-q]').forEach(b => b.onclick = () => openEditModal('random', b.dataset.editQ));
    root.querySelectorAll('[data-score-adj]').forEach(b => b.onclick = () => { const [tk, d] = b.dataset.scoreAdj.split(':'); adjustTeamScore(tk, Number(d)); });
    root.querySelectorAll('[data-host-skill]').forEach(b => b.onclick = () => {
      const [tk, mk, sk] = b.dataset.hostSkill.split(':');
      if (SKILL_META[sk].needsTarget) openTargetPickerModal(tk, tk, sk, mk, true);
      else executeSkillHost(tk, sk, null, mk);
    });

    // Topic Quiz Director Actions
    root.querySelectorAll('[data-topic-pick-turn]').forEach(b => b.onclick = () => setTopicPickTurn(b.dataset.topicPickTurn));
    root.querySelectorAll('[data-select-topic]').forEach(b => b.onclick = () => selectTopicToPlay(b.dataset.selectTopic));
    root.querySelectorAll('[data-edit-custom-topic]').forEach(b => b.onclick = (e) => { e.stopPropagation(); openNewTopicModal(b.dataset.editCustomTopic); });
    bindClick('btn-new-topic', () => openNewTopicModal(null));
    bindClick('btn-add-topic-q', () => openEditModal('topic', null));
    bindClick('btn-reset-topic-done', () => resetTopicCompleted(null));
    bindClick('btn-topic-back-grid', backToTopicGrid);
    bindClick('btn-topic-back-grid-top', backToTopicGrid);
    bindClick('btn-topic-start-vote', startTopicVotePair);
    bindClick('btn-topic-finalize-vote', () => finalizeTopicVote(null));
    root.querySelectorAll('[data-topic-force-q]').forEach(b => b.onclick = () => finalizeTopicVote(b.dataset.topicForceQ));
    bindClick('btn-topic-launch-q', launchTopicQuestionAtCursor);
    bindClick('btn-topic-open-opts', openTopicOptionsNow);
    bindClick('btn-topic-hint', openTopicHint);
    bindClick('btn-topic-reveal-sel', revealTopicSelectors);
    bindClick('btn-topic-score', revealTopicAnswerAndScore);
    bindClick('btn-topic-next-q', nextTopicQuestion);
    root.querySelectorAll('[data-topic-role]').forEach(b => b.onclick = () => { const [tk, r] = b.dataset.topicRole.split(':'); setTopicTeamRole(tk, r); });
    root.querySelectorAll('[data-topic-rep]').forEach(b => b.onclick = () => { const [tk, pid] = b.dataset.topicRep.split(':'); setTopicTeamRole(tk, 'compete', pid); });
    root.querySelectorAll('[data-host-topic-pick]').forEach(b => b.onclick = () => {
      const [tk, idx] = b.dataset.hostTopicPick.split(':');
      applyTopicRepAnswer(tk, state.topicEntries[tk].playerId, Number(idx), false);
      saveState(true); renderAll();
    });
    root.querySelectorAll('[data-edit-topic-q]').forEach(b => b.onclick = () => openEditModal('topic', b.dataset.editTopicQ));
    root.querySelectorAll('[data-set-topic-diff]').forEach(b => b.onclick = () => {
      const [qid, lv] = b.dataset.setTopicDiff.split(':');
      setTopicQuestionDifficulty(qid, lv);
    });
    root.querySelectorAll('[data-toggle-topic-disabled]').forEach(b => b.onclick = () => toggleTopicQuestionDisabled(b.dataset.toggleTopicDisabled));
    bindClick('btn-reshuffle-topic-pool', () => reshuffleTopicPool());

    // Bank Filters & Pagination
    root.querySelectorAll('[data-bank-tab]').forEach(b => b.onclick = () => { state.bankTab = b.dataset.bankTab; state.bankVisibleCount = 60; renderAll(); });
    const bSearch = document.getElementById('bank-search-input');
    if (bSearch) bSearch.oninput = () => { state.bankSearch = bSearch.value; state.bankVisibleCount = 60; renderAll(); const inp = document.getElementById('bank-search-input'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } };
    const bDiff = document.getElementById('bank-diff-select');
    if (bDiff) bDiff.onchange = () => { state.bankDiff = bDiff.value; state.bankVisibleCount = 60; renderAll(); };
    const bDom = document.getElementById('bank-domain-select');
    if (bDom) bDom.onchange = () => { state.bankDomain = bDom.value; state.bankVisibleCount = 60; renderAll(); };
    const bTop = document.getElementById('bank-topic-select');
    if (bTop) bTop.onchange = () => { state.bankTopicFilter = bTop.value; state.bankVisibleCount = 60; renderAll(); };
    bindClick('btn-bank-load-more', () => { state.bankVisibleCount = (state.bankVisibleCount || 60) + 60; renderAll(); });
    bindClick('btn-bank-load-all', () => { state.bankVisibleCount = 9999; renderAll(); });
    bindClick('btn-bank-collapse', () => { state.bankVisibleCount = 60; renderAll(); });
    bindClick('btn-bank-new-topic', () => openNewTopicModal(null));
    bindClick('btn-bank-add-new', () => openEditModal(state.bankTab === 'topic' ? 'topic' : 'random', null));
    root.querySelectorAll('[data-bank-launch]').forEach(b => b.onclick = () => { state.activeTab = 'play'; enterAcePrepOrLaunch(b.dataset.bankLaunch); });
    root.querySelectorAll('[data-bank-edit]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.bankEdit.split(':'); openEditModal(k, id); });

    const simSel = document.getElementById('sim-player-select');
    if (simSel) simSel.onchange = () => { state.simPlayerId = simSel.value; renderAll(); };
  }

  // ---- PLAYER EVENTS (Standalone Phone & Simulator) ----
  const joinForm = document.getElementById('player-checkin-form');
  if (joinForm) {
    root.querySelectorAll('[data-pick-join-emoji]').forEach(b => b.onclick = () => { document.getElementById('p-join-emoji').value = b.dataset.pickJoinEmoji; });
    joinForm.onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('p-join-name').value.trim().slice(0, 12);
      const emoji = extractPureEmojis(document.getElementById('p-join-emoji').value) || '🦊';
      if (!name) return;
      const pid = 'p_' + Date.now() + '_' + Math.floor(Math.random() * 999);
      const pObj = { id: pid, name, emoji, team: null, score: 0, correctCount: 0, totalSubmissions: 0, totalResponseMs: 0, firstSubmitCount: 0, joinedAt: Date.now() };
      saveLocalPlayerId(pid);
      if (!state.players.some(x => x.id === pid)) state.players.push(pObj);
      sendPlayerAction('JOIN_PLAYER', pObj);
      playSfx('fanfare');
      renderAll();
    };
    root.querySelectorAll('[data-reclaim-pid]').forEach(b => b.onclick = () => { saveLocalPlayerId(b.dataset.reclaimPid); renderAll(); });
  }

  root.querySelectorAll('[data-open-skill-sheet]').forEach(b => b.onclick = () => { const [pid, mk] = b.dataset.openSkillSheet.split(':'); openSkillSheetModal(pid, mk); });
  root.querySelectorAll('[data-cast-skill-vote]').forEach(b => b.onclick = () => {
    const [pid, tk, propId, v, mk] = b.dataset.castSkillVote.split(':');
    castTeamSkillVote(pid, tk, propId, v, mk);
  });
  root.querySelectorAll('[data-player-draft-pick]').forEach(b => b.onclick = () => {
    const [tk, targetPid] = b.dataset.playerDraftPick.split(':');
    sendPlayerAction('DRAFT_PICK', { pickIdx: state.draftPickIdx, teamKey: tk, targetPlayerId: targetPid, ts: Date.now() });
    playSfx('vote');
  });
  const tNameForm = document.getElementById('player-team-name-form');
  if (tNameForm) tNameForm.onsubmit = (e) => {
    e.preventDefault();
    submitCaptainTeamName(tNameForm.dataset.tkey, document.getElementById('p-team-name-input').value);
  };
  root.querySelectorAll('[data-player-vote]').forEach(b => b.onclick = () => { const [pid, qId] = b.dataset.playerVote.split(':'); castDraftVote(pid, qId); });
  root.querySelectorAll('[data-player-topic-vote]').forEach(b => b.onclick = () => { const [pid, tk, qId] = b.dataset.playerTopicVote.split(':'); castTopicRepVote(pid, tk, qId); });
  root.querySelectorAll('[data-player-ace]').forEach(b => b.onclick = () => { const [tk, pid] = b.dataset.playerAce.split(':'); setTeamAce(tk, pid); });
  root.querySelectorAll('[data-player-ans]').forEach(b => b.onclick = () => { const [pid, idx] = b.dataset.playerAns.split(':'); playerClickRandomOption(pid, Number(idx)); });
  root.querySelectorAll('[data-player-topic-ans]').forEach(b => b.onclick = () => { const [pid, tk, idx] = b.dataset.playerTopicAns.split(':'); playerClickTopicOption(pid, tk, Number(idx)); });
  root.querySelectorAll('[data-place-bet]').forEach(b => b.onclick = () => { const [pid, tgt, pick] = b.dataset.placeBet.split(':'); placeTopicBet(pid, tgt, pick); });

  const supForm = document.getElementById('supporter-signal-form');
  if (supForm) supForm.onsubmit = (e) => {
    e.preventDefault();
    const checked = supForm.querySelector('input[name="sup-opt"]:checked');
    const optIdx = checked ? Number(checked.value) : null;
    const msg = document.getElementById('sup-msg-input').value;
    sendSupporterSignal(supForm.dataset.pid, supForm.dataset.tkey, optIdx, msg);
    document.getElementById('sup-msg-input').value = '';
  };

  root.querySelectorAll('[data-digital-num]').forEach(b => b.onclick = () => {
    const [entryKey, val, tk] = b.dataset.digitalNum.split(':');
    submitDigitalMissionInput(entryKey, Number(val), { team: tk });
  });
  const batForm = document.getElementById('digital-battery-form');
  if (batForm) batForm.onsubmit = (e) => {
    e.preventDefault();
    const val = Number(document.getElementById('input-battery-pct').value);
    submitDigitalMissionInput(batForm.dataset.entry, val, { team: batForm.dataset.team, name: batForm.dataset.name });
  };
  root.querySelectorAll('[data-send-reaction]').forEach(b => b.onclick = () => {
    const [em, nm] = b.dataset.sendReaction.split(':');
    sendReaction(em, nm);
  });
}

// =========================================================================
// STATIC SHELL EVENTS, KEYBOARD SHORTCUTS & 250ms REALTIME TICKER
// =========================================================================
function bindStaticShellEvents() {
  // FIXED P0 BUG: Bind BOTH desktop #host-nav AND mobile #mobile-host-nav!
  document.querySelectorAll('#host-nav [data-tab], #mobile-host-nav [data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      state.tvAwardsActive = false;
      playSfx('click');
      saveState(true);
      renderAll();
    });
  });

  // Utility bar buttons (FIXED TV board button toast!)
  document.getElementById('btn-open-mission').onclick = openMissionModal;
  document.getElementById('btn-open-tuning').onclick = openTuningModal;
  document.getElementById('btn-open-board-link').onclick = () => {
    copyText(getBoardUrl(), '📺 TV 보드 링크를 복사했어요! (새 창으로 바로 열기: QR 모달 이용)');
  };
  document.getElementById('btn-open-qr').onclick = openQrModal;
  document.getElementById('btn-open-cloud').onclick = openCloudModal;
  document.getElementById('btn-open-awards').onclick = openAwardsModal;
  document.getElementById('btn-sound-toggle').onclick = () => { state.soundOn = !state.soundOn; saveState(false); renderAll(); };
  document.getElementById('btn-theme-toggle').onclick = () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; saveState(false); renderAll(); };

  // SFX dock & shortcuts
  document.querySelectorAll('#mc-dock [data-sfx]').forEach(b => b.onclick = () => playSfx(b.dataset.sfx));
  document.getElementById('btn-shortcuts-help').onclick = () => { const m = document.getElementById('shortcuts-modal'); m.classList.remove('hidden'); m.classList.add('flex'); };

  // Close buttons for all modals
  const closeModal = (id) => () => { const m = document.getElementById(id); if (m) { m.classList.add('hidden'); m.classList.remove('flex'); } };
  document.getElementById('btn-close-mission-modal').onclick = closeModal('mission-modal');
  document.getElementById('btn-close-tuning-modal').onclick = closeModal('tuning-modal');
  document.getElementById('btn-close-target-modal').onclick = closeModal('target-modal');
  document.getElementById('btn-close-cloud').onclick = closeModal('cloud-modal');
  document.getElementById('btn-close-qr').onclick = closeModal('qr-modal');
  document.getElementById('btn-close-awards').onclick = closeModal('awards-modal');
  document.getElementById('btn-close-shortcuts').onclick = closeModal('shortcuts-modal');
  document.getElementById('btn-close-edit').onclick = closeModal('edit-modal');
  document.getElementById('btn-cancel-edit').onclick = closeModal('edit-modal');
  document.getElementById('btn-close-lightbox').onclick = closeModal('lightbox-modal');
  document.getElementById('btn-confirm-cancel').onclick = closeConfirm;
  document.getElementById('btn-confirm-ok').onclick = () => { const cb = confirmCallback; closeConfirm(); if (cb) cb(); };

  // Roulette controls
  const closeRoulette = () => { state.activeRoulette = null; saveState(true); renderAll(); };
  document.getElementById('btn-close-roulette-overlay').onclick = closeRoulette;
  document.getElementById('btn-roulette-confirm-close').onclick = closeRoulette;
  document.getElementById('btn-roulette-undo-respin').onclick = undoAndRespinRoulette;

  // QR modal buttons
  document.getElementById('btn-qr-copy').onclick = () => copyText(getInviteUrl(), '📱 참가자 입장 링크를 복사했어요!');
  document.getElementById('btn-qr-open').onclick = () => window.open(getInviteUrl(), '_blank');
  document.getElementById('btn-board-copy-only').onclick = () => copyText(getBoardUrl(), '📺 TV 보드 링크를 복사했어요!');
  document.getElementById('btn-board-open-win').onclick = () => window.open(getBoardUrl(), '_blank');

  // Awards modal TV sync & confetti
  document.getElementById('btn-toggle-tv-awards').onclick = () => {
    state.tvAwardsActive = !state.tvAwardsActive;
    document.getElementById('btn-toggle-tv-awards').textContent = state.tvAwardsActive ? '📺 TV 시상식 끄기' : '📺 TV에 시상식 띄우기';
    saveState(true);
    showToast(state.tvAwardsActive ? '🏆 TV 보드에 최종 시상식을 송출했습니다!' : 'TV 보드를 일반 화면으로 복귀했습니다.', 'success');
  };
  document.getElementById('btn-awards-confetti').onclick = () => {
    playSfx('fanfare');
    try { confetti({ particleCount: 110, spread: 95, origin: { y: 0.6 }, colors: ['#FF5E7E', '#38BDF8', '#B784FF', '#34D399', '#FBBF24'] }); } catch (e) {}
  };

  // Cloud modal buttons (Official Firebase JS SDK test & save)
  document.getElementById('btn-fb-test').onclick = async () => {
    const res = document.getElementById('fb-test-result');
    res.classList.remove('hidden');
    res.style.background = 'var(--amber-soft)'; res.style.color = 'var(--amber)';
    res.textContent = '공식 Firebase SDK WebSocket 연결 테스트 중...';
    try {
      await testFirebaseUrl(document.getElementById('input-fb-url').value);
      res.style.background = 'var(--correct-soft)'; res.style.color = 'var(--correct)';
      res.textContent = '✅ 연결 성공! 실시간 SDK(onValue)로 즉시 동기화할 수 있습니다.';
    } catch (e) {
      res.style.background = 'var(--crimson-soft)'; res.style.color = 'var(--crimson)';
      res.textContent = '❌ 연결 실패: ' + (e.message || e);
    }
  };
  document.getElementById('btn-fb-save').onclick = () => {
    state.fbUrl = document.getElementById('input-fb-url').value.trim().replace(/\/+$/, '');
    state.roomCode = document.getElementById('input-room-code').value.trim() || state.roomCode;
    saveState(false);
    connectFirebaseRealtime();
    closeModal('cloud-modal')();
    renderAll();
    showToast(state.fbUrl ? '⚡ Firebase 실시간 SDK 연결을 시작했습니다!' : '로컬 모드로 저장했습니다.', 'success');
  };
  document.getElementById('btn-fb-disconnect').onclick = () => {
    state.fbUrl = '';
    disconnectFirebase();
    saveState(false);
    closeModal('cloud-modal')();
    renderAll();
    showToast('연동을 해제하고 로컬 모드로 전환했습니다.', 'info');
  };

  // Edit / Add Question Form (Supports BOTH Random & Topic + Cloud Overrides!)
  const eqQEl = document.getElementById('eq-q');
  const syncEqLen = () => {
    const txt = (eqQEl.value || '').trim();
    const lp = document.getElementById('eq-len-preview');
    if (lp) lp.textContent = `${txt.length}자 · ${calcLenCat(txt)}`;
  };
  if (eqQEl) eqQEl.oninput = syncEqLen;
  document.getElementById('btn-pick-eq-img').onclick = () => document.getElementById('eq-img-file').click();
  document.getElementById('eq-img-file').onchange = (e) => {
    const f = e.target.files[0];
    if (f) compressImageFile(f, (dataUrl) => { document.getElementById('eq-img-url').value = dataUrl; updateEditImgPreview(); });
  };
  document.getElementById('eq-img-url').oninput = updateEditImgPreview;
  document.getElementById('btn-clear-eq-img').onclick = () => { document.getElementById('eq-img-url').value = ''; updateEditImgPreview(); };
  document.getElementById('btn-delete-eq').onclick = () => {
    const kind = document.getElementById('eq-kind').value;
    const id = document.getElementById('eq-id').value;
    if (!id) return;
    if (kind === 'topic') {
      state.topicQuestions = state.topicQuestions.filter(q => q.id !== id);
      state.topicOverrides[id] = { _deleted: true };
      if (state.fbUrl && fbConnected) fbWriteGlobal(`topicOverrides/${id}`, { _deleted: true });
    } else {
      state.questions = state.questions.filter(q => q.id !== id);
      state.questionOverrides[id] = { _deleted: true };
      if (state.fbUrl && fbConnected) fbWriteGlobal(`questionOverrides/${id}`, { _deleted: true });
    }
    saveState(true);
    closeModal('edit-modal')();
    renderAll();
    showToast(`${id} 문제를 삭제했습니다.`, 'info');
  };

  document.getElementById('edit-question-form').onsubmit = (e) => {
    e.preventDefault();
    const kind = document.getElementById('eq-kind').value;
    const existingId = document.getElementById('eq-id').value.trim();
    const opts = [0, 1, 2, 3].map(i => document.getElementById(`eq-opt${i}`).value.trim());
    const qText = document.getElementById('eq-q').value.trim();
    const hint = document.getElementById('eq-hint').value.trim();
    const exp = document.getElementById('eq-exp').value.trim();
    const expImg = document.getElementById('eq-img-url').value.trim();

    if (kind === 'topic') {
      const topicName = document.getElementById('eq-topic-name').value.trim() || '현장 추가 주제';
      let foundTopic = getAllTopicsList().find(t => t.name === topicName);
      if (!foundTopic) {
        const newTid = makeCustomTopicId(topicName);
        const newTopic = { id: newTid, slug: newTid, name: topicName, icon: '🧩', cat: '현장 추가', isCustom: true, createdAt: Date.now() };
        if (!state.customTopics) state.customTopics = {};
        state.customTopics[newTid] = newTopic;
        if (state.fbUrl && fbConnected) fbWriteGlobal(`customTopics/${newTid}`, newTopic);
        foundTopic = newTopic;
      }
      const topicId = foundTopic.id;
      const id = existingId || ('TC-' + Date.now().toString(36).slice(-5).toUpperCase());
      const pickedDiff = document.getElementById('eq-topic-tier').value || '보통';
      const tTagsEl = document.getElementById('eq-topic-tags');
      const topicTags = tTagsEl ? tTagsEl.value.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean) : [];
      const obj = {
        id, topicId, topic: foundTopic.name,
        diff: pickedDiff,
        tier: pickedDiff === '쉬움' ? 'warm' : 'main',
        sub: document.getElementById('eq-topic-sub').value.trim() || '현장 출제',
        tags: topicTags,
        q: qText, opts, ansIdx: Number(document.getElementById('eq-topic-ans').value),
        hint, exp, expImg
      };
      const idx = state.topicQuestions.findIndex(x => x.id === id);
      if (idx >= 0) state.topicQuestions[idx] = Object.assign({}, state.topicQuestions[idx], obj);
      else state.topicQuestions.push(obj);
      state.topicOverrides[id] = obj;
      if (state.fbUrl && fbConnected) fbWriteGlobal(`topicOverrides/${id}`, obj);
    } else {
      const id = existingId || ('QC' + Date.now().toString().slice(-4));
      const obj = {
        id, num: state.questions.length + 1,
        q: qText, opts, ansIdx: Number(document.getElementById('eq-ans').value),
        hint, exp, expImg,
        diff: document.getElementById('eq-diff').value,
        lenCat: calcLenCat(qText), qLen: qText.length,
        domain: document.getElementById('eq-domain').value,
        qtype: document.getElementById('eq-qtype').value,
        tags: document.getElementById('eq-tags').value.split(',').map(s => s.trim()).filter(Boolean),
        teaser: document.getElementById('eq-teaser').value.trim() || qText.slice(0, 14)
      };
      const idx = state.questions.findIndex(x => x.id === id);
      if (idx >= 0) state.questions[idx] = Object.assign({}, state.questions[idx], obj);
      else state.questions.push(obj);
      state.questionOverrides[id] = obj;
      if (state.fbUrl && fbConnected) fbWriteGlobal(`questionOverrides/${id}`, obj);
    }
    saveState(true);
    closeModal('edit-modal')();
    renderAll();
    showToast('문제를 저장하고 전 기기에 동기화했습니다!', 'success');
  };

  // New / Edit Custom Topic Modal bindings
  const closeNT = () => closeModal('new-topic-modal')();
  const btnCloseNT = document.getElementById('btn-close-new-topic');
  if (btnCloseNT) btnCloseNT.onclick = closeNT;
  const btnCancelNT = document.getElementById('btn-cancel-nt');
  if (btnCancelNT) btnCancelNT.onclick = closeNT;
  document.querySelectorAll('[data-nt-icon]').forEach(b => {
    b.onclick = () => { const inp = document.getElementById('nt-icon'); if (inp) inp.value = b.dataset.ntIcon; };
  });
  const btnDelNT = document.getElementById('btn-delete-nt');
  if (btnDelNT) {
    btnDelNT.onclick = () => {
      const id = document.getElementById('nt-id').value.trim();
      if (!id) return;
      const info = getTopicInfo(id);
      const qCount = state.topicQuestions.filter(q => String(q.topicId) === String(id)).length;
      if (!confirm(`"${info.name}" 주제를 삭제할까요?${qCount ? `\n(이 주제에 속한 ${qCount}개 문항도 함께 삭제됩니다.)` : ''}`)) return;
      if (!state.customTopics) state.customTopics = {};
      state.customTopics[id] = { _deleted: true };
      if (state.fbUrl && fbConnected) fbWriteGlobal(`customTopics/${id}`, { _deleted: true });
      state.topicQuestions.filter(q => String(q.topicId) === String(id)).forEach(q => {
        state.topicOverrides[q.id] = { _deleted: true };
        if (state.fbUrl && fbConnected) fbWriteGlobal(`topicOverrides/${q.id}`, { _deleted: true });
      });
      state.topicQuestions = state.topicQuestions.filter(q => String(q.topicId) !== String(id));
      state.topicCompletedIds = (state.topicCompletedIds || []).filter(cid => String(cid) !== String(id));
      if (String(state.bankTopicFilter) === String(id)) state.bankTopicFilter = 'all';
      if (String(state.topicActiveId) === String(id)) state.topicPhase = 'grid';
      saveState(true);
      closeNT();
      renderAll();
      showToast(`"${info.name}" 주제를 삭제했습니다.`, 'info');
    };
  }
  const ntForm = document.getElementById('new-topic-form');
  if (ntForm) {
    ntForm.onsubmit = (e) => {
      e.preventDefault();
      const existingId = document.getElementById('nt-id').value.trim();
      const name = document.getElementById('nt-name').value.trim();
      if (!name) { showToast('주제명을 입력해 주세요.', 'error'); return; }
      const cat = document.getElementById('nt-cat').value.trim() || '현장 추가';
      const icon = document.getElementById('nt-icon').value.trim() || '🧩';
      const openQ = !existingId && document.getElementById('nt-open-q').checked;

      // Prevent duplicate name collision against another topic
      const dup = getAllTopicsList().find(t => t.name === name && String(t.id) !== String(existingId));
      if (dup) { showToast(`이미 "${name}" 주제가 있습니다!`, 'error'); return; }

      const id = existingId || makeCustomTopicId(name);
      const topicObj = {
        id, slug: id, name, icon, cat, isCustom: true,
        createdAt: existingId && state.customTopics[id] ? (state.customTopics[id].createdAt || Date.now()) : Date.now()
      };
      if (!state.customTopics) state.customTopics = {};
      state.customTopics[id] = topicObj;
      if (state.fbUrl && fbConnected) fbWriteGlobal(`customTopics/${id}`, topicObj);

      // Rename topic label on all existing questions inside this custom topic
      if (existingId) {
        state.topicQuestions.forEach(q => {
          if (String(q.topicId) === String(id)) {
            q.topic = name;
            state.topicOverrides[q.id] = Object.assign({}, state.topicOverrides[q.id] || {}, q);
            if (state.fbUrl && fbConnected) fbWriteGlobal(`topicOverrides/${q.id}`, state.topicOverrides[q.id]);
          }
        });
      }

      if (state.bankTab === 'topic') state.bankTopicFilter = id;
      saveState(true);
      closeNT();
      renderAll();
      showToast(existingId ? `"${name}" 주제를 수정했습니다.` : `"${icon} ${name}" 새 주제를 추가했습니다!`, 'success');
      if (openQ) openEditModal('topic', null, name);
    };
  }

  // Mission Preset Editor Modal bindings
  const closeME = () => closeModal('mission-edit-modal')();
  const btnCloseME = document.getElementById('btn-close-mission-edit');
  if (btnCloseME) btnCloseME.onclick = closeME;
  const btnCancelME = document.getElementById('btn-cancel-me');
  if (btnCancelME) btnCancelME.onclick = closeME;
  const btnDelME = document.getElementById('btn-delete-me');
  if (btnDelME) {
    btnDelME.onclick = () => {
      const idx = Number(document.getElementById('me-idx').value);
      const presets = state.gameConfig.missionPresets || [];
      if (idx < 0 || !presets[idx]) return;
      const removed = presets.splice(idx, 1)[0];
      state.gameConfig.missionPoolIds = (state.gameConfig.missionPoolIds || []).filter(id => id !== removed.id);
      state.gameConfig.updatedAt = Date.now();
      if (state.fbUrl && fbConnected) fbWriteGlobal('gameConfig', state.gameConfig);
      saveState(true);
      closeME();
      openMissionModal();
      showToast(`"${removed.title}" 미션을 삭제했습니다.`, 'info');
    };
  }
  const meForm = document.getElementById('mission-edit-form');
  if (meForm) {
    meForm.onsubmit = (e) => {
      e.preventDefault();
      const idx = Number(document.getElementById('me-idx').value);
      const title = document.getElementById('me-title').value.trim();
      const tag = document.getElementById('me-tag').value.trim() || '현장 미션';
      const desc = document.getElementById('me-desc').value.trim();
      const timerSec = Math.max(0, Math.min(600, Number(document.getElementById('me-timer').value) || 0));
      const digitalType = document.getElementById('me-digital').value || null;
      const stopwatch = !!document.getElementById('me-stopwatch').checked;
      if (!title || !desc) { showToast('제목과 설명을 입력해 주세요.', 'error'); return; }

      if (!Array.isArray(state.gameConfig.missionPresets)) {
        state.gameConfig.missionPresets = JSON.parse(JSON.stringify(DEFAULT_MISSION_PRESETS));
      }
      if (idx >= 0 && state.gameConfig.missionPresets[idx]) {
        const cur = state.gameConfig.missionPresets[idx];
        state.gameConfig.missionPresets[idx] = { ...cur, title, tag, desc, timerSec, digitalType, stopwatch };
        showToast(`"${title}" 미션을 수정했습니다!`, 'success');
      } else {
        const newId = 'MC-' + Date.now().toString(36).slice(-4).toUpperCase();
        state.gameConfig.missionPresets.push({ id: newId, title, tag, desc, timerSec, digitalType, stopwatch });
        if (!Array.isArray(state.gameConfig.missionPoolIds)) state.gameConfig.missionPoolIds = [];
        state.gameConfig.missionPoolIds.push(newId);
        showToast(`"${title}" 새 미션을 추가하고 룰렛 후보에 넣었습니다!`, 'success');
      }
      state.gameConfig.updatedAt = Date.now();
      if (state.fbUrl && fbConnected) fbWriteGlobal('gameConfig', state.gameConfig);
      saveState(true);
      closeME();
      openMissionModal();
    };
  }

  // Host keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (!isHostConsole) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'o') openOptionsNow();
    else if (k === 'h') openHint();
    else if (k === 's') revealSelectors();
    else if (k === 'a') revealAnswerAndScore();
    else if (k === 'd') drawDraftCandidates(true);
    else if (k === 'c') { state.showHostCheat = !state.showHostCheat; renderAll(); }
  });
}

// =========================================================================
// 250ms REALTIME TICKER (Auto Reading Open, Timers, Grace Countdown, Stopwatch, Skill Expiry)
// =========================================================================
let lastTickSec = -1;
setInterval(() => {
  const now = Date.now();

  // 1. Auto-open options when reading time finishes (Host authoritative!)
  if (isHostConsole && state.phase === 'question' && !state.optionsOpened && state.optionsOpenAt && now >= state.optionsOpenAt) {
    openOptionsNow();
  }
  if (isHostConsole && state.topicPhase === 'question' && !state.topicOptionsOpened && state.topicOptionsOpenAt && now >= state.topicOptionsOpenAt) {
    openTopicOptionsNow();
  }

  // Update reading countdown display without full re-render
  if (state.phase === 'question' && !state.optionsOpened && state.optionsOpenAt) {
    const remMs = Math.max(0, state.optionsOpenAt - now);
    const sec = Math.ceil(remMs / 1000);
    const brSec = document.getElementById('board-reading-sec');
    if (brSec) brSec.textContent = `${sec}초 후 선지 오픈`;
    const brBar = document.getElementById('board-reading-bar');
    if (brBar && state.readingSecTotal > 0) brBar.style.width = `${Math.min(100, (remMs / (state.readingSecTotal * 1000)) * 100)}%`;
    const hrPill = document.getElementById('host-reading-pill');
    if (hrPill) hrPill.textContent = `📖 리딩 ${sec}초`;
  }

  // 2. Answer countdown timer (Random & Topic)
  const activeEnds = state.activeTab === 'topic' ? state.topicTimerEndsAt : state.timerEndsAt;
  const activeTotal = state.activeTab === 'topic' ? state.topicActiveTimerSec : state.activeTimerSec;
  const isQOpen = state.activeTab === 'topic'
    ? (state.topicPhase === 'question' && state.topicOptionsOpened)
    : (state.phase === 'question' && state.optionsOpened);
  if (isQOpen && activeEnds) {
    const remMs = Math.max(0, activeEnds - now);
    const sec = Math.ceil(remMs / 1000);
    const bar = document.getElementById('timer-progress-bar');
    const txt = document.getElementById('timer-sec-text');
    if (bar && activeTotal > 0) {
      bar.style.width = `${Math.min(100, (remMs / (activeTotal * 1000)) * 100)}%`;
      bar.style.backgroundColor = sec <= 10 ? 'var(--crimson)' : 'var(--accent)';
    }
    if (txt) txt.textContent = sec > 0 ? `⏱ ${sec}s` : '⏰ 종료!';
    if (sec <= 5 && sec > 0 && sec !== lastTickSec) { lastTickSec = sec; playSfx('tick'); }
    else if (sec === 0 && lastTickSec !== 0) { lastTickSec = 0; playSfx('wrong'); }
  }

  // 3. Player Undo Grace Countdown Bar + Auto Lock Re-render
  if ((isStandalonePlayer || (isHostConsole && state.activeTab === 'sim')) && state.phase === 'question') {
    const pid = isStandalonePlayer ? state.localPlayerId : state.simPlayerId;
    const sub = pid && state.playerSubmissions[pid];
    if (sub && !sub.locked && sub.graceUntil) {
      const remMs = Math.max(0, sub.graceUntil - now);
      const gSec = document.getElementById('player-grace-sec');
      const gBar = document.getElementById('player-grace-bar');
      const totalMs = Math.max(1000, (state.gameConfig.rules.undoGraceSec || 3) * 1000);
      if (gSec) gSec.textContent = `${(remMs / 1000).toFixed(1)}s`;
      if (gBar) gBar.style.width = `${Math.min(100, (remMs / totalMs) * 100)}%`;
      if (remMs === 0) {
        sub.locked = true;
        renderSmart();
      }
    }
  }

  // 4. Mission Countdown & Stopwatch Live Readout
  if (state.activeMission && state.activeMission.active) {
    if (state.activeMission.endsAt) {
      const s = Math.max(0, Math.ceil((state.activeMission.endsAt - now) / 1000));
      document.querySelectorAll('#mission-timer-pill').forEach(el => { el.textContent = `⏱ ${s}초`; });
    }
    if (state.stopwatch && state.stopwatch.running) {
      const curSec = ((state.stopwatch.elapsedMs + (now - state.stopwatch.startedAt)) / 1000).toFixed(2) + 's';
      document.querySelectorAll('#host-stopwatch-readout, #board-stopwatch-readout').forEach(el => { el.textContent = curSec; });
    }
  }

  // 5. Auto-expire stale 3/4 skill proposals on Host
  if (isHostConsole) {
    let expired = false;
    ['A', 'B', 'C'].forEach(tk => {
      if (state.skillProposals[tk] && now >= state.skillProposals[tk].expiresAt) { delete state.skillProposals[tk]; expired = true; }
      if (state.topicSkillProposals[tk] && now >= state.topicSkillProposals[tk].expiresAt) { delete state.topicSkillProposals[tk]; expired = true; }
    });
    if (expired) { saveState(true); renderSmart(); }
  }
}, 200);

// =========================================================================
// BOOTSTRAP
// =========================================================================
(function boot() {
  if (isHostConsole && (!state.draftCandidates || !state.draftCandidates.length)) {
    drawDraftCandidates(false);
  }
  bindStaticShellEvents();
  connectFirebaseRealtime();
  renderAll();
})();
