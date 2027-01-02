// =========================================================================
// 05. CORE 6 SKILLS (3/4 TEAM VOTE), DIGITAL MISSIONS, STOPWATCH & ROULETTE
// =========================================================================

// ---- Skill Approval Threshold (3 of 4 in 12-player room, scales gracefully for smaller test teams) ----
function getSkillVoteThreshold(teamKey) {
  const members = getTeamMembers(teamKey).length;
  const cfgNeed = Number(state.gameConfig.rules.skillVoteThreshold) || 3;
  if (members <= 1) return 1;
  if (members === 2) return 2;
  if (members === 3) return 2;
  return Math.min(members, cfgNeed);
}

// Dramatic Full-Screen Skill Banner (Synced TV + Host)
let skillBannerTimer = null;
function showSkillBanner(banner) {
  if (!banner) return;
  const ov = document.getElementById('skill-banner-overlay');
  const card = document.getElementById('skill-banner-card');
  if (!ov || !card) return;
  card.style.borderColor = banner.color || 'var(--accent)';
  card.style.boxShadow = `0 0 0 4px ${banner.color || 'var(--accent)'}33, 0 24px 60px rgba(0,0,0,0.6)`;
  card.innerHTML = `
    <div class="text-5xl sm:text-6xl mb-2">${banner.icon || '⚡'}</div>
    <div class="font-mono-kr text-xs uppercase tracking-widest font-bold mb-1" style="color: ${banner.color || 'var(--accent)'};">SKILL ACTIVATED</div>
    <h2 class="font-serif-kr font-black text-2xl sm:text-4xl leading-tight">${esc(banner.title)}</h2>
    <p class="text-sm sm:text-lg font-medium mt-2" style="color: var(--text-secondary);">${esc(banner.subtitle)}</p>
  `;
  ov.classList.remove('hidden'); ov.classList.add('flex');
  if (skillBannerTimer) clearTimeout(skillBannerTimer);
  skillBannerTimer = setTimeout(() => {
    ov.classList.add('hidden'); ov.classList.remove('flex');
  }, 3400);
}

function broadcastSkillBanner(icon, title, subtitle, color, teamKey) {
  const b = { id: 'sb_' + Date.now() + '_' + Math.floor(Math.random() * 999), icon, title, subtitle, color, teamKey, createdAt: Date.now() };
  state.skillBanner = b;
  showSkillBanner(b);
}

// ---- Team Member Proposes Skill -> 3/4 Secret Team Vote ----
function proposeTeamSkill(playerId, skillKey, targetTeam = null, modeKey = 'random') {
  const pl = getPlayerById(playerId);
  if (!pl || !pl.team) return;
  const tk = pl.team;
  const bag = state.teams[tk].chances[modeKey];
  if (!bag || (bag[skillKey] || 0) <= 0) {
    showToast('보유한 스킬이 없습니다!', 'error');
    return;
  }
  const proposals = modeKey === 'topic' ? state.topicSkillProposals : state.skillProposals;
  if (proposals[tk] && Date.now() < (proposals[tk].expiresAt || 0)) {
    showToast('이미 우리 팀에 진행 중인 스킬 투표가 있습니다.', 'info');
    return;
  }
  const needed = getSkillVoteThreshold(tk);
  const proposalId = 'sp_' + Date.now() + '_' + Math.floor(Math.random() * 999);
  const payload = {
    proposalId, modeKey, teamKey: tk, skillKey, targetTeam,
    proposerId: pl.id, proposerName: pl.name, needed,
    createdAt: Date.now(), expiresAt: Date.now() + 25000
  };
  if (isStandalonePlayer) {
    proposals[tk] = { ...payload, votes: { [pl.id]: 'yes' } };
    sendPlayerAction('SKILL_PROPOSE', payload);
    playSfx('vote');
    showToast(`📩 팀원들에게 [${SKILL_META[skillKey].name}] 투표를 올렸습니다! (1/${needed})`, 'info');
    renderSmart();
  } else {
    handleHostSkillPropose(payload);
    saveState(true);
    renderSmart();
  }
}

