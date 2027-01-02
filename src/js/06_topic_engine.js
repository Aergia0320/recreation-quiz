// =========================================================================
// 06. TOPIC QUIZ ENGINE (v27.5: 19 Topics x 8Q -> 4 Rounds of 2-Card Rep Vote,
//     Turn-Based Topic Pick, Cross-Team Prediction for All Non-Reps, Search Skill)
// =========================================================================

function getCurrentTopicQuestion() {
  if ((isBoardDisplay || isStandalonePlayer) && state._remoteCurrentTopicQ) {
    return state._remoteCurrentTopicQ;
  }
  const qid = state.topicCurrentQId || (state.topicQueue || [])[state.topicCursor || 0];
  return qid ? getTopicQuestionById(qid) : null;
}

function getQuestionsForTopic(topicId) {
  return (state.topicQuestions || []).filter(q => String(q.topicId) === String(topicId));
}

function getActiveQuestionsForTopic(topicId) {
  const rank = { '쉬움': 0, '보통': 1, '어려움': 2 };
  return getQuestionsForTopic(topicId)
    .filter(q => !q.disabled)
    .sort((a, b) => (rank[getTopicDiff(a)] ?? 1) - (rank[getTopicDiff(b)] ?? 1));
}

function getTopicVotePairObjs() {
  if ((isBoardDisplay || isStandalonePlayer) && Array.isArray(state._remoteTopicVotePairObjs)) {
    return state._remoteTopicVotePairObjs;
  }
  return (state.topicVotePair || []).map(id => {
    const q = getTopicQuestionById(id);
    if (!q) return null;
    return { id: q.id, sub: q.sub, diff: getTopicDiff(q), tier: q.tier, topic: q.topic, tags: (q.tags || []).slice(0, 5) };
  }).filter(Boolean);
}

// Sample a balanced 8-question session pool (2 쉬움 + 4 보통 + 2 어려움) from active topic bank
function buildBalancedTopicSessionPool(topicId) {
  const active = getActiveQuestionsForTopic(topicId);
  if (active.length <= 8) return active.map(q => q.id);

  const shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const byDiff = { '쉬움': [], '보통': [], '어려움': [] };
  active.forEach(q => {
    const d = getTopicDiff(q);
    (byDiff[d] || byDiff['보통']).push(q);
  });

  const picked = [];
  const used = new Set();
  const take = (list, count) => {
    for (const q of shuffle(list)) {
      if (picked.length >= 8 || count <= 0) break;
      if (!used.has(q.id)) {
        used.add(q.id);
        picked.push(q);
        count--;
      }
    }
  };
  take(byDiff['쉬움'], 2);
  take(byDiff['보통'], 4);
  take(byDiff['어려움'], 2);
  // Graceful fallback if custom topic has fewer questions in any tier
  if (picked.length < 8) {
    take(active, 8 - picked.length);
  }
  const rank = { '쉬움': 0, '보통': 1, '어려움': 2 };
  picked.sort((a, b) => (rank[getTopicDiff(a)] ?? 1) - (rank[getTopicDiff(b)] ?? 1));
  return picked.map(q => q.id);
}

function reshuffleTopicPool() {
  if (state.topicActiveId == null || state.topicPhase !== 'setup' || (state.topicPlayedCount || 0) > 0) return;
  state.topicPool = buildBalancedTopicSessionPool(state.topicActiveId);
  playSfx('click');
  showToast('🎲 세션 8문항 풀(쉬움2·보통4·어려움2)을 다시 뽑았습니다!', 'info');
  saveState(true);
  renderSmart();
}

// Host 1-click inline difficulty / active pool management
function setTopicQuestionDifficulty(qId, newDiff) {
  if (!['쉬움', '보통', '어려움'].includes(newDiff)) return;
  const q = getTopicQuestionById(qId);
  if (!q) return;
  q.diff = newDiff;
  q.tier = newDiff === '쉬움' ? 'warm' : 'main';
  state.topicOverrides[q.id] = Object.assign({}, state.topicOverrides[q.id] || {}, q);
  if (state.fbUrl && fbConnected) fbWriteGlobal(`topicOverrides/${q.id}`, state.topicOverrides[q.id]);
  // Refresh active topicPool ordering if currently in setup of this topic
  if (state.topicActiveId != null && String(q.topicId) === String(state.topicActiveId) && state.topicPhase === 'setup' && (state.topicPlayedCount || 0) === 0) {
    state.topicPool = buildBalancedTopicSessionPool(state.topicActiveId);
  }
  playSfx('click');
  saveState(true);
  renderSmart();
}

