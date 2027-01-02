// =========================================================================
// 09. PLAYER PHONE UI (?role=player & Host Simulator)
// =========================================================================

function getSavedLocalPlayerId() {
  try { return sessionStorage.getItem(`qa_v27_pid_${state.roomCode}`) || localStorage.getItem(`qa_v27_pid_${state.roomCode}`) || null; }
  catch (e) { return null; }
}
function saveLocalPlayerId(pid) {
  state.localPlayerId = pid;
  try {
    sessionStorage.setItem(`qa_v27_pid_${state.roomCode}`, pid);
    localStorage.setItem(`qa_v27_pid_${state.roomCode}`, pid);
  } catch (e) {}
}

function renderPlayerApp() {
  if (!state.localPlayerId) state.localPlayerId = getSavedLocalPlayerId();
  const me = state.localPlayerId ? getPlayerById(state.localPlayerId) : null;
  if (!me) return renderPlayerCheckinForm();
  return renderPlayerPhoneBody(me.id, false);
}

function renderPlayerCheckinForm() {
  return `
    <div class="min-h-[85vh] flex items-center justify-center animate-enter">
      <div class="surface-card rounded-3xl p-6 w-full space-y-5">
        <div class="text-center space-y-1.5">
          <span class="stamp-badge" style="color:var(--accent);">ROOM #${esc(state.roomCode)}</span>
          <h1 class="font-serif-kr font-black text-2xl">QUIZ ATELIER 입장</h1>
          <p class="text-xs" style="color:var(--text-secondary);">이름과 나만의 아바타 이모지를 고르고 입장해 주세요!</p>
        </div>
        <form id="player-checkin-form" class="space-y-4">
          <div class="flex gap-2">
            <input id="p-join-emoji" type="text" class="input-analog w-16 text-center text-2xl py-2" value="🦊" maxlength="4" />
            <input id="p-join-name" type="text" class="input-analog flex-1 text-base font-bold py-2" placeholder="내 이름 (예: 민수)" maxlength="12" required />
          </div>
          <div class="flex flex-wrap gap-1.5 justify-center">
            ${['🦊', '🐻', '🐰', '🐱', '🐺', '🦁', '🐼', '🐨', '🐯', '🐸', '🐧', '🦉'].map(em => `
              <button type="button" data-pick-join-emoji="${em}" class="btn-ghost w-10 h-10 rounded-xl text-xl">${em}</button>
            `).join('')}
          </div>
          <button type="submit" class="btn-accent w-full py-3.5 rounded-2xl text-base font-black shadow-lg">🚀 퀴즈쇼 입장하기</button>
        </form>
        ${state.players.length ? `
          <div class="pt-3 border-t space-y-2" style="border-color:var(--border);">
            <div class="text-[11px] text-center" style="color:var(--text-muted);">새로고침하셨나요? 이미 입장한 내 이름을 눌러 복귀하세요</div>
            <div class="flex flex-wrap gap-1.5 justify-center">
              ${state.players.map(p => `<button type="button" data-reclaim-pid="${p.id}" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-bold">${esc(p.emoji)} ${esc(p.name)}</button>`).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderPlayerPhoneBody(pid, inSim = false) {
  const me = getPlayerById(pid);
  if (!me) return '';
  const tc = me.team ? TEAM_COLORS[me.team] : null;
  const modeKey = state.activeTab === 'topic' ? 'topic' : 'random';
  const myBag = me.team ? (state.teams[me.team].chances[modeKey] || {}) : {};
  const totalSkills = Object.values(myBag).reduce((a, b) => a + (Number(b) || 0), 0);
  const proposals = modeKey === 'topic' ? state.topicSkillProposals : state.skillProposals;
  const myProposal = me.team && proposals ? proposals[me.team] : null;

  let mainHtml = '';
  if (state.activeMission && state.activeMission.active && state.activeMission.digitalType) {
    mainHtml = renderPlayerDigitalMission(me, state.activeMission);
  } else if (state.activeTab === 'lobby') {
    mainHtml = renderPlayerLobbyView(me);
  } else if (state.activeTab === 'topic') {
    mainHtml = renderPlayerTopicView(me);
  } else {
    mainHtml = renderPlayerRandomView(me);
  }

  return `
    <div class="space-y-3 animate-enter">
      <!-- Compact Sticky Player Top Bar -->
      <div class="surface-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2" style="${tc ? `border-left: 4px solid ${tc.hex};` : ''}">
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xl">${esc(me.emoji)}</span>
          <div class="min-w-0">
            <div class="font-bold text-sm truncate">${esc(me.name)} ${tc ? `<span class="text-xs font-black" style="color:${tc.hex};">· ${esc(state.teams[me.team].name)}</span>` : ''}</div>
            <div class="font-mono-kr text-[11px]" style="color:var(--text-muted);">
              내 기여 <strong style="color:var(--text-primary);">${me.score || 0}pt</strong>
              ${me.team ? ` · 팀 <strong style="color:${tc.hex};">${state.teams[me.team].score}pt</strong>` : ''}
            </div>
          </div>
        </div>
        ${me.team ? `
          <button data-open-skill-sheet="${me.id}:${modeKey}" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0" style="border-color:var(--accent-border); color:var(--accent);">
            <span>🃏 스킬</span>
            <span class="font-mono-kr px-1.5 py-0.5 rounded-full text-[10px]" style="background:var(--accent); color:#fff;">${totalSkills}</span>
          </button>
        ` : ''}
      </div>

      <!-- SECRET TEAM SKILL APPROVAL VOTE BANNER (3 of 4 Approve, ONLY Visible to Our Team!) -->
      ${myProposal ? renderPlayerSkillVoteBanner(me, myProposal, modeKey) : ''}

      <!-- MAIN BODY -->
      ${mainHtml}

      <!-- QUICK EMOJI REACTION BAR -->
      <div class="surface-card rounded-2xl p-2 flex items-center justify-between gap-1">
        ${QUICK_EMOJIS.map(em => `
          <button data-send-reaction="${em}:${esc(me.name)}" class="flex-1 py-1.5 rounded-xl hover:bg-[var(--bg-surface-2)] active:scale-90 transition text-lg">${em}</button>
        `).join('')}
      </div>
    </div>
  `;
}

function renderPlayerSkillVoteBanner(me, prop, modeKey) {
  const sk = SKILL_META[prop.skillKey];
  const votes = prop.votes || {};
  const myVote = votes[me.id];
  const yesCnt = Object.values(votes).filter(v => v === 'yes').length;
  const tgtName = prop.targetTeam && state.teams[prop.targetTeam] ? state.teams[prop.targetTeam].name : '';
  return `
    <div class="surface-card rounded-2xl p-3.5 space-y-2.5 animate-badge-pop" style="border: 2px solid ${sk.color}; background: linear-gradient(135deg, ${sk.color}22, var(--bg-surface));">
      <div class="flex items-center justify-between text-xs">
        <span class="font-black" style="color:${sk.color};">🤫 우리 팀 비밀 스킬 결재!</span>
        <span class="font-mono-kr font-black" style="color:var(--amber);">찬성 ${yesCnt} / ${prop.needed}</span>
      </div>
      <div class="text-sm font-bold leading-snug">
        ${esc(prop.proposerName)}님이 <strong>${sk.icon} ${esc(sk.name)}</strong>${tgtName ? ` (대상: ${esc(tgtName)})` : ''} 사용을 제안했어요!
      </div>
      <div class="text-[11px]" style="color:var(--text-secondary);">${esc(sk.desc)}</div>
      ${myVote ? `
        <div class="text-xs font-bold text-center py-1.5 rounded-xl surface-inset" style="color:${myVote === 'yes' ? 'var(--correct)' : 'var(--crimson)'};">
          ${myVote === 'yes' ? '👍 찬성 투표 완료! 다른 팀원 응답 대기 중...' : '👎 반대 투표 완료'}
        </div>
      ` : `
        <div class="grid grid-cols-2 gap-2">
          <button data-cast-skill-vote="${me.id}:${me.team}:${prop.proposalId}:yes:${modeKey}" class="btn-correct py-2 rounded-xl text-xs font-black">👍 찬성 (${yesCnt + 1}/${prop.needed})</button>
          <button data-cast-skill-vote="${me.id}:${me.team}:${prop.proposalId}:no:${modeKey}" class="btn-ghost py-2 rounded-xl text-xs font-bold" style="color:var(--crimson);">👎 반대</button>
        </div>
      `}
    </div>
  `;
}

// ---- PLAYER: LOBBY VIEW ----
function renderPlayerLobbyView(me) {
  const stage = state.lobbyStage || 'checkin';
  if (stage === 'draft' && me.team && state.teams[me.team].leaderId === me.id && getCurrentDraftTeam() === me.team) {
    const unassigned = state.players.filter(p => !p.team);
    return `
      <div class="surface-card rounded-3xl p-5 space-y-4" style="border: 2px solid ${TEAM_COLORS[me.team].hex};">
        <div class="text-center">
          <span class="stamp-badge" style="color:${TEAM_COLORS[me.team].hex};">👑 우리 팀 지명 차례!</span>
          <h2 class="font-bold text-lg mt-1">영입할 팀원을 선택하세요</h2>
        </div>
        <div class="grid grid-cols-2 gap-2">
          ${unassigned.map(p => `
            <button data-player-draft-pick="${me.team}:${p.id}" class="surface-inset hover:border-[var(--accent)] rounded-2xl p-3 font-bold text-sm flex items-center justify-center gap-1.5">
              <span class="text-xl">${esc(p.emoji)}</span><span>${esc(p.name)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }
  if (stage === 'naming' && me.team && state.teams[me.team].leaderId === me.id) {
    return `
      <div class="surface-card rounded-3xl p-5 space-y-3 text-center">
        <div class="text-xs font-bold" style="color:${TEAM_COLORS[me.team].hex};">👑 팀장 전용 · 팀 이름 짓기</div>
        <h2 class="font-serif-kr font-bold text-xl">우리 팀 이름을 정해주세요!</h2>
        <form id="player-team-name-form" data-tkey="${me.team}" class="space-y-2.5">
          <input id="p-team-name-input" type="text" class="input-analog text-center font-bold text-base py-2.5" value="${esc(state.teams[me.team].name)}" maxlength="16" required />
          <button type="submit" class="btn-accent w-full py-3 rounded-2xl text-sm font-black">✨ 팀 이름 확정!</button>
        </form>
      </div>
    `;
  }
  return `
    <div class="surface-card rounded-3xl p-6 text-center space-y-3">
      <div class="text-4xl">${esc(me.emoji)}</div>
      <h2 class="font-serif-kr font-bold text-xl">${me.team ? `${esc(state.teams[me.team].name)} 배정 완료!` : '입장 완료! 대기 중...'}</h2>
      <p class="text-xs leading-relaxed" style="color:var(--text-secondary);">
        ${stage === 'draft' ? `현재 ${esc(state.teams[getCurrentDraftTeam()].name)} 팀장이 선수를 지명 중입니다.` : 'TV 화면을 보며 시작을 기다려 주세요! 같은 팀끼리는 상의할 수 없게 교차 착석해요 🤫'}
      </p>
    </div>
  `;
}

// ---- PLAYER: RANDOM QUIZ VIEW (Vote / Ace Prep / Reading / Undo Grace Lock / Full Result+Explanation) ----
function renderPlayerRandomView(me) {
  const phase = state.phase || 'draft';

  if (phase === 'draft') {
    const cands = (state._remoteSafeCandidates && state._remoteSafeCandidates.length)
      ? state._remoteSafeCandidates
      : (state.draftCandidates || []).map(id => getQuestionById(id)).filter(Boolean);
    const myVote = state.draftVotes[me.id];
    return `
      <div class="space-y-2.5">
        <div class="text-center py-1">
          <div class="text-xs font-bold" style="color:var(--accent);">🗳️ 다음 문제 투표</div>
          <div class="text-sm font-bold">풀고 싶은 키워드 카드를 골라주세요!</div>
        </div>
        ${cands.map(c => {
          const picked = myVote === c.id;
          return `
            <button data-player-vote="${me.id}:${c.id}" class="surface-card w-full rounded-2xl p-4 text-left space-y-1.5 transition"
              style="border: 2px solid ${picked ? 'var(--accent)' : 'var(--border)'}; background:${picked ? 'var(--accent-soft)' : 'var(--bg-surface)'};">
              <div class="flex items-center justify-between">
                <span class="tag-pill text-[11px] font-bold">${esc(c.domain)}</span>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold" style="${diffBadgeStyle(c.diff)}">${esc(c.diff)}</span>
              </div>
              <div class="font-bold text-base">${esc(c.teaser || c.domain)}</div>
              ${picked ? `<div class="text-xs font-black" style="color:var(--accent);">✓ 내 투표 선택됨</div>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  if (phase === 'ace_prep') {
    const pc = state._remotePendingCandidate || getQuestionById(state.pendingQId);
    const members = me.team ? getTeamMembers(me.team) : [];
    const curAce = me.team ? state.acePicks[me.team] : null;
    return `
      <div class="surface-card rounded-3xl p-5 space-y-4 text-center">
        <span class="stamp-badge" style="color:var(--amber);">🌟 공개 에이스 지목!</span>
        <div class="space-y-1">
          <div class="font-black text-xl">${pc ? esc(pc.teaser || pc.domain) : '곧 출제!'}</div>
          <p class="text-xs" style="color:var(--text-secondary);">문제 공개 전 우리 팀 에이스 1명을 지목하세요! 정답 시 개인 점수 <strong>×${state.gameConfig.rules.aceMultiplier}배</strong></p>
        </div>
        ${me.team ? `
          <div class="grid grid-cols-2 gap-2">
            ${members.map(m => `
              <button data-player-ace="${me.team}:${m.id}" class="py-3 px-2 rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5"
                style="background:${curAce === m.id ? TEAM_COLORS[me.team].hex : 'var(--bg-surface-2)'}; color:${curAce === m.id ? '#fff' : 'var(--text-primary)'}; border:1.5px solid ${curAce === m.id ? TEAM_COLORS[me.team].hex : 'var(--border)'};">
                <span>${curAce === m.id ? '🌟' : esc(m.emoji)}</span><span>${esc(m.name)}</span>
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  const q = state._remoteCurrentQ || getQuestionById(state.currentQId);
  if (!q) return `<div class="surface-card rounded-3xl p-6 text-center text-sm" style="color:var(--text-muted);">다음 문제를 기다리는 중...</div>`;

  // Reading Time Wait
  if (phase === 'question' && !state.optionsOpened) {
    const rem = state.optionsOpenAt ? Math.max(0, Math.ceil((state.optionsOpenAt - Date.now()) / 1000)) : 0;
    return `
      <div class="surface-card rounded-3xl p-5 space-y-4">
        <div class="flex items-center justify-between">
          <span class="tag-pill text-xs font-bold">${esc(q.domain)} · ${esc(q.diff)}</span>
          <span class="font-mono-kr text-xs font-black px-2.5 py-1 rounded-full" style="background:var(--amber-soft); color:var(--amber);">📖 리딩 ${rem}초</span>
        </div>
        <div class="font-bold text-lg leading-relaxed break-keep">${esc(q.q)}</div>
        <div class="surface-inset rounded-xl p-3 text-center text-xs font-bold" style="color:var(--amber);">
          먼저 문제를 읽어보세요! 잠시 후 선지 ①~④가 자동으로 열립니다.
        </div>
      </div>
    `;
  }

  const mySub = state.playerSubmissions[me.id];
  const hasPick = mySub && mySub.optIdx != null;
  const locked = hasPick && isSubmissionLocked(mySub, state.hintOpened);
  const graceRemMs = hasPick && !locked ? Math.max(0, (mySub.graceUntil || 0) - Date.now()) : 0;
  const graceTotalMs = Math.max(1000, (state.gameConfig.rules.undoGraceSec || 3) * 1000);

  // FULLSCREEN ANSWER REVEAL & EXPLANATION RESULT SCREEN!
  if (phase === 'answer_reveal') {
    const isCorrect = hasPick && mySub.optIdx === q.ansIdx;
    const expSrc = resolveExpImgSrc(q);
    let myPts = 0, myTags = [];
    if (state.lastRoundSummary && me.team && state.lastRoundSummary.teams[me.team]) {
      const mb = (state.lastRoundSummary.teams[me.team].memberBreakdown || []).find(x => x.playerId === me.id);
      if (mb) { myPts = mb.pts; myTags = mb.tags || []; }
    }
    return `
      <div class="space-y-3">
        <div class="surface-card rounded-3xl p-5 text-center space-y-2 animate-badge-pop"
          style="border: 2.5px solid ${isCorrect ? 'var(--correct)' : 'var(--crimson)'}; background: linear-gradient(180deg, ${isCorrect ? 'var(--correct-soft)' : 'var(--crimson-soft)'}, var(--bg-surface));">
          <div class="text-5xl">${isCorrect ? '🎉' : hasPick ? '😢' : '⏰'}</div>
          <h2 class="font-black text-2xl" style="color:${isCorrect ? 'var(--correct)' : 'var(--crimson)'};">
            ${isCorrect ? '정답입니다!' : hasPick ? '아쉽게 오답!' : '미제출'}
          </h2>
          <div class="font-mono-kr font-black text-3xl">+${myPts} PTS</div>
          ${myTags.length ? `<div class="flex flex-wrap justify-center gap-1">${myTags.map(t => `<span class="tag-pill text-[11px] font-bold">${esc(t)}</span>`).join('')}</div>` : ''}
        </div>

        <div class="surface-card rounded-2xl p-4 space-y-2.5">
          <div class="text-xs font-bold" style="color:var(--correct);">정답: ${CIRCLES[q.ansIdx]} ${esc(q.opts[q.ansIdx])}</div>
          ${hasPick && !isCorrect ? `<div class="text-xs" style="color:var(--crimson);">내 선택: ${CIRCLES[mySub.optIdx]} ${esc(q.opts[mySub.optIdx])}</div>` : ''}
          <p class="text-xs sm:text-sm leading-relaxed pt-1 border-t" style="border-color:var(--border); color:var(--text-secondary);">${esc(q.exp)}</p>
          ${expSrc ? `<img src="${esc(expSrc)}" data-lightbox-src="${esc(expSrc)}" alt="해설 도해" class="w-full rounded-xl border object-contain bg-[#191816]" style="border-color:var(--border);" />` : ''}
        </div>
      </div>
    `;
  }

  // QUESTION (OPTIONS OPEN) & SELECTOR REVEAL
  return `
    <div class="space-y-3">
      <div class="surface-card rounded-2xl p-4 space-y-2.5">
        <div class="flex items-center justify-between text-xs">
          <span class="tag-pill font-bold">${esc(q.domain)} · ${esc(q.diff)}</span>
          ${phase === 'selector_reveal' ? `<span class="font-bold" style="color:var(--accent);">👀 TV 선택자 공개 중</span>` : `<span class="font-mono-kr font-bold" style="color:var(--amber);">⏱ 풀이 중</span>`}
        </div>
        <div class="font-bold text-base leading-relaxed break-keep">${esc(q.q)}</div>
        ${state.hintOpened && q.hint ? `
          <div class="rounded-xl p-2.5 text-xs font-semibold" style="background:var(--amber-soft); border:1px solid var(--amber-border); color:var(--amber);">
            💡 ${esc(q.hint)}
          </div>
        ` : ''}
      </div>

      <!-- Undo Grace Status Bar -->
      ${hasPick && phase === 'question' ? (locked ? `
        <div class="surface-inset rounded-xl px-3.5 py-2 text-center text-xs font-bold" style="color:var(--correct); border-color:var(--correct-border);">
          🔒 ${CIRCLES[mySub.optIdx]} 답안 확정 잠금 완료! (변경 불가)
        </div>
      ` : `
        <div class="surface-inset rounded-xl px-3.5 py-2 space-y-1.5" style="border-color:var(--amber-border);">
          <div class="flex items-center justify-between text-xs font-bold" style="color:var(--amber);">
            <span>⏳ 오클릭 방지 유예 (다시 탭하면 취소 / 다른 선지 변경 가능)</span>
            <span id="player-grace-sec" class="font-mono-kr">${(graceRemMs / 1000).toFixed(1)}s</span>
          </div>
          <div class="grace-bar-track"><div id="player-grace-bar" class="grace-bar-fill" style="width:${Math.min(100, (graceRemMs / graceTotalMs) * 100)}%;"></div></div>
        </div>
      `) : ''}

      <!-- 4 Touch-Friendly Option Buttons -->
      <div class="space-y-2">
        ${q.opts.map((opt, idx) => {
          const isElim = state.eliminatedOpts.includes(idx);
          const isMine = hasPick && mySub.optIdx === idx;
          const disabled = isElim || phase !== 'question' || (locked && !isMine);
          return `
            <button data-player-ans="${me.id}:${idx}" ${disabled ? 'disabled' : ''}
              class="surface-card w-full rounded-2xl p-3.5 text-left flex items-center gap-3 transition active:scale-[0.98] ${isElim ? 'tv-opt-eliminated' : ''}"
              style="border: 2px solid ${isMine ? (locked ? 'var(--correct)' : 'var(--amber)') : 'var(--border)'}; background:${isMine ? (locked ? 'var(--correct-soft)' : 'var(--amber-soft)') : 'var(--bg-surface)'};">
              <span class="font-mono-kr font-black text-xl shrink-0" style="color:${isMine ? (locked ? 'var(--correct)' : 'var(--amber)') : 'var(--accent)'};">${CIRCLES[idx]}</span>
              <span class="font-semibold text-sm leading-snug flex-1">${esc(opt)}</span>
              ${isMine ? `<span class="text-xs font-black shrink-0">${locked ? '🔒확정' : '↺취소'}</span>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// ---- PLAYER: TOPIC QUIZ VIEW (Turn Pick / 3-Rep 2-Card Vote / Skill-Gated Search / All-Non-Rep Prediction!) ----
function renderPlayerTopicView(me) {
  const tp = state.topicPhase || 'grid';
  const pickTeam = state.topicPickTurnTeam || 'A';
  if (tp === 'grid') {
    return `
      <div class="surface-card rounded-3xl p-6 text-center space-y-2.5">
        <div class="text-4xl">🔥</div>
        <h2 class="font-serif-kr font-bold text-xl">주제 퀴즈 선택 대기 중</h2>
        <div class="inline-block px-3.5 py-1.5 rounded-xl text-xs font-black" style="background:${TEAM_COLORS[pickTeam].badgeBg}; color:${TEAM_COLORS[pickTeam].hex}; border:1px solid ${TEAM_COLORS[pickTeam].border};">
          🎯 이번 주제 선택권: ${esc(state.teams[pickTeam].name)}
        </div>
        <p class="text-xs" style="color:var(--text-secondary);">TV 화면의 ${(state._remoteTopicCatalog || getAllTopicsList()).length}개 주제 중 선택이 끝나면 자동으로 전환됩니다!</p>
      </div>
    `;
  }

  const info = getTopicInfo(state.topicActiveId);
  const curQ = getCurrentTopicQuestion();
  const roundNum = Math.min((state.topicPlayedCount || 0) + 1, state.topicMaxRounds || 4);
  const maxRounds = state.topicMaxRounds || 4;
  const myEntry = me.team ? state.topicEntries[me.team] : null;
  const amIRep = myEntry && myEntry.role === 'compete' && myEntry.playerId === me.id;
  const isMyTeamCompeting = myEntry && myEntry.role === 'compete';
  const myBet = state.topicBets ? state.topicBets[me.id] : null;
  const searchUnlocked = me.team && (state.topicActiveSearchTeams || []).includes(me.team);

  if (tp === 'summary') {
    return `
      <div class="surface-card rounded-3xl p-6 text-center space-y-2">
        <div class="text-5xl">${info.icon}</div>
        <h2 class="font-serif-kr font-bold text-xl">${esc(info.name)} 4라운드 완주!</h2>
        <p class="text-xs font-bold" style="color:${TEAM_COLORS[pickTeam].hex};">🎯 다음 주제 선택권 ➔ ${esc(state.teams[pickTeam].name)}</p>
      </div>
    `;
  }

  if (tp === 'setup') {
    return `
      <div class="space-y-3">
        <div class="surface-card rounded-3xl p-5 text-center space-y-2">
          <div class="text-4xl">${info.icon}</div>
          <h2 class="font-black text-xl">${esc(info.name)} · ${roundNum}/${maxRounds} 라운드</h2>
          <div class="text-xs font-bold" style="color:${amIRep ? 'var(--accent)' : 'var(--amber)'};">
            ${amIRep ? '🎯 당신이 이번 라운드 우리 팀 출전 대표입니다! 곧 2지선다 투표가 열립니다.' : '🎯 비출전 팀원: 자기 팀이 아니어도 맞출 것 같은 대표(또는 전원 오답)를 예측해 점수를 따세요!'}
          </div>
        </div>
        ${!amIRep ? renderPlayerBetWidget(me, myBet) : ''}
      </div>
    `;
  }

  if (tp === 'vote') {
    const pair = getTopicVotePairObjs();
    const votes = state.topicRepVotes || {};
    const myVote = me.team ? votes[me.team] : null;
    if (amIRep) {
      return `
        <div class="space-y-3">
          <div class="surface-card rounded-3xl p-4 text-center space-y-1">
            <span class="stamp-badge" style="color:var(--accent);">🗳️ 출전 대표 3인 · 2지선다 투표</span>
            <h2 class="font-black text-lg">${info.icon} ${esc(info.name)} (${roundNum}/${maxRounds}R)</h2>
            <p class="text-xs" style="color:var(--text-secondary);">나에게 유리하거나 상대가 모를 것 같은 세부 영역을 골라 투표하세요!</p>
          </div>
          <div class="space-y-2.5">
            ${pair.map((c, idx) => {
              const d = getTopicDiff(c);
              const picked = myVote === c.id;
              const voters = ['A', 'B', 'C'].filter(tk => votes[tk] === c.id);
              return `
                <button data-player-topic-vote="${me.id}:${me.team}:${esc(c.id)}" class="surface-card w-full rounded-2xl p-4 text-left space-y-2 transition"
                  style="border: 2.5px solid ${picked ? 'var(--accent)' : 'var(--border)'}; background: ${picked ? 'var(--accent-soft)' : 'var(--bg-surface)'};">
                  <div class="flex items-center justify-between">
                    <span class="font-mono-kr text-xs font-black" style="color:var(--accent);">후보 ${idx === 0 ? 'A' : 'B'}</span>
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-black" style="${diffBadgeStyle(d)}">${d}</span>
                  </div>
                  <div class="font-black text-lg leading-snug">${esc(c.sub)}</div>
                  ${(c.tags || []).length ? `<div class="flex flex-wrap gap-1">${(c.tags || []).slice(0, 5).map(tg => `<span class="tag-pill text-[10px]">#${esc(tg)}</span>`).join('')}</div>` : ''}
                  <div class="flex items-center justify-between text-[11px]" style="color:var(--text-muted);">
                    <span>현재 ${voters.length}표</span>
                    ${picked ? `<span class="font-black" style="color:var(--accent);">✓ 내 선택</span>` : `<span>탭하여 투표</span>`}
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }
    return `
      <div class="space-y-3">
        <div class="surface-card rounded-3xl p-5 text-center space-y-2">
          <div class="text-3xl">🗳️</div>
          <h2 class="font-black text-lg">${info.icon} ${esc(info.name)} · 대표 3인 투표 중!</h2>
          <div class="grid grid-cols-2 gap-2 pt-1">
            ${pair.map((c, i) => `
              <div class="surface-inset rounded-xl p-2.5 space-y-1 text-left">
                <div class="text-[10px] font-bold" style="color:var(--accent);">후보 ${i === 0 ? 'A' : 'B'} · ${getTopicDiff(c)}</div>
                <div class="font-bold text-xs">${esc(c.sub)}</div>
                ${(c.tags || []).length ? `<div class="flex flex-wrap gap-1">${(c.tags || []).slice(0, 3).map(tg => `<span class="tag-pill text-[9px]">#${esc(tg)}</span>`).join('')}</div>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
        ${renderPlayerBetWidget(me, myBet)}
      </div>
    `;
  }

  if (!curQ) return '';
  const curDiff = getTopicDiff(curQ);

  // Answer Reveal on Player Phone for Topic Quiz
  if (tp === 'answer_reveal') {
    const repWon = myEntry && myEntry.role === 'compete' && myEntry.optIdx === curQ.ansIdx;
    const betHit = (state.topicLastSummary && state.topicLastSummary.betHits || []).find(h => h.name === me.name);
    return `
      <div class="space-y-3">
        <div class="surface-card rounded-3xl p-5 text-center space-y-2" style="border: 2px solid var(--correct-border);">
          <div class="text-4xl">${amIRep ? (repWon ? '🎉' : '😢') : betHit ? '🎯' : '📖'}</div>
          <div class="font-black text-xl">정답: ${CIRCLES[curQ.ansIdx]} ${esc(curQ.opts[curQ.ansIdx])}</div>
          ${betHit ? `<div class="text-sm font-black" style="color:var(--amber);">🎯 정답자 예측 적중! +${betHit.pts}점 획득!</div>` : myBet ? `<div class="text-xs" style="color:var(--text-muted);">내 정답자 예측은 아쉽게 빗나갔어요 😅</div>` : ''}
        </div>
        <div class="surface-card rounded-2xl p-4 text-xs sm:text-sm leading-relaxed" style="color:var(--text-secondary);">
          <strong style="color:var(--correct);">해설:</strong> ${esc(curQ.exp)}
        </div>
      </div>
    `;
  }

  // Question Active: Split Role UI!
  // 1) Competing Representative View (receives team supporter signals ONLY if 🔍 검색 찬스 skill is active!)
  if (amIRep) {
    const signals = Object.values((state.topicSupporters && state.topicSupporters[me.team]) || {});
    const locked = myEntry.optIdx != null && isSubmissionLocked(myEntry, state.topicHintOpened);
    return `
      <div class="space-y-3">
        <div class="surface-card rounded-2xl p-4 space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="px-2 py-0.5 rounded-full font-bold" style="${diffBadgeStyle(curDiff)}">${curDiff} · ${esc(curQ.sub)}</span>
            <span class="font-bold" style="color:var(--accent);">🎯 대표 출전</span>
          </div>
          <div class="font-bold text-base leading-relaxed">${esc(curQ.q)}</div>
          ${state.topicHintOpened && curQ.hint ? `<div class="rounded-xl p-2 text-xs font-bold" style="background:var(--amber-soft); color:var(--amber);">💡 ${esc(curQ.hint)}</div>` : ''}
        </div>

        ${searchUnlocked ? `
          <div class="surface-card rounded-2xl p-3 space-y-1.5" style="border:1.5px solid #38BDF8;">
            <div class="text-[11px] font-black" style="color:#38BDF8;">🔍 합법 검색 찬스 발동! 우리 팀 비밀 시그널 (${signals.length})</div>
            ${signals.length === 0 ? `<div class="text-[11px]" style="color:var(--text-muted);">팀원들이 검색 후 추천 선지와 15자 힌트를 보내면 여기에 뜹니다!</div>` : signals.map(s => `
              <div class="surface-inset rounded-xl px-2.5 py-1.5 text-xs flex items-center justify-between gap-2 animate-badge-pop">
                <span class="font-bold">${esc(s.name)}: ${s.optIdx != null ? `<strong style="color:var(--amber);">${CIRCLES[s.optIdx]}</strong> ` : ''}${esc(s.msg)}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${!state.topicOptionsOpened ? `<div class="surface-inset rounded-2xl p-4 text-center text-xs font-bold" style="color:var(--amber);">📖 문제를 먼저 읽어보세요! 곧 선지가 열립니다...</div>` : `
          <div class="space-y-2">
            ${curQ.opts.map((opt, idx) => {
              const isElim = state.topicEliminatedOpts.includes(idx);
              const isMine = myEntry.optIdx === idx;
              return `
                <button data-player-topic-ans="${me.id}:${me.team}:${idx}" ${isElim || tp !== 'question' || (locked && !isMine) ? 'disabled' : ''}
                  class="surface-card w-full rounded-2xl p-3.5 text-left flex items-center gap-3 ${isElim ? 'tv-opt-eliminated' : ''}"
                  style="border:2px solid ${isMine ? (locked ? 'var(--correct)' : 'var(--amber)') : 'var(--border)'}; background:${isMine ? (locked ? 'var(--correct-soft)' : 'var(--amber-soft)') : 'var(--bg-surface)'};">
                  <span class="font-mono-kr font-black text-xl">${CIRCLES[idx]}</span>
                  <span class="font-semibold text-sm flex-1">${esc(opt)}</span>
                  ${isMine ? `<span class="text-xs font-black">${locked ? '🔒확정' : '↺취소'}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }

  // 2) Non-Competing Player View (ALL 9 non-reps!):
  //    - Cross-team prediction (pick ANY competing rep including own team, or 'NONE' 전원 오답!)
  //    - Search supporter ONLY unlocked when team activates 🔍 검색 찬스 skill!
  return `
    <div class="space-y-3">
      <div class="surface-card rounded-2xl p-4 space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="font-bold" style="color:var(--accent);">${info.icon} ${esc(info.name)}</span>
          <span class="px-2 py-0.5 rounded-full font-bold" style="${diffBadgeStyle(curDiff)}">${curDiff}</span>
        </div>
        <div class="font-bold text-sm leading-relaxed">${esc(curQ.q)}</div>
        ${state.topicOptionsOpened ? `
          <div class="grid grid-cols-1 gap-1 text-xs pt-1" style="color:var(--text-secondary);">
            ${curQ.opts.map((o, i) => `<div><strong>${CIRCLES[i]}</strong> ${esc(o)}</div>`).join('')}
          </div>
        ` : ''}
      </div>

      ${isMyTeamCompeting && searchUnlocked ? `
        <div class="surface-card rounded-2xl p-4 space-y-2.5" style="border: 2px solid #38BDF8;">
          <div class="text-xs font-black" style="color:#38BDF8;">🔍 합법 검색 찬스 발동! (우리 팀 대표에게 비밀 전송)</div>
          <p class="text-[11px]" style="color:var(--text-muted);">지금 인터넷 검색 가능! 찾은 추천 선지와 15자 이내 시그널을 보내세요.</p>
          <form id="supporter-signal-form" data-pid="${me.id}" data-tkey="${me.team}" class="space-y-2">
            <div class="grid grid-cols-4 gap-1.5">
              ${[0, 1, 2, 3].map(i => `
                <label class="surface-inset rounded-xl py-2 text-center text-sm font-black cursor-pointer has-[:checked]:border-[var(--accent)] has-[:checked]:bg-[var(--accent-soft)]">
                  <input type="radio" name="sup-opt" value="${i}" class="hidden" />${CIRCLES[i]}
                </label>
              `).join('')}
            </div>
            <div class="flex gap-1.5">
              <input id="sup-msg-input" type="text" class="input-analog text-xs py-2 flex-1" maxlength="15" placeholder="비밀 시그널 (최대 15자)" />
              <button type="submit" class="btn-accent px-3.5 py-2 rounded-xl text-xs font-bold shrink-0">전송 📡</button>
            </div>
          </form>
        </div>
      ` : isMyTeamCompeting ? `
        <div class="surface-inset rounded-2xl px-3.5 py-2.5 text-[11px] flex items-center justify-between gap-2" style="color:var(--text-muted);">
          <span>🔒 검색 지원은 <strong>🔍 합법 검색 찬스</strong> 스킬 발동 시 열립니다!</span>
        </div>
      ` : ''}

      ${renderPlayerBetWidget(me, myBet)}
    </div>
  `;
}

function renderPlayerBetWidget(me, myBet) {
  const competingReps = ['A', 'B', 'C'].filter(tk => state.topicEntries[tk] && state.topicEntries[tk].role === 'compete');
  if (!competingReps.length) return '';
  const pickedNone = myBet && (myBet.targetTeam === 'NONE' || myBet.pick === 'none');
  return `
    <div class="surface-card rounded-2xl p-4 space-y-2.5" style="border: 1.5px solid var(--amber-border);">
      <div class="flex items-center justify-between">
        <span class="text-xs font-black" style="color:var(--amber);">🎯 누가 맞출까? 정답자 예측 픽!</span>
        <span class="text-[10px]" style="color:var(--text-muted);">적중 +${state.gameConfig.scoring.betCorrectPts} · 전원오답 +${state.gameConfig.scoring.betUpsetPts}</span>
      </div>
      <p class="text-[11px]" style="color:var(--text-muted);">우리 팀이 아니어도 맞출 것 같은 대표 1명을 고르세요! (적중 시 우리 팀 점수 획득)</p>
      <div class="grid grid-cols-2 gap-2">
        ${competingReps.map(tk => {
          const rep = getPlayerById(state.topicEntries[tk].playerId);
          const isMine = myBet && myBet.targetTeam === tk && myBet.pick !== 'none';
          const isOwnTeam = tk === me.team;
          return `
            <button data-place-bet="${me.id}:${tk}:correct" class="surface-inset rounded-xl p-2.5 text-left space-y-0.5 transition"
              style="border: 2px solid ${isMine ? TEAM_COLORS[tk].hex : 'var(--border)'}; background: ${isMine ? TEAM_COLORS[tk].badgeBg : 'var(--bg-surface-2)'};">
              <div class="text-[10px] font-bold" style="color:${TEAM_COLORS[tk].hex};">${esc(state.teams[tk].name)}${isOwnTeam ? ' (우리팀)' : ''}</div>
              <div class="text-xs font-black truncate">${rep ? `${esc(rep.emoji)} ${esc(rep.name)}` : '대표'} ${isMine ? '✓' : ''}</div>
            </button>
          `;
        }).join('')}
        <button data-place-bet="${me.id}:NONE:none" class="surface-inset rounded-xl p-2.5 text-left space-y-0.5 transition"
          style="border: 2px solid ${pickedNone ? 'var(--crimson)' : 'var(--border)'}; background: ${pickedNone ? 'var(--crimson-soft)' : 'var(--bg-surface-2)'};">
          <div class="text-[10px] font-bold" style="color:var(--crimson);">역배 도전 (+${state.gameConfig.scoring.betUpsetPts})</div>
          <div class="text-xs font-black">💀 전원 오답 ${pickedNone ? '✓' : ''}</div>
        </button>
      </div>
    </div>
  `;
}

// ---- PLAYER: DIGITAL INTERACTIVE MISSIONS (M03 눈치 숫자 1~10, M04 배터리 합계 200%) ----
function renderPlayerDigitalMission(me, am) {
  const inputs = am.inputs || {};
  if (am.revealed) {
    const res = evaluateDigitalMission(am);
    return `
      <div class="surface-card rounded-3xl p-5 text-center space-y-3" style="border:2px solid var(--amber);">
        <span class="stamp-badge" style="color:var(--amber);">🎯 디지털 미션 결과 공개!</span>
        <h2 class="font-black text-xl">${esc(am.title)}</h2>
        <div class="text-base font-black" style="color:var(--correct);">${res ? esc(res.summary) : '결과 공개 완료'}</div>
      </div>
    `;
  }

  if (am.digitalType === 'number_1_10') {
    const entryKey = `team_${me.team}`;
    const mySubmitted = inputs[entryKey];
    return `
      <div class="surface-card rounded-3xl p-5 space-y-4 text-center" style="border:2px solid var(--amber);">
        <span class="stamp-badge" style="color:var(--amber);">🔢 눈치 숫자 심리전 (1~10)</span>
        <p class="text-xs leading-relaxed" style="color:var(--text-secondary);">가장 큰 숫자를 고른 팀이 승리! 단, 다른 팀과 숫자가 겹치면 즉시 탈락합니다!</p>
        ${mySubmitted ? `<div class="rounded-xl p-3 text-sm font-black" style="background:var(--correct-soft); color:var(--correct);">✅ 우리 팀 비밀 숫자 [${mySubmitted.value}] 제출 완료!</div>` : ''}
        <div class="grid grid-cols-5 gap-2">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `
            <button data-digital-num="${entryKey}:${n}:${me.team}" class="py-3 rounded-xl font-mono-kr font-black text-lg transition"
              style="background:${mySubmitted && Number(mySubmitted.value) === n ? 'var(--amber)' : 'var(--bg-surface-2)'}; color:${mySubmitted && Number(mySubmitted.value) === n ? '#111' : 'var(--text-primary)'}; border:1.5px solid var(--border);">${n}</button>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (am.digitalType === 'battery_200') {
    const entryKey = `p_${me.id}`;
    const mySubmitted = inputs[entryKey];
    return `
      <div class="surface-card rounded-3xl p-5 space-y-4 text-center" style="border:2px solid var(--amber);">
        <span class="stamp-badge" style="color:var(--amber);">🔋 배터리 합계 200% 대결</span>
        <p class="text-xs" style="color:var(--text-secondary);">지금 내 휴대폰 배터리 잔량(%)을 솔직하게 입력해 주세요! 팀원 4명 합계가 200%에 가장 가까운 팀 승리!</p>
        <form id="digital-battery-form" data-entry="${entryKey}" data-team="${me.team}" data-name="${esc(me.name)}" class="space-y-3">
          <div class="flex items-center justify-center gap-2">
            <input id="input-battery-pct" type="number" min="1" max="100" class="input-analog w-28 text-center font-mono-kr font-black text-2xl py-2" value="${mySubmitted ? mySubmitted.value : 50}" required />
            <span class="font-mono-kr font-black text-2xl">%</span>
          </div>
          <button type="submit" class="btn-accent w-full py-3 rounded-2xl text-sm font-black">🔋 배터리 잔량 제출!</button>
        </form>
        ${mySubmitted ? `<div class="text-xs font-bold" style="color:var(--correct);">✅ ${mySubmitted.value}% 제출 완료 (수정 가능)</div>` : ''}
      </div>
    `;
  }

  return '';
}
