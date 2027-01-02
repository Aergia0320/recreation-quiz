// =========================================================================
// 03. REALTIME SYNC ENGINE (Official Firebase JS SDK v11 onValue + Atomic Paths + BroadcastChannel)
// =========================================================================
const FB_SDK_VER = '11.6.1';
let fbSdkMod = null;      // { initializeApp, deleteApp, getDatabase, ref, onValue, set, update, remove, get }
let fbAppInstance = null;
let fbDb = null;
let fbUnsubs = [];
let fbConnected = false;
let fbConnecting = false;
let lastHostPushTimer = null;

// Local BroadcastChannel for zero-latency multi-tab / offline / QA sync
let syncChannel = null;
function initBroadcastChannel() {
  if (syncChannel) { try { syncChannel.close(); } catch (e) {} }
  try {
    syncChannel = new BroadcastChannel(`quiz_atelier_v27_${state.roomCode}`);
    syncChannel.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'REACTION') {
        if ((msg.ts || 0) >= lastSeenReactionId - 500) {
          spawnFloatingReaction(msg.emoji, msg.name);
        }
        return;
      }
      if (msg.type === 'STATE_SYNC' && (isBoardDisplay || isStandalonePlayer)) {
        applyRemoteMeta(msg.meta);
        return;
      }
      if (msg.type === 'PLAYER_ACTION' && isHostConsole) {
        handleIncomingPlayerAction(msg.action, msg.payload);
      }
    };
  } catch (e) { syncChannel = null; }
}

function broadcastLocal(msg) {
  if (!syncChannel) return;
  try { syncChannel.postMessage(msg); } catch (e) {}
}