function toggleTopicQuestionDisabled(qId) {
  const q = getTopicQuestionById(qId);
  if (!q) return;
  q.disabled = !q.disabled;
  state.topicOverrides[q.id] = Object.assign({}, state.topicOverrides[q.id] || {}, q);
  if (state.fbUrl && fbConnected) fbWriteGlobal(`topicOverrides/${q.id}`, state.topicOverrides[q.id]);
  if (state.topicActiveId != null && String(q.topicId) === String(state.topicActiveId) && state.topicPhase === 'setup' && (state.topicPlayedCount || 0) === 0) {
    state.topicPool = buildBalancedTopicSessionPool(state.topicActiveId);
  }
  playSfx('click');
  saveState(true);
  renderSmart();
}

function setTopicPickTurn(teamKey) {
  if (!['A', 'B', 'C'].includes(teamKey)) return;
  state.topicPickTurnTeam = teamKey;
  playSfx('click');
  saveState(true);
  renderSmart();
}

function advanceTopicPickTurn() {
  const order = ['A', 'B', 'C'];
  const idx = order.indexOf(state.topicPickTurnTeam || 'A');
  state.topicPickTurnTeam = order[(idx + 1) % 3];
}

function selectTopicToPlay(topicId) {
  const qs = getActiveQuestionsForTopic(topicId);
  if (!qs.length) {
    const info = getTopicInfo(topicId);
    showToast(`"${info.name}" 주제에 활성화된 문항이 없습니다. 첫 문제를 추가해 주세요!`, 'info');
    if (typeof openEditModal === 'function') openEditModal('topic', null, info.name);
    return;
  }
  const pool = buildBalancedTopicSessionPool(topicId);
  const maxRounds = Math.min(4, Math.max(1, Math.floor(pool.length / 2) || pool.length));

  state.topicActiveId = topicId;
  state.topicPool = pool;
  state.topicUsedInSession = [];
  state.topicQueue = [];
  state.topicCursor = 0;
  state.topicPlayedCount = 0;
  state.topicMaxRounds = maxRounds;
  state.topicVotePair = [];
  state.topicRepVotes = {};
  state.topicCurrentQId = null;
  state.topicPhase = 'setup';
  state.topicScored = false;
  state.topicLastSummary = null;
  state.topicSupporters = {};
  state.topicBets = {};
  state.topicActiveSearchTeams = [];

  // Default 1 representative per team (no per-person appearance restriction!)
  ['A', 'B', 'C'].forEach(tk => {
    const members = getTeamMembers(tk);
    const curPid = state.topicEntries[tk] && state.topicEntries[tk].playerId;
    const valid = members.some(m => m.id === curPid);
    state.topicEntries[tk] = {
      role: members.length ? 'compete' : 'spectate',
      playerId: valid ? curPid : (members[0] ? members[0].id : null),
      optIdx: null, ts: null, graceUntil: 0, locked: false, beforeHint: true
    };
  });

  playSfx('reveal');
  saveState(true);
  renderSmart();
}

function backToTopicGrid() {
  state.topicPhase = 'grid';
  state.topicActiveId = null;
  state.topicTimerEndsAt = null;
  state.topicLastSummary = null;
  state.topicVotePair = [];
  state.topicRepVotes = {};
  state.topicCurrentQId = null;
  saveState(true);
  renderSmart();
}

function resetTopicCompleted(topicId = null) {
  if (topicId == null) state.topicCompletedIds = [];
  else state.topicCompletedIds = (state.topicCompletedIds || []).filter(id => String(id) !== String(topicId));
  playSfx('click');
  saveState(true);
  renderSmart();
}

function setTopicTeamRole(teamKey, role, playerId = null) {
  if (!state.topicEntries[teamKey]) return;
  state.topicEntries[teamKey].role = role; // 'compete' | 'spectate'
  if (playerId !== null) state.topicEntries[teamKey].playerId = playerId;
  else if (role === 'compete' && !state.topicEntries[teamKey].playerId) {
    const m = getTeamMembers(teamKey)[0];
    if (m) state.topicEntries[teamKey].playerId = m.id;
  }
  playSfx('click');
  saveState(true);
  renderSmart();
}

