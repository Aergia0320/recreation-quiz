// =========================================================================
// 02. UTILITIES, AUDIO SFX, REACTIONS & IMAGE RESOLVER
// =========================================================================
function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractPureEmojis(str) {
  try {
    const matches = String(str || '').match(/(\p{Extended_Pictographic}(\u200d\p{Extended_Pictographic})*|\uFE0F)/gu);
    return matches ? matches.join('').slice(0, 6) : '';
  } catch (e) {
    return String(str || '').replace(/[a-zA-Z0-9가-힣ㄱ-ㅎㅏ-ㅣ\s]/g, '').slice(0, 4);
  }
}

function calcLenCat(text) {
  const len = String(text || '').trim().length;
  if (len <= 50) return '단문';
  if (len <= 85) return '중문';
  return '장문';
}

function getTopicDiff(q) {
  if (!q) return '보통';
  if (q.diff === '쉬움' || q.diff === '보통' || q.diff === '어려움') return q.diff;
  return q.tier === 'warm' ? '쉬움' : '보통';
}

function diffBadgeStyle(diff) {
  if (diff === '하' || diff === 'warm' || diff === '쉬움') return 'background: var(--correct-soft); color: var(--correct); border: 1px solid var(--correct-border);';
  if (diff === '상' || diff === 'main' || diff === '어려움') return 'background: var(--crimson-soft); color: var(--crimson); border: 1px solid var(--crimson-border);';
  return 'background: var(--amber-soft); color: var(--amber); border: 1px solid var(--amber-border);';
}

function resolveExpImgSrc(q) {
  if (!q || !q.expImg) return '';
  const raw = String(q.expImg).trim();
  if (!raw) return '';
  if (raw.startsWith('data:') || raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  // Use embedded inline SVG data URI when available (works offline & GitHub Pages!)
  if (typeof EMBEDDED_EXP_SVGS !== 'undefined' && EMBEDDED_EXP_SVGS[raw]) {
    return EMBEDDED_EXP_SVGS[raw];
  }
  return raw;
}

function getExpImgCaption(q) {
  if (!q) return '';
  if (typeof EXP_IMAGE_META !== 'undefined' && EXP_IMAGE_META[q.id] && EXP_IMAGE_META[q.id].caption) {
    return EXP_IMAGE_META[q.id].caption;
  }
  return '';
}

function showToast(msg, kind = 'info') {
  const wrap = document.getElementById('toast-container');
  if (!wrap) return;
  const el = document.createElement('div');
  const accent = kind === 'success' ? 'var(--correct)' : kind === 'error' ? 'var(--crimson)' : 'var(--accent)';
  el.className = 'surface-card rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium animate-enter flex items-center gap-2 pointer-events-auto shadow-xl';
  el.style.borderLeft = `3.5px solid ${accent}`;
  el.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0" style="background:${accent};"></span><span>${esc(msg)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

let confirmCallback = null;
function openConfirm(title, msg, onOk) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-msg').textContent = msg;
  confirmCallback = onOk;
  const m = document.getElementById('confirm-modal');
  m.classList.remove('hidden'); m.classList.add('flex');
}
function closeConfirm() {
  const m = document.getElementById('confirm-modal');
  m.classList.add('hidden'); m.classList.remove('flex');
  confirmCallback = null;
}

function copyText(text, successMsg = '클립보드에 복사했어요!') {
  const done = () => showToast(successMsg, 'success');
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, successMsg));
  } else {
    fallbackCopy(text, successMsg);
  }
}
function fallbackCopy(text, successMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); showToast(successMsg, 'success'); }
  catch (e) { showToast('복사 권한이 없어 링크를 직접 선택해 주세요.', 'error'); }
  ta.remove();
}

function getInviteUrl() {
  const base = window.location.href.split('?')[0].split('#')[0];
  const p = new URLSearchParams({ role: 'player', room: state.roomCode });
  if (state.fbUrl) p.set('fb', state.fbUrl);
  return `${base}?${p.toString()}`;
}

function getBoardUrl() {
  const base = window.location.href.split('?')[0].split('#')[0];
  const p = new URLSearchParams({ role: 'board', room: state.roomCode });
  if (state.fbUrl) p.set('fb', state.fbUrl);
  return `${base}?${p.toString()}`;
}

function getRankedTeams() {
  return ['A', 'B', 'C']
    .map(k => ({ key: k, ...state.teams[k], meta: TEAM_COLORS[k] }))
    .sort((a, b) => b.score - a.score);
}

