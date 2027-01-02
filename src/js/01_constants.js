// =========================================================================
// 01. CONSTANTS, CORE 6 SKILLS, 20-TOPIC CATALOG & STATE MODEL (v27)
// =========================================================================
const CIRCLES = ['①', '②', '③', '④'];
const STORAGE_KEY = 'quiz_atelier_v27_state';
const LEGACY_V26_KEY = 'quiz_atelier_v26_state';

// High-Contrast Team Palette — strictly separated from system status colors
// (Correct = Emerald #34D399, Wrong = Red #F87171, Hint/Warning = Gold #FBBF24)
const TEAM_COLORS = {
  A: {
    key: 'A',
    short: '1팀',
    accent: 'var(--team-a)',
    hex: '#FF5E7E',
    soft: 'var(--team-a-soft)',
    badgeBg: 'rgba(255, 94, 126, 0.22)',
    border: 'rgba(255, 94, 126, 0.55)',
    emoji: '🔴'
  },
  B: {
    key: 'B',
    short: '2팀',
    accent: 'var(--team-b)',
    hex: '#38BDF8',
    soft: 'var(--team-b-soft)',
    badgeBg: 'rgba(56, 189, 248, 0.22)',
    border: 'rgba(56, 189, 248, 0.55)',
    emoji: '🔵'
  },
  C: {
    key: 'C',
    short: '3팀',
    accent: 'var(--team-c)',
    hex: '#B784FF',
    soft: 'var(--team-c-soft)',
    badgeBg: 'rgba(183, 132, 255, 0.22)',
    border: 'rgba(183, 132, 255, 0.55)',
    emoji: '🟣'
  }
};

const QUICK_EMOJIS = ['🔥', '😱', '😂', '👏', '💀', '👀', '🎯', '🙏'];

const urlParams = new URLSearchParams(window.location.search);
const isStandalonePlayer = urlParams.get('role') === 'player';
const isBoardDisplay = urlParams.get('role') === 'board';
const isHostConsole = !isStandalonePlayer && !isBoardDisplay;

// Core 6 Skills (offline TV-show focused, team 3/4 approval vote)
const SKILL_META = {
  fifty: {
    icon: '✂️',
    name: '50:50 공개 소거',
    short: '50:50',
    desc: 'TV 전체 화면에서 오답 선지 2개를 즉시 공개 소거합니다. 언제 쓸지 눈치싸움이 핵심!',
    timing: '풀이 중 (선지 오픈 후)',
    color: '#D97757',
    needsTarget: false,
    powerTier: 'core'
  },
  double: {
    icon: '⚡',
    name: '더블 업',
    short: '더블업',
    desc: '이번 라운드 우리 팀 획득 점수를 설정 배율(기본 2배)로 증폭합니다.',
    timing: '풀이 중 (채점 전)',
    color: '#FBBF24',
    needsTarget: false,
    powerTier: 'high'
  },
  veto: {
    icon: '🔄',
    name: '문제 거부권',
    short: '거부권',
    desc: '현재 출제된 문제를 즉시 스킵하고 새 문제로 교체합니다! (TV 사이렌 발동)',
    timing: '풀이 중 (채점 전)',
    color: '#F472B6',
    needsTarget: false,
    powerTier: 'high'
  },
  shield: {
    icon: '🛡️',
    name: '방어 쉴드',
    short: '쉴드',
    desc: '우리 팀 오답자도 기본 점수의 설정 비율(기본 50%) 방어 + 1위 현상금 강탈을 차단합니다.',
    timing: '풀이 중 (채점 전)',
    color: '#34D399',
    needsTarget: false,
    powerTier: 'core'
  },
  snipe: {
    icon: '🎯',
    name: '공개 저격',
    short: '저격',
    desc: '상대 1팀을 TV에 공개 지목! 우리 팀이 지목 팀보다 높은 라운드 점수를 얻으면 추가 보너스 획득.',
    timing: '풀이 중 (채점 전)',
    color: '#FB7185',
    needsTarget: true,
    powerTier: 'high'
  },
  steal: {
    icon: '🧲',
    name: '찬스 강탈',
    short: '강탈',
    desc: '지목한 상대 팀이 보유한 스킬 카드 1개를 TV 공개 연출과 함께 강탈합니다.',
    timing: '언제든 발동 가능',
    color: '#C084FC',
    needsTarget: true,
    powerTier: 'high'
  },
  search: {
    icon: '🔍',
    name: '합법 검색 찬스',
    short: '검색찬스',
    desc: '주제 퀴즈 전용! 발동 시 이번 라운드 우리 팀 비출전 팀원이 인터넷 검색 후 대표에게 비밀 시그널을 보낼 수 있습니다.',
    timing: '주제 퀴즈 풀이 중',
    color: '#38BDF8',
    needsTarget: false,
    topicOnly: true,
    powerTier: 'core'
  }
};
const ALL_SKILL_KEYS = Object.keys(SKILL_META);
function getModeSkillKeys(modeKey) {
  return ALL_SKILL_KEYS.filter(k => modeKey === 'topic' || !SKILL_META[k].topicOnly);
}

