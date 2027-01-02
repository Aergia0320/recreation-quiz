// =========================================================================
// 08. TV BOARD DISPLAY (?role=board) — STRICT 100vh NO-SCROLL SHOW SCREEN
// =========================================================================

function renderBoardApp() {
  const ranked = getRankedTeams();
  const rankMap = {};
  ranked.forEach((t, i) => { rankMap[t.key] = i + 1; });
  const mult = state.gameConfig.rules.roundMultiplier || 1;
  const modeKey = state.activeTab === 'topic' ? 'topic' : 'random';

  let stageHtml = '';
  if (state.tvAwardsActive) {
    stageHtml = renderBoardAwardsStage(ranked);
  } else if (state.activeTab === 'lobby') {
    stageHtml = renderBoardLobbyStage();
  } else if (state.activeTab === 'topic') {
    stageHtml = renderBoardTopicStage();
  } else {
    stageHtml = renderBoardRandomStage();
  }

  return `
    <div class="tv-shell">
      <!-- COMPACT HIGH-CONTRAST TOP SCOREBOARD (~68px) -->
      <div class="tv-topbar">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg" style="background:var(--accent-soft); border:2px solid var(--accent-border); color:var(--accent);">✦</div>
          <div>
            <div class="font-serif-kr font-black text-lg leading-none tracking-tight">QUIZ ATELIER</div>
            <div class="font-mono-kr text-xs font-bold mt-0.5" style="color:var(--text-muted);">
              ROOM #${esc(state.roomCode)} · ${state.activeTab === 'topic' ? '주제 퀴즈' : state.activeTab === 'lobby' ? '대기실' : `ROUND #${state.roundSeq}`}
            </div>
          </div>
        </div>

        <!-- 3 High-Contrast Team Score Pills (Coral / Sky / Violet) -->
        <div class="grid grid-cols-3 gap-3 max-w-3xl mx-auto w-full">
          ${['A', 'B', 'C'].map(tk => {
            const t = state.teams[tk];
            const tc = TEAM_COLORS[tk];
            const r = rankMap[tk];
            const isDbl = (modeKey === 'topic' ? state.topicActiveDoubleTeams : state.activeDoubleTeams).includes(tk);
            const isSh = (modeKey === 'topic' ? state.topicActiveShieldTeams : state.activeShieldTeams).includes(tk);
            const snipeT = (modeKey === 'topic' ? state.topicSnipePairs : state.snipePairs)[tk];
            const isBounty = modeKey === 'random' && state.bountyTargetTeam === tk;
            const aceP = modeKey === 'random' && state.acePicks[tk] ? getPlayerById(state.acePicks[tk]) : null;
            return `
              <div class="surface-card rounded-2xl px-4 py-2 flex items-center justify-between gap-2" style="border: 2px solid ${tc.hex}; background: linear-gradient(135deg, ${tc.soft}, var(--bg-surface));">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="font-mono-kr text-[11px] font-black px-1.5 py-0.5 rounded" style="background:${tc.hex}; color:#0D0C0B;">${r}위</span>
                    <span class="font-black text-base xl:text-lg truncate">${esc(t.name)}</span>
                  </div>
                  <div class="flex items-center gap-1 mt-0.5 flex-wrap">
                    ${isBounty ? `<span class="text-[10px] font-black px-1.5 rounded" style="background:var(--crimson); color:#fff;">💰현상금</span>` : ''}
                    ${isDbl ? `<span class="text-[10px] font-black px-1.5 rounded" style="background:var(--amber); color:#111;">⚡×${state.gameConfig.skillParams.doubleMultiplier}</span>` : ''}
                    ${isSh ? `<span class="text-[10px] font-black px-1.5 rounded" style="background:var(--correct); color:#081c15;">🛡️쉴드</span>` : ''}
                    ${snipeT ? `<span class="text-[10px] font-black px-1.5 rounded" style="background:var(--crimson); color:#fff;">🎯${esc(state.teams[snipeT].name)}</span>` : ''}
                    ${aceP ? `<span class="text-[10px] font-black px-1.5 rounded" style="background:var(--accent); color:#fff;">🌟${esc(aceP.name)}</span>` : ''}
                  </div>
                </div>
                <div class="font-mono-kr font-black text-2xl xl:text-3xl shrink-0" style="color:${tc.hex};">${t.score}</div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Status Badges Right -->
        <div class="flex items-center gap-2">
          ${mult > 1 ? `<div class="px-3 py-1.5 rounded-xl font-mono-kr font-black text-sm animate-pulse" style="background:var(--crimson); color:#fff;">🔥 ×${mult} 파이널</div>` : ''}
          <div class="px-3 py-1.5 rounded-xl surface-inset font-mono-kr text-xs font-bold" style="color:var(--text-secondary);">
            ${state.fbUrl && fbConnected ? '🟢 LIVE' : '🟡 LOCAL'}
          </div>
        </div>
      </div>

      <!-- LIVE TOP-5 CONTRIBUTION BAR (Gameplay Only, Compact No-Scroll!) -->
      ${(() => {
        if (state.tvAwardsActive || state.activeTab === 'lobby' || !(state.players || []).length) return '';
        const top5 = [...state.players]
          .filter(p => (p.score || 0) > 0 || (p.correctCount || 0) > 0)
          .sort((a, b) => (b.score || 0) - (a.score || 0) || (b.correctCount || 0) - (a.correctCount || 0))
          .slice(0, 5);
        if (!top5.length) return '';
        const medals = ['🥇', '🥈', '🥉', '4', '5'];
        return `
          <div class="flex items-center justify-center gap-2 px-4 py-1.5 shrink-0 border-b overflow-hidden" style="background:var(--bg-surface); border-color:var(--border);">
            <span class="font-mono-kr text-[11px] font-black shrink-0" style="color:var(--amber);">🌟 실시간 기여 TOP ${top5.length}</span>
            <div class="flex items-center gap-2 overflow-hidden">
              ${top5.map((p, i) => {
                const tc = p.team && TEAM_COLORS[p.team] ? TEAM_COLORS[p.team] : { hex: 'var(--accent)', badgeBg: 'var(--accent-soft)' };
                return `
                  <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black shrink-0" style="background:${tc.badgeBg}; border:1px solid ${tc.hex}66;">
                    <span style="color:${i < 3 ? 'var(--amber)' : 'var(--text-muted)'};">${medals[i]}</span>
                    <span>${esc(p.emoji)} ${esc(p.name)}</span>
                    <span class="font-mono-kr" style="color:${tc.hex};">${p.score || 0}pt</span>
                  </span>
                `;
              }).join('')}
            </div>
          </div>
        `;
      })()}

      <!-- FLEXIBLE 100vh NO-SCROLL STAGE -->
      <div class="tv-stage">
        ${stageHtml}
      </div>
    </div>
  `;
}

// ---- TV BOARD: LOBBY (LARGE QR + LIVE AVATARS + SNAKE DRAFT + TEAM NAMING) ----
function renderBoardLobbyStage() {
  const stage = state.lobbyStage || 'checkin';
  if (stage === 'draft') {
    const curTk = getCurrentDraftTeam();
    const unassigned = state.players.filter(p => !p.team);
    return `
      <div class="h-full flex flex-col gap-4 overflow-hidden">
        <div class="surface-card rounded-3xl px-6 py-4 flex items-center justify-between" style="border: 3px solid ${TEAM_COLORS[curTk].hex};">
          <div class="font-black text-2xl xl:text-3xl" style="color:${TEAM_COLORS[curTk].hex};">🎯 스네이크 드래프트 · 현재 지명: ${esc(state.teams[curTk].name)}!</div>
          <div class="font-mono-kr text-lg font-bold" style="color:var(--text-secondary);">남은 선수 ${unassigned.length}명</div>
        </div>
        <div class="grid grid-cols-3 gap-4 flex-1 min-h-0">
          ${['A', 'B', 'C'].map(tk => {
            const members = getTeamMembers(tk);
            const tc = TEAM_COLORS[tk];
            return `
              <div class="surface-card rounded-3xl p-5 flex flex-col gap-3 overflow-hidden" style="border-top: 6px solid ${tc.hex};">
                <div class="flex items-center justify-between">
                  <span class="font-black text-2xl" style="color:${tc.hex};">${esc(state.teams[tk].name)}</span>
                  <span class="font-mono-kr text-base font-bold">${members.length}/4</span>
                </div>
                <div class="grid grid-cols-1 gap-2 flex-1 content-start">
                  ${members.map(m => `
                    <div class="surface-inset rounded-2xl px-4 py-3 flex items-center gap-3 text-xl font-bold animate-badge-pop">
                      <span class="text-2xl">${esc(m.emoji)}</span>
                      <span>${esc(m.name)}</span>
                      ${state.teams[tk].leaderId === m.id ? `<span class="ml-auto text-base" style="color:var(--amber);">👑 팀장</span>` : ''}
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="surface-card rounded-2xl px-5 py-3 flex items-center gap-3 overflow-hidden">
          <span class="font-bold text-sm shrink-0" style="color:var(--text-muted);">대기 선수:</span>
          <div class="flex flex-wrap gap-2">
            ${unassigned.map(p => `<span class="surface-inset px-3 py-1.5 rounded-xl font-bold text-base">${esc(p.emoji)} ${esc(p.name)}</span>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (stage === 'naming') {
    return `
      <div class="h-full flex flex-col items-center justify-center gap-6">
        <h1 class="font-serif-kr font-black text-4xl xl:text-5xl">✨ 각 팀의 이름을 정해주세요!</h1>
        <div class="grid grid-cols-3 gap-6 w-full max-w-5xl">
          ${['A', 'B', 'C'].map(tk => {
            const tc = TEAM_COLORS[tk];
            const members = getTeamMembers(tk);
            return `
              <div class="surface-card rounded-3xl p-6 text-center space-y-4" style="border: 3px solid ${tc.hex};">
                <div class="font-mono-kr text-sm font-bold" style="color:${tc.hex};">${tc.short} ${state.teamNameConfirmed[tk] ? '✅ 확정' : '⏳ 입력 중...'}</div>
                <div class="font-black text-3xl xl:text-4xl">${esc(state.teams[tk].name)}</div>
                <div class="flex flex-wrap justify-center gap-2 pt-2">
                  ${members.map(m => `<span class="surface-inset px-3 py-1 rounded-full text-sm font-bold">${esc(m.emoji)} ${esc(m.name)}</span>`).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // Default: Check-in with LARGE TV QR + Live Avatar Wall!
  return `
    <div class="h-full grid grid-cols-[360px_1fr] xl:grid-cols-[420px_1fr] gap-6 items-stretch overflow-hidden">
      <div class="surface-card rounded-3xl p-6 flex flex-col items-center justify-center text-center gap-4" style="border: 2px solid var(--accent-border);">
        <span class="stamp-badge text-sm" style="color:var(--accent);">SCAN TO JOIN · #${esc(state.roomCode)}</span>
        <h2 class="font-black text-2xl xl:text-3xl leading-tight">스마트폰으로 스캔해서<br/>지금 입장하세요!</h2>
        <div id="board-lobby-qr" class="bg-white p-4 rounded-2xl shadow-xl inline-flex items-center justify-center"></div>
        <div class="text-xs font-mono-kr break-all opacity-70 max-w-xs">${esc(getInviteUrl())}</div>
      </div>
      <div class="surface-card rounded-3xl p-6 flex flex-col gap-4 overflow-hidden">
        <div class="flex items-center justify-between">
          <h2 class="font-black text-2xl xl:text-3xl">👋 입장 완료 참가자 <span class="font-mono-kr" style="color:var(--accent);">${state.players.length} / 12</span></h2>
          <span class="tag-pill text-sm font-bold">다른 팀끼리 교차 착석! 🤫</span>
        </div>
        <div class="grid grid-cols-3 xl:grid-cols-4 gap-3 flex-1 content-start overflow-hidden">
          ${state.players.length === 0 ? `
            <div class="col-span-full flex items-center justify-center h-64 text-xl font-bold" style="color:var(--text-muted);">왼쪽 QR 코드를 스캔하면 참가자가 실시간으로 등장합니다!</div>
          ` : state.players.map(p => {
            const tc = p.team ? TEAM_COLORS[p.team] : null;
            return `
              <div class="surface-inset rounded-2xl p-4 flex items-center gap-3 animate-badge-pop" style="${tc ? `border: 2px solid ${tc.hex};` : ''}">
                <span class="text-3xl">${esc(p.emoji)}</span>
                <div class="min-w-0">
                  <div class="font-black text-lg truncate">${esc(p.name)}</div>
                  <div class="text-xs font-bold" style="color:${tc ? tc.hex : 'var(--text-muted)'};">${tc ? esc(state.teams[p.team].name) : '배정 대기'}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

// ---- TV BOARD: RANDOM QUIZ (Draft / Ace Prep / Question+Reading / Selector Badges / Answer+SVG) ----
function renderBoardRandomStage() {
  const phase = state.phase || 'draft';

  if (phase === 'draft') {
    const cands = (state._remoteSafeCandidates && state._remoteSafeCandidates.length)
      ? state._remoteSafeCandidates
      : (state.draftCandidates || []).map(id => getQuestionById(id)).filter(Boolean);
    const counts = getVoteCounts();
    const totalV = Object.values(counts).reduce((a, b) => a + b, 0);
    const maxV = Math.max(1, ...Object.values(counts));
    const cols = cands.length <= 3 ? 'grid-cols-3' : cands.length === 4 ? 'grid-cols-4' : 'grid-cols-5';

    return `
      <div class="h-full flex flex-col justify-between gap-4 overflow-hidden">
        <div class="text-center">
          <span class="stamp-badge text-sm" style="color:var(--accent);">NEXT QUESTION VOTE · ${totalV}표 참여</span>
          <h1 class="font-black text-3xl xl:text-4xl mt-1">다음에 풀고 싶은 카드를 폰에서 투표하세요!</h1>
        </div>
        <div class="grid ${cols} gap-4 flex-1 min-h-0 items-stretch">
          ${cands.map(c => {
            const v = counts[c.id] || 0;
            const pct = totalV > 0 ? Math.round((v / totalV) * 100) : 0;
            const leading = totalV > 0 && v === maxV;
            return `
              <div data-draft-card="${c.id}" class="mystery-card rounded-3xl p-5 flex flex-col justify-between ${leading ? 'is-leading' : ''}">
                <div class="space-y-3">
                  <div class="flex items-center justify-between gap-1">
                    <span class="tag-pill text-sm font-bold">${esc(c.domain)}</span>
                    <span class="px-2.5 py-0.5 rounded-full text-sm font-black" style="${diffBadgeStyle(c.diff)}">${esc(c.diff)}</span>
                  </div>
                  <div class="font-black text-2xl xl:text-3xl leading-snug break-keep pt-2">${esc(c.teaser || c.domain)}</div>
                  <div class="flex flex-wrap gap-1.5 pt-1">
                    ${(c.tags || []).slice(0, 5).map(tg => `<span class="tag-pill text-xs xl:text-sm font-semibold">#${esc(tg)}</span>`).join('')}
                  </div>
                </div>
                <div class="space-y-2 pt-3 border-t" style="border-color:var(--border);">
                  <div class="flex items-baseline justify-between">
                    <span class="font-mono-kr font-black text-3xl" style="color:var(--accent);">${v}표</span>
                    <span class="font-mono-kr text-base font-bold" style="color:var(--text-secondary);">${pct}%</span>
                  </div>
                  <div class="h-3 rounded-full overflow-hidden" style="background:var(--bg-surface-2);">
                    <div class="h-full rounded-full transition-all duration-300" style="width:${pct}%; background:var(--accent);"></div>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (phase === 'ace_prep') {
    const pc = state._remotePendingCandidate || getQuestionById(state.pendingQId);
    const bTarget = state.bountyTargetTeam;
    return `
      <div class="h-full flex flex-col items-center justify-center gap-6 overflow-hidden">
        <div class="text-center space-y-2">
          <span class="stamp-badge text-base" style="color:var(--amber);">🌟 공개 에이스 지목 타임</span>
          <h1 class="font-black text-4xl xl:text-5xl">${pc ? esc(pc.teaser || pc.domain) : '곧 문제가 공개됩니다!'}</h1>
          ${pc ? `<div class="flex items-center justify-center gap-2 pt-1"><span class="tag-pill text-base font-bold">${esc(pc.domain)}</span><span class="px-3 py-1 rounded-full text-base font-black" style="${diffBadgeStyle(pc.diff)}">난이도 ${esc(pc.diff)}</span></div>` : ''}
          ${bTarget ? `<div class="inline-block mt-2 px-5 py-2 rounded-2xl text-lg font-black animate-pulse" style="background:var(--crimson); color:#fff;">💰 현상금 라운드! ${esc(state.teams[bTarget].name)}을 이기면 ${state.gameConfig.rules.bountyStealPts}점 직접 강탈!</div>` : ''}
        </div>
        <div class="grid grid-cols-3 gap-6 w-full max-w-5xl">
          ${['A', 'B', 'C'].map(tk => {
            const tc = TEAM_COLORS[tk];
            const aceP = state.acePicks[tk] ? getPlayerById(state.acePicks[tk]) : null;
            return `
              <div class="surface-card rounded-3xl p-6 text-center space-y-3" style="border: 3px solid ${tc.hex};">
                <div class="font-black text-xl" style="color:${tc.hex};">${esc(state.teams[tk].name)} 에이스</div>
                ${aceP ? `
                  <div class="text-6xl animate-badge-pop">${esc(aceP.emoji)}</div>
                  <div class="font-black text-3xl">🌟 ${esc(aceP.name)}</div>
                  <div class="text-sm font-bold" style="color:var(--amber);">정답 시 개인 점수 ×${state.gameConfig.rules.aceMultiplier}배!</div>
                ` : `
                  <div class="text-5xl opacity-30 py-3">❓</div>
                  <div class="text-base font-bold" style="color:var(--text-muted);">폰에서 에이스 지목 대기...</div>
                `}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  const q = state._remoteCurrentQ || getQuestionById(state.currentQId);
  if (!q) return `<div class="h-full flex items-center justify-center text-2xl font-bold" style="color:var(--text-muted);">다음 라운드를 준비 중입니다...</div>`;

  // Reading Time Screen (Passage ONLY -> auto-opens options!)
  if (phase === 'question' && !state.optionsOpened) {
    const rem = state.optionsOpenAt ? Math.max(0, Math.ceil((state.optionsOpenAt - Date.now()) / 1000)) : 0;
    return `
      <div class="h-full flex flex-col justify-between surface-card rounded-3xl p-8 xl:p-12 overflow-hidden" style="border: 2px solid var(--accent-border);">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="tag-pill text-base font-black">${esc(q.domain)}</span>
            <span class="px-3 py-1 rounded-full text-base font-black" style="${diffBadgeStyle(q.diff)}">${esc(q.diff)}</span>
          </div>
          <span class="stamp-badge text-base" style="color:var(--amber);">📖 READING TIME</span>
        </div>
        <div class="flex-1 flex items-center justify-center px-4">
          <div class="tv-q-text text-center" style="font-size: clamp(1.85rem, 3.1vw, 3.1rem);">${esc(q.q)}</div>
        </div>
        <div class="space-y-2">
          <div class="flex items-center justify-between text-lg font-black" style="color:var(--amber);">
            <span>먼저 문제를 끝까지 읽어보세요!</span>
            <span id="board-reading-sec" class="font-mono-kr text-2xl">${rem}초 후 선지 오픈</span>
          </div>
          <div class="h-3 rounded-full overflow-hidden" style="background:var(--bg-surface-2);">
            <div id="board-reading-bar" class="h-full rounded-full transition-all duration-200" style="width:100%; background:var(--amber);"></div>
          </div>
        </div>
      </div>
    `;
  }

  // Options Open / Selector Reveal / Answer Reveal — Strictly Fits 100vh!
  const subs = state.playerSubmissions || {};
  const byOpt = [[], [], [], []];
  Object.entries(subs).forEach(([pid, s]) => {
    const p = getPlayerById(pid);
    if (p && s && s.optIdx != null && byOpt[s.optIdx]) byOpt[s.optIdx].push(p);
  });
  const totalAssigned = state.players.filter(p => p.team).length;
  const submittedCnt = Object.keys(subs).length;
  const timeRem = state.timerEndsAt ? Math.max(0, Math.ceil((state.timerEndsAt - Date.now()) / 1000)) : null;
  const expSrc = phase === 'answer_reveal' ? resolveExpImgSrc(q) : '';
  const qFontSize = q.q.length > 105 ? 'clamp(1.25rem, 1.9vw, 1.85rem)' : 'clamp(1.45rem, 2.3vw, 2.2rem)';

  return `
    <div class="h-full flex flex-col gap-3 overflow-hidden">
      <!-- Question Header + Timer -->
      <div class="surface-card rounded-3xl px-6 py-4 flex flex-col gap-2.5 shrink-0">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <span class="tag-pill text-sm font-black">${esc(q.domain)}</span>
            <span class="px-2.5 py-0.5 rounded-full text-sm font-black" style="${diffBadgeStyle(q.diff)}">${esc(q.diff)}</span>
            ${phase === 'selector_reveal' ? `<span class="px-3 py-0.5 rounded-full text-sm font-black animate-pulse" style="background:var(--accent); color:#fff;">👀 선택자 전격 공개!</span>` : ''}
            ${phase === 'answer_reveal' ? `<span class="px-3 py-0.5 rounded-full text-sm font-black" style="background:var(--correct); color:#081c15;">✨ 정답 공개</span>` : ''}
          </div>
          <div class="flex items-center gap-3">
            ${phase === 'question' ? `
              <div class="flex items-center gap-2 text-sm font-mono-kr font-bold">
                ${['A', 'B', 'C'].map(tk => {
                  const m = getTeamMembers(tk);
                  const d = m.filter(x => subs[x.id]).length;
                  return `<span class="px-2 py-0.5 rounded-lg" style="background:${TEAM_COLORS[tk].badgeBg}; color:${TEAM_COLORS[tk].hex};">${esc(state.teams[tk].name)} ${d}/${m.length}</span>`;
                }).join('')}
                <span style="color:var(--text-muted);">(${submittedCnt}/${totalAssigned})</span>
              </div>
              ${timeRem !== null ? `<span id="timer-sec-text" class="font-mono-kr font-black text-2xl px-3 py-0.5 rounded-xl" style="background:${timeRem <= 10 ? 'var(--crimson-soft)' : 'var(--bg-surface-2)'}; color:${timeRem <= 10 ? 'var(--crimson)' : 'var(--amber)'};">⏱ ${timeRem}s</span>` : ''}
            ` : ''}
          </div>
        </div>
        ${phase === 'question' && state.timerEndsAt ? `
          <div class="h-2 rounded-full overflow-hidden" style="background:var(--bg-surface-2);">
            <div id="timer-progress-bar" class="h-full rounded-full transition-all" style="width:100%; background:var(--accent);"></div>
          </div>
        ` : ''}
        <div class="tv-q-text" style="font-size:${qFontSize};">${esc(q.q)}</div>
        ${state.hintOpened && q.hint && phase !== 'answer_reveal' ? `
          <div class="rounded-xl px-4 py-2 text-base xl:text-lg font-bold flex items-center gap-2 animate-enter" style="background:var(--amber-soft); border:1.5px solid var(--amber-border); color:var(--amber);">
            <span>💡 HINT:</span><span style="color:var(--text-primary);">${esc(q.hint)}</span>
          </div>
        ` : ''}
      </div>

      <!-- 2x2 OPTIONS GRID (With Selector Name Badges on Reveal!) -->
      <div class="grid grid-cols-2 gap-2.5 ${phase === 'answer_reveal' ? 'flex-[0.82]' : 'flex-1'} min-h-0">
        ${q.opts.map((opt, idx) => {
          const isElim = state.eliminatedOpts.includes(idx);
          const isAns = phase === 'answer_reveal' && idx === q.ansIdx;
          const isDim = phase === 'answer_reveal' && idx !== q.ansIdx;
          const pickers = (phase === 'selector_reveal' || phase === 'answer_reveal') ? byOpt[idx] : [];
          return `
            <div class="surface-card tv-opt-card ${phase === 'answer_reveal' ? 'px-4 py-2' : 'px-5 py-3.5'} ${isElim ? 'tv-opt-eliminated' : ''} ${isAns ? 'tv-opt-correct' : ''} overflow-hidden"
              style="${isDim ? 'opacity:0.4;' : ''} border-color:${isAns ? 'var(--correct)' : 'var(--border-strong)'};">
              <div class="flex items-center gap-2.5">
                <span class="font-mono-kr font-black ${phase === 'answer_reveal' ? 'text-xl xl:text-2xl' : 'text-2xl xl:text-3xl'} shrink-0" style="color:${isAns ? 'var(--correct)' : 'var(--accent)'};">${CIRCLES[idx]}</span>
                <span class="font-bold leading-snug break-keep flex-1" style="font-size: ${phase === 'answer_reveal' ? 'clamp(0.95rem, 1.3vw, 1.25rem)' : 'clamp(1.1rem, 1.65vw, 1.55rem)'};">${esc(opt)}</span>
                ${isAns ? `<span class="px-2.5 py-0.5 rounded-xl font-black text-sm shrink-0" style="background:var(--correct); color:#081c15;">정답 ✓</span>` : ''}
              </div>
              ${pickers.length ? `
                <div class="flex flex-wrap gap-1 mt-1.5 pt-1.5 border-t" style="border-color:var(--border);">
                  ${pickers.map(p => `
                    <span class="px-2 py-0.5 rounded-full ${phase === 'answer_reveal' ? 'text-xs' : 'text-sm xl:text-base'} font-black animate-badge-pop"
                      style="background:${TEAM_COLORS[p.team].hex}; color:#0D0C0B;">
                      ${esc(p.emoji)} ${esc(p.name)}
                    </span>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <!-- ANSWER REVEAL BOTTOM PANEL: EXPLANATION + SVG EXPLANATION IMAGE + SCORE DELTAS -->
      ${phase === 'answer_reveal' ? `
        <div class="surface-card rounded-3xl px-5 py-3.5 flex-[1.12] min-h-0 grid ${expSrc ? 'grid-cols-[1.2fr_1fr]' : 'grid-cols-1'} gap-4 items-stretch overflow-hidden" style="border: 2px solid var(--correct-border);">
          <div class="flex flex-col justify-between h-full min-h-0 gap-2 overflow-hidden">
            <div class="space-y-1 overflow-hidden">
              <div class="text-xs font-black" style="color:var(--correct);">📖 해설</div>
              <p class="font-semibold leading-snug break-keep" style="font-size: clamp(0.92rem, 1.2vw, 1.18rem); color:var(--text-primary);">${esc(q.exp)}</p>
            </div>
            ${state.lastRoundSummary ? `
              <div class="grid grid-cols-3 gap-2 pt-2 border-t shrink-0" style="border-color:var(--border);">
                ${['A', 'B', 'C'].map(tk => {
                  const tr = state.lastRoundSummary.teams[tk];
                  const tc = TEAM_COLORS[tk];
                  return `
                    <div class="surface-inset rounded-xl px-3 py-1.5 flex items-center justify-between">
                      <span class="font-bold text-xs xl:text-sm truncate" style="color:${tc.hex};">${esc(state.teams[tk].name)}</span>
                      <span class="font-mono-kr font-black text-base xl:text-lg animate-score-bump" style="color:${tr.total > 0 ? 'var(--correct)' : tr.total < 0 ? 'var(--crimson)' : 'var(--text-muted)'};">${tr.total >= 0 ? '+' : ''}${tr.total}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </div>
          ${expSrc ? `
            <div class="h-full min-h-0 flex items-center justify-center overflow-hidden rounded-2xl p-1.5" style="background:#191816; border:1px solid var(--border);">
              <img src="${esc(expSrc)}" alt="해설 도해" class="max-h-full max-w-full object-contain rounded-xl" />
            </div>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

// ---- TV BOARD: TOPIC QUIZ (19-Card Grid / Setup / 2-Card Rep Vote / Play / Summary) ----
function renderBoardTopicStage() {
  const tp = state.topicPhase || 'grid';
  const pickTeam = state.topicPickTurnTeam || 'A';
  if (tp === 'grid') {
    const topics = state._remoteTopicCatalog || getAllTopicsList();
    const done = new Set((state.topicCompletedIds || []).map(String));
    return `
      <div class="h-full flex flex-col gap-3 overflow-hidden">
        <div class="flex items-center justify-between gap-4 px-2">
          <div>
            <span class="stamp-badge text-sm" style="color:var(--accent);">🔥 고인물 주제 퀴즈 · ${topics.length}개 분야 · 14문항 중 8장 추출 → 4라운드</span>
            <h1 class="font-black text-3xl xl:text-4xl mt-0.5">도전할 주제를 선택하세요!</h1>
          </div>
          <div class="surface-card rounded-2xl px-5 py-2.5 text-center shrink-0" style="border: 2.5px solid ${TEAM_COLORS[pickTeam].hex};">
            <div class="text-xs font-bold" style="color:var(--text-muted);">🎯 이번 주제 선택권</div>
            <div class="font-black text-2xl xl:text-3xl" style="color:${TEAM_COLORS[pickTeam].hex};">${esc(state.teams[pickTeam].name)}</div>
          </div>
        </div>
        <div class="grid grid-cols-5 ${topics.length > 20 ? 'grid-rows-5' : 'grid-rows-4'} gap-3 flex-1 min-h-0">
          ${topics.slice(0, 25).map(t => {
            const isDone = done.has(String(t.id));
            return `
              <div class="surface-card rounded-2xl p-3 flex flex-col items-center justify-center text-center gap-1 ${isDone ? 'opacity-45' : ''}" style="border-color:${isDone ? 'var(--correct-border)' : 'var(--border-strong)'};">
                <span class="text-3xl xl:text-4xl">${t.icon}</span>
                <div class="font-black text-base xl:text-lg leading-tight">${esc(t.name)}</div>
                <div class="text-[11px] font-bold" style="color:${isDone ? 'var(--correct)' : 'var(--text-muted)'};">${isDone ? '✓ 완료' : esc(t.cat)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  const info = getTopicInfo(state.topicActiveId);
  const curQ = getCurrentTopicQuestion();
  const roundNum = Math.min((state.topicPlayedCount || 0) + 1, state.topicMaxRounds || 4);
  const maxRounds = state.topicMaxRounds || 4;

  if (tp === 'setup') {
    const bets = Object.values(state.topicBets || {});
    return `
      <div class="h-full flex flex-col items-center justify-center gap-6 overflow-hidden">
        <div class="text-center space-y-2">
          <div class="text-6xl">${info.icon}</div>
          <h1 class="font-black text-4xl xl:text-5xl">${esc(info.name)} · ${roundNum}/${maxRounds} 라운드</h1>
          <div class="flex items-center justify-center gap-2 flex-wrap">
            <span class="tag-pill text-base font-bold">출전 대표 3인 ➔ 2지선다 문제 투표!</span>
            <span class="tag-pill text-base font-bold" style="color:var(--amber);">비출전 9명 = 🎯 정답자 예측 픽 (${bets.length}명 참여)</span>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-6 w-full max-w-5xl">
          ${['A', 'B', 'C'].map(tk => {
            const tc = TEAM_COLORS[tk];
            const e = state.topicEntries[tk] || { role: 'compete' };
            const rep = e.playerId ? getPlayerById(e.playerId) : null;
            return `
              <div class="surface-card rounded-3xl p-6 text-center space-y-3" style="border: 3px solid ${tc.hex};">
                <div class="font-black text-xl" style="color:${tc.hex};">${esc(state.teams[tk].name)}</div>
                ${e.role === 'compete' && rep ? `
                  <div class="text-6xl">${esc(rep.emoji)}</div>
                  <div class="font-black text-3xl">${esc(rep.name)} 출전!</div>
                  <div class="text-sm font-bold" style="color:var(--text-secondary);">🔍 검색은 스킬 찬스 발동 시 오픈</div>
                ` : `
                  <div class="text-5xl py-2">🎯</div>
                  <div class="font-black text-2xl" style="color:var(--amber);">전원 정답자 예측!</div>
                `}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (tp === 'vote') {
    const pair = getTopicVotePairObjs();
    const votes = state.topicRepVotes || {};
    return `
      <div class="h-full flex flex-col justify-between gap-5 overflow-hidden">
        <div class="text-center space-y-1">
          <span class="stamp-badge text-base" style="color:var(--accent);">🗳️ ${esc(info.name)} · ${roundNum}/${maxRounds}R · 출전 대표 3인 2지선다 투표</span>
          <h1 class="font-black text-4xl xl:text-5xl">어느 문제를 풀 것인가?</h1>
          <p class="text-lg font-bold" style="color:var(--text-secondary);">출전 대표 3인이 폰에서 유리한 영역에 투표 중! (동점 시 ${esc(state.teams[pickTeam].name)} 우선)</p>
        </div>
        <div class="grid grid-cols-2 gap-6 flex-1 min-h-0">
          ${pair.map((c, idx) => {
            const voters = ['A', 'B', 'C'].filter(tk => votes[tk] === c.id);
            const d = getTopicDiff(c);
            return `
              <div class="surface-card rounded-3xl p-8 flex flex-col justify-between text-center ${voters.length >= 2 ? 'tv-opt-correct' : ''}" style="border: 3px solid ${voters.length >= 2 ? 'var(--accent)' : 'var(--border-strong)'};">
                <div class="flex items-center justify-between">
                  <span class="font-mono-kr font-black text-2xl px-3 py-1 rounded-xl" style="background:var(--accent-soft); color:var(--accent);">후보 ${idx === 0 ? 'A' : 'B'}</span>
                  <span class="px-4 py-1 rounded-full text-xl font-black" style="${diffBadgeStyle(d)}">${d}</span>
                </div>
                <div class="py-5 space-y-3">
                  <div class="text-sm font-bold" style="color:var(--text-muted);">${info.icon} ${esc(info.name)} 세부 영역</div>
                  <div class="font-black text-4xl xl:text-5xl leading-tight break-keep">${esc(c.sub)}</div>
                  ${(c.tags || []).length ? `<div class="flex flex-wrap justify-center gap-1.5 pt-1">${(c.tags || []).slice(0, 5).map(tg => `<span class="tag-pill text-xs xl:text-sm font-bold">#${esc(tg)}</span>`).join('')}</div>` : ''}
                </div>
                <div class="space-y-2 pt-4 border-t" style="border-color:var(--border);">
                  <div class="font-mono-kr font-black text-3xl" style="color:var(--accent);">${voters.length}표</div>
                  <div class="flex flex-wrap justify-center gap-2 min-h-[36px]">
                    ${voters.map(tk => {
                      const rep = getPlayerById(state.topicEntries[tk] && state.topicEntries[tk].playerId);
                      return `<span class="px-4 py-1 rounded-full text-lg font-black animate-badge-pop" style="background:${TEAM_COLORS[tk].hex}; color:#0D0C0B;">${rep ? `${esc(rep.emoji)} ${esc(rep.name)}` : esc(state.teams[tk].name)}</span>`;
                    }).join('')}
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (tp === 'summary') {
    return `
      <div class="h-full flex flex-col items-center justify-center gap-5 text-center">
        <div class="text-7xl">${info.icon}</div>
        <h1 class="font-serif-kr font-black text-5xl">${esc(info.name)} 4라운드 완주!</h1>
        <p class="text-2xl font-black" style="color:${TEAM_COLORS[pickTeam].hex};">🎯 다음 주제 선택권 ➔ ${esc(state.teams[pickTeam].name)}!</p>
      </div>
    `;
  }

  if (!curQ) return '';
  const curDiff = getTopicDiff(curQ);
  const searchTeams = state.topicActiveSearchTeams || [];

  if (tp === 'question' && !state.topicOptionsOpened) {
    const rem = state.topicOptionsOpenAt ? Math.max(0, Math.ceil((state.topicOptionsOpenAt - Date.now()) / 1000)) : 0;
    return `
      <div class="h-full flex flex-col justify-between surface-card rounded-3xl p-10 overflow-hidden" style="border:2px solid var(--accent-border);">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2"><span class="text-2xl">${info.icon}</span><span class="font-black text-xl">${esc(info.name)} (${roundNum}/${maxRounds}R)</span><span class="px-3 py-1 rounded-full text-base font-black" style="${diffBadgeStyle(curDiff)}">${curDiff}</span></div>
          <span class="stamp-badge text-base" style="color:var(--amber);">📖 READING ${rem}s</span>
        </div>
        <div class="flex-1 flex items-center justify-center"><div class="tv-q-text text-center" style="font-size: clamp(1.9rem, 3vw, 3rem);">${esc(curQ.q)}</div></div>
        <div class="text-center font-mono-kr text-xl font-black" style="color:var(--amber);">곧 선지가 열립니다...</div>
      </div>
    `;
  }

  const byOpt = [[], [], [], []];
  if (tp === 'selector_reveal' || tp === 'answer_reveal') {
    ['A', 'B', 'C'].forEach(tk => {
      const e = state.topicEntries[tk];
      if (e && e.role === 'compete' && e.optIdx != null) {
        const rep = getPlayerById(e.playerId);
        byOpt[e.optIdx].push({ team: tk, name: rep ? rep.name : state.teams[tk].name, emoji: rep ? rep.emoji : TEAM_COLORS[tk].emoji });
      }
    });
  }
  const timeRem = state.topicTimerEndsAt ? Math.max(0, Math.ceil((state.topicTimerEndsAt - Date.now()) / 1000)) : null;

  return `
    <div class="h-full flex flex-col gap-3 overflow-hidden">
      <div class="surface-card rounded-3xl px-6 py-4 space-y-2 shrink-0">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-xl">${info.icon}</span>
            <span class="font-black text-lg">${esc(info.name)} (${roundNum}/${maxRounds}R)</span>
            <span class="px-2.5 py-0.5 rounded-full text-sm font-black" style="${diffBadgeStyle(curDiff)}">${curDiff}</span>
            <span class="tag-pill text-sm font-bold">${esc(curQ.sub)}</span>
            ${searchTeams.map(tk => `<span class="px-2.5 py-0.5 rounded-full text-xs font-black" style="background:${TEAM_COLORS[tk].badgeBg}; color:${TEAM_COLORS[tk].hex};">🔍 ${esc(state.teams[tk].name)} 검색 찬스!</span>`).join('')}
          </div>
          <div class="flex items-center gap-2">
            ${['A', 'B', 'C'].map(tk => {
              const e = state.topicEntries[tk];
              if (!e || e.role !== 'compete') return `<span class="tag-pill text-xs">🎯 ${esc(state.teams[tk].name)}</span>`;
              const rep = getPlayerById(e.playerId);
              return `<span class="px-2.5 py-0.5 rounded-lg text-xs font-black" style="background:${TEAM_COLORS[tk].badgeBg}; color:${TEAM_COLORS[tk].hex};">${rep ? esc(rep.name) : tk} ${e.submitted || e.optIdx != null ? '✅' : '⏳'}</span>`;
            }).join('')}
            ${tp === 'question' && timeRem !== null ? `<span id="timer-sec-text" class="font-mono-kr font-black text-2xl px-3 py-0.5 rounded-xl surface-inset" style="color:${timeRem <= 10 ? 'var(--crimson)' : 'var(--amber)'};">⏱ ${timeRem}s</span>` : ''}
          </div>
        </div>
        <div class="tv-q-text" style="font-size: clamp(1.45rem, 2.3vw, 2.2rem);">${esc(curQ.q)}</div>
        ${state.topicHintOpened && curQ.hint && tp !== 'answer_reveal' ? `
          <div class="rounded-xl px-4 py-2 text-base font-bold" style="background:var(--amber-soft); border:1.5px solid var(--amber-border); color:var(--amber);">💡 ${esc(curQ.hint)}</div>
        ` : ''}
      </div>

      <div class="grid grid-cols-2 gap-3 flex-1 min-h-0">
        ${curQ.opts.map((opt, idx) => {
          const isElim = state.topicEliminatedOpts.includes(idx);
          const isAns = tp === 'answer_reveal' && idx === curQ.ansIdx;
          const isDim = tp === 'answer_reveal' && idx !== curQ.ansIdx;
          return `
            <div class="surface-card tv-opt-card px-5 py-3.5 ${isElim ? 'tv-opt-eliminated' : ''} ${isAns ? 'tv-opt-correct' : ''}" style="${isDim ? 'opacity:0.42;' : ''} border-color:${isAns ? 'var(--correct)' : 'var(--border-strong)'};">
              <div class="flex items-center gap-3">
                <span class="font-mono-kr font-black text-3xl" style="color:${isAns ? 'var(--correct)' : 'var(--accent)'};">${CIRCLES[idx]}</span>
                <span class="font-bold flex-1" style="font-size: clamp(1.15rem, 1.7vw, 1.6rem);">${esc(opt)}</span>
                ${isAns ? `<span class="px-3 py-1 rounded-xl font-black text-base" style="background:var(--correct); color:#081c15;">정답 ✓</span>` : ''}
              </div>
              ${byOpt[idx].length ? `
                <div class="flex flex-wrap gap-1.5 mt-2 pt-2 border-t" style="border-color:var(--border);">
                  ${byOpt[idx].map(p => `<span class="px-3 py-0.5 rounded-full text-base font-black animate-badge-pop" style="background:${TEAM_COLORS[p.team].hex}; color:#0D0C0B;">${esc(p.emoji)} ${esc(p.name)}</span>`).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      ${tp === 'answer_reveal' ? `
        <div class="surface-card rounded-3xl px-6 py-4 space-y-2 shrink-0" style="border:2px solid var(--correct-border);">
          <div class="text-sm font-black" style="color:var(--correct);">📖 해설</div>
          <p class="font-semibold text-lg leading-relaxed">${esc(curQ.exp)}</p>
          ${state.topicLastSummary && state.topicLastSummary.betHits && state.topicLastSummary.betHits.length ? `
            <div class="text-sm font-bold pt-1" style="color:var(--amber);">🎯 정답자 예측 적중: ${state.topicLastSummary.betHits.map(h => `${esc(h.name)}(+${h.pts})`).join(', ')}</div>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

// ---- TV BOARD: FULL-SCREEN FINAL AWARDS CEREMONY (2 Pages, 100vh No-Scroll) ----
function renderBoardAwardsStage(ranked) {
  const prizes = ['🥇 1위 · 우승 상품!', '🥈 2위 · 안전 생존!', '🧹 3위 · 청소 당첨!'];
  const an = computeAwardsAnalytics();
  const page = state.tvAwardsPage === 2 ? 2 : 1;

  if (page === 2) {
    return `
      <div class="h-full flex flex-col justify-between gap-3 overflow-hidden">
        <div class="flex items-center justify-between px-1 shrink-0">
          <div>
            <span class="stamp-badge text-xs" style="color:var(--accent);">📊 PERSONAL ANALYTICS · PAGE 2 / 2</span>
            <h1 class="font-serif-kr font-black text-3xl mt-0.5">전체 개인 성적표 &amp; 분야 기록</h1>
          </div>
          <div class="flex flex-wrap gap-1.5 justify-end max-w-xl">
            ${an.domainPerfects.slice(0, 3).map(d => `<span class="px-2.5 py-1 rounded-full text-xs font-black" style="background:var(--correct-soft); color:var(--correct); border:1px solid var(--correct-border);">💯 ${esc(d.player.name)} · ${esc(d.cat)} ${d.right}/${d.total}</span>`).join('')}
            ${an.domainZeros.slice(0, 3).map(d => `<span class="px-2.5 py-1 rounded-full text-xs font-black" style="background:var(--crimson-soft); color:var(--crimson); border:1px solid var(--crimson-border);">💀 ${esc(d.player.name)} · ${esc(d.cat)} 0/${d.total}</span>`).join('')}
          </div>
        </div>
        <div class="surface-card rounded-3xl p-4 flex-1 min-h-0 overflow-hidden flex flex-col">
          <div class="grid grid-cols-[50px_1.5fr_0.9fr_0.8fr_0.8fr_0.8fr_0.8fr_0.8fr_0.9fr] gap-2 px-3 py-2 text-xs font-black border-b shrink-0" style="color:var(--text-muted); border-color:var(--border);">
            <span>순위</span><span>참가자</span><span>팀</span><span class="text-right">총 기여</span><span class="text-right">정답/제출</span><span class="text-right">정답률</span><span class="text-right">평균속도</span><span class="text-right">최대연승</span><span class="text-right">주제예측</span>
          </div>
          <div class="flex-1 min-h-0 flex flex-col justify-start divide-y overflow-hidden" style="border-color:var(--border);">
            ${an.scoreRanking.slice(0, 12).map((p, idx) => {
              const tc = p.team && TEAM_COLORS[p.team] ? TEAM_COLORS[p.team] : { hex: 'var(--text-muted)' };
              return `
                <div class="grid grid-cols-[50px_1.5fr_0.9fr_0.8fr_0.8fr_0.8fr_0.8fr_0.8fr_0.9fr] gap-2 px-3 items-center flex-1 text-sm xl:text-base font-bold" style="min-height:0; border-color:var(--border);">
                  <span class="font-mono-kr font-black" style="color:${idx < 3 ? 'var(--amber)' : 'var(--text-muted)'};">#${idx + 1}</span>
                  <span class="truncate">${esc(p.emoji)} ${esc(p.name)}</span>
                  <span class="text-xs font-black truncate" style="color:${tc.hex};">${p.team ? esc(state.teams[p.team].name) : '-'}</span>
                  <span class="text-right font-mono-kr font-black" style="color:${tc.hex};">${p.score || 0}</span>
                  <span class="text-right font-mono-kr">${p.correctCount || 0}/${p.totalSubmissions || 0}</span>
                  <span class="text-right font-mono-kr">${p.accPct}%</span>
                  <span class="text-right font-mono-kr">${p.avgSec !== null ? `${p.avgSec}초` : '-'}</span>
                  <span class="text-right font-mono-kr">${p.maxStreak || 0}연승</span>
                  <span class="text-right font-mono-kr">${p.betHits || 0}회${p.upsetBetHits ? ` (역${p.upsetBetHits})` : ''}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  const dp = an.domainPerfects[0] || null;
  const dz = an.domainZeros[0] || null;
  const cards = [
    { color: 'var(--correct)', title: '👑 최다 정답왕', p: an.mostCorrect, sub: an.mostCorrect ? `${an.mostCorrect.correctCount}정답 (${an.mostCorrect.accPct}%)` : '' },
    { color: 'var(--accent)', title: '⚡ 평균 최속', p: an.fastestAvg, sub: an.fastestAvg ? `평균 ${an.fastestAvg.avgSec}초 (최속 ${an.fastestAvg.minSec ?? '-'}초)` : '' },
    { color: 'var(--amber)', title: '🐢 평균 최저속 (고민왕)', p: an.slowestAvg, sub: an.slowestAvg ? `평균 ${an.slowestAvg.avgSec}초` : '' },
    { color: '#FF5E7E', title: '🔥 최다 연승왕', p: an.streakKing, sub: an.streakKing ? `최대 ${an.streakKing.maxStreak}연속 정답` : '' },
    { color: 'var(--correct)', title: an.hasExactPerfect ? '💯 분야 만점자' : '✨ 분야 에이스', p: dp ? dp.player : null, sub: dp ? `${dp.cat} ${dp.right}/${dp.total} (100%)` : '기록 대기' },
    { color: 'var(--crimson)', title: '💀 분야 빵점자', p: dz ? dz.player : null, sub: dz ? `${dz.cat} 0/${dz.total} (0%)` : '전원 선방!' },
    { color: '#B784FF', title: '⚔️ 고난도 킬러', p: an.hardKiller, sub: an.hardKiller ? `상/어려움 ${an.hardKiller.hardCorrect}정답` : '' },
    { color: '#38BDF8', title: '🎯 예측의 신', p: an.betKing, sub: an.betKing ? `적중 ${an.betKing.betHits}회${an.betKing.upsetBetHits ? ` · 역배 ${an.betKing.upsetBetHits}` : ''}` : '' }
  ];

  return `
    <div class="h-full flex flex-col justify-between gap-3 overflow-hidden">
      <div class="flex items-center justify-between px-1 shrink-0">
        <div>
          <span class="stamp-badge text-xs" style="color:var(--amber);">🏆 FINAL AWARDS CEREMONY · PAGE 1 / 2</span>
          <h1 class="font-serif-kr font-black text-3xl xl:text-4xl mt-0.5">QUIZ ATELIER 최종 시상식</h1>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap justify-end">
          <span class="text-xs font-black mr-1" style="color:var(--amber);">개인 기여 TOP 5:</span>
          ${an.scoreRanking.slice(0, 5).map((p, i) => {
            const tc = p.team && TEAM_COLORS[p.team] ? TEAM_COLORS[p.team] : { hex: 'var(--accent)', badgeBg: 'var(--accent-soft)' };
            return `<span class="px-2.5 py-1 rounded-full text-xs font-black" style="background:${tc.badgeBg}; color:${tc.hex}; border:1px solid ${tc.hex}77;">#${i + 1} ${esc(p.name)} ${p.score || 0}pt</span>`;
          }).join('')}
        </div>
      </div>

      <div class="grid grid-cols-3 gap-4 items-end flex-[0.85] min-h-0">
        ${[1, 0, 2].map(idx => {
          const t = ranked[idx];
          if (!t) return '';
          const hClass = idx === 0 ? 'h-full' : idx === 1 ? 'h-[88%]' : 'h-[78%]';
          const mvp = an.teamMvps.find(x => x.teamKey === t.key);
          return `
            <div class="surface-card rounded-3xl p-4 flex flex-col items-center justify-center text-center gap-1.5 ${hClass}" style="border: 3px solid ${t.meta.hex}; background: linear-gradient(180deg, ${t.meta.soft}, var(--bg-surface));">
              <div class="text-sm font-black" style="color:${t.meta.hex};">${prizes[idx]}</div>
              <div class="font-black text-2xl xl:text-3xl">${esc(t.name)}</div>
              <div class="font-mono-kr font-black text-4xl xl:text-5xl" style="color:${t.meta.hex};">${t.score}</div>
              ${mvp ? `<div class="text-[11px] font-bold px-2.5 py-0.5 rounded-full surface-inset">🏅 팀 MVP: ${esc(mvp.player.emoji)} ${esc(mvp.player.name)} (${mvp.player.score || 0}pt)</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <div class="grid grid-cols-4 gap-2.5 shrink-0">
        ${cards.map(c => `
          <div class="surface-card rounded-2xl p-3 text-center space-y-0.5">
            <div class="text-xs font-black" style="color:${c.color};">${c.title}</div>
            <div class="font-black text-lg truncate">${c.p ? `${esc(c.p.emoji)} ${esc(c.p.name)}` : '-'}</div>
            <div class="text-[11px] font-mono-kr truncate" style="color:var(--text-muted);">${esc(c.sub)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}