function castTeamSkillVote(playerId, teamKey, proposalId, vote, modeKey = 'random') {
  const proposals = modeKey === 'topic' ? state.topicSkillProposals : state.skillProposals;
  const prop = proposals[teamKey];
  if (!prop || prop.proposalId !== proposalId) return;
  if (isStandalonePlayer) {
    prop.votes = prop.votes || {};
    prop.votes[playerId] = vote;
    sendPlayerAction('SKILL_VOTE', { modeKey, teamKey, proposalId, playerId, vote, ts: Date.now() });
    playSfx(vote === 'yes' ? 'vote' : 'click');
    renderSmart();
  } else {
    handleHostSkillVote({ modeKey, teamKey, proposalId, playerId, vote });
    saveState(true);
    renderSmart();
  }
}

function handleHostSkillPropose(p) {
  const modeKey = p.modeKey || 'random';
  const proposals = modeKey === 'topic' ? state.topicSkillProposals : state.skillProposals;
  const tk = p.teamKey;
  if (!['A', 'B', 'C'].includes(tk) || !SKILL_META[p.skillKey]) return;
  const bag = state.teams[tk].chances[modeKey];
  if (!bag || (bag[p.skillKey] || 0) <= 0) return;

  const needed = getSkillVoteThreshold(tk);
  proposals[tk] = {
    proposalId: p.proposalId,
    modeKey, teamKey: tk, skillKey: p.skillKey, targetTeam: p.targetTeam || null,
    proposerId: p.proposerId, proposerName: p.proposerName,
    needed, votes: { [p.proposerId]: 'yes' },
    createdAt: p.createdAt || Date.now(),
    expiresAt: p.expiresAt || (Date.now() + 25000)
  };
  evaluateTeamSkillProposal(tk, modeKey);
}

function handleHostSkillVote(p) {
  const modeKey = p.modeKey || 'random';
  const proposals = modeKey === 'topic' ? state.topicSkillProposals : state.skillProposals;
  const prop = proposals[p.teamKey];
  if (!prop || prop.proposalId !== p.proposalId) return;
  prop.votes = prop.votes || {};
  prop.votes[p.playerId] = p.vote;
  evaluateTeamSkillProposal(p.teamKey, modeKey);
}

function mergeRemoteSkillVotes(teamMap, modeKey) {
  let changed = false;
  const proposals = modeKey === 'topic' ? state.topicSkillProposals : state.skillProposals;
  ['A', 'B', 'C'].forEach(tk => {
    const tObj = teamMap[tk];
    if (!tObj) return;
    const ids = Object.keys(tObj).sort();
    const latestId = ids[ids.length - 1];
    const entry = tObj[latestId];
    if (!entry || !entry.meta) return;
    if (entry.meta._done || Date.now() > (entry.meta.expiresAt || 0)) return;
    const cur = proposals[tk];
    if (!cur || cur.proposalId !== latestId) {
      if (state._executedProposals && state._executedProposals[latestId]) return;
      proposals[tk] = { ...entry.meta, votes: entry.votes || {} };
      changed = true;
    } else {
      const mergedVotes = Object.assign({}, cur.votes || {}, entry.votes || {});
      if (JSON.stringify(mergedVotes) !== JSON.stringify(cur.votes)) {
        cur.votes = mergedVotes;
        changed = true;
      }
    }
    if (evaluateTeamSkillProposal(tk, modeKey)) changed = true;
  });
  return changed;
}

function evaluateTeamSkillProposal(tk, modeKey) {
  const proposals = modeKey === 'topic' ? state.topicSkillProposals : state.skillProposals;
  const prop = proposals[tk];
  if (!prop) return false;
  const vals = Object.values(prop.votes || {});
  const yes = vals.filter(v => v === 'yes').length;
  const no = vals.filter(v => v === 'no').length;
  const total = Math.max(1, getTeamMembers(tk).length);
  const needed = prop.needed || getSkillVoteThreshold(tk);

  if (yes >= needed) {
    state._executedProposals = state._executedProposals || {};
    if (state._executedProposals[prop.proposalId]) {
      delete proposals[tk];
      return false;
    }
    state._executedProposals[prop.proposalId] = true;
    const { skillKey, targetTeam } = prop;
    delete proposals[tk];
    executeSkillHost(tk, skillKey, targetTeam, modeKey);
    return true;
  }
  if (no > (total - needed) || Date.now() >= (prop.expiresAt || 0)) {
    delete proposals[tk];
    return true;
  }
  return false;
}