// 19-Topic Official Catalog (v27)
const TOPIC_CATALOG = [
  { id: 1,  slug: 'warframe',        name: '워프레임',         icon: '⚔️',  cat: '게임' },
  { id: 2,  slug: 'lol',             name: '리그 오브 레전드', icon: '🏆',  cat: '게임' },
  { id: 3,  slug: 'eternal_return',  name: '이터널 리턴',      icon: '🧪',  cat: '게임' },
  { id: 4,  slug: 'vocaloid',        name: '보컬로이드',       icon: '🎤',  cat: '음악·문화' },
  { id: 5,  slug: 'blizzard',        name: '블리자드 게임',    icon: '❄️',  cat: '게임' },
  { id: 6,  slug: 'jpop',            name: 'J-POP',           icon: '🎸',  cat: '음악·문화' },
  { id: 7,  slug: 'maplestory',      name: '메이플스토리',     icon: '🍁',  cat: '게임' },
  { id: 8,  slug: 'dinosaur',        name: '공룡',             icon: '🦖',  cat: '지식·교양' },
  { id: 9,  slug: 'korean_military', name: '한국 군대',        icon: '🎖️',  cat: '지식·교양' },
  { id: 10, slug: 'pubg',            name: '배틀그라운드',     icon: '🪂',  cat: '게임' },
  { id: 12, slug: 'anime',           name: '종합 애니메이션',  icon: '📺',  cat: '음악·문화' },
  { id: 13, slug: 'subculture_games',name: '서브컬처 게임',    icon: '✨',  cat: '게임' },
  { id: 14, slug: 'minecraft',       name: '마인크래프트',     icon: '⛏️',  cat: '게임' },
  { id: 15, slug: 'elden_ring',      name: '엘든 링',          icon: '💍',  cat: '게임' },
  { id: 16, slug: 'project_zomboid', name: '프로젝트 좀보이드',icon: '🧟',  cat: '게임' },
  { id: 17, slug: 'slay_the_spire',  name: '슬레이 더 스파이어',icon: '🃏', cat: '게임' },
  { id: 18, slug: 'r6_siege',        name: '레인보우 식스 시즈',icon: '🔫', cat: '게임' },
  { id: 19, slug: 'tft',             name: '롤토체스 (TFT)',   icon: '♟️',  cat: '게임' },
  { id: 20, slug: 'pokemon',         name: '포켓몬',           icon: '⚡',  cat: '게임' }
];

