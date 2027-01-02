// =========================================================================
// 04. CORE RANDOM QUIZ FLOW, READING TIME, UNDO GRACE, SCORING & COMEBACKS
// =========================================================================

// ---- Lobby, Team Management, Snake Draft & Team Naming ----
function addHostDemoPlayers() {
  const names = [
    ['민수', '🦊'], ['지훈', '🐻'], ['수진', '🐰'], ['하은', '🐱'],
    ['현우', '🐺'], ['도윤', '🦁'], ['서연', '🐼'], ['유진', '🐨'],
    ['태현', '🐯'], ['지우', '🐸'], ['예린', '🐧'], ['성민', '🦉']
  ];
  const existing = new Set(state.players.map(p => p.name));
  let added = 0;
  names.forEach(([nm, em], idx) => {
    if (existing.has(nm) || state.players.length >= 12) return;
    const pid = `demo_${idx + 1}_${Math.floor(Math.random() * 999)}`;
    const team = state.lobbyStage === 'ready' ? ['A', 'B', 'C'][idx % 3] : null;
    state.players.push({
      id: pid, name: nm, emoji: em, team,
      score: 0, correctCount: 0, totalSubmissions: 0, totalResponseMs: 0, firstSubmitCount: 0,
      joinedAt: Date.now()
    });
    added++;
  });
  if (added > 0) {
    saveState(true);
    renderSmart();
    showToast(`데모 참가자 ${added}명을 추가했습니다.`, 'success');
  } else {
    showToast('이미 12명(또는 데모 인원)이 채워져 있습니다.', 'info');
  }
}