// ---- Host-Authoritative Deterministic Skill Execution (Fixes Double-RNG Bug!) ----
function executeSkillHost(teamKey, skillKey, targetTeam = null, modeKey = 'random') {
  if (!isHostConsole) return false;
  const sk = SKILL_META[skillKey];
  if (!sk) return false;
  const team = state.teams[teamKey];
  const bag = team && team.chances[modeKey];
  if (!bag || (bag[skillKey] || 0) <= 0) {
    showToast(`${team ? team.name : teamKey}에 ${sk.name} 보유 개수가 없습니다.`, 'error');
    return false;
  }

  const isTopic = modeKey === 'topic';
  const curQ = isTopic ? getCurrentTopicQuestion() : getQuestionById(state.currentQId);
  const inQuestion = isTopic ? (state.topicPhase === 'question' && !state.topicScored) : (state.phase === 'question' && !state.scoredCurrent);

  if (skillKey === 'fifty') {
    if (!inQuestion || !curQ) { showToast('50:50은 문제 풀이 중에만 사용할 수 있습니다.', 'error'); return false; }
    const elim = isTopic ? state.topicEliminatedOpts : state.eliminatedOpts;
    if (elim.length >= 2) { showToast('이미 50:50 소거가 적용되었습니다.', 'info'); return false; }
    const wrongs = [0, 1, 2, 3].filter(i => i !== curQ.ansIdx && !elim.includes(i)).sort(() => Math.random() - 0.5);
    const toRemove = wrongs.slice(0, 2 - elim.length);
    if (isTopic) state.topicEliminatedOpts = [...elim, ...toRemove];
    else state.eliminatedOpts = [...elim, ...toRemove];
    bag.fifty--;
    playSfx('skill');
    broadcastSkillBanner('✂️', `${team.name} · 50:50 전체 공개 소거!`, `오답 선지 ${toRemove.map(i => CIRCLES[i]).join(', ')} 즉시 제거!`, sk.color, teamKey);
  } else if (skillKey === 'double') {
    if (!inQuestion) { showToast('더블 업은 문제 풀이 중에만 사용할 수 있습니다.', 'error'); return false; }
    const arr = isTopic ? state.topicActiveDoubleTeams : state.activeDoubleTeams;
    if (arr.includes(teamKey)) { showToast('이미 더블 업이 발동 중입니다.', 'info'); return false; }
    arr.push(teamKey);
    bag.double--;
    playSfx('skill');
    const mult = state.gameConfig.skillParams.doubleMultiplier || 2;
    broadcastSkillBanner('⚡', `${team.name} · 더블 업 (×${mult}) 발동!`, `이번 라운드 획득 점수가 ${mult}배로 증폭됩니다!`, sk.color, teamKey);
  } else if (skillKey === 'shield') {
    if (!inQuestion) { showToast('방어 쉴드는 문제 풀이 중에만 사용할 수 있습니다.', 'error'); return false; }
    const arr = isTopic ? state.topicActiveShieldTeams : state.activeShieldTeams;
    if (arr.includes(teamKey)) { showToast('이미 방어 쉴드가 발동 중입니다.', 'info'); return false; }
    arr.push(teamKey);
    bag.shield--;
    playSfx('skill');
    const pct = state.gameConfig.skillParams.shieldRefundPct || 50;
    broadcastSkillBanner('🛡️', `${team.name} · 방어 쉴드 전개!`, `오답 시 ${pct}% 방어 & 1위 현상금 강탈을 차단합니다!`, sk.color, teamKey);
  } else if (skillKey === 'veto') {
    if (!inQuestion) { showToast('문제 거부권은 문제 풀이 중에만 사용할 수 있습니다.', 'error'); return false; }
    bag.veto--;
    playSfx('siren');
    if (isTopic) {
      // Replace with another unused question from same topic if available
      const used = new Set([...(state.topicUsedInSession || []), state.topicCurrentQId].filter(Boolean));
      const allT = getActiveQuestionsForTopic(state.topicActiveId).filter(q => !used.has(q.id));
      if (allT.length > 0) {
        const nextQ = allT[0];
        if (!state.topicUsedInSession.includes(nextQ.id)) state.topicUsedInSession.push(nextQ.id);
        state.topicCurrentQId = nextQ.id;
        launchTopicQuestionAtCursor();
      } else {
        showToast('대체할 주제 문항이 남아 있지 않습니다.', 'info');
      }
    } else {
      const avail = state.questions.filter(q => !state.usedIds.includes(q.id));
      const nextQ = avail.length ? avail[Math.floor(Math.random() * avail.length)] : state.questions[Math.floor(Math.random() * state.questions.length)];
      if (nextQ) launchQuestion(nextQ.id, true);
    }
    broadcastSkillBanner('🔄', `${team.name} · 문제 거부권 발동!`, '현재 문제를 전격 폐기하고 새 문제로 즉시 교체합니다!', sk.color, teamKey);
  } else if (skillKey === 'snipe') {
    if (!inQuestion) { showToast('공개 저격은 문제 풀이 중에만 사용할 수 있습니다.', 'error'); return false; }
    if (!targetTeam || targetTeam === teamKey || !state.teams[targetTeam]) { showToast('저격할 상대 팀을 선택해 주세요.', 'error'); return false; }
    const pairs = isTopic ? state.topicSnipePairs : state.snipePairs;
    pairs[teamKey] = targetTeam;
    bag.snipe--;
    playSfx('shock');
    const bonus = state.gameConfig.skillParams.snipeBonusPts || 60;
    broadcastSkillBanner('🎯', `${team.name} ➔ ${state.teams[targetTeam].name} 공개 저격!`, `${state.teams[targetTeam].name}보다 높은 점수를 기록하면 +${bonus}점 보너스!`, sk.color, teamKey);
  } else if (skillKey === 'search') {
    if (!isTopic || !inQuestion) { showToast('합법 검색 찬스는 주제 퀴즈 풀이 중에만 사용할 수 있습니다.', 'error'); return false; }
    if (!state.topicActiveSearchTeams) state.topicActiveSearchTeams = [];
    if (state.topicActiveSearchTeams.includes(teamKey)) { showToast('이미 이번 라운드 검색 찬스가 발동 중입니다!', 'info'); return false; }
    state.topicActiveSearchTeams.push(teamKey);
    bag.search--;
    playSfx('skill');
    broadcastSkillBanner('🔍', `${team.name} · 합법 검색 찬스 발동!`, `비출전 팀원들이 인터넷 검색 후 대표에게 15자 비밀 시그널을 보냅니다!`, sk.color, teamKey);
  } else if (skillKey === 'steal') {
    if (!targetTeam || targetTeam === teamKey || !state.teams[targetTeam]) { showToast('강탈할 상대 팀을 선택해 주세요.', 'error'); return false; }
    const targetBag = state.teams[targetTeam].chances[modeKey];
    const stealable = getModeSkillKeys(modeKey).filter(k => (targetBag[k] || 0) > 0);
    if (!stealable.length) {
      showToast(`${state.teams[targetTeam].name}이 보유한 스킬이 없어 발동이 취소되었습니다.`, 'error');
      return false;
    }
    const stolenKey = stealable[Math.floor(Math.random() * stealable.length)];
    targetBag[stolenKey]--;
    bag.steal--;
    bag[stolenKey] = (bag[stolenKey] || 0) + 1;
    playSfx('shock');
    const stMeta = SKILL_META[stolenKey];
    broadcastSkillBanner('🧲', `${team.name} · 찬스 강탈 성공!`, `${state.teams[targetTeam].name}에게서 [${stMeta.icon} ${stMeta.name}] 강탈!`, sk.color, teamKey);
  }

  saveState(true);
  renderSmart();
  return true;
}