// 16 Surprise Missions (M03 & M04 are full digital interactive missions!)
const DEFAULT_MISSION_PRESETS = [
  { id: 'M03', tag: '디지털·심리', title: '눈치 숫자 심리전 (1~10)', desc: '각 팀이 1~10 중 숫자 하나를 폰으로 비밀 제출! 가장 큰 숫자를 쓴 팀 승리, 단 다른 팀과 겹치면 즉시 탈락!', timerSec: 35, digitalType: 'number_1_10' },
  { id: 'M04', tag: '디지털·스피드', title: '배터리 합계 200% 대결', desc: '팀원 4명의 휴대폰 배터리 잔량(%)을 폰에 입력해 동시 공개! 합계가 200%에 가장 가까운 팀이 승리합니다!', timerSec: 45, digitalType: 'battery_200' },
  { id: 'M01', tag: '팀전·활동', title: '점프 샷 챌린지', desc: '팀원 4명 전원의 발이 바닥에서 동시에 떠 있는 단체 사진을 가장 먼저 찍어 운영자에게 인증하세요!', timerSec: 60 },
  { id: 'M02', tag: '대표자·집중', title: '대표자 15초 맞추기', desc: '각 팀 대표 1명이 나와 시계 안 보고 속으로 세서 정확히 15.0초에 가장 가깝게 손을 드세요! (운영자 스톱워치 판정)', timerSec: 0, stopwatch: true },
  { id: 'M05', tag: '팀전·협동', title: '4인 텔레파시 포즈', desc: '진행자가 외치는 단어(예: 퇴근·여름휴가·야구)에 맞춰 팀원 4명이 동시에 포즈를 취해 가장 많이 일치한 팀 승리!', timerSec: 30 },
  { id: 'M06', tag: '팀전·활동', title: '1분 색깔 헌터', desc: '숙소 안에서 진행자가 지정한 색깔(예: 초록색) 물건을 팀원 4명이 겹치지 않게 가장 먼저 4개 모아오세요!', timerSec: 60 },
  { id: 'M07', tag: '팀전·청각', title: '이구동성 4글자', desc: '한 팀 4명이 4글자 단어를 1글자씩 동시에 외치고, 다른 팀이 맞히지 못하게 하거나 가장 빠르게 맞힌 팀 승리!', timerSec: 60 },
  { id: 'M08', tag: '팀전·유머', title: '고요 속의 입모양 릴레이', desc: '소리 없이 입모양만으로 1번→4번까지 제시어를 전달! 60초 안에 가장 많은 단어를 성공시킨 팀 승리!', timerSec: 60 },
  { id: 'M09', tag: '팀전·순발력', title: '1초 전주 떼창', desc: '진행자가 튼 노래의 첫 1~2초 전주만 듣고 팀 전원 일어나 가장 먼저 1소절 떼창에 성공한 팀 승리!', timerSec: 0 },
  { id: 'M10', tag: '대표자·운', title: '가위바위보 대표 연승전', desc: '각 팀 대표 1명이 앞으로 나와 가위바위보 대결! 최후의 1인이 속한 팀이 룰렛 기회를 얻습니다!', timerSec: 0 },
  { id: 'M11', tag: '개인·스피드', title: '가장 오래된 영수증·동전', desc: '지갑·가방·주머니에서 가장 옛날 날짜의 영수증이나 가장 오래된 연도의 동전을 찾아낸 사람의 팀 승리!', timerSec: 45 },
  { id: 'M12', tag: '팀전·순발력', title: '릴레이 4글자 단어 공장', desc: '팀원 4명이 돌아가며 1글자씩 이어 말해 30초 안에 4글자 단어를 가장 많이 완성한 팀 승리!', timerSec: 30 },
  { id: 'M13', tag: '대표자·균형', title: '한 발 눈 감고 버티기', desc: '각 팀 대표 1명이 한 발을 들고 눈을 감은 채 가장 오래 버티면 승리! (발이 닿거나 눈 뜨면 탈락)', timerSec: 0, stopwatch: true },
  { id: 'M14', tag: '개인·순발력', title: '초성 스피드 5연타', desc: '진행자가 부르는 3글자 초성(예: ㅂㅅㅇ)에 맞는 단어를 가장 먼저 외친 사람에게 1점! 팀 합산 5점 선착 승리!', timerSec: 60 },
  { id: 'M15', tag: '개인·스피드', title: '갤러리 사진 스피드 빙고', desc: '진행자가 부르는 조건(바다·고양이·단체사진 등)을 폰 갤러리에서 가장 먼저 찾아 보여준 사람의 팀 승리!', timerSec: 45 },
  { id: 'M16', tag: '대표자·활동', title: '물병 세우기(보틀 플립)', desc: '팀 대표가 반쯤 찬 생수병을 공중 회전시켜 똑바로 세우기! 가장 먼저 2회 성공한 팀 승리!', timerSec: 60 }
];