// Draw next 2 unplayed questions from topicPool for 3-rep 2-choice voting!
function startTopicVotePair() {
  const used = new Set(state.topicUsedInSession || []);
  const remaining = (state.topicPool || []).filter(id => !used.has(id) && getTopicQuestionById(id));
  if (!remaining.length) {
    showToast('남은 주제 문항이 없습니다.', 'error');
    return;
  }
  if (remaining.length === 1) {
    state.topicUsedInSession.push(remaining[0]);
    state.topicCurrentQId = remaining[0];
    launchTopicQuestionAtCursor();
    return;
  }
  const pair = remaining.slice(0, 2);
  state.topicRoundSeq = (state.topicRoundSeq || 1) + 1;
  state.topicVotePair = pair;
  state.topicRepVotes = {};
  state.topicCurrentQId = null;
  state.topicPhase = 'vote';
  state.topicScored = false;
  state.topicLastSummary = null;
  state.topicSupporters = {};
  state.topicBets = {};
  state.topicActiveSearchTeams = [];
  playSfx('reveal');
  saveState(true);
  renderSmart();
}

function castTopicRepVote(playerId, teamKey, qId) {
  if (state.topicPhase !== 'vote') return;
  if (!(state.topicVotePair || []).includes(qId)) return;
  const e = state.topicEntries[teamKey];
  if (!e || e.role !== 'compete' || e.playerId !== playerId) {
    showToast('출전 대표 3인만 문제 투표에 참여할 수 있습니다!', 'info');
    return;
  }
  if (isStandalonePlayer) {
    state.topicRepVotes[teamKey] = qId;
    sendPlayerAction('TOPIC_REP_VOTE', { teamKey, playerId, qId, ts: Date.now() });
    playSfx('vote');
    renderSmart();
  } else {
    state.topicRepVotes[teamKey] = qId;
    playSfx('vote');
    saveState(true);
    renderSmart();
  }
}

function finalizeTopicVote(forcedQId = null) {
  if (state.topicPhase !== 'vote') return;
  const pair = state.topicVotePair || [];
  if (!pair.length) return;

  let winnerId = forcedQId && pair.includes(forcedQId) ? forcedQId : null;
  if (!winnerId) {
    const c0 = ['A', 'B', 'C'].filter(tk => state.topicRepVotes[tk] === pair[0]).length;
    const c1 = ['A', 'B', 'C'].filter(tk => state.topicRepVotes[tk] === pair[1]).length;
    if (c0 > c1) winnerId = pair[0];
    else if (c1 > c0) winnerId = pair[1];
    else {
      // Tie-breaker: topic-picker team's rep vote wins if cast, else random 50/50
      const pickVote = state.topicRepVotes[state.topicPickTurnTeam];
      winnerId = (pickVote && pair.includes(pickVote)) ? pickVote : pair[Math.floor(Math.random() * pair.length)];
    }
  }

  pair.forEach(id => {
    if (!state.topicUsedInSession.includes(id)) state.topicUsedInSession.push(id);
  });
  state.topicCurrentQId = winnerId;
  if (!state.topicQueue.includes(winnerId)) state.topicQueue.push(winnerId);
  state.topicCursor = state.topicPlayedCount || 0;
  launchTopicQuestionAtCursor();
}