function adjustTeamChance(teamKey, modeKey, skillKey, delta) {
  const bag = state.teams[teamKey] && state.teams[teamKey].chances[modeKey];
  if (!bag) return;
  bag[skillKey] = Math.max(0, Math.min(9, (bag[skillKey] || 0) + delta));
  playSfx('click');
  saveState(true);
  renderSmart();
}

// ---- Digital & Classic Surprise Missions + Built-in Stopwatch (Zero Z-Index Clash!) ----
function launchMission(preset) {
  const timerSec = Number(preset.timerSec) || 0;
  state.activeRoulette = null;
  state.activeMission = {
    id: 'm_' + Date.now(),
    presetId: preset.id || 'CUSTOM',
    active: true,
    title: preset.title,
    desc: preset.desc,
    tag: preset.tag || '돌발 미션',
    digitalType: preset.digitalType || null, // 'number_1_10' | 'battery_200' | null
    stopwatch: !!preset.stopwatch,
    startedAt: Date.now(),
    endsAt: timerSec > 0 ? Date.now() + timerSec * 1000 : null,
    revealed: false,
    inputs: {}
  };
  if (preset.stopwatch) {
    state.stopwatch = { running: false, startedAt: 0, elapsedMs: 0, laps: [] };
  }
  playSfx('fanfare');
  saveState(true);
  renderSmart();
}