// =========================================================================
// OFFICIAL FIREBASE JS SDK (Dynamic ESM Import — databaseURL only!)
// =========================================================================
async function loadFirebaseSdk() {
  if (fbSdkMod) return fbSdkMod;
  const [appMod, dbMod] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FB_SDK_VER}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_SDK_VER}/firebase-database.js`)
  ]);
  fbSdkMod = {
    initializeApp: appMod.initializeApp,
    deleteApp: appMod.deleteApp,
    getDatabase: dbMod.getDatabase,
    ref: dbMod.ref,
    onValue: dbMod.onValue,
    set: dbMod.set,
    update: dbMod.update,
    remove: dbMod.remove,
    get: dbMod.get
  };
  return fbSdkMod;
}

function disconnectFirebase() {
  fbUnsubs.forEach(u => { try { u(); } catch (e) {} });
  fbUnsubs = [];
  if (fbAppInstance && fbSdkMod) {
    try { fbSdkMod.deleteApp(fbAppInstance); } catch (e) {}
  }
  fbAppInstance = null;
  fbDb = null;
  fbConnected = false;
  updateSyncPill();
}

function roomRef(sub = '') {
  if (!fbDb || !fbSdkMod) return null;
  const p = sub ? `rooms/${state.roomCode}/${sub}` : `rooms/${state.roomCode}`;
  return fbSdkMod.ref(fbDb, p);
}

function globalRef(sub = '') {
  if (!fbDb || !fbSdkMod) return null;
  const p = sub ? `global/${sub}` : 'global';
  return fbSdkMod.ref(fbDb, p);
}

async function fbWritePath(sub, payload) {
  if (!fbDb || !fbSdkMod) return false;
  try {
    await fbSdkMod.set(roomRef(sub), payload);
    return true;
  } catch (e) {
    console.warn('fbWritePath err:', sub, e);
    return false;
  }
}

async function fbUpdatePath(sub, patchObj) {
  if (!fbDb || !fbSdkMod) return false;
  try {
    await fbSdkMod.update(roomRef(sub), patchObj);
    return true;
  } catch (e) {
    console.warn('fbUpdatePath err:', sub, e);
    return false;
  }
}

async function fbRemovePath(sub) {
  if (!fbDb || !fbSdkMod) return false;
  try {
    await fbSdkMod.remove(roomRef(sub));
    return true;
  } catch (e) {
    return false;
  }
}

async function fbWriteGlobal(sub, payload) {
  if (!fbDb || !fbSdkMod) return false;
  try {
    await fbSdkMod.set(globalRef(sub), payload);
    return true;
  } catch (e) {
    console.warn('fbWriteGlobal err:', sub, e);
    return false;
  }
}

async function testFirebaseUrl(rawUrl) {
  const clean = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean.startsWith('https://')) throw new Error('https:// 로 시작하는 Realtime Database URL을 입력해 주세요.');
  const sdk = await loadFirebaseSdk();
  const testApp = sdk.initializeApp({ databaseURL: clean }, `qa_test_${Date.now()}`);
  try {
    const db = sdk.getDatabase(testApp);
    const r = sdk.ref(db, 'global/ping');
    await sdk.set(r, { ok: true, ts: Date.now() });
    await sdk.get(r);
    return true;
  } finally {
    try { await sdk.deleteApp(testApp); } catch (e) {}
  }
}

// Build the sanitized public meta snapshot broadcast by Host
function buildPublicMeta() {
  const curQ = getQuestionById(state.currentQId);
  const revealedRandom = state.phase === 'answer_reveal';
  const curTopicQ = getCurrentTopicQuestion();
  const revealedTopic = state.topicPhase === 'answer_reveal';

  // Sanitize current random question (answer & exp only emitted on answer_reveal)
  const safeCurQ = curQ ? {
    id: curQ.id,
    num: curQ.num,
    q: curQ.q,
    opts: curQ.opts,
    diff: curQ.diff,
    lenCat: curQ.lenCat,
    qLen: curQ.qLen,
    domain: curQ.domain,
    qtype: curQ.qtype,
    tags: curQ.tags || [],
    teaser: curQ.teaser || '',
    hint: state.hintOpened ? curQ.hint : '',
    ansIdx: revealedRandom ? curQ.ansIdx : null,
    exp: revealedRandom ? curQ.exp : '',
    expImg: revealedRandom ? (curQ.expImg || '') : ''
  } : null;

  const safeTopicQ = curTopicQ ? {
    id: curTopicQ.id,
    topicId: curTopicQ.topicId,
    topic: curTopicQ.topic,
    tier: curTopicQ.tier,
    diff: getTopicDiff(curTopicQ),
    sub: curTopicQ.sub,
    tags: (curTopicQ.tags || []).slice(0, 5),
    q: curTopicQ.q,
    opts: curTopicQ.opts,
    hint: state.topicHintOpened ? curTopicQ.hint : '',
    ansIdx: revealedTopic ? curTopicQ.ansIdx : null,
    exp: revealedTopic ? curTopicQ.exp : '',
    expImg: revealedTopic ? (curTopicQ.expImg || '') : ''
  } : null;

  // Draft candidate cards (teaser/domain/diff/tags only — never leak full question or answer)
  const safeCandidates = (state.draftCandidates || []).map(id => {
    const q = getQuestionById(id);
    if (!q) return null;
    return {
      id: q.id,
      teaser: q.teaser || q.domain,
      domain: q.domain,
      diff: q.diff,
      lenCat: q.lenCat || calcLenCat(q.q),
      qtype: q.qtype,
      tags: (q.tags || []).slice(0, 5)
    };
  }).filter(Boolean);

  return {
    updatedAt: Date.now(),
    roomCode: state.roomCode,
    activeTab: state.activeTab,
    tvAwardsActive: !!state.tvAwardsActive,
    tvAwardsPage: state.tvAwardsPage || 1,
    lobbyStage: state.lobbyStage,
    draftOrder: state.draftOrder,
    draftPickIdx: state.draftPickIdx,
    teamNameConfirmed: state.teamNameConfirmed,
    teams: state.teams,
    players: state.players,
    gameConfig: state.gameConfig,
    usedCount: (state.usedIds || []).length,
    roundStats: state.roundStats || [],

    // Overlays
    tieBreak: state.tieBreak,
    skillBanner: state.skillBanner,
    activeMission: state.activeMission,
    activeRoulette: state.activeRoulette,
    activeMissionRoulette: state.activeMissionRoulette || null,
    stopwatch: state.stopwatch,

    // Random Quiz state
    roundSeq: state.roundSeq,
    phase: state.phase,
    draftCandidates: state.draftCandidates,
    safeCandidates,
    draftVotes: state.draftVotes,
    pendingQId: state.pendingQId,
    pendingCandidate: state.pendingQId ? safeCandidates.find(c => c.id === state.pendingQId) || null : null,
    currentQId: state.currentQId,
    currentQObj: safeCurQ,
    acePicks: state.acePicks,
    bountyTargetTeam: state.bountyTargetTeam,
    roundStartedAt: state.roundStartedAt,
    optionsOpened: state.optionsOpened,
    optionsOpenAt: state.optionsOpenAt,
    readingSecTotal: state.readingSecTotal,
    hintOpened: state.hintOpened,
    eliminatedOpts: state.eliminatedOpts,
    activeDoubleTeams: state.activeDoubleTeams,
    activeShieldTeams: state.activeShieldTeams,
    snipePairs: state.snipePairs,
    skillProposals: state.skillProposals,
    activeTimerSec: state.activeTimerSec,
    timerEndsAt: state.timerEndsAt,
    // Only expose per-player choice indices AFTER selector_reveal / answer_reveal (or to themselves on phone)
    playerSubmissionsPublic: buildPublicSubmissions(state.playerSubmissions, state.phase === 'selector_reveal' || state.phase === 'answer_reveal'),
    lastRoundSummary: state.lastRoundSummary,
    scoredCurrent: state.scoredCurrent,

    // Topic Quiz state (Full 3-screen sync!)
    topicCompletedIds: state.topicCompletedIds,
    topicPickTurnTeam: state.topicPickTurnTeam || 'A',
    topicCourse: state.topicCourse,
    topicActiveId: state.topicActiveId,
    topicQueue: state.topicQueue,
    topicCursor: state.topicCursor,
    topicPlayedCount: state.topicPlayedCount || 0,
    topicMaxRounds: state.topicMaxRounds || 4,
    topicCurrentQId: state.topicCurrentQId || null,
    topicVotePair: state.topicVotePair || [],
    topicVotePairObjs: getTopicVotePairObjs(),
    topicRepVotes: state.topicRepVotes || {},
    topicRoundSeq: state.topicRoundSeq,
    topicPhase: state.topicPhase,
    currentTopicQObj: safeTopicQ,
    topicOptionsOpened: state.topicOptionsOpened,
    topicOptionsOpenAt: state.topicOptionsOpenAt,
    topicReadingSecTotal: state.topicReadingSecTotal,
    topicHintOpened: state.topicHintOpened,
    topicEliminatedOpts: state.topicEliminatedOpts,
    topicActiveDoubleTeams: state.topicActiveDoubleTeams,
    topicActiveShieldTeams: state.topicActiveShieldTeams,
    topicActiveSearchTeams: state.topicActiveSearchTeams || [],
    topicSnipePairs: state.topicSnipePairs,
    topicSkillProposals: state.topicSkillProposals,
    topicActiveTimerSec: state.topicActiveTimerSec,
    topicTimerEndsAt: state.topicTimerEndsAt,
    topicRoundStartedAt: state.topicRoundStartedAt,
    topicEntries: sanitizeTopicEntries(state.topicEntries, state.topicPhase === 'selector_reveal' || state.topicPhase === 'answer_reveal'),
    topicSupporters: state.topicSupporters,
    topicBets: state.topicBets,
    topicLastSummary: state.topicLastSummary,
    topicScored: state.topicScored,
    topicCatalogAll: getAllTopicsList()
  };
}

function buildPublicSubmissions(subs, exposeChoice) {
  const out = {};
  Object.entries(subs || {}).forEach(([pid, s]) => {
    if (!s || s.optIdx == null) return;
    out[pid] = {
      team: s.team,
      ts: s.ts,
      graceUntil: s.graceUntil,
      locked: !!s.locked,
      beforeHint: !!s.beforeHint,
      optIdx: exposeChoice ? s.optIdx : null
    };
  });
  return out;
}

function sanitizeTopicEntries(entries, exposeChoice) {
  const out = {};
  ['A', 'B', 'C'].forEach(tk => {
    const e = (entries && entries[tk]) || {};
    out[tk] = {
      role: e.role || 'compete',
      playerId: e.playerId || null,
      submitted: e.optIdx != null,
      ts: e.ts || null,
      graceUntil: e.graceUntil || 0,
      locked: !!e.locked,
      beforeHint: !!e.beforeHint,
      optIdx: exposeChoice ? e.optIdx : null
    };
  });
  return out;
}

function pushHostState(immediate = false) {
  if (!isHostConsole) return;
  const doPush = () => {
    lastHostPushTimer = null;
    const meta = buildPublicMeta();
    broadcastLocal({ type: 'STATE_SYNC', meta });
    if (state.fbUrl && fbConnected) {
      fbWritePath('meta', meta);
    }
  };
  if (immediate) {
    if (lastHostPushTimer) clearTimeout(lastHostPushTimer);
    doPush();
  } else {
    if (lastHostPushTimer) clearTimeout(lastHostPushTimer);
    lastHostPushTimer = setTimeout(doPush, 45);
  }
}

// Apply incoming public meta on Board & Player devices
function applyRemoteMeta(meta) {
  if (!meta) return;
  const prevPhase = state.phase;
  const prevRound = state.roundSeq;
  const prevTopicPhase = state.topicPhase;
  const prevTopicRound = state.topicRoundSeq;
  const prevBannerId = state.skillBanner ? state.skillBanner.id : null;
  const prevTbTs = state.tieBreak ? state.tieBreak.startedAt : null;

  state.activeTab = meta.activeTab || 'lobby';
  state.tvAwardsActive = !!meta.tvAwardsActive;
  state.tvAwardsPage = meta.tvAwardsPage || 1;
  state.lobbyStage = meta.lobbyStage || 'checkin';
  state.draftOrder = meta.draftOrder || ['A', 'B', 'C'];
  state.draftPickIdx = meta.draftPickIdx || 0;
  state.teamNameConfirmed = meta.teamNameConfirmed || { A: false, B: false, C: false };
  if (meta.teams) state.teams = meta.teams;
  if (Array.isArray(meta.players)) state.players = meta.players;
  if (meta.gameConfig) state.gameConfig = Object.assign(createDefaultGameConfig(), meta.gameConfig);
  state.roundStats = meta.roundStats || [];
  state._remoteUsedCount = meta.usedCount || 0;
  state._remoteTopicCatalog = meta.topicCatalogAll || null;

  state.tieBreak = meta.tieBreak || null;
  state.skillBanner = meta.skillBanner || null;
  state.activeMission = meta.activeMission || null;
  state.activeRoulette = meta.activeRoulette || null;
  state.activeMissionRoulette = meta.activeMissionRoulette || null;
  state.stopwatch = meta.stopwatch || { running: false, startedAt: 0, elapsedMs: 0, laps: [] };

  // Random Quiz fields
  state.roundSeq = meta.roundSeq || 1;
  state.phase = meta.phase || 'draft';
  state.draftCandidates = meta.draftCandidates || [];
  state._remoteSafeCandidates = meta.safeCandidates || [];
  state.draftVotes = meta.draftVotes || {};
  state.pendingQId = meta.pendingQId || null;
  state._remotePendingCandidate = meta.pendingCandidate || null;
  state.currentQId = meta.currentQId || null;
  state._remoteCurrentQ = meta.currentQObj || null;
  state.acePicks = meta.acePicks || { A: null, B: null, C: null };
  state.bountyTargetTeam = meta.bountyTargetTeam || null;
  state.roundStartedAt = meta.roundStartedAt || null;
  state.optionsOpened = !!meta.optionsOpened;
  state.optionsOpenAt = meta.optionsOpenAt || null;
  state.readingSecTotal = meta.readingSecTotal || 0;
  state.hintOpened = !!meta.hintOpened;
  state.eliminatedOpts = meta.eliminatedOpts || [];
  state.activeDoubleTeams = meta.activeDoubleTeams || [];
  state.activeShieldTeams = meta.activeShieldTeams || [];
  state.snipePairs = meta.snipePairs || {};
  state.skillProposals = meta.skillProposals || {};
  state.activeTimerSec = meta.activeTimerSec || 60;
  state.timerEndsAt = meta.timerEndsAt || null;
  // Preserve local player's own optIdx while question is live
  const myLocalSub = (isStandalonePlayer && state.localPlayerId && state.roundSeq === prevRound)
    ? state.playerSubmissions[state.localPlayerId]
    : null;
  state.playerSubmissions = meta.playerSubmissionsPublic || {};
  if (myLocalSub && state.phase === 'question' && state.playerSubmissions[state.localPlayerId]) {
    if (state.playerSubmissions[state.localPlayerId].optIdx == null) {
      state.playerSubmissions[state.localPlayerId].optIdx = myLocalSub.optIdx;
    }
  } else if (myLocalSub && state.phase === 'question' && !state.playerSubmissions[state.localPlayerId] && myLocalSub.optIdx != null && Date.now() - myLocalSub.ts < 3000) {
    state.playerSubmissions[state.localPlayerId] = myLocalSub;
  }
  state.lastRoundSummary = meta.lastRoundSummary || null;
  state.scoredCurrent = !!meta.scoredCurrent;

  // Topic Quiz fields
  state.topicCompletedIds = meta.topicCompletedIds || [];
  state.topicPickTurnTeam = meta.topicPickTurnTeam || 'A';
  state.topicCourse = meta.topicCourse || 'full';
  state.topicActiveId = meta.topicActiveId || null;
  state.topicQueue = meta.topicQueue || [];
  state.topicCursor = meta.topicCursor || 0;
  state.topicPlayedCount = meta.topicPlayedCount || 0;
  state.topicMaxRounds = meta.topicMaxRounds || 4;
  state.topicCurrentQId = meta.topicCurrentQId || null;
  state.topicVotePair = meta.topicVotePair || [];
  state._remoteTopicVotePairObjs = meta.topicVotePairObjs || [];
  state.topicRepVotes = meta.topicRepVotes || {};
  state.topicRoundSeq = meta.topicRoundSeq || 1;
  state.topicPhase = meta.topicPhase || 'grid';
  state._remoteCurrentTopicQ = meta.currentTopicQObj || null;
  state.topicOptionsOpened = !!meta.topicOptionsOpened;
  state.topicOptionsOpenAt = meta.topicOptionsOpenAt || null;
  state.topicReadingSecTotal = meta.topicReadingSecTotal || 0;
  state.topicHintOpened = !!meta.topicHintOpened;
  state.topicEliminatedOpts = meta.topicEliminatedOpts || [];
  state.topicActiveDoubleTeams = meta.topicActiveDoubleTeams || [];
  state.topicActiveShieldTeams = meta.topicActiveShieldTeams || [];
  state.topicActiveSearchTeams = meta.topicActiveSearchTeams || [];
  state.topicSnipePairs = meta.topicSnipePairs || {};
  state.topicSkillProposals = meta.topicSkillProposals || {};
  state.topicActiveTimerSec = meta.topicActiveTimerSec || 60;
  state.topicTimerEndsAt = meta.topicTimerEndsAt || null;
  state.topicRoundStartedAt = meta.topicRoundStartedAt || null;
  const myMe = state.localPlayerId ? getPlayerById(state.localPlayerId) : null;
  const prevMyTopicOpt = (myMe && myMe.team && state.topicRoundSeq === prevTopicRound && state.topicEntries[myMe.team])
    ? state.topicEntries[myMe.team].optIdx : null;
  state.topicEntries = meta.topicEntries || state.topicEntries;
  if (myMe && myMe.team && state.topicPhase === 'question' && state.topicEntries[myMe.team] && state.topicEntries[myMe.team].optIdx == null && prevMyTopicOpt != null && state.topicEntries[myMe.team].playerId === myMe.id) {
    state.topicEntries[myMe.team].optIdx = prevMyTopicOpt;
  }
  state.topicSupporters = meta.topicSupporters || {};
  state.topicBets = meta.topicBets || {};
  state.topicLastSummary = meta.topicLastSummary || null;
  state.topicScored = !!meta.topicScored;

  // Trigger synchronized effects on Board/Player
  if (state.tieBreak && state.tieBreak.active && state.tieBreak.startedAt !== prevTbTs) {
    setTimeout(() => runTieBreakAnimation(state.tieBreak, false), 50);
  }
  if (state.skillBanner && state.skillBanner.id !== prevBannerId && Date.now() - state.skillBanner.createdAt < 6000) {
    showSkillBanner(state.skillBanner);
  }
  if (isBoardDisplay) {
    if (prevPhase !== 'answer_reveal' && state.phase === 'answer_reveal') {
      playSfx('fanfare');
      try { confetti({ particleCount: 70, spread: 85, origin: { y: 0.6 }, colors: ['#FF5E7E', '#38BDF8', '#B784FF', '#34D399', '#FBBF24'] }); } catch (e) {}
    }
    if (prevTopicPhase !== 'answer_reveal' && state.topicPhase === 'answer_reveal') {
      playSfx('fanfare');
      try { confetti({ particleCount: 65, spread: 80, origin: { y: 0.6 } }); } catch (e) {}
    }
  }

  renderSmart();
}

// =========================================================================
// PLAYER -> HOST ATOMIC ACTION DISPATCHER (Works via Firebase SDK OR BroadcastChannel!)
// =========================================================================
function sendPlayerAction(action, payload) {
  if (isHostConsole) {
    handleIncomingPlayerAction(action, payload);
    return;
  }
  broadcastLocal({ type: 'PLAYER_ACTION', action, payload });
  if (!state.fbUrl || !fbConnected) return;

  // Atomic per-leaf Firebase paths (NEVER overwrite siblings!)
  if (action === 'JOIN_PLAYER') {
    fbWritePath(`players/${payload.id}`, payload);
  } else if (action === 'DRAFT_VOTE') {
    fbWritePath(`votes/r${state.roundSeq}/${payload.playerId}`, payload);
  } else if (action === 'RANDOM_ANSWER') {
    fbWritePath(`answers/r${state.roundSeq}/${payload.playerId}`, payload);
  } else if (action === 'ACE_PICK') {
    fbWritePath(`acePicks/r${state.roundSeq}/${payload.teamKey}`, payload);
  } else if (action === 'SKILL_PROPOSE') {
    const mode = payload.modeKey || 'random';
    const seq = mode === 'topic' ? `t${state.topicRoundSeq}` : `r${state.roundSeq}`;
    fbWritePath(`skillVotes/${seq}/${payload.teamKey}/${payload.proposalId}/meta`, payload);
    fbWritePath(`skillVotes/${seq}/${payload.teamKey}/${payload.proposalId}/votes/${payload.proposerId}`, 'yes');
  } else if (action === 'SKILL_VOTE') {
    const mode = payload.modeKey || 'random';
    const seq = mode === 'topic' ? `t${state.topicRoundSeq}` : `r${state.roundSeq}`;
    fbWritePath(`skillVotes/${seq}/${payload.teamKey}/${payload.proposalId}/votes/${payload.playerId}`, payload.vote);
  } else if (action === 'DRAFT_PICK') {
    fbWritePath(`draftPicks/${payload.pickIdx}`, payload);
  } else if (action === 'TEAM_NAME') {
    fbWritePath(`teamNames/${payload.teamKey}`, payload);
  } else if (action === 'MISSION_INPUT') {
    fbWritePath(`missionInputs/${payload.missionId}/${payload.entryKey}`, payload);
  } else if (action === 'TOPIC_REP_VOTE') {
    fbWritePath(`topicRepVotes/t${state.topicRoundSeq}/${payload.teamKey}`, payload);
  } else if (action === 'TOPIC_ANSWER') {
    fbWritePath(`topicAnswers/t${state.topicRoundSeq}/${payload.teamKey}`, payload);
  } else if (action === 'TOPIC_SUPPORTER') {
    fbWritePath(`topicSupporters/t${state.topicRoundSeq}/${payload.teamKey}/${payload.playerId}`, payload);
  } else if (action === 'TOPIC_BET') {
    fbWritePath(`topicBets/t${state.topicRoundSeq}/${payload.playerId}`, payload);
  }
}

// Host processes incoming player actions (called by Firebase onValue OR BroadcastChannel)
function handleIncomingPlayerAction(action, p) {
  if (!isHostConsole || !p) return;
  let dirty = false;

  if (action === 'JOIN_PLAYER') {
    if (!p.id || !p.name) return;
    if (!state.players.some(x => x.id === p.id)) {
      state.players.push({
        id: p.id,
        name: String(p.name).slice(0, 12),
        emoji: p.emoji || '🙂',
        team: p.team || null,
        score: 0,
        correctCount: 0,
        totalSubmissions: 0,
        totalResponseMs: 0,
        firstSubmitCount: 0,
        joinedAt: p.joinedAt || Date.now()
      });
      showToast(`👋 ${p.emoji || ''} ${p.name} 님이 입장했습니다!`, 'success');
      playSfx('vote');
      dirty = true;
    }
  } else if (action === 'DRAFT_VOTE') {
    if (state.phase === 'draft' && state.draftCandidates.includes(p.qId)) {
      if (state.draftVotes[p.playerId] !== p.qId) {
        state.draftVotes[p.playerId] = p.qId;
        dirty = true;
      }
    }
  } else if (action === 'RANDOM_ANSWER') {
    if (state.phase === 'question' && state.optionsOpened && !state.scoredCurrent) {
      applyPlayerRandomAnswer(p.playerId, p.optIdx, p.cancelled, p.ts, p.graceUntil);
      dirty = true;
    }
  } else if (action === 'ACE_PICK') {
    if ((state.phase === 'ace_prep' || state.phase === 'draft') && ['A', 'B', 'C'].includes(p.teamKey)) {
      if (state.acePicks[p.teamKey] !== p.playerId) {
        state.acePicks[p.teamKey] = p.playerId;
        const pl = getPlayerById(p.playerId);
        if (pl) showToast(`🌟 ${state.teams[p.teamKey].name} 에이스 선언: ${pl.name}!`, 'info');
        playSfx('vote');
        dirty = true;
      }
    }
  } else if (action === 'SKILL_PROPOSE') {
    handleHostSkillPropose(p);
    dirty = true;
  } else if (action === 'SKILL_VOTE') {
    handleHostSkillVote(p);
    dirty = true;
  } else if (action === 'DRAFT_PICK') {
    if (state.lobbyStage === 'draft' && p.teamKey === getCurrentDraftTeam()) {
      pickDraftMember(p.teamKey, p.targetPlayerId);
      return;
    }
  } else if (action === 'TEAM_NAME') {
    if (['A', 'B', 'C'].includes(p.teamKey) && p.name) {
      submitCaptainTeamName(p.teamKey, p.name);
      return;
    }
  } else if (action === 'MISSION_INPUT') {
    if (state.activeMission && state.activeMission.active && state.activeMission.id === p.missionId && !state.activeMission.revealed) {
      if (!state.activeMission.inputs) state.activeMission.inputs = {};
      state.activeMission.inputs[p.entryKey] = p;
      dirty = true;
    }
  } else if (action === 'TOPIC_REP_VOTE') {
    if (state.topicPhase === 'vote' && ['A', 'B', 'C'].includes(p.teamKey) && (state.topicVotePair || []).includes(p.qId)) {
      const e = state.topicEntries[p.teamKey];
      if (e && e.role === 'compete' && e.playerId === p.playerId) {
        state.topicRepVotes[p.teamKey] = p.qId;
        playSfx('vote');
        dirty = true;
      }
    }
  } else if (action === 'TOPIC_ANSWER') {
    if (state.topicPhase === 'question' && state.topicOptionsOpened && !state.topicScored) {
      applyTopicRepAnswer(p.teamKey, p.playerId, p.optIdx, p.cancelled, p.ts, p.graceUntil);
      dirty = true;
    }
  } else if (action === 'TOPIC_SUPPORTER') {
    if (state.topicPhase === 'question' && ['A', 'B', 'C'].includes(p.teamKey) && (state.topicActiveSearchTeams || []).includes(p.teamKey)) {
      if (!state.topicSupporters[p.teamKey]) state.topicSupporters[p.teamKey] = {};
      state.topicSupporters[p.teamKey][p.playerId] = {
        name: p.name,
        optIdx: p.optIdx,
        msg: String(p.msg || '').slice(0, 15),
        ts: p.ts || Date.now()
      };
      dirty = true;
    }
  } else if (action === 'TOPIC_BET') {
    if ((state.topicPhase === 'setup' || state.topicPhase === 'vote' || state.topicPhase === 'question') && !state.topicScored) {
      state.topicBets[p.playerId] = {
        name: p.name,
        team: p.team,
        targetTeam: p.targetTeam,
        pick: p.pick, // 'correct' | 'none'
        ts: p.ts || Date.now()
      };
      dirty = true;
    }
  }

  if (dirty) {
    saveState(true);
    renderSmart();
  }
}

// =========================================================================
// START FIREBASE REALTIME SUBSCRIPTIONS (onValue)
// =========================================================================
async function connectFirebaseRealtime() {
  disconnectFirebase();
  initBroadcastChannel();

  if (!state.fbUrl) {
    updateSyncPill();
    return;
  }
  if (fbConnecting) return;
  fbConnecting = true;
  updateSyncPill('connecting');

  try {
    const sdk = await loadFirebaseSdk();
    fbAppInstance = sdk.initializeApp({ databaseURL: state.fbUrl }, `qa_${state.roomCode}_${Date.now()}`);
    fbDb = sdk.getDatabase(fbAppInstance);
    fbConnected = true;
    fbConnecting = false;
    updateSyncPill();

    // 1. Global overrides & gameConfig sync
    fbUnsubs.push(sdk.onValue(globalRef('questionOverrides'), (snap) => {
      const ov = snap.val();
      if (ov && typeof ov === 'object') {
        applyQuestionOverridesLocal(ov);
        renderSmart();
      }
    }));
    fbUnsubs.push(sdk.onValue(globalRef('topicOverrides'), (snap) => {
      const ov = snap.val();
      if (ov && typeof ov === 'object') {
        applyTopicOverridesLocal(ov);
        renderSmart();
      }
    }));
    fbUnsubs.push(sdk.onValue(globalRef('gameConfig'), (snap) => {
      const cfg = snap.val();
      if (cfg && (cfg.updatedAt || 0) > (state.gameConfig.updatedAt || 0)) {
        state.gameConfig = Object.assign(createDefaultGameConfig(), cfg);
        renderSmart();
      }
    }));

    // 2. Reactions listener (ignore older than session start!)
    fbUnsubs.push(sdk.onValue(roomRef('reactions'), (snap) => {
      const rx = snap.val() || {};
      const keys = Object.keys(rx).sort();
      keys.forEach(k => {
        const item = rx[k];
        if (item && (item.ts || 0) > lastSeenReactionId) {
          lastSeenReactionId = item.ts;
          spawnFloatingReaction(item.emoji, item.name);
        }
      });
    }));

    if (isBoardDisplay || isStandalonePlayer) {
      // Board & Player subscribe directly to host-published /meta
      fbUnsubs.push(sdk.onValue(roomRef('meta'), (snap) => {
        const meta = snap.val();
        if (meta) applyRemoteMeta(meta);
      }));
    } else {
      // HOST subscribes to atomic player leaves and merges cleanly without overwriting!
      pushHostState(true);

      fbUnsubs.push(sdk.onValue(roomRef('players'), (snap) => {
        const map = snap.val() || {};
        let changed = false;
        Object.values(map).forEach(rp => {
          if (rp && rp.id && !state.players.some(lp => lp.id === rp.id)) {
            state.players.push({
              id: rp.id,
              name: String(rp.name || '참가자').slice(0, 12),
              emoji: rp.emoji || '🙂',
              team: rp.team || null,
              score: 0,
              correctCount: 0,
              totalSubmissions: 0,
              totalResponseMs: 0,
              firstSubmitCount: 0,
              joinedAt: rp.joinedAt || Date.now()
            });
            showToast(`👋 ${rp.emoji || ''} ${rp.name} 님 입장!`, 'success');
            playSfx('vote');
            changed = true;
          }
        });
        if (changed) { saveState(true); renderSmart(); }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('votes'), (snap) => {
        const all = snap.val() || {};
        const roundVotes = all[`r${state.roundSeq}`] || {};
        if (state.phase !== 'draft') return;
        let changed = false;
        Object.entries(roundVotes).forEach(([pid, v]) => {
          const qId = typeof v === 'object' ? v.qId : v;
          if (state.draftCandidates.includes(qId) && state.draftVotes[pid] !== qId) {
            state.draftVotes[pid] = qId;
            changed = true;
          }
        });
        if (changed) { saveState(true); renderSmart(); }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('answers'), (snap) => {
        const all = snap.val() || {};
        const roundAns = all[`r${state.roundSeq}`] || {};
        if (state.phase !== 'question' || !state.optionsOpened || state.scoredCurrent) return;
        let changed = false;
        Object.entries(roundAns).forEach(([pid, a]) => {
          if (a && applyPlayerRandomAnswer(pid, a.optIdx, a.cancelled, a.ts, a.graceUntil)) {
            changed = true;
          }
        });
        if (changed) { saveState(true); renderSmart(); }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('acePicks'), (snap) => {
        const all = snap.val() || {};
        const rPicks = all[`r${state.roundSeq}`] || {};
        if (state.phase !== 'ace_prep' && state.phase !== 'draft') return;
        let changed = false;
        ['A', 'B', 'C'].forEach(tk => {
          const entry = rPicks[tk];
          const pid = entry && (entry.playerId || entry);
          if (pid && state.acePicks[tk] !== pid) {
            state.acePicks[tk] = pid;
            changed = true;
          }
        });
        if (changed) { saveState(true); renderSmart(); }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('skillVotes'), (snap) => {
        const all = snap.val() || {};
        const rKey = `r${state.roundSeq}`;
        const tKey = `t${state.topicRoundSeq}`;
        let changed = false;
        if (all[rKey]) changed = mergeRemoteSkillVotes(all[rKey], 'random') || changed;
        if (all[tKey]) changed = mergeRemoteSkillVotes(all[tKey], 'topic') || changed;
        if (changed) { saveState(true); renderSmart(); }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('draftPicks'), (snap) => {
        const picks = snap.val() || {};
        if (state.lobbyStage !== 'draft') return;
        const curPick = picks[String(state.draftPickIdx)];
        if (curPick && curPick.teamKey === getCurrentDraftTeam() && curPick.targetPlayerId) {
          pickDraftMember(curPick.teamKey, curPick.targetPlayerId);
        }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('teamNames'), (snap) => {
        const map = snap.val() || {};
        let changed = false;
        ['A', 'B', 'C'].forEach(tk => {
          if (map[tk] && map[tk].name && state.teams[tk].name !== map[tk].name) {
            state.teams[tk].name = String(map[tk].name).slice(0, 16);
            state.teamNameConfirmed[tk] = true;
            changed = true;
          }
        });
        if (changed) { saveState(true); renderSmart(); }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('missionInputs'), (snap) => {
        const all = snap.val() || {};
        if (!state.activeMission || !state.activeMission.active || state.activeMission.revealed) return;
        const curInputs = all[state.activeMission.id];
        if (curInputs) {
          state.activeMission.inputs = curInputs;
          saveState(true);
          renderSmart();
        }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('topicAnswers'), (snap) => {
        const all = snap.val() || {};
        const rAns = all[`t${state.topicRoundSeq}`] || {};
        if (state.topicPhase !== 'question' || !state.topicOptionsOpened || state.topicScored) return;
        let changed = false;
        ['A', 'B', 'C'].forEach(tk => {
          const a = rAns[tk];
          if (a && applyTopicRepAnswer(tk, a.playerId, a.optIdx, a.cancelled, a.ts, a.graceUntil)) {
            changed = true;
          }
        });
        if (changed) { saveState(true); renderSmart(); }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('topicSupporters'), (snap) => {
        const all = snap.val() || {};
        const rSup = all[`t${state.topicRoundSeq}`] || {};
        if (state.topicPhase !== 'question') return;
        if (JSON.stringify(rSup) !== JSON.stringify(state.topicSupporters)) {
          state.topicSupporters = rSup;
          saveState(true);
          renderSmart();
        }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('topicRepVotes'), (snap) => {
        const all = snap.val() || {};
        const rVotes = all[`t${state.topicRoundSeq}`] || {};
        if (state.topicPhase !== 'vote') return;
        let changed = false;
        ['A', 'B', 'C'].forEach(tk => {
          const v = rVotes[tk];
          const e = state.topicEntries[tk];
          if (v && e && e.role === 'compete' && e.playerId === v.playerId && (state.topicVotePair || []).includes(v.qId)) {
            if (state.topicRepVotes[tk] !== v.qId) {
              state.topicRepVotes[tk] = v.qId;
              changed = true;
            }
          }
        });
        if (changed) { saveState(true); renderSmart(); }
      }));

      fbUnsubs.push(sdk.onValue(roomRef('topicBets'), (snap) => {
        const all = snap.val() || {};
        const rBets = all[`t${state.topicRoundSeq}`] || {};
        if (state.topicPhase !== 'setup' && state.topicPhase !== 'vote' && state.topicPhase !== 'question') return;
        if (JSON.stringify(rBets) !== JSON.stringify(state.topicBets)) {
          state.topicBets = rBets;
          saveState(true);
          renderSmart();
        }
      }));
    }
  } catch (e) {
    console.error('Firebase SDK connect error:', e);
    fbConnecting = false;
    fbConnected = false;
    updateSyncPill('error');
    showToast('Firebase 실시간 연결에 실패해 로컬 모드로 유지됩니다.', 'error');
  }
}

function applyQuestionOverridesLocal(ov) {
  state.questionOverrides = ov || {};
  Object.entries(state.questionOverrides).forEach(([id, item]) => {
    const idx = state.questions.findIndex(q => q.id === id);
    if (item && item._deleted) {
      if (idx >= 0) state.questions.splice(idx, 1);
    } else if (item && item.q) {
      if (idx >= 0) state.questions[idx] = Object.assign({}, state.questions[idx], item);
      else state.questions.push(item);
    }
  });
}

function applyTopicOverridesLocal(ov) {
  state.topicOverrides = ov || {};
  Object.entries(state.topicOverrides).forEach(([id, item]) => {
    const idx = state.topicQuestions.findIndex(q => q.id === id);
    if (item && item._deleted) {
      if (idx >= 0) state.topicQuestions.splice(idx, 1);
    } else if (item && item.q) {
      if (idx >= 0) state.topicQuestions[idx] = Object.assign({}, state.topicQuestions[idx], item);
      else state.topicQuestions.push(item);
    }
  });
}

function applyCustomTopicsLocal(ct) {
  state.customTopics = ct || {};
}

function updateSyncPill(overrideStatus = null) {
  const pill = document.getElementById('sync-status-pill');
  if (!pill) return;
  if (overrideStatus === 'connecting') {
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full animate-pulse" style="background: var(--amber);"></span>연결 중`;
  } else if (overrideStatus === 'error') {
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full" style="background: var(--crimson);"></span>연결 오류`;
  } else if (state.fbUrl && fbConnected) {
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full animate-pulse" style="background: var(--correct);"></span>실시간 SDK`;
  } else {
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full" style="background: var(--accent);"></span>로컬 동기화`;
  }
}

function saveState(broadcast = true) {
  try {
    if (isHostConsole) {
      const toStore = Object.assign({}, state);
      delete toStore._remoteSafeCandidates;
      delete toStore._remoteCurrentQ;
      delete toStore._remotePendingCandidate;
      delete toStore._remoteCurrentTopicQ;
      delete toStore._remoteTopicCatalog;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
    }
  } catch (e) {}
  if (broadcast && isHostConsole) {
    pushHostState();
  }
}