function getQuestionById(id) {
  return (state.questions || []).find(q => q.id === id) || null;
}

function getTopicQuestionById(id) {
  return (state.topicQuestions || []).find(q => q.id === id) || null;
}

function getPlayerById(id) {
  return (state.players || []).find(p => p.id === id) || null;
}

function getTeamMembers(teamKey) {
  return (state.players || []).filter(p => p.team === teamKey);
}

function getTopicInfo(topicId) {
  const numId = Number(topicId);
  const found = TOPIC_CATALOG.find(t => t.id === numId || String(t.id) === String(topicId));
  if (found) return found;
  const ct = (state.customTopics || {})[String(topicId)];
  if (ct && !ct._deleted) return { ...ct, isCustom: true };
  const anyQ = (state.topicQuestions || []).find(q => String(q.topicId) === String(topicId));
  return { id: topicId, slug: String(topicId), name: anyQ ? anyQ.topic : String(topicId), icon: '🧩', cat: '현장 추가', isCustom: true };
}

function getAllTopicsList() {
  const map = new Map();
  TOPIC_CATALOG.forEach(t => map.set(String(t.id), { ...t }));
  Object.entries(state.customTopics || {}).forEach(([k, ct]) => {
    if (!ct || ct._deleted) return;
    map.set(String(k), {
      id: ct.id || k,
      slug: ct.slug || String(k),
      name: ct.name || k,
      icon: ct.icon || '🧩',
      cat: ct.cat || '현장 추가',
      isCustom: true
    });
  });
  (state.topicQuestions || []).forEach(q => {
    const k = String(q.topicId);
    if (!map.has(k)) {
      map.set(k, { id: q.topicId, slug: k, name: q.topic || k, icon: '🧩', cat: '현장 추가', isCustom: true });
    }
  });
  return Array.from(map.values());
}

function makeCustomTopicId(name) {
  const slug = String(name || '').trim().toLowerCase().replace(/[^a-z0-9가-힣]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 12) || 'topic';
  return `custom_${slug}_${Date.now().toString(36).slice(-4)}`;
}

// =========================================================================
// PLAYER & AWARDS ANALYTICS (Live TV Ranking + Final Ceremony)
// =========================================================================
function ensurePlayerStatsFields(pl) {
  if (!pl) return pl;
  if (typeof pl.score !== 'number') pl.score = 0;
  if (typeof pl.correctCount !== 'number') pl.correctCount = 0;
  if (typeof pl.totalSubmissions !== 'number') pl.totalSubmissions = 0;
  if (typeof pl.totalResponseMs !== 'number') pl.totalResponseMs = 0;
  if (typeof pl.timedSubmissions !== 'number') pl.timedSubmissions = pl.totalSubmissions || 0;
  if (typeof pl.currentStreak !== 'number') pl.currentStreak = 0;
  if (typeof pl.maxStreak !== 'number') pl.maxStreak = 0;
  if (typeof pl.hardCorrect !== 'number') pl.hardCorrect = 0;
  if (typeof pl.noHintCorrect !== 'number') pl.noHintCorrect = 0;
  if (typeof pl.firstSubmitCount !== 'number') pl.firstSubmitCount = 0;
  if (typeof pl.randomScore !== 'number') pl.randomScore = 0;
  if (typeof pl.topicScore !== 'number') pl.topicScore = 0;
  if (typeof pl.betScore !== 'number') pl.betScore = 0;
  if (typeof pl.betAttempts !== 'number') pl.betAttempts = 0;
  if (typeof pl.betHits !== 'number') pl.betHits = 0;
  if (typeof pl.upsetBetHits !== 'number') pl.upsetBetHits = 0;
  if (!pl.domainStats || typeof pl.domainStats !== 'object') pl.domainStats = {};
  if (!pl.topicStats || typeof pl.topicStats !== 'object') pl.topicStats = {};
  return pl;
}