function launchTopicQuestionAtCursor() {
  const q = getCurrentTopicQuestion();
  if (!q) { showToast('출제할 주제 문항이 없습니다.', 'error'); return; }

  state.topicRoundSeq = (state.topicRoundSeq || 1) + 1;
  state.topicPhase = 'question';
  state.topicHintOpened = false;
  state.topicEliminatedOpts = [];
  state.topicActiveDoubleTeams = [];
  state.topicActiveShieldTeams = [];
  state.topicActiveSearchTeams = [];
  state.topicSnipePairs = {};
  state.topicSkillProposals = {};
  state.topicSupporters = {};
  state.topicBets = state.topicBets || {};
  state.topicLastSummary = null;
  state.topicScored = false;

  ['A', 'B', 'C'].forEach(tk => {
    const e = state.topicEntries[tk];
    if (e) {
      e.optIdx = null; e.ts = null; e.graceUntil = 0; e.locked = false; e.beforeHint = true;
    }
  });

  const readSec = computeReadingSeconds(q);
  const timerSec = state.timerDuration === 0 ? 0 : (state.timerDuration === 'auto' ? 60 : Number(state.timerDuration) || 60);
  state.topicReadingSecTotal = readSec;
  state.topicActiveTimerSec = timerSec;

  if (readSec > 0) {
    state.topicOptionsOpened = false;
    state.topicOptionsOpenAt = Date.now() + readSec * 1000;
    state.topicRoundStartedAt = null;
    state.topicTimerEndsAt = null;
  } else {
    state.topicOptionsOpened = true;
    state.topicOptionsOpenAt = null;
    state.topicRoundStartedAt = Date.now();
    state.topicTimerEndsAt = timerSec > 0 ? Date.now() + timerSec * 1000 : null;
  }

  playSfx('reveal');
  saveState(true);
  renderSmart();
}

function openTopicOptionsNow() {
  if (state.topicPhase !== 'question' || state.topicOptionsOpened) return;
  state.topicOptionsOpened = true;
  state.topicOptionsOpenAt = null;
  state.topicRoundStartedAt = Date.now();
  state.topicTimerEndsAt = state.topicActiveTimerSec > 0 ? Date.now() + state.topicActiveTimerSec * 1000 : null;
  playSfx('open');
  saveState(true);
  renderSmart();
}

function applyTopicRepAnswer(teamKey, playerId, optIdx, cancelled = false, ts = null, graceUntil = null) {
  const e = state.topicEntries[teamKey];
  if (!e || e.role !== 'compete') return false;
  if (e.optIdx != null && isSubmissionLocked(e, state.topicHintOpened)) return false;
  if (cancelled) {
    e.optIdx = null; e.ts = null; e.graceUntil = 0; e.locked = false;
    return true;
  }
  if (optIdx == null || state.topicEliminatedOpts.includes(optIdx)) return false;
  const now = ts || Date.now();
  const graceSec = Math.max(1, Math.min(3, Number(state.gameConfig.rules.undoGraceSec) || 3));
  e.optIdx = Number(optIdx);
  e.ts = now;
  e.graceUntil = graceUntil || (e.graceUntil > now ? e.graceUntil : now + graceSec * 1000);
  e.locked = false;
  e.beforeHint = e.ts ? (e.beforeHint !== false && !state.topicHintOpened) : !state.topicHintOpened;
  return true;
}

function playerClickTopicOption(playerId, teamKey, optIdx) {
  if (state.topicPhase !== 'question' || !state.topicOptionsOpened || state.topicScored) return;
  if (state.topicEliminatedOpts.includes(optIdx)) return;
  const e = state.topicEntries[teamKey];
  if (!e || e.role !== 'compete' || e.playerId !== playerId) return;
  if (e.optIdx != null && isSubmissionLocked(e, state.topicHintOpened)) {
    showToast('이미 확정 잠금된 답안입니다!', 'info');
    return;
  }
  const now = Date.now();
  const graceSec = Math.max(1, Math.min(3, Number(state.gameConfig.rules.undoGraceSec) || 3));
  const isCancel = e.optIdx === optIdx;
  const graceUntil = (e.graceUntil > now) ? e.graceUntil : (now + graceSec * 1000);

  if (isStandalonePlayer) {
    if (isCancel) { e.optIdx = null; e.graceUntil = 0; }
    else { e.optIdx = optIdx; e.ts = now; e.graceUntil = graceUntil; e.locked = false; e.beforeHint = !state.topicHintOpened; }
    sendPlayerAction('TOPIC_ANSWER', { teamKey, playerId, optIdx: isCancel ? null : optIdx, cancelled: isCancel, ts: now, graceUntil });
    playSfx(isCancel ? 'click' : 'vote');
    renderSmart();
  } else {
    applyTopicRepAnswer(teamKey, playerId, isCancel ? null : optIdx, isCancel, now, graceUntil);
    playSfx(isCancel ? 'click' : 'vote');
    saveState(true);
    renderSmart();
  }
}