function createDefaultGameConfig() {
  return {
    updatedAt: 0,
    // Individual scoring (summed into team score!)
    scoring: {
      diffBase: { '하': 30, '중': 45, '상': 60 }, // per correct individual (4 correct = 120/180/240 team pts)
      noHintBonus: 15,         // per correct individual who locked before hint
      speedBonusCorrect: 15,   // fastest correct individual (NO wrong-answer bonus!)
      topicEasyBase: 100,      // topic 쉬움 base
      topicMidBase: 150,       // topic 보통 base
      topicHardBase: 200,      // topic 어려움 base
      topicWarmBase: 100,      // legacy alias
      topicMainBase: 150,      // legacy alias
      betCorrectPts: 25,       // non-rep prediction hit (지목 대표 정답)
      betUpsetPts: 40          // non-rep upset hit (전원 오답 적중)
    },
    rules: {
      draftCount: 3,              // Default 3 candidate cards (adjustable 3~5)
      undoGraceSec: 3,            // 1~3 sec misclick undo grace before lock
      readingTimeEnabled: true,   // Auto reading time before options open
      readingTimeOverrideSec: 0,  // 0 = auto by length & diff, >0 = manual seconds
      acePrepEnabled: true,       // Short public Ace declaration phase before question
      aceMultiplier: 2,           // Ace personal score x2 when correct
      bountyEnabled: true,        // 1st-place bounty point steal active
      bountyGapThreshold: 80,     // Auto-activate bounty when 1st leads 2nd by >= this
      bountyStealPts: 80,         // Points stolen directly from 1st-place team!
      roundMultiplier: 1,         // 1 | 1.5 | 2 (late-game score multiplier option)
      skillVoteThreshold: 3       // 3 of 4 team members approve to activate skill
    },
    skillParams: {
      doubleMultiplier: 2,
      shieldRefundPct: 50,
      snipeBonusPts: 60
    },
    roulettePool: [
      { key: 'fifty',  enabled: true, weight: 3 },
      { key: 'double', enabled: true, weight: 3 },
      { key: 'veto',   enabled: true, weight: 2 },
      { key: 'shield', enabled: true, weight: 3 },
      { key: 'snipe',  enabled: true, weight: 2 },
      { key: 'steal',  enabled: true, weight: 2 }
    ],
    underdogPool: [
      { key: 'double', enabled: true, weight: 3 },
      { key: 'steal',  enabled: true, weight: 3 },
      { key: 'veto',   enabled: true, weight: 2 },
      { key: 'snipe',  enabled: true, weight: 2 },
      { key: 'fifty',  enabled: true, weight: 2 }
    ],
    missionPresets: JSON.parse(JSON.stringify(DEFAULT_MISSION_PRESETS)),
    missionPoolIds: DEFAULT_MISSION_PRESETS.slice(0, 6).map(p => p.id)
  };
}

function createEmptySkillBag(starter = false, isTopic = false) {
  return {
    fifty:  starter ? 1 : 0,
    double: starter ? 1 : 0,
    veto:   0,
    shield: starter ? 1 : 0,
    snipe:  0,
    steal:  0,
    search: (starter && isTopic) ? 2 : 0
  };
}