function computeAwardsAnalytics() {
  const players = (state.players || []).map(p => {
    const timedCnt = p.timedSubmissions != null ? p.timedSubmissions : (p.totalSubmissions || 0);
    const avgSec = timedCnt > 0 ? Number(((p.totalResponseMs || 0) / timedCnt / 1000).toFixed(1)) : null;
    const minSec = p.minResponseMs > 0 ? Number((p.minResponseMs / 1000).toFixed(1)) : null;
    const maxSec = p.maxResponseMs > 0 ? Number((p.maxResponseMs / 1000).toFixed(1)) : null;
    const accPct = (p.totalSubmissions || 0) > 0 ? Math.round(((p.correctCount || 0) / p.totalSubmissions) * 100) : 0;
    return {
      ...p,
      avgSec, minSec, maxSec, accPct,
      timedCnt
    };
  });

  const active = players.filter(p => (p.totalSubmissions || 0) > 0 || (p.correctCount || 0) > 0 || (p.score || 0) > 0);
  const scoreRanking = [...players].sort((a, b) => (b.score || 0) - (a.score || 0) || (b.correctCount || 0) - (a.correctCount || 0) || (a.avgSec ?? 999) - (b.avgSec ?? 999));
  const mostCorrect = [...active].sort((a, b) => (b.correctCount || 0) - (a.correctCount || 0) || (b.score || 0) - (a.score || 0))[0] || null;
  const leastCorrect = [...active].sort((a, b) => (a.correctCount || 0) - (b.correctCount || 0) || (a.score || 0) - (b.score || 0))[0] || null;

  const timed = players.filter(p => p.avgSec !== null);
  const fastestAvg = [...timed].sort((a, b) => a.avgSec - b.avgSec)[0] || null;
  const slowestAvg = [...timed].sort((a, b) => b.avgSec - a.avgSec)[0] || null;
  const fastestSingle = [...players.filter(p => p.minSec !== null)].sort((a, b) => a.minSec - b.minSec)[0] || null;

  const streakKing = [...active].filter(p => (p.maxStreak || 0) > 0).sort((a, b) => (b.maxStreak || 0) - (a.maxStreak || 0) || (b.correctCount || 0) - (a.correctCount || 0))[0] || null;
  const hardKiller = [...active].filter(p => (p.hardCorrect || 0) > 0).sort((a, b) => (b.hardCorrect || 0) - (a.hardCorrect || 0) || (b.score || 0) - (a.score || 0))[0] || null;
  const noHintKing = [...active].filter(p => (p.noHintCorrect || 0) > 0).sort((a, b) => (b.noHintCorrect || 0) - (a.noHintCorrect || 0) || (b.score || 0) - (a.score || 0))[0] || null;
  const betKing = [...players].filter(p => (p.betHits || 0) > 0).sort((a, b) => (b.betHits || 0) - (a.betHits || 0) || (b.upsetBetHits || 0) - (a.upsetBetHits || 0) || (b.betScore || 0) - (a.betScore || 0))[0] || null;
  const speedBonusKing = [...players].filter(p => (p.firstSubmitCount || 0) > 0).sort((a, b) => (b.firstSubmitCount || 0) - (a.firstSubmitCount || 0))[0] || null;

  // Domain / Topic Perfect (100%, min 2 Qs) & Zero (0%, min 2 Qs)
  const domainPerfects = [];
  const domainZeros = [];
  players.forEach(p => {
    const mergedCats = [
      ...Object.entries(p.domainStats || {}).map(([cat, st]) => ({ kind: '상식', cat, ...st })),
      ...Object.entries(p.topicStats || {}).map(([cat, st]) => ({ kind: '주제', cat, ...st }))
    ];
    mergedCats.forEach(entry => {
      const tot = entry.total || 0;
      const right = entry.right || 0;
      if (tot >= 2 && right === tot) {
        domainPerfects.push({ player: p, kind: entry.kind, cat: entry.cat, right, total: tot });
      }
      if (tot >= 2 && right === 0) {
        domainZeros.push({ player: p, kind: entry.kind, cat: entry.cat, right, total: tot });
      }
    });
  });
  domainPerfects.sort((a, b) => b.total - a.total || (b.player.score || 0) - (a.player.score || 0));
  domainZeros.sort((a, b) => b.total - a.total || (a.player.score || 0) - (b.player.score || 0));

  // Best single-domain ace (even if <2 for small games)
  const domainTopFallback = [];
  if (!domainPerfects.length) {
    players.forEach(p => {
      Object.entries(p.domainStats || {}).forEach(([cat, st]) => {
        if ((st.right || 0) >= 1 && st.right === st.total) {
          domainTopFallback.push({ player: p, kind: '상식', cat, right: st.right, total: st.total });
        }
      });
    });
    domainTopFallback.sort((a, b) => b.total - a.total);
  }

  const teamMvps = ['A', 'B', 'C'].map(tk => {
    const members = scoreRanking.filter(p => p.team === tk);
    return members.length ? { teamKey: tk, player: members[0] } : null;
  }).filter(Boolean);

  return {
    players,
    scoreRanking,
    mostCorrect,
    leastCorrect,
    fastestAvg,
    slowestAvg,
    fastestSingle,
    streakKing,
    hardKiller,
    noHintKing,
    betKing,
    speedBonusKing,
    domainPerfects: domainPerfects.length ? domainPerfects : domainTopFallback.slice(0, 3),
    domainZeros,
    hasExactPerfect: domainPerfects.length > 0,
    teamMvps
  };
}