// Search Supporter Signal — ONLY allowed when team has activated 🔍 합법 검색 찬스 skill!
function sendSupporterSignal(playerId, teamKey, optIdx, rawMsg) {
  const pl = getPlayerById(playerId);
  if (!pl || pl.team !== teamKey) return;
  if (!(state.topicActiveSearchTeams || []).includes(teamKey)) {
    showToast('🔍 합법 검색 찬스 스킬이 발동된 라운드에만 시그널을 보낼 수 있습니다!', 'error');
    return;
  }
  const msg = String(rawMsg || '').trim().slice(0, 15);
  if (optIdx == null && !msg) { showToast('추천 선지 또는 15자 메시지를 입력해 주세요.', 'error'); return; }
  const payload = { teamKey, playerId, name: pl.name, optIdx, msg, ts: Date.now() };
  if (isStandalonePlayer) {
    if (!state.topicSupporters[teamKey]) state.topicSupporters[teamKey] = {};
    state.topicSupporters[teamKey][playerId] = payload;
    sendPlayerAction('TOPIC_SUPPORTER', payload);
    playSfx('vote');
    showToast('📡 우리 팀 대표에게만 비밀 시그널을 전송했습니다!', 'success');
    renderSmart();
  } else {
    if (!state.topicSupporters[teamKey]) state.topicSupporters[teamKey] = {};
    state.topicSupporters[teamKey][playerId] = payload;
    playSfx('vote');
    saveState(true);
    renderSmart();
  }
}

// Cross-Team Prediction: ALL 9 non-reps can pick ANY competing rep ('A'|'B'|'C', own team allowed!) OR 'NONE' (전원 오답 역배)!
function placeTopicBet(playerId, targetTeam, pick = 'correct') {
  const pl = getPlayerById(playerId);
  if (!pl || !pl.team) return;
  // Representatives cannot bet on their own round
  const myEntry = state.topicEntries[pl.team];
  if (myEntry && myEntry.role === 'compete' && myEntry.playerId === pl.id) {
    showToast('출전 대표는 승부예측에 참여할 수 없습니다!', 'info');
    return;
  }
  const normalizedTarget = targetTeam === 'NONE' ? 'NONE' : targetTeam;
  const normalizedPick = normalizedTarget === 'NONE' ? 'none' : (pick || 'correct');
  const payload = { playerId, name: pl.name, team: pl.team, targetTeam: normalizedTarget, pick: normalizedPick, ts: Date.now() };
  const label = normalizedTarget === 'NONE'
    ? '💀 전원 오답 (역배)'
    : `${state.teams[normalizedTarget].name} 대표 정답 예측`;
  if (isStandalonePlayer) {
    state.topicBets[playerId] = payload;
    sendPlayerAction('TOPIC_BET', payload);
    playSfx('vote');
    showToast(`🎯 [${label}] 픽 완료!`, 'success');
    renderSmart();
  } else {
    state.topicBets[playerId] = payload;
    playSfx('vote');
    saveState(true);
    renderSmart();
  }
}

function openTopicHint() {
  if (state.topicPhase !== 'question' || state.topicHintOpened) return;
  state.topicHintOpened = true;
  ['A', 'B', 'C'].forEach(tk => {
    if (state.topicEntries[tk] && state.topicEntries[tk].optIdx != null) state.topicEntries[tk].locked = true;
  });
  playSfx('hint');
  saveState(true);
  renderSmart();
}

function revealTopicSelectors() {
  if (state.topicPhase !== 'question') return;
  ['A', 'B', 'C'].forEach(tk => {
    if (state.topicEntries[tk] && state.topicEntries[tk].optIdx != null) state.topicEntries[tk].locked = true;
  });
  state.topicOptionsOpened = true;
  state.topicPhase = 'selector_reveal';
  state.topicTimerEndsAt = null;
  playSfx('reveal');
  saveState(true);
  renderSmart();
}

function getTopicBasePoints(q, cfg) {
  const d = getTopicDiff(q);
  if (d === '쉬움') return Number(cfg.scoring.topicEasyBase ?? cfg.scoring.topicWarmBase) || 100;
  if (d === '어려움') return Number(cfg.scoring.topicHardBase) || 200;
  return Number(cfg.scoring.topicMidBase ?? cfg.scoring.topicMainBase) || 150;
}