function closeMission() {
  state.activeMission = null;
  state.stopwatch.running = false;
  saveState(true);
  renderSmart();
}

function submitDigitalMissionInput(entryKey, value, meta = {}) {
  const am = state.activeMission;
  if (!am || !am.active || am.revealed) return;
  const payload = { missionId: am.id, entryKey, value, ...meta, ts: Date.now() };
  if (isStandalonePlayer) {
    am.inputs = am.inputs || {};
    am.inputs[entryKey] = payload;
    sendPlayerAction('MISSION_INPUT', payload);
    playSfx('vote');
    showToast('미션 답안을 비밀 제출했습니다!', 'success');
    renderSmart();
  } else {
    am.inputs = am.inputs || {};
    am.inputs[entryKey] = payload;
    playSfx('vote');
    saveState(true);
    renderSmart();
  }
}

function evaluateDigitalMission(am) {
  const inputs = (am && am.inputs) || {};
  if (am.digitalType === 'number_1_10') {
    const picks = {};
    const freq = {};
    ['A', 'B', 'C'].forEach(tk => {
      const entry = inputs[`team_${tk}`];
      const num = entry ? Number(entry.value) : null;
      picks[tk] = num;
      if (num != null) freq[num] = (freq[num] || 0) + 1;
    });
    let bestTeam = null, bestNum = -1;
    ['A', 'B', 'C'].forEach(tk => {
      const n = picks[tk];
      if (n != null && freq[n] === 1 && n > bestNum) {
        bestNum = n; bestTeam = tk;
      }
    });
    return { type: 'number_1_10', picks, freq, winnerTeam: bestTeam, summary: bestTeam ? `🏆 ${state.teams[bestTeam].name} 승리 (유일 최고 숫자 ${bestNum})!` : '😱 중복 또는 미제출로 승자 없음!' };
  }
  if (am.digitalType === 'battery_200') {
    const teamSums = { A: { sum: 0, count: 0, items: [] }, B: { sum: 0, count: 0, items: [] }, C: { sum: 0, count: 0, items: [] } };
    Object.values(inputs).forEach(inp => {
      if (inp && inp.team && teamSums[inp.team]) {
        const v = Math.max(0, Math.min(100, Number(inp.value) || 0));
        teamSums[inp.team].sum += v;
        teamSums[inp.team].count++;
        teamSums[inp.team].items.push({ name: inp.name, value: v });
      }
    });
    let bestTeam = null, bestDiff = 9999;
    ['A', 'B', 'C'].forEach(tk => {
      const d = Math.abs(200 - teamSums[tk].sum);
      teamSums[tk].diff = d;
      if (teamSums[tk].count > 0 && d < bestDiff) { bestDiff = d; bestTeam = tk; }
    });
    return { type: 'battery_200', teamSums, winnerTeam: bestTeam, summary: bestTeam ? `🏆 ${state.teams[bestTeam].name} 승리 (합계 ${teamSums[bestTeam].sum}%, 오차 ${bestDiff}%)!` : '입력된 배터리 값이 없습니다.' };
  }
  return null;
}

function revealDigitalMission() {
  if (!state.activeMission || !state.activeMission.active) return;
  state.activeMission.revealed = true;
  playSfx('fanfare');
  saveState(true);
  renderSmart();
}

// Built-in Stopwatch (Synced to TV Board & Host Mission Panel)
function toggleStopwatch() {
  const sw = state.stopwatch;
  if (sw.running) {
    sw.elapsedMs += Date.now() - sw.startedAt;
    sw.running = false;
  } else {
    sw.startedAt = Date.now();
    sw.running = true;
  }
  playSfx('click');
  saveState(true);
  renderSmart();
}
function lapStopwatch(label = '') {
  const sw = state.stopwatch;
  const cur = sw.elapsedMs + (sw.running ? Date.now() - sw.startedAt : 0);
  sw.laps.push({ label: label || `기록 #${sw.laps.length + 1}`, sec: Number((cur / 1000).toFixed(2)) });
  playSfx('vote');
  saveState(true);
  renderSmart();
}
function resetStopwatch() {
  state.stopwatch = { running: false, startedAt: 0, elapsedMs: 0, laps: [] };
  playSfx('click');
  saveState(true);
  renderSmart();
}