// =========================================================================
// AUDIO SFX SYNTHESIZER (Web Audio API)
// =========================================================================
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playSfx(type) {
  if (!state.soundOn) return;
  try {
    const ctx = getAudioCtx();
    const now = ctx.currentTime;
    const osc = (oscType, f1, f2, start, dur, vol = 0.08) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = oscType;
      o.connect(g); g.connect(ctx.destination);
      o.frequency.setValueAtTime(f1, start);
      if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, start + dur);
      g.gain.setValueAtTime(vol, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      o.start(start); o.stop(start + dur);
    };

    if (type === 'click') osc('sine', 540, 400, now, 0.055, 0.06);
    else if (type === 'vote') osc('triangle', 440, 660, now, 0.09, 0.08);
    else if (type === 'tick') osc('sine', 880, 660, now, 0.045, 0.05);
    else if (type === 'open') {
      osc('triangle', 440, 554.37, now, 0.1, 0.08);
      osc('triangle', 659.25, 880, now + 0.08, 0.18, 0.09);
    } else if (type === 'hint') {
      osc('sine', 587.33, 587.33, now, 0.11, 0.08);
      osc('sine', 783.99, 783.99, now + 0.09, 0.19, 0.08);
    } else if (type === 'reveal') {
      [329.63, 440, 554.37].forEach((f, i) => osc('triangle', f, f, now + i * 0.075, 0.2, 0.08));
    } else if (type === 'skill') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => osc('sawtooth', f, f * 1.04, now + i * 0.06, 0.18, 0.06));
    } else if (type === 'siren') {
      osc('sawtooth', 520, 920, now, 0.25, 0.09);
      osc('sawtooth', 920, 520, now + 0.26, 0.25, 0.09);
    } else if (type === 'correct') {
      osc('sine', 659.25, 659.25, now, 0.11, 0.1);
      osc('sine', 880, 880, now + 0.1, 0.34, 0.1);
    } else if (type === 'wrong') {
      osc('sawtooth', 190, 140, now, 0.2, 0.08);
      osc('sawtooth', 150, 110, now + 0.16, 0.28, 0.08);
    } else if (type === 'shock') {
      osc('sawtooth', 620, 95, now, 0.42, 0.09);
    } else if (type === 'drumroll') {
      for (let i = 0; i < 14; i++) {
        osc('triangle', 120 + (i % 2) * 25, 90, now + i * 0.062, 0.05, 0.07);
      }
      osc('triangle', 523.25, 783.99, now + 0.92, 0.34, 0.1);
    } else if (type === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => osc('triangle', f, f, now + i * 0.07, 0.32, 0.09));
    }
  } catch (e) {}
}

// =========================================================================
// FLOATING EMOJI REACTIONS (Fixed reload replay flood bug!)
// =========================================================================
let lastSeenReactionId = Date.now(); // Never replay historical reactions on reload!

function sendReaction(emoji, playerName) {
  spawnFloatingReaction(emoji, playerName);
  playSfx('click');
  const ts = Date.now();
  lastSeenReactionId = ts;
  if (typeof broadcastLocal === 'function') {
    broadcastLocal({ type: 'REACTION', emoji, name: playerName, ts });
  }
  if (state.fbUrl && typeof fbWritePath === 'function') {
    const key = `${ts}_${Math.floor(Math.random() * 1000)}`;
    fbWritePath(`reactions/${key}`, { emoji, name: playerName, ts });
  }
}

function spawnFloatingReaction(emoji, name) {
  const layer = document.getElementById('reaction-layer');
  if (!layer) return;
  const el = document.createElement('div');
  el.className = 'floating-reaction';
  el.style.left = `${14 + Math.random() * 70}%`;
  el.innerHTML = `<span class="text-3xl drop-shadow-md">${esc(emoji)}</span><span class="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style="background: var(--bg-surface); border: 1px solid var(--border); color: var(--text-secondary);">${esc(name || '')}</span>`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

function compressImageFile(file, callback) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const maxW = 900;
      let w = img.width, h = img.height;
      if (w > maxW) { h = Math.round(h * (maxW / w)); w = maxW; }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      callback(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}