function revealTopicAnswerAndScore() {
  if (state.topicPhase !== 'question' && state.topicPhase !== 'selector_reveal') return;
  const q = getCurrentTopicQuestion();
  if (!q) return;

  state.topicOptionsOpened = true;
  state.topicPhase = 'answer_reveal';
  state.topicTimerEndsAt = null;
  if (state.topicScored) { saveState(true); renderSmart(); return; }

  const cfg = state.gameConfig;
  const basePts = getTopicBasePoints(q, cfg);
  const roundMult = Number(cfg.rules.roundMultiplier) || 1;
  const dblMult = Number(cfg.skillParams.doubleMultiplier) || 2;
  const shieldPct = (Number(cfg.skillParams.shieldRefundPct) || 50) / 100;
  const snipeBonus = Number(cfg.skillParams.snipeBonusPts) || 60;
  const betCorrectPts = Number(cfg.scoring.betCorrectPts) || 25;
  const betUpsetPts = Number(cfg.scoring.betUpsetPts) || 40;

  const teamRes = {
    A: { repCorrect: false, repPts: 0, betPts: 0, bonusPts: 0, total: 0, notes: [] },
    B: { repCorrect: false, repPts: 0, betPts: 0, bonusPts: 0, total: 0, notes: [] },
    C: { repCorrect: false, repPts: 0, betPts: 0, bonusPts: 0, total: 0, notes: [] }
  };
  const playerChanges = [];

  // 1. Score competing representatives
  const competingTeams = [];
  ['A', 'B', 'C'].forEach(tk => {
    const e = state.topicEntries[tk];
    if (!e || e.role !== 'compete') return;
    competingTeams.push(tk);
    if (e.optIdx == null) return;
    e.locked = true;
    const isCorrect = e.optIdx === q.ansIdx;
    teamRes[tk].repCorrect = isCorrect;
    const hasDbl = state.topicActiveDoubleTeams.includes(tk);
    const hasShield = state.topicActiveShieldTeams.includes(tk);

    let pts = 0;
    if (isCorrect) {
      pts = basePts;
      if (hasDbl) { pts = Math.round(pts * dblMult); teamRes[tk].notes.push(`⚡더블×${dblMult}`); }
      if (roundMult > 1) { pts = Math.round(pts * roundMult); teamRes[tk].notes.push(`🔥×${roundMult}`); }
    } else if (hasShield) {
      pts = Math.round(basePts * shieldPct * roundMult);
      teamRes[tk].notes.push(`🛡️쉴드+${pts}`);
    }
    teamRes[tk].repPts = pts;
    teamRes[tk].total += pts;

    const rep = getPlayerById(e.playerId);
    if (rep) {
      ensurePlayerStatsFields(rep);
      const tName = q.topic || String(q.topicId || '주제');
      if (!rep.topicStats[tName]) rep.topicStats[tName] = { right: 0, total: 0 };
      rep.topicStats[tName].total++;
      const respMs = state.topicRoundStartedAt ? Math.max(300, Math.min(180000, (e.ts || Date.now()) - state.topicRoundStartedAt)) : null;
      if (respMs !== null) {
        rep.totalResponseMs = (rep.totalResponseMs || 0) + respMs;
        rep.timedSubmissions = (rep.timedSubmissions || 0) + 1;
        if (!rep.minResponseMs || respMs < rep.minResponseMs) rep.minResponseMs = respMs;
        if (!rep.maxResponseMs || respMs > rep.maxResponseMs) rep.maxResponseMs = respMs;
      }
      rep.score = (rep.score || 0) + pts;
      rep.topicScore = (rep.topicScore || 0) + pts;
      rep.totalSubmissions = (rep.totalSubmissions || 0) + 1;
      if (isCorrect) {
        rep.correctCount = (rep.correctCount || 0) + 1;
        rep.topicStats[tName].right++;
        rep.currentStreak = (rep.currentStreak || 0) + 1;
        if (rep.currentStreak > (rep.maxStreak || 0)) rep.maxStreak = rep.currentStreak;
        if (getTopicDiff(q) === '어려움') rep.hardCorrect = (rep.hardCorrect || 0) + 1;
      } else {
        rep.currentStreak = 0;
      }
      playerChanges.push({ playerId: rep.id, delta: pts, wasCorrect: isCorrect });
    }
  });

  // 2. Public Snipe in Topic Mode
  Object.entries(state.topicSnipePairs || {}).forEach(([atk, tgt]) => {
    if (teamRes[atk] && teamRes[tgt] && teamRes[atk].repCorrect && !teamRes[tgt].repCorrect) {
      const b = Math.round(snipeBonus * roundMult);
      teamRes[atk].bonusPts += b;
      teamRes[atk].total += b;
      teamRes[atk].notes.push(`🎯 ${state.teams[tgt].name} 저격 +${b}`);
    }
  });

  // 3. Cross-Team Prediction Betting (All non-reps picking ANY rep or 'NONE' 전원 오답!)
  const allRepsMissed = competingTeams.length > 0 && competingTeams.every(tk => !teamRes[tk].repCorrect);
  const betHits = [];
  Object.entries(state.topicBets || {}).forEach(([pid, bet]) => {
    if (!bet || !bet.targetTeam || !teamRes[bet.team]) return;
    const bettor = getPlayerById(pid);
    if (bettor) {
      ensurePlayerStatsFields(bettor);
      bettor.betAttempts = (bettor.betAttempts || 0) + 1;
    }
    let won = false;
    let pts = 0;
    const isUpset = (bet.targetTeam === 'NONE' || bet.pick === 'none');
    if (isUpset) {
      won = allRepsMissed;
      pts = betUpsetPts;
    } else {
      const tgtEntry = state.topicEntries[bet.targetTeam];
      if (!tgtEntry || tgtEntry.role !== 'compete') return;
      const tgtCorrect = teamRes[bet.targetTeam].repCorrect;
      won = bet.pick === 'wrong' ? !tgtCorrect : tgtCorrect;
      pts = bet.pick === 'wrong' ? betUpsetPts : betCorrectPts;
    }
    if (won) {
      teamRes[bet.team].betPts += pts;
      teamRes[bet.team].total += pts;
      if (bettor) {
        bettor.score = (bettor.score || 0) + pts;
        bettor.betScore = (bettor.betScore || 0) + pts;
        bettor.betHits = (bettor.betHits || 0) + 1;
        if (isUpset) bettor.upsetBetHits = (bettor.upsetBetHits || 0) + 1;
        playerChanges.push({ playerId: pid, delta: pts, wasCorrect: false });
      }
      betHits.push({ name: bet.name, team: bet.team, pick: bet.pick, targetTeam: bet.targetTeam, pts });
    }
  });
  ['A', 'B', 'C'].forEach(tk => {
    if (teamRes[tk].betPts > 0) teamRes[tk].notes.push(`🎯 정답예측 +${teamRes[tk].betPts}`);
  });

  const changes = [];
  ['A', 'B', 'C'].forEach(tk => {
    const before = state.teams[tk].score;
    state.teams[tk].score = Math.max(0, before + teamRes[tk].total);
    changes.push({ teamKey: tk, delta: state.teams[tk].score - before });
  });

  state.scoreHistory.push({
    ts: Date.now(), type: 'topic', qId: q.id, reason: `주제[${q.topic}] ${q.id}(${getTopicDiff(q)}) 채점`,
    changes, playerChanges
  });

  state.topicLastSummary = { qId: q.id, ansIdx: q.ansIdx, basePts, diff: getTopicDiff(q), teams: teamRes, betHits };
  state.topicScored = true;

  playSfx('fanfare');
  try { confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } }); } catch (e) {}
  saveState(true);
  renderSmart();
}

function nextTopicQuestion() {
  state.topicPlayedCount = (state.topicPlayedCount || 0) + 1;
  state.topicCursor = state.topicPlayedCount;
  const used = new Set(state.topicUsedInSession || []);
  const hasMorePool = (state.topicPool || []).some(id => !used.has(id));

  if (state.topicPlayedCount < (state.topicMaxRounds || 4) && hasMorePool) {
    state.topicPhase = 'setup';
    state.topicScored = false;
    state.topicLastSummary = null;
    state.topicVotePair = [];
    state.topicRepVotes = {};
    state.topicCurrentQId = null;
    state.topicActiveSearchTeams = [];
    playSfx('click');
  } else {
    if (state.topicActiveId != null && !state.topicCompletedIds.includes(String(state.topicActiveId))) {
      state.topicCompletedIds.push(String(state.topicActiveId));
    }
    advanceTopicPickTurn();
    state.topicPhase = 'summary';
    playSfx('fanfare');
  }
  saveState(true);
  renderSmart();
}