function addSinglePlayerByHost(name, emoji = '🙂', team = null) {
  const clean = String(name || '').trim().slice(0, 12);
  if (!clean) return;
  const pid = `p_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const p = {
    id: pid, name: clean, emoji: extractPureEmojis(emoji) || '🙂', team: team || null,
    score: 0, correctCount: 0, totalSubmissions: 0, totalResponseMs: 0, firstSubmitCount: 0,
    joinedAt: Date.now()
  };
  state.players.push(p);
  if (state.fbUrl && fbConnected) fbWritePath(`players/${pid}`, p);
  playSfx('vote');
  saveState(true);
  renderSmart();
  showToast(`${p.emoji} ${p.name} 추가 완료`, 'success');
}

function removePlayerByHost(pid) {
  const p = getPlayerById(pid);
  if (!p) return;
  state.players = state.players.filter(x => x.id !== pid);
  ['A', 'B', 'C'].forEach(tk => {
    if (state.teams[tk].leaderId === pid) state.teams[tk].leaderId = null;
    if (state.acePicks[tk] === pid) state.acePicks[tk] = null;
    if (state.topicEntries[tk] && state.topicEntries[tk].playerId === pid) state.topicEntries[tk].playerId = null;
  });
  if (state.fbUrl && fbConnected) fbRemovePath(`players/${pid}`);
  saveState(true);
  renderSmart();
  showToast(`${p.name} 님을 퇴장시켰습니다.`, 'info');
}

function movePlayerTeam(pid, newTeam) {
  const p = getPlayerById(pid);
  if (!p) return;
  const oldTeam = p.team;
  if (oldTeam && state.teams[oldTeam].leaderId === pid) state.teams[oldTeam].leaderId = null;
  if (oldTeam && state.acePicks && state.acePicks[oldTeam] === pid) state.acePicks[oldTeam] = null;
  p.team = newTeam || null;
  if (newTeam && !state.teams[newTeam].leaderId) state.teams[newTeam].leaderId = pid;
  saveState(true);
  renderSmart();
}

function autoBalanceTeams() {
  if (state.players.length === 0) { showToast('입장한 참가자가 없습니다.', 'error'); return; }
  const shuffled = [...state.players].sort(() => Math.random() - 0.5);
  ['A', 'B', 'C'].forEach(tk => { state.teams[tk].leaderId = null; });
  state.acePicks = { A: null, B: null, C: null };
  shuffled.forEach((p, i) => {
    const tk = ['A', 'B', 'C'][i % 3];
    p.team = tk;
    if (!state.teams[tk].leaderId) state.teams[tk].leaderId = p.id;
  });
  state.lobbyStage = 'naming';
  state.teamNameConfirmed = { A: false, B: false, C: false };
  playSfx('fanfare');
  saveState(true);
  renderSmart();
  showToast('🎲 랜덤 균등 팀 배정 완료! 팀명을 정하거나 바로 시작하세요.', 'success');
}

function setTeamLeader(playerId) {
  const p = getPlayerById(playerId);
  if (!p || !p.team) return;
  state.teams[p.team].leaderId = p.id;
  playSfx('click');
  saveState(true);
  renderSmart();
  showToast(`${state.teams[p.team].name} 팀장: 👑 ${p.name}`, 'success');
}

function designateCaptainForTeam(playerId, teamKey) {
  const p = getPlayerById(playerId);
  if (!p) return;
  ['A', 'B', 'C'].forEach(k => {
    if (state.teams[k].leaderId === p.id) state.teams[k].leaderId = null;
  });
  const prevCapId = state.teams[teamKey].leaderId;
  if (prevCapId && prevCapId !== p.id && state.lobbyStage === 'checkin') {
    const prevCap = getPlayerById(prevCapId);
    if (prevCap) prevCap.team = null;
  }
  p.team = teamKey;
  state.teams[teamKey].leaderId = p.id;
  playSfx('reveal');
  saveState(true);
  renderSmart();
  showToast(`👑 ${p.name} → ${state.teams[teamKey].name} 팀장 지정`, 'success');
}

function getCurrentDraftTeam() {
  const ord = state.draftOrder || ['A', 'B', 'C'];
  const cycle = Math.floor((state.draftPickIdx || 0) / 3);
  const pos = (state.draftPickIdx || 0) % 3;
  return cycle % 2 === 0 ? ord[pos] : ord[2 - pos];
}

function startCaptainDraft() {
  const missing = ['A', 'B', 'C'].filter(k => !state.teams[k].leaderId);
  if (missing.length > 0) {
    showToast('먼저 1·2·3팀 팀장을 모두 지정해 주세요!', 'error');
    return;
  }
  state.lobbyStage = 'draft';
  state.draftPickIdx = 0;
  if (state.players.filter(p => !p.team).length === 0) {
    state.lobbyStage = 'naming';
    showToast('모든 참가자가 배정되어 팀 이름 짓기로 이동합니다.', 'info');
  } else {
    showToast('🎯 스네이크 드래프트 시작!', 'success');
  }
  playSfx('fanfare');
  saveState(true);
  renderSmart();
}

function pickDraftMember(teamKey, targetPlayerId) {
  if (state.lobbyStage !== 'draft' || teamKey !== getCurrentDraftTeam()) return;
  const target = getPlayerById(targetPlayerId);
  if (!target || target.team) return;
  target.team = teamKey;
  state.draftPickIdx = (state.draftPickIdx || 0) + 1;
  playSfx('vote');
  if (state.players.filter(p => !p.team).length === 0) {
    state.lobbyStage = 'naming';
    state.teamNameConfirmed = { A: false, B: false, C: false };
    playSfx('fanfare');
    showToast('🎉 드래프트 완료! 각 팀장이 팀 이름을 정해주세요!', 'success');
  } else {
    showToast(`${state.teams[teamKey].name} ← ${target.name} 영입!`, 'info');
  }
  saveState(true);
  renderSmart();
}

function submitCaptainTeamName(teamKey, rawName) {
  const clean = String(rawName || '').trim().slice(0, 16);
  if (!clean) { showToast('팀 이름을 입력해 주세요.', 'error'); return; }
  if (isStandalonePlayer) {
    sendPlayerAction('TEAM_NAME', { teamKey, name: clean, by: state.localPlayerId, ts: Date.now() });
    showToast(`"${clean}" 팀명을 전송했어요!`, 'success');
    return;
  }
  state.teams[teamKey].name = clean;
  state.teamNameConfirmed[teamKey] = true;
  playSfx('reveal');
  saveState(true);
  renderSmart();
  showToast(`✨ ${TEAM_COLORS[teamKey].short} 이름 확정: "${clean}"`, 'success');
}

function completeLobbyAndStart() {
  state.lobbyStage = 'ready';
  state.activeTab = 'play';
  if (!state.draftCandidates || !state.draftCandidates.length) drawDraftCandidates(false);
  playSfx('fanfare');
  saveState(true);
  renderSmart();
}

// ---- Score Adjustment, Undo & Reset ----
function adjustTeamScore(teamKey, delta, reason = '즉석 조정') {
  if (!state.teams[teamKey]) return;
  const before = state.teams[teamKey].score;
  state.teams[teamKey].score = Math.max(0, before + delta);
  state.scoreHistory.push({
    ts: Date.now(), type: 'manual',
    changes: [{ teamKey, delta: state.teams[teamKey].score - before }],
    reason
  });
  playSfx(delta >= 0 ? 'correct' : 'wrong');
  saveState(true);
  renderSmart();
  showToast(`${state.teams[teamKey].name} ${delta >= 0 ? '+' : ''}${delta}점 (${reason})`, delta >= 0 ? 'success' : 'error');
}

function undoLastScore() {
  if (!state.scoreHistory.length) { showToast('되돌릴 점수 기록이 없습니다.', 'info'); return; }
  const last = state.scoreHistory.pop();
  (last.changes || []).forEach(ch => {
    if (state.teams[ch.teamKey]) {
      state.teams[ch.teamKey].score = Math.max(0, state.teams[ch.teamKey].score - ch.delta);
    }
  });
  (last.playerChanges || []).forEach(pc => {
    const pl = getPlayerById(pc.playerId);
    if (pl) {
      pl.score = Math.max(0, (pl.score || 0) - pc.delta);
      if (pc.wasCorrect) pl.correctCount = Math.max(0, (pl.correctCount || 0) - 1);
    }
  });
  playSfx('click');
  saveState(true);
  renderSmart();
  showToast(`↩️ 직전 점수 기록(${last.reason || '채점'})을 되돌렸습니다.`, 'info');
}

function resetAllScoresAndProgress() {
  ['A', 'B', 'C'].forEach(tk => {
    state.teams[tk].score = 0;
    state.teams[tk].chances = { random: createEmptySkillBag(true), topic: createEmptySkillBag(true) };
  });
  state.players.forEach(p => {
    p.score = 0; p.correctCount = 0; p.totalSubmissions = 0; p.totalResponseMs = 0; p.firstSubmitCount = 0;
  });
  state.usedIds = [];
  state.scoreHistory = [];
  state.roundStats = [];
  state.topicCompletedIds = [];
  state.lastRoundSummary = null;
  state.topicLastSummary = null;
  state.tvAwardsActive = false;
  drawDraftCandidates(false);
  playSfx('click');
  saveState(true);
  renderSmart();
  showToast('점수·출제 이력·스킬 가방을 깔끔하게 초기화했습니다.', 'success');
}

// ---- Draft Candidates (Default 3, configurable 3~5) ----
function drawDraftCandidates(shouldSave = true) {
  const targetCount = Math.max(3, Math.min(5, Number(state.gameConfig.rules.draftCount) || 3));
  let pool = state.questions.filter(q => !state.usedIds.includes(q.id));
  if (state.draftFilterDiff !== 'all') pool = pool.filter(q => q.diff === state.draftFilterDiff);
  if (state.draftFilterLen !== 'all') pool = pool.filter(q => (q.lenCat || calcLenCat(q.q)) === state.draftFilterLen);
  if (pool.length < targetCount) {
    // Relax filters before recycling
    pool = state.questions.filter(q => !state.usedIds.includes(q.id));
    if (pool.length === 0) {
      state.usedIds = [];
      pool = [...state.questions];
      showToast('모든 문제를 소진해 문제 풀을 새로 섞었습니다!', 'info');
    }
  }
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const picked = [];
  const usedDomains = new Set();
  for (const q of shuffled) {
    if (picked.length >= targetCount) break;
    if (!usedDomains.has(q.domain)) {
      picked.push(q.id);
      usedDomains.add(q.domain);
    }
  }
  for (const q of shuffled) {
    if (picked.length >= targetCount) break;
    if (!picked.includes(q.id)) picked.push(q.id);
  }

  state.roundSeq = (state.roundSeq || 1) + 1;
  state.draftCandidates = picked;
  state.draftVotes = {};
  state.pendingQId = null;
  state.tieBreak = null;
  state.phase = 'draft';
  state.currentQId = null;
  state.lastRoundSummary = null;
  state.scoredCurrent = false;
  state.skillProposals = {};
  if (shouldSave) {
    playSfx('click');
    saveState(true);
    renderSmart();
  }
}

function getVoteCounts() {
  const counts = {};
  (state.draftCandidates || []).forEach(id => { counts[id] = 0; });
  Object.values(state.draftVotes || {}).forEach(qId => {
    if (counts[qId] !== undefined) counts[qId]++;
  });
  return counts;
}

function castDraftVote(playerId, qId) {
  if (state.phase !== 'draft' || !state.draftCandidates.includes(qId)) return;
  if (isStandalonePlayer) {
    state.draftVotes[playerId] = qId;
    sendPlayerAction('DRAFT_VOTE', { playerId, qId, ts: Date.now() });
    playSfx('vote');
    renderSmart();
    return;
  }
  state.draftVotes[playerId] = qId;
  playSfx('vote');
  saveState(true);
  renderSmart();
}

// Instant launch without voting (tempo boost option!)
function launchRandomImmediately() {
  let pool = state.questions.filter(q => !state.usedIds.includes(q.id));
  if (state.draftFilterDiff !== 'all') pool = pool.filter(q => q.diff === state.draftFilterDiff);
  if (!pool.length) pool = state.questions.filter(q => !state.usedIds.includes(q.id));
  if (!pool.length) { state.usedIds = []; pool = [...state.questions]; }
  const q = pool[Math.floor(Math.random() * pool.length)];
  if (!q) return;
  enterAcePrepOrLaunch(q.id);
}

// Tie-break spotlight animation
function runTieBreakAnimation(tbObj, isHostAutoLaunch = false) {
  if (!tbObj || !tbObj.leaders || tbObj.leaders.length < 2) return;
  const leaders = tbObj.leaders;
  const totalSteps = 14 + Math.floor(Math.random() * 4);
  let step = 0;
  function tick() {
    const activeId = step < totalSteps ? leaders[step % leaders.length] : tbObj.winnerId;
    document.querySelectorAll('[data-draft-card]').forEach(el => {
      const id = el.dataset.draftCard;
      el.classList.remove('tiebreak-dim', 'tiebreak-spot', 'tiebreak-winner');
      if (!leaders.includes(id)) el.classList.add('tiebreak-dim');
      else if (id === activeId) el.classList.add(step < totalSteps ? 'tiebreak-spot' : 'tiebreak-winner');
    });
    playSfx(step < totalSteps ? 'tick' : 'fanfare');
    if (step < totalSteps) {
      step++;
      setTimeout(tick, 75 + step * 15);
    } else if (isHostAutoLaunch && isHostConsole) {
      setTimeout(() => {
        state.tieBreak = null;
        enterAcePrepOrLaunch(tbObj.winnerId);
      }, 850);
    }
  }
  tick();
}

function closeVotingAndLaunch() {
  if (state.phase !== 'draft' || !state.draftCandidates.length) return;
  const counts = getVoteCounts();
  let maxV = -1;
  state.draftCandidates.forEach(id => { if (counts[id] > maxV) maxV = counts[id]; });
  const leaders = state.draftCandidates.filter(id => counts[id] === maxV);
  const winnerId = leaders[Math.floor(Math.random() * leaders.length)];
  if (leaders.length > 1) {
    state.tieBreak = { active: true, leaders, winnerId, startedAt: Date.now() };
    saveState(true);
    renderSmart();
    setTimeout(() => runTieBreakAnimation(state.tieBreak, true), 50);
    showToast(`🎲 ${leaders.length}개 카드 동점! 스포트라이트 추첨 중...`, 'info');
  } else {
    enterAcePrepOrLaunch(winnerId);
  }
}

// Compute Leader Bounty target (if enabled & 1st place leads 2nd by >= threshold)
function computeBountyTarget() {
  const rules = state.gameConfig.rules;
  if (!rules.bountyEnabled) return null;
  const ranked = getRankedTeams();
  if (ranked[0].score > 0 && (ranked[0].score - ranked[1].score) >= (rules.bountyGapThreshold || 80)) {
    return ranked[0].key;
  }
  return null;
}

// NEW Phase: ace_prep (short public Ace declaration between voting close and question open!)
function enterAcePrepOrLaunch(qId) {
  if (state.gameConfig.rules.acePrepEnabled) {
    state.pendingQId = qId;
    state.phase = 'ace_prep';
    state.acePicks = { A: null, B: null, C: null };
    state.bountyTargetTeam = computeBountyTarget();
    playSfx('reveal');
    saveState(true);
    renderSmart();
    showToast('🌟 공개 에이스 지목 타임! 각 팀 에이스를 고른 뒤 [문제 출제 시작]을 눌러주세요.', 'info');
  } else {
    state.acePicks = { A: null, B: null, C: null };
    launchQuestion(qId);
  }
}

function setTeamAce(teamKey, playerId) {
  if (!['A', 'B', 'C'].includes(teamKey)) return;
  if (isStandalonePlayer) {
    state.acePicks[teamKey] = playerId;
    sendPlayerAction('ACE_PICK', { teamKey, playerId, ts: Date.now() });
    playSfx('vote');
    renderSmart();
    return;
  }
  state.acePicks[teamKey] = state.acePicks[teamKey] === playerId ? null : playerId;
  playSfx('vote');
  saveState(true);
  renderSmart();
}

// Auto reading time based on text length & difficulty (MC editable & ON/OFF)
function computeReadingSeconds(q) {
  const rules = state.gameConfig.rules;
  if (!rules.readingTimeEnabled) return 0;
  if (Number(rules.readingTimeOverrideSec) > 0) return Math.min(25, Math.max(1, Number(rules.readingTimeOverrideSec)));
  const len = String((q && q.q) || '').length;
  let sec = len <= 50 ? 4 : len <= 90 ? 6 : 9;
  if (q && (q.diff === '상' || q.tier === 'main')) sec += 1;
  return sec;
}

function getEffectiveTimerSec(q) {
  if (state.timerDuration === 0) return 0;
  if (state.timerDuration !== 'auto') return Number(state.timerDuration) || 60;
  const cat = (q && (q.lenCat || calcLenCat(q.q))) || '중문';
  return cat === '단문' ? 45 : cat === '장문' ? 75 : 60;
}

// FIXED P0 BUG: launchQuestion ALWAYS increments roundSeq and resets ALL per-round states!
function launchQuestion(qId, keepAce = true) {
  const q = getQuestionById(qId);
  if (!q) return;
  state.roundSeq = (state.roundSeq || 1) + 1;
  state.currentQId = qId;
  state.pendingQId = null;
  if (!state.usedIds.includes(qId)) state.usedIds.push(qId);
  if (!keepAce) state.acePicks = { A: null, B: null, C: null };
  state.bountyTargetTeam = computeBountyTarget();

  // Full per-round clean reset (eliminates zombie skills & stale answers!)
  state.phase = 'question';
  state.hintOpened = false;
  state.eliminatedOpts = [];
  state.activeDoubleTeams = [];
  state.activeShieldTeams = [];
  state.snipePairs = {};
  state.skillProposals = {};
  state.playerSubmissions = {};
  state.lastRoundSummary = null;
  state.scoredCurrent = false;
  state.tieBreak = null;

  const readSec = computeReadingSeconds(q);
  const timerSec = getEffectiveTimerSec(q);
  state.activeTimerSec = timerSec;
  state.readingSecTotal = readSec;

  if (readSec > 0) {
    state.optionsOpened = false;
    state.optionsOpenAt = Date.now() + readSec * 1000;
    state.roundStartedAt = null;
    state.timerEndsAt = null;
  } else {
    state.optionsOpened = true;
    state.optionsOpenAt = null;
    state.roundStartedAt = Date.now();
    state.timerEndsAt = timerSec > 0 ? Date.now() + timerSec * 1000 : null;
  }

  playSfx('reveal');
  saveState(true);
  renderSmart();
}

function openOptionsNow() {
  if (state.phase !== 'question' || state.optionsOpened) return;
  state.optionsOpened = true;
  state.optionsOpenAt = null;
  state.roundStartedAt = Date.now();
  state.timerEndsAt = state.activeTimerSec > 0 ? Date.now() + state.activeTimerSec * 1000 : null;
  playSfx('open');
  saveState(true);
  renderSmart();
}

function extendTimer(extraSec = 15) {
  if (state.phase === 'question' && state.optionsOpened) {
    const base = state.timerEndsAt && state.timerEndsAt > Date.now() ? state.timerEndsAt : Date.now();
    state.timerEndsAt = base + extraSec * 1000;
    state.activeTimerSec = Math.max(state.activeTimerSec, Math.ceil((state.timerEndsAt - Date.now()) / 1000));
  } else if (state.topicPhase === 'question' && state.topicOptionsOpened) {
    const base = state.topicTimerEndsAt && state.topicTimerEndsAt > Date.now() ? state.topicTimerEndsAt : Date.now();
    state.topicTimerEndsAt = base + extraSec * 1000;
    state.topicActiveTimerSec = Math.max(state.topicActiveTimerSec, Math.ceil((state.topicTimerEndsAt - Date.now()) / 1000));
  } else {
    return;
  }
  playSfx('click');
  saveState(true);
  renderSmart();
  showToast(`⏱ 타이머 +${extraSec}초 연장!`, 'info');
}

// ---- Individual Answer Submission with Anti-Misclick Undo Grace (1~3s) & Hint Lock ----
function isSubmissionLocked(sub, hintIsOpen) {
  if (!sub || sub.optIdx == null) return false;
  if (sub.locked) return true;
  if (sub.beforeHint && hintIsOpen) return true; // Picked before hint -> locked immediately on hint open!
  if (Date.now() >= (sub.graceUntil || 0)) return true;
  return false;
}

function applyPlayerRandomAnswer(playerId, optIdx, cancelled = false, ts = null, graceUntil = null) {
  const pl = getPlayerById(playerId);
  if (!pl || !pl.team) return false;
  const now = ts || Date.now();
  const prev = state.playerSubmissions[playerId];

  // Reject any change if previous submission is already locked!
  if (prev && isSubmissionLocked(prev, state.hintOpened)) {
    return false;
  }
  if (cancelled) {
    if (!prev) return false;
    delete state.playerSubmissions[playerId];
    return true;
  }
  if (optIdx == null || state.eliminatedOpts.includes(optIdx)) return false;

  const graceSec = Math.max(1, Math.min(3, Number(state.gameConfig.rules.undoGraceSec) || 3));
  const computedGrace = graceUntil || (prev && prev.graceUntil > now ? prev.graceUntil : now + graceSec * 1000);
  state.playerSubmissions[playerId] = {
    optIdx: Number(optIdx),
    team: pl.team,
    ts: now,
    graceUntil: computedGrace,
    locked: false,
    beforeHint: prev ? prev.beforeHint : !state.hintOpened
  };
  return true;
}

function playerClickRandomOption(playerId, optIdx) {
  if (state.phase !== 'question' || !state.optionsOpened || state.scoredCurrent) return;
  if (state.eliminatedOpts.includes(optIdx)) return;
  const prev = state.playerSubmissions[playerId];
  if (prev && isSubmissionLocked(prev, state.hintOpened)) {
    showToast('이미 확정 잠금된 답안입니다!', 'info');
    return;
  }
  const now = Date.now();
  const graceSec = Math.max(1, Math.min(3, Number(state.gameConfig.rules.undoGraceSec) || 3));

  // Clicking the same option within grace period = CANCEL (anti-misclick!)
  if (prev && prev.optIdx === optIdx) {
    if (isStandalonePlayer) {
      delete state.playerSubmissions[playerId];
      sendPlayerAction('RANDOM_ANSWER', { playerId, optIdx: null, cancelled: true, ts: now });
      playSfx('click');
      renderSmart();
    } else {
      applyPlayerRandomAnswer(playerId, null, true, now);
      playSfx('click');
      saveState(true);
      renderSmart();
    }
    return;
  }

  const graceUntil = (prev && prev.graceUntil > now) ? prev.graceUntil : (now + graceSec * 1000);
  if (isStandalonePlayer) {
    const pl = getPlayerById(playerId);
    state.playerSubmissions[playerId] = {
      optIdx, team: pl ? pl.team : null, ts: now, graceUntil, locked: false,
      beforeHint: prev ? prev.beforeHint : !state.hintOpened
    };
    sendPlayerAction('RANDOM_ANSWER', { playerId, optIdx, cancelled: false, ts: now, graceUntil });
    playSfx('vote');
    renderSmart();
  } else {
    applyPlayerRandomAnswer(playerId, optIdx, false, now, graceUntil);
    playSfx('vote');
    saveState(true);
    renderSmart();
  }
}

// Open Hint -> immediately lock all pre-hint submissions so nobody can peek & switch!
function openHint() {
  if (state.phase !== 'question' || state.hintOpened) return;
  state.hintOpened = true;
  Object.values(state.playerSubmissions || {}).forEach(sub => {
    if (sub && sub.optIdx != null) sub.locked = true;
  });
  playSfx('hint');
  saveState(true);
  renderSmart();
  showToast('💡 힌트 공개! 힌트 전 제출 답안이 즉시 확정 잠금되었습니다.', 'info');
}

// Quick 1-step Reveal: show everyone's name badges on top of the 4 options!
function revealSelectors() {
  if (state.phase !== 'question') return;
  Object.values(state.playerSubmissions || {}).forEach(sub => {
    if (sub && sub.optIdx != null) sub.locked = true;
  });
  state.optionsOpened = true;
  state.phase = 'selector_reveal';
  state.timerEndsAt = null;
  playSfx('reveal');
  saveState(true);
  renderSmart();
}

// =========================================================================
// SCORING ENGINE: Individual Submit -> Team Score = Sum of Members + Skills & Comebacks
// =========================================================================
function revealAnswerAndScore() {
  if (state.phase !== 'question' && state.phase !== 'selector_reveal') return;
  const q = getQuestionById(state.currentQId);
  if (!q) return;

  state.optionsOpened = true;
  state.phase = 'answer_reveal';
  state.timerEndsAt = null;
  if (state.scoredCurrent) { saveState(true); renderSmart(); return; }

  const cfg = state.gameConfig;
  const basePerPerson = (cfg.scoring.diffBase && cfg.scoring.diffBase[q.diff]) || 45;
  const noHintBonus = Number(cfg.scoring.noHintBonus) || 15;
  const speedBonus = Number(cfg.scoring.speedBonusCorrect) || 15;
  const roundMult = Number(cfg.rules.roundMultiplier) || 1;
  const aceMult = Number(cfg.rules.aceMultiplier) || 2;
  const dblMult = Number(cfg.skillParams.doubleMultiplier) || 2;
  const shieldPct = (Number(cfg.skillParams.shieldRefundPct) || 50) / 100;
  const snipeBonus = Number(cfg.skillParams.snipeBonusPts) || 60;
  const bountySteal = Number(cfg.rules.bountyStealPts) || 80;

  // Determine fastest CORRECT submitter (NO wrong-answer bonus!)
  const allSubs = Object.entries(state.playerSubmissions || {})
    .filter(([pid, s]) => s && s.optIdx != null && getPlayerById(pid));
  const correctSubs = allSubs
    .filter(([, s]) => s.optIdx === q.ansIdx)
    .sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0));
  const fastestCorrectPid = correctSubs.length ? correctSubs[0][0] : null;

  const teamResults = {
    A: { baseSum: 0, bonusSum: 0, total: 0, correctCount: 0, submittedCount: 0, notes: [], memberBreakdown: [] },
    B: { baseSum: 0, bonusSum: 0, total: 0, correctCount: 0, submittedCount: 0, notes: [], memberBreakdown: [] },
    C: { baseSum: 0, bonusSum: 0, total: 0, correctCount: 0, submittedCount: 0, notes: [], memberBreakdown: [] }
  };
  const playerChanges = [];

  // 1. Score every individual player
  state.players.forEach(pl => {
    if (!pl.team || !teamResults[pl.team]) return;
    const tk = pl.team;
    const sub = state.playerSubmissions[pl.id];
    const hasDouble = state.activeDoubleTeams.includes(tk);
    const hasShield = state.activeShieldTeams.includes(tk);
    const isAce = state.acePicks[tk] === pl.id;

    if (!sub || sub.optIdx == null) {
      teamResults[tk].memberBreakdown.push({ playerId: pl.id, name: pl.name, emoji: pl.emoji, optIdx: null, correct: false, pts: 0, tags: ['미제출'] });
      return;
    }

    sub.locked = true;
    ensurePlayerStatsFields(pl);
    teamResults[tk].submittedCount++;
    pl.totalSubmissions = (pl.totalSubmissions || 0) + 1;
    const respMs = state.roundStartedAt ? Math.max(300, Math.min(180000, (sub.ts || Date.now()) - state.roundStartedAt)) : 5000;
    pl.totalResponseMs = (pl.totalResponseMs || 0) + respMs;
    pl.timedSubmissions = (pl.timedSubmissions || 0) + 1;
    if (!pl.minResponseMs || respMs < pl.minResponseMs) pl.minResponseMs = respMs;
    if (!pl.maxResponseMs || respMs > pl.maxResponseMs) pl.maxResponseMs = respMs;

    const isCorrect = sub.optIdx === q.ansIdx;
    const domKey = q.domain || '기타';
    if (!pl.domainStats[domKey]) pl.domainStats[domKey] = { right: 0, total: 0 };
    pl.domainStats[domKey].total++;

    const tags = [];
    let pts = 0;

    if (isCorrect) {
      pl.correctCount = (pl.correctCount || 0) + 1;
      pl.domainStats[domKey].right++;
      pl.currentStreak = (pl.currentStreak || 0) + 1;
      if (pl.currentStreak > (pl.maxStreak || 0)) pl.maxStreak = pl.currentStreak;
      if (q.diff === '상') pl.hardCorrect = (pl.hardCorrect || 0) + 1;
      teamResults[tk].correctCount++;
      pts = basePerPerson;
      if (sub.beforeHint) {
        pl.noHintCorrect = (pl.noHintCorrect || 0) + 1;
        pts += noHintBonus;
        tags.push(`노힌트+${noHintBonus}`);
      }
      if (pl.id === fastestCorrectPid) {
        pts += speedBonus;
        pl.firstSubmitCount = (pl.firstSubmitCount || 0) + 1;
        tags.push(`최속정답+${speedBonus}`);
      }
      if (isAce) {
        pts = Math.round(pts * aceMult);
        tags.push(`🌟에이스×${aceMult}`);
      }
      if (hasDouble) {
        pts = Math.round(pts * dblMult);
        tags.push(`⚡더블×${dblMult}`);
      }
      if (roundMult > 1) {
        pts = Math.round(pts * roundMult);
        tags.push(`🔥×${roundMult}`);
      }
    } else {
      pl.currentStreak = 0;
      if (hasShield) {
        pts = Math.round(basePerPerson * shieldPct * roundMult);
        tags.push(`🛡️쉴드+${pts}`);
      }
    }

    pl.score = (pl.score || 0) + pts;
    pl.randomScore = (pl.randomScore || 0) + pts;
    teamResults[tk].baseSum += pts;
    teamResults[tk].total += pts;
    teamResults[tk].memberBreakdown.push({
      playerId: pl.id, name: pl.name, emoji: pl.emoji,
      optIdx: sub.optIdx, correct: isCorrect, pts, tags,
      sec: Number((respMs / 1000).toFixed(1))
    });
    if (pts !== 0 || isCorrect) {
      playerChanges.push({ playerId: pl.id, delta: pts, wasCorrect: isCorrect });
    }
  });

  // 2. Public Snipe skill bonus (our team round score > target team round score -> +snipeBonus)
  Object.entries(state.snipePairs || {}).forEach(([atk, tgt]) => {
    if (!teamResults[atk] || !teamResults[tgt]) return;
    if (teamResults[atk].baseSum > teamResults[tgt].baseSum && teamResults[atk].correctCount > 0) {
      const b = Math.round(snipeBonus * roundMult);
      teamResults[atk].bonusSum += b;
      teamResults[atk].total += b;
      teamResults[atk].notes.push(`🎯 ${state.teams[tgt].name} 저격 성공 +${b}`);
    } else {
      teamResults[atk].notes.push(`🎯 저격 불발`);
    }
  });

  // 3. Leader Bounty Comeback Mechanic (lower team beats 1st-place team -> STEALS points directly from 1st place!)
  let bountyEvent = null;
  const bTarget = state.bountyTargetTeam;
  if (bTarget && teamResults[bTarget]) {
    const challengers = ['A', 'B', 'C']
      .filter(tk => tk !== bTarget && teamResults[tk].baseSum > teamResults[bTarget].baseSum && teamResults[tk].correctCount > 0)
      .sort((a, b) => teamResults[b].baseSum - teamResults[a].baseSum);
    if (challengers.length > 0) {
      const winnerTk = challengers[0];
      if (state.activeShieldTeams.includes(bTarget)) {
        teamResults[bTarget].notes.push(`🛡️ 쉴드로 현상금 강탈 방어!`);
        bountyEvent = { defended: true, target: bTarget, winner: winnerTk, pts: 0 };
      } else {
        const stolen = Math.min(bountySteal, state.teams[bTarget].score + teamResults[bTarget].total);
        if (stolen > 0) {
          teamResults[winnerTk].bonusSum += stolen;
          teamResults[winnerTk].total += stolen;
          teamResults[winnerTk].notes.push(`💰 1위 현상금 강탈 +${stolen}`);
          teamResults[bTarget].bonusSum -= stolen;
          teamResults[bTarget].total -= stolen;
          teamResults[bTarget].notes.push(`💸 현상금 피탈 -${stolen}`);
          bountyEvent = { defended: false, target: bTarget, winner: winnerTk, pts: stolen };
        }
      }
    }
  }

  // 4. Commit team deltas + scoreHistory
  const changes = [];
  ['A', 'B', 'C'].forEach(tk => {
    const before = state.teams[tk].score;
    state.teams[tk].score = Math.max(0, before + teamResults[tk].total);
    changes.push({ teamKey: tk, delta: state.teams[tk].score - before });
  });

  state.scoreHistory.push({
    ts: Date.now(), type: 'round', qId: q.id, reason: `${q.id} 채점`,
    changes, playerChanges
  });

  // 5. Analytics for Final Awards
  const fastestP = fastestCorrectPid ? getPlayerById(fastestCorrectPid) : null;
  const avgSec = allSubs.length
    ? Number((allSubs.reduce((acc, [, s]) => acc + Math.max(300, (s.ts || Date.now()) - (state.roundStartedAt || s.ts)), 0) / allSubs.length / 1000).toFixed(1))
    : 0;
  state.roundStats.push({
    qId: q.id, diff: q.diff, qTitle: q.teaser || q.q.slice(0, 26),
    totalSubmitted: allSubs.length,
    correctCount: correctSubs.length,
    accuracyPct: allSubs.length ? Math.round((correctSubs.length / allSubs.length) * 100) : 0,
    avgSec,
    fastestPlayer: fastestP ? fastestP.name : '-',
    fastestSec: fastestCorrectPid && state.roundStartedAt
      ? Number((Math.max(300, state.playerSubmissions[fastestCorrectPid].ts - state.roundStartedAt) / 1000).toFixed(1))
      : 0
  });

  state.lastRoundSummary = {
    qId: q.id, ansIdx: q.ansIdx, roundMult,
    fastestCorrectPid,
    bountyEvent,
    teams: teamResults
  };
  state.scoredCurrent = true;

  playSfx('fanfare');
  try { confetti({ particleCount: 75, spread: 85, origin: { y: 0.6 }, colors: ['#FF5E7E', '#38BDF8', '#B784FF', '#34D399', '#FBBF24'] }); } catch (e) {}
  saveState(true);
  renderSmart();
}