function createInitialState() {
  const urlFb = (urlParams.get('fb') || '').trim().replace(/\/+$/, '');
  const defTopicQs = typeof DEFAULT_TOPIC_QUESTIONS !== 'undefined'
    ? JSON.parse(JSON.stringify(DEFAULT_TOPIC_QUESTIONS))
    : [];
  const defRandomQs = typeof DEFAULT_QUESTIONS !== 'undefined'
    ? JSON.parse(JSON.stringify(DEFAULT_QUESTIONS))
    : [];

  return {
    version: 27,
    roomCode: urlParams.get('room') || String(Math.floor(1000 + Math.random() * 9000)),
    fbUrl: urlFb,
    theme: 'dark',
    soundOn: true,
    activeTab: 'lobby',          // lobby | play | topic | bank | sim
    tvAwardsActive: false,       // Show Final Awards Ceremony on TV Board!
    lobbyStage: 'checkin',       // checkin | draft | naming | ready
    draftOrder: ['A', 'B', 'C'],
    draftPickIdx: 0,
    teamNameConfirmed: { A: false, B: false, C: false },
    showHostCheat: true,         // Host Director Console shows answer/hint preview cleanly

    teams: {
      A: { name: '1팀', score: 0, leaderId: null, chances: { random: createEmptySkillBag(true, false), topic: createEmptySkillBag(true, true) } },
      B: { name: '2팀', score: 0, leaderId: null, chances: { random: createEmptySkillBag(true, false), topic: createEmptySkillBag(true, true) } },
      C: { name: '3팀', score: 0, leaderId: null, chances: { random: createEmptySkillBag(true, false), topic: createEmptySkillBag(true, true) } }
    },

    gameConfig: createDefaultGameConfig(),
    questionOverrides: {},
    topicOverrides: {},
    customTopics: {},

    // Live dramatic overlays & events
    tieBreak: null,              // { active, leaders, winnerId, startedAt }
    skillBanner: null,           // { id, icon, title, subtitle, color, teamKey, createdAt }
    activeMission: null,         // { id, active, title, desc, tag, startedAt, endsAt, digitalType, stopwatch, revealed, inputs: {} }
    activeRoulette: null,        // { active, spinId, teamKey, modeKey, isUnderdog, poolKeys, targetIdx, finalDeg, rewardKey, startedAt, granted }
    lastRouletteGrant: null,     // { teamKey, modeKey, rewardKey, ts }
    stopwatch: { running: false, startedAt: 0, elapsedMs: 0, laps: [] },

    players: [],
    questions: defRandomQs,
    usedIds: [],
    scoreHistory: [],
    roundStats: [],

    // Random Quiz Round State
    roundSeq: 1,
    phase: 'draft',              // draft | ace_prep | question | selector_reveal | answer_reveal
    draftFilterDiff: 'all',
    draftFilterLen: 'all',
    draftCandidates: [],
    draftVotes: {},
    pendingQId: null,            // Winner of vote waiting in ace_prep
    currentQId: null,
    acePicks: { A: null, B: null, C: null }, // Public Ace playerId per team
    bountyTargetTeam: null,      // 1st-place team with active bounty this round
    roundStartedAt: null,
    optionsOpened: false,
    optionsOpenAt: null,         // Timestamp when reading time ends and options auto-open
    readingSecTotal: 0,
    hintOpened: false,
    eliminatedOpts: [],          // 50:50 global eliminated option indices
    activeDoubleTeams: [],
    activeShieldTeams: [],
    snipePairs: {},              // { attackerTeam: targetTeam }
    skillProposals: {},          // { A: { id, skillKey, targetTeam, proposerId, proposerName, votes:{pid:'yes'|'no'}, needed, createdAt, expiresAt } }
    timerDuration: 'auto',       // 'auto' (단45/중60/장75), 45, 60, 90, 0
    activeTimerSec: 60,
    timerEndsAt: null,
    playerSubmissions: {},       // { [playerId]: { optIdx, ts, graceUntil, locked, beforeHint, team } }
    lastRoundSummary: null,      // Detailed per-team & per-player score breakdown for UI
    scoredCurrent: false,

    // Simulator & Local Player
    simPlayerId: null,
    localPlayerId: null,

    // Topic Quiz (v27.5: 19 Topics x 8 Active Qs -> 4 Rounds of 2-Card Rep Vote + Turn Pick + Cross-Team Prediction + Search Skill)
    topicQuestions: defTopicQs,
    topicCompletedIds: [],       // Topic IDs marked completed
    topicPickTurnTeam: 'A',      // 'A' | 'B' | 'C' — rotates after each 4-round topic!
    topicCourse: 'full',         // legacy field kept for compatibility
    topicActiveId: null,         // Selected topicId
    topicPool: [],               // 8 ordered active Q IDs for current topic
    topicUsedInSession: [],      // Q IDs already offered in 2-card votes this topic
    topicQueue: [],              // Played Q IDs in current topic session (for display)
    topicCursor: 0,              // Legacy index alias (= topicPlayedCount)
    topicPlayedCount: 0,         // 0..4 questions played in this topic
    topicMaxRounds: 4,           // 4 rounds from 8 active questions
    topicVotePair: [],           // 2 candidate Q IDs for 3-rep vote
    topicRepVotes: {},           // { A: qId, B: qId, C: qId }
    topicCurrentQId: null,       // Winning Q ID currently being played
    topicRoundSeq: 1,
    topicPhase: 'grid',          // grid | setup | vote | question | selector_reveal | answer_reveal | summary
    topicOptionsOpened: false,
    topicOptionsOpenAt: null,
    topicReadingSecTotal: 0,
    topicHintOpened: false,
    topicEliminatedOpts: [],
    topicActiveDoubleTeams: [],
    topicActiveShieldTeams: [],
    topicActiveSearchTeams: [],  // Teams that activated 🔍 합법 검색 찬스 this round!
    topicSnipePairs: {},
    topicSkillProposals: {},
    topicTimerEndsAt: null,
    topicActiveTimerSec: 60,
    topicRoundStartedAt: null,
    topicEntries: {
      A: { role: 'compete', playerId: null, optIdx: null, ts: null, graceUntil: 0, locked: false, beforeHint: true },
      B: { role: 'compete', playerId: null, optIdx: null, ts: null, graceUntil: 0, locked: false, beforeHint: true },
      C: { role: 'compete', playerId: null, optIdx: null, ts: null, graceUntil: 0, locked: false, beforeHint: true }
    },
    // Private search signals (ONLY unlocked when team activates 🔍 검색 찬스 skill!)
    topicSupporters: {},         // { [teamKey]: { [playerId]: { name, optIdx, msg, ts } } }
    // All 9 non-reps predict ANY competing rep ('A'|'B'|'C') or 'NONE' (전원 오답 역배)
    topicBets: {},               // { [playerId]: { name, team, targetTeam, pick: 'correct'|'none', ts } }
    topicLastSummary: null,
    topicScored: false,

    // Bank Filters
    bankTab: 'random',           // random | topic
    bankSearch: '',
    bankDiff: 'all',
    bankDomain: 'all',
    bankTopicFilter: 'all',
    bankStatus: 'all',
    bankVisibleCount: 60,
    tvAwardsPage: 1,
    activeMissionRoulette: null
  };
}