// ---- Weighted Roulette & Underdog Supply Draw (Grants Reward Safely Even If Closed Early!) ----
let lastPlayedRouletteSpinId = null;
let rouletteAnimFrame = null;

function buildRouletteSlices(isUnderdog = false) {
  const pool = isUnderdog
    ? (state.gameConfig.underdogPool || createDefaultGameConfig().underdogPool)
    : (state.gameConfig.roulettePool || createDefaultGameConfig().roulettePool);
  const active = pool.filter(x => x.enabled && SKILL_META[x.key]);
  return active.length ? active : [{ key: 'double', enabled: true, weight: 2 }, { key: 'fifty', enabled: true, weight: 2 }];
}

function pickWeightedSliceIndex(slices) {
  const totalW = slices.reduce((a, s) => a + Math.max(1, Number(s.weight) || 1), 0);
  let r = Math.random() * totalW;
  for (let i = 0; i < slices.length; i++) {
    r -= Math.max(1, Number(slices[i].weight) || 1);
    if (r <= 0) return i;
  }
  return slices.length - 1;
}

function startRouletteSpin(teamKey, isUnderdog = false) {
  const modeKey = state.activeTab === 'topic' ? 'topic' : 'random';
  const slices = buildRouletteSlices(isUnderdog);
  const targetIdx = pickWeightedSliceIndex(slices);
  const rewardKey = slices[targetIdx].key;
  const sliceDeg = 360 / slices.length;
  const sliceCenterDeg = targetIdx * sliceDeg + sliceDeg / 2;
  const jitter = (Math.random() - 0.5) * (sliceDeg * 0.52);
  const fullSpins = 360 * (5 + Math.floor(Math.random() * 2));
  const finalDeg = fullSpins + (270 - sliceCenterDeg + jitter + 360) % 360;

  // FIXED P1 BUG: Grant reward deterministically on Host NOW (guaranteed even if closed early!)
  // We mark granted: true immediately and store lastRouletteGrant so Undo & Re-spin cleanly reverses it.
  const bag = state.teams[teamKey].chances[modeKey];
  bag[rewardKey] = (bag[rewardKey] || 0) + 1;
  state.lastRouletteGrant = { teamKey, modeKey, rewardKey, isUnderdog, ts: Date.now() };

  state.activeMission = null;
  state.activeRoulette = {
    active: true,
    spinId: 'spin_' + Date.now() + '_' + Math.floor(Math.random() * 999),
    teamKey, modeKey, isUnderdog,
    poolKeys: slices.map(s => s.key),
    targetIdx, finalDeg, rewardKey,
    startedAt: Date.now(),
    granted: true
  };
  saveState(true);
  renderSmart();
}

function triggerUnderdogSupply() {
  const ranked = getRankedTeams();
  const lastTeam = ranked[ranked.length - 1];
  if (!lastTeam) return;
  showToast(`🎁 꼴찌 팀 언더독 보급품! ${lastTeam.name} 강력 스킬 룰렛 발동!`, 'success');
  startRouletteSpin(lastTeam.key, true);
}

function undoAndRespinRoulette() {
  const lg = state.lastRouletteGrant;
  if (lg && state.teams[lg.teamKey]) {
    const bag = state.teams[lg.teamKey].chances[lg.modeKey || 'random'];
    bag[lg.rewardKey] = Math.max(0, (bag[lg.rewardKey] || 0) - 1);
    startRouletteSpin(lg.teamKey, !!lg.isUnderdog);
    showToast('↩️ 직전 보상을 회수하고 재추첨합니다!', 'info');
  }
}

