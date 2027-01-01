// =========================================================================
// 06. TOPIC QUIZ ENGINE (20 Topics x 6Q, Skills/Missions, Legal Search Supporter, Spectator Betting)
// =========================================================================

function getCurrentTopicQuestion() {
  if ((isBoardDisplay || isStandalonePlayer) && state._remoteCurrentTopicQ) {
    return state._remoteCurrentTopicQ;
  }
  const qid = (state.topicQueue || [])[state.topicCursor || 0];
  return qid ? getTopicQuestionById(qid) : null;
}

function getQuestionsForTopic(topicId) {
  return (state.topicQuestions || []).filter(q => String(q.topicId) === String(topicId));
}

function selectTopicToPlay(topicId) {
  const qs = getQuestionsForTopic(topicId);
  if (!qs.length) { showToast('해당 주제에 등록된 문항이 없습니다.', 'error'); return; }
  const warm = qs.filter(q => q.tier === 'warm');
  const main = qs.filter(q => q.tier !== 'warm');
  let queue = [];
  if (state.topicCourse === 'half') {
    queue = [...warm.slice(0, 1), ...main.slice(0, 2)].map(q => q.id);
  } else {
    queue = [...warm.slice(0, 2), ...main.slice(0, 4)].map(q => q.id);
  }
  if (!queue.length) queue = qs.slice(0, 6).map(q => q.id);

  state.topicActiveId = topicId;
  state.topicQueue = queue;
  state.topicCursor = 0;
  state.topicPhase = 'setup';
  state.topicScored = false;
  state.topicLastSummary = null;
  state.topicSupporters = {};
  state.topicBets = {};

  // Pre-assign default representatives if team has members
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

function launchTopicQuestionAtCursor() {
  const q = getCurrentTopicQuestion();
  if (!q) { showToast('출제할 주제 문항이 없습니다.', 'error'); return; }

  state.topicRoundSeq = (state.topicRoundSeq || 1) + 1;
  state.topicPhase = 'question';
  state.topicHintOpened = false;
  state.topicEliminatedOpts = [];
  state.topicActiveDoubleTeams = [];
  state.topicActiveShieldTeams = [];
  state.topicSnipePairs = {};
  state.topicSkillProposals = {};
  state.topicSupporters = {};
  state.topicBets = {};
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

// Non-expert Participation ①: Legal Search Supporter sends optIdx + <=15-char signal to team rep ONLY!
function sendSupporterSignal(playerId, teamKey, optIdx, rawMsg) {
  const pl = getPlayerById(playerId);
  if (!pl || pl.team !== teamKey) return;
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

// Non-expert Participation ②: Spectator Prediction Betting (정배 'correct' vs 역배 'wrong' on OTHER team's rep)
function placeTopicBet(playerId, targetTeam, pick) {
  const pl = getPlayerById(playerId);
  if (!pl || !pl.team) return;
  if (pl.team === targetTeam) { showToast('우리 팀 대표에게는 베팅할 수 없어요! (다른 팀 대표 선택)', 'error'); return; }
  const payload = { playerId, name: pl.name, team: pl.team, targetTeam, pick, ts: Date.now() };
  if (isStandalonePlayer) {
    state.topicBets[playerId] = payload;
    sendPlayerAction('TOPIC_BET', payload);
    playSfx('vote');
    showToast(`🎰 ${state.teams[targetTeam].name} 대표 [${pick === 'correct' ? '정배·맞힌다' : '역배·틀린다'}] 예측 완료!`, 'success');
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

function revealTopicAnswerAndScore() {
  if (state.topicPhase !== 'question' && state.topicPhase !== 'selector_reveal') return;
  const q = getCurrentTopicQuestion();
  if (!q) return;

  state.topicOptionsOpened = true;
  state.topicPhase = 'answer_reveal';
  state.topicTimerEndsAt = null;
  if (state.topicScored) { saveState(true); renderSmart(); return; }

  const cfg = state.gameConfig;
  const basePts = q.tier === 'warm' ? (Number(cfg.scoring.topicWarmBase) || 100) : (Number(cfg.scoring.topicMainBase) || 180);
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
  ['A', 'B', 'C'].forEach(tk => {
    const e = state.topicEntries[tk];
    if (!e || e.role !== 'compete' || e.optIdx == null) return;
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
      rep.score = (rep.score || 0) + pts;
      rep.totalSubmissions = (rep.totalSubmissions || 0) + 1;
      if (isCorrect) rep.correctCount = (rep.correctCount || 0) + 1;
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

  // 3. Spectator Prediction Betting (Non-expert players betting on OTHER teams' reps!)
  const betHits = [];
  Object.entries(state.topicBets || {}).forEach(([pid, bet]) => {
    if (!bet || !bet.targetTeam || !teamRes[bet.team]) return;
    const tgtEntry = state.topicEntries[bet.targetTeam];
    if (!tgtEntry || tgtEntry.role !== 'compete' || tgtEntry.optIdx == null) return;
    const tgtCorrect = teamRes[bet.targetTeam].repCorrect;
    const won = (bet.pick === 'correct' && tgtCorrect) || (bet.pick === 'wrong' && !tgtCorrect);
    if (won) {
      const pts = bet.pick === 'wrong' ? betUpsetPts : betCorrectPts;
      teamRes[bet.team].betPts += pts;
      teamRes[bet.team].total += pts;
      const pl = getPlayerById(pid);
      if (pl) {
        pl.score = (pl.score || 0) + pts;
        playerChanges.push({ playerId: pid, delta: pts, wasCorrect: false });
      }
      betHits.push({ name: bet.name, team: bet.team, pick: bet.pick, targetTeam: bet.targetTeam, pts });
    }
  });
  ['A', 'B', 'C'].forEach(tk => {
    if (teamRes[tk].betPts > 0) teamRes[tk].notes.push(`🎰 예측토토 +${teamRes[tk].betPts}`);
  });

  const changes = [];
  ['A', 'B', 'C'].forEach(tk => {
    const before = state.teams[tk].score;
    state.teams[tk].score = Math.max(0, before + teamRes[tk].total);
    changes.push({ teamKey: tk, delta: state.teams[tk].score - before });
  });

  state.scoreHistory.push({
    ts: Date.now(), type: 'topic', qId: q.id, reason: `주제[${q.topic}] ${q.id} 채점`,
    changes, playerChanges
  });

  state.topicLastSummary = { qId: q.id, ansIdx: q.ansIdx, basePts, teams: teamRes, betHits };
  state.topicScored = true;

  playSfx('fanfare');
  try { confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } }); } catch (e) {}
  saveState(true);
  renderSmart();
}

function nextTopicQuestion() {
  if (state.topicCursor + 1 < state.topicQueue.length) {
    state.topicCursor++;
    state.topicPhase = 'setup';
    state.topicScored = false;
    state.topicLastSummary = null;
    playSfx('click');
  } else {
    if (state.topicActiveId != null && !state.topicCompletedIds.includes(String(state.topicActiveId))) {
      state.topicCompletedIds.push(String(state.topicActiveId));
    }
    state.topicPhase = 'summary';
    playSfx('fanfare');
  }
  saveState(true);
  renderSmart();
}