function normalizeTeamChances(teamObj) {
  const c = teamObj.chances || {};
  teamObj.chances = {
    random: Object.assign(createEmptySkillBag(false, false), c.random || createEmptySkillBag(true, false)),
    topic:  Object.assign(createEmptySkillBag(false, true), c.topic  || createEmptySkillBag(true, true))
  };
  teamObj.chances.random.search = 0; // Search chance is topic-only
  if (typeof c.topic?.search === 'undefined') teamObj.chances.topic.search = 2;
  // Strip any removed legacy skill keys cleanly
  ['random', 'topic'].forEach(m => {
    Object.keys(teamObj.chances[m]).forEach(k => {
      if (!SKILL_META[k]) delete teamObj.chances[m][k];
    });
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const base = createInitialState();
      const merged = Object.assign(base, parsed);
      if (urlParams.get('fb')) merged.fbUrl = urlParams.get('fb').trim().replace(/\/+$/, '');
      if (urlParams.get('room')) merged.roomCode = urlParams.get('room');
      ['A', 'B', 'C'].forEach(k => {
        if (!merged.teams[k]) merged.teams[k] = base.teams[k];
        normalizeTeamChances(merged.teams[k]);
      });
      const defCfg = createDefaultGameConfig();
      merged.gameConfig = Object.assign({}, defCfg, merged.gameConfig || {});
      merged.gameConfig.scoring = Object.assign({}, defCfg.scoring, (merged.gameConfig && merged.gameConfig.scoring) || {});
      merged.gameConfig.rules = Object.assign({}, defCfg.rules, (merged.gameConfig && merged.gameConfig.rules) || {});
      merged.gameConfig.skillParams = Object.assign({}, defCfg.skillParams, (merged.gameConfig && merged.gameConfig.skillParams) || {});
      if (!merged.gameConfig.roulettePool || !merged.gameConfig.roulettePool.length) merged.gameConfig.roulettePool = defCfg.roulettePool;
      if (!merged.gameConfig.underdogPool || !merged.gameConfig.underdogPool.length) merged.gameConfig.underdogPool = defCfg.underdogPool;
      if (!merged.gameConfig.missionPresets || !merged.gameConfig.missionPresets.length) merged.gameConfig.missionPresets = defCfg.missionPresets;
      if (!Array.isArray(merged.gameConfig.missionPoolIds)) merged.gameConfig.missionPoolIds = defCfg.missionPoolIds;
      if (!merged.bankVisibleCount || merged.bankVisibleCount < 60) merged.bankVisibleCount = 60;
      if (!merged.tvAwardsPage) merged.tvAwardsPage = 1;
      // Refresh embedded questions if counts changed or enriched tags missing from build
      if (!merged.questions || merged.questions.length < (typeof DEFAULT_QUESTIONS !== 'undefined' ? DEFAULT_QUESTIONS.length : 0) || merged.questions.some(q => !Array.isArray(q.tags) || q.tags.length < 4)) {
        merged.questions = JSON.parse(JSON.stringify(DEFAULT_QUESTIONS));
      }
      if (!merged.topicQuestions || merged.topicQuestions.length !== (typeof DEFAULT_TOPIC_QUESTIONS !== 'undefined' ? DEFAULT_TOPIC_QUESTIONS.length : 0) || merged.topicQuestions.some(q => q.topicId === 11 || !q.diff || !Array.isArray(q.tags) || !q.tags.length)) {
        merged.topicQuestions = JSON.parse(JSON.stringify(DEFAULT_TOPIC_QUESTIONS));
      }
      if (!merged.acePicks) merged.acePicks = { A: null, B: null, C: null };
      if (!merged.skillProposals) merged.skillProposals = {};
      if (!merged.topicSkillProposals) merged.topicSkillProposals = {};
      if (!merged.topicSupporters) merged.topicSupporters = {};
      if (!merged.topicBets) merged.topicBets = {};
      if (!merged.topicPickTurnTeam || !['A', 'B', 'C'].includes(merged.topicPickTurnTeam)) merged.topicPickTurnTeam = 'A';
      if (!merged.topicPool) merged.topicPool = [];
      if (!merged.topicUsedInSession) merged.topicUsedInSession = [];
      if (!merged.topicVotePair) merged.topicVotePair = [];
      if (!merged.topicRepVotes) merged.topicRepVotes = {};
      if (!merged.topicActiveSearchTeams) merged.topicActiveSearchTeams = [];
      if (!merged.topicMaxRounds) merged.topicMaxRounds = 4;
      if (!merged.stopwatch) merged.stopwatch = { running: false, startedAt: 0, elapsedMs: 0, laps: [] };
      if (!merged.topicEntries) merged.topicEntries = base.topicEntries;
      if (!merged.topicCompletedIds) merged.topicCompletedIds = [];
      merged.topicCompletedIds = merged.topicCompletedIds.filter(id => String(id) !== '11');
      return merged;
    }
  } catch (e) {}
  return createInitialState();
}

let state = loadState();