function drawRouletteWheel(canvas, poolKeys, rotationDeg) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2, r = W / 2 - 12;
  ctx.clearRect(0, 0, W, H);
  const n = poolKeys.length;
  const arc = (Math.PI * 2) / n;
  const rotRad = (rotationDeg * Math.PI) / 180;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotRad);
  for (let i = 0; i < n; i++) {
    const sk = SKILL_META[poolKeys[i]] || { icon: '🎁', short: poolKeys[i], color: '#D97757' };
    const a0 = i * arc, a1 = a0 + arc;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = sk.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#171614';
    ctx.stroke();

    ctx.save();
    ctx.rotate(a0 + arc / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#14110F';
    ctx.font = '800 28px "Noto Sans KR", sans-serif';
    ctx.fillText(`${sk.icon} ${sk.short}`, r - 24, 10);
    ctx.restore();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#1C1917';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#FBBF24';
  ctx.stroke();
  ctx.fillStyle = '#F6F1E9';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🎯', cx, cy + 10);
}

// ---- Mission Selection Roulette (Pick Subset of 16+ Missions & Spin!) ----
const MISSION_SLICE_COLORS = ['#FF5E7E', '#38BDF8', '#B784FF', '#FBBF24', '#34D399', '#D97757', '#F472B6', '#A78BFA', '#60A5FA', '#FCD34D', '#4ADE80', '#FB923C'];

function getMissionPresets() {
  return (state.gameConfig && Array.isArray(state.gameConfig.missionPresets) && state.gameConfig.missionPresets.length)
    ? state.gameConfig.missionPresets
    : DEFAULT_MISSION_PRESETS;
}

function getMissionPoolIds() {
  const presets = getMissionPresets();
  const valid = new Set(presets.map(p => p.id));
  const raw = Array.isArray(state.gameConfig && state.gameConfig.missionPoolIds) ? state.gameConfig.missionPoolIds : [];
  const filtered = raw.filter(id => valid.has(id));
  return filtered;
}

function startMissionRouletteSpin() {
  const presets = getMissionPresets();
  const poolIds = getMissionPoolIds();
  const pool = poolIds.length
    ? poolIds.map(id => presets.find(p => p.id === id)).filter(Boolean)
    : presets.slice(0, Math.min(6, presets.length));
  if (pool.length < 2) {
    showToast('룰렛을 돌리려면 미션을 최소 2개 이상 선택해 주세요!', 'error');
    return;
  }
  const targetIdx = Math.floor(Math.random() * pool.length);
  const winnerPreset = JSON.parse(JSON.stringify(pool[targetIdx]));
  const sliceDeg = 360 / pool.length;
  const sliceCenterDeg = targetIdx * sliceDeg + sliceDeg / 2;
  const jitter = (Math.random() - 0.5) * (sliceDeg * 0.5);
  const fullSpins = 360 * (5 + Math.floor(Math.random() * 2));
  const finalDeg = fullSpins + (270 - sliceCenterDeg + jitter + 360) % 360;

  state.activeMission = null;
  state.activeRoulette = null;
  state.activeMissionRoulette = {
    active: true,
    spinId: 'mspin_' + Date.now() + '_' + Math.floor(Math.random() * 999),
    pool: pool.map(p => ({ id: p.id, title: p.title, tag: p.tag || '돌발', digitalType: p.digitalType || null, stopwatch: !!p.stopwatch })),
    targetIdx,
    finalDeg,
    winnerPreset,
    startedAt: Date.now()
  };
  saveState(true);
  renderSmart();
}

function drawMissionRouletteWheel(canvas, pool, rotationDeg) {
  if (!canvas || !pool || !pool.length) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2, r = W / 2 - 12;
  ctx.clearRect(0, 0, W, H);
  const n = pool.length;
  const arc = (Math.PI * 2) / n;
  const rotRad = (rotationDeg * Math.PI) / 180;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotRad);
  for (let i = 0; i < n; i++) {
    const item = pool[i];
    const color = MISSION_SLICE_COLORS[i % MISSION_SLICE_COLORS.length];
    const a0 = i * arc, a1 = a0 + arc;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#171614';
    ctx.stroke();

    const maxLen = n <= 4 ? 12 : n <= 8 ? 9 : 7;
    const raw = String(item.title || '미션').replace(/\s*\(.*?\)\s*/g, '').trim();
    const label = raw.length > maxLen ? raw.slice(0, maxLen) + '…' : raw;
    const icon = item.digitalType ? '📱 ' : item.stopwatch ? '⏱ ' : '';
    ctx.save();
    ctx.rotate(a0 + arc / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#14110F';
    ctx.font = `800 ${n <= 6 ? 24 : n <= 10 ? 20 : 16}px "Noto Sans KR", sans-serif`;
    ctx.fillText(icon + label, r - 22, 8);
    ctx.restore();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#1C1917';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#FBBF24';
  ctx.stroke();
  ctx.fillStyle = '#F6F1E9';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚡', cx, cy + 10);
}

