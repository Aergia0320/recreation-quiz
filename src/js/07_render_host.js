// =========================================================================
// 07. HOST DIRECTOR CONSOLE (Galaxy Tab S9+ Landscape 2-Pane UI)
// =========================================================================

function renderHostApp() {
  const tab = state.activeTab || 'lobby';
  if (tab === 'lobby') return renderHostLobby();
  if (tab === 'play') return renderHostRandomConsole();
  if (tab === 'topic') return renderHostTopicConsole();
  if (tab === 'bank') return renderHostBank();
  if (tab === 'sim') return renderHostSimulator();
  return renderHostRandomConsole();
}

// ---- Reusable Director Right Sidebar (Scores, Skills, Active Mission/Stopwatch) ----
function renderDirectorSidebar(modeKey = 'random') {
  const ranked = getRankedTeams();
  const lastTeamKey = ranked[ranked.length - 1].key;
  const rankMap = {};
  ranked.forEach((t, i) => { rankMap[t.key] = i + 1; });
  const am = state.activeMission;
  const proposals = modeKey === 'topic' ? state.topicSkillProposals : state.skillProposals;

  return `
    <aside class="space-y-3">
      <!-- Active Mission / Built-in Stopwatch Control Bar (Host NEVER blocked by overlay!) -->
      ${am && am.active ? renderHostActiveMissionCard(am) : ''}

      <!-- 3-Team Live Scoreboard & Quick Score Adjust -->
      <div class="surface-card rounded-2xl p-3.5 space-y-2.5">
        <div class="flex items-center justify-between">
          <div class="text-xs font-bold flex items-center gap-1.5">
            <span>🏆</span><span>실시간 점수판</span>
            ${state.gameConfig.rules.roundMultiplier > 1 ? `<span class="px-1.5 py-0.5 rounded font-mono-kr text-[10px] font-black" style="background: var(--crimson-soft); color: var(--crimson);">🔥 ×${state.gameConfig.rules.roundMultiplier}</span>` : ''}
          </div>
          <div class="flex items-center gap-1">
            <button id="btn-underdog-supply" class="btn-ghost px-2 py-1 rounded-lg text-[11px] font-bold" style="color: var(--amber); border-color: var(--amber-border);" title="꼴찌 팀(${esc(state.teams[lastTeamKey].name)}) 강력 스킬 룰렛">🎁 언더독</button>
            <button id="btn-undo-score" class="btn-ghost px-2 py-1 rounded-lg text-[11px]" title="직전 점수 되돌리기">↩️ Undo</button>
          </div>
        </div>
        <div class="space-y-2">
          ${['A', 'B', 'C'].map(tk => {
            const t = state.teams[tk];
            const tc = TEAM_COLORS[tk];
            const r = rankMap[tk];
            const isBounty = modeKey === 'random' && state.bountyTargetTeam === tk;
            const isDbl = (modeKey === 'topic' ? state.topicActiveDoubleTeams : state.activeDoubleTeams).includes(tk);
            const isSh = (modeKey === 'topic' ? state.topicActiveShieldTeams : state.activeShieldTeams).includes(tk);
            const snipeT = (modeKey === 'topic' ? state.topicSnipePairs : state.snipePairs)[tk];
            const aceP = modeKey === 'random' && state.acePicks[tk] ? getPlayerById(state.acePicks[tk]) : null;
            return `
              <div class="surface-inset rounded-xl p-2.5 flex items-center justify-between gap-2" style="border-left: 4px solid ${tc.hex};">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-mono-kr text-[10px] font-bold px-1.5 py-0.5 rounded" style="background: ${tc.badgeBg}; color: ${tc.hex};">${r}위</span>
                    <span class="font-bold text-sm truncate">${esc(t.name)}</span>
                    ${isBounty ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded" style="background: var(--crimson-soft); color: var(--crimson);">💰현상금</span>` : ''}
                    ${isDbl ? `<span class="text-[10px] font-bold px-1 rounded" style="background: var(--amber-soft); color: var(--amber);">⚡2x</span>` : ''}
                    ${isSh ? `<span class="text-[10px] font-bold px-1 rounded" style="background: var(--correct-soft); color: var(--correct);">🛡️</span>` : ''}
                    ${snipeT ? `<span class="text-[10px] font-bold px-1 rounded" style="background: var(--crimson-soft); color: var(--crimson);">🎯→${esc(state.teams[snipeT].name)}</span>` : ''}
                    ${aceP ? `<span class="text-[10px] font-bold px-1 rounded" style="background: var(--accent-soft); color: var(--accent);">🌟${esc(aceP.name)}</span>` : ''}
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button data-score-adj="${tk}:-10" class="btn-ghost w-6 h-6 rounded text-xs font-bold">-10</button>
                  <div class="font-mono-kr font-black text-lg min-w-[54px] text-right" style="color: ${tc.hex};">${t.score}</div>
                  <button data-score-adj="${tk}:10" class="btn-ghost w-6 h-6 rounded text-xs font-bold">+10</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Team Skill Inventory + Direct Host Trigger & Active 3/4 Proposal Monitor -->
      <div class="surface-card rounded-2xl p-3.5 space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold">🃏 팀별 핵심 6스킬 (${modeKey === 'topic' ? '주제' : '상식'})</span>
          <span class="text-[10px]" style="color: var(--text-muted);">클릭 시 진행자 직접 발동</span>
        </div>
        ${['A', 'B', 'C'].map(tk => {
          const bag = state.teams[tk].chances[modeKey] || {};
          const tc = TEAM_COLORS[tk];
          const prop = proposals && proposals[tk];
          return `
            <div class="surface-inset rounded-xl p-2 space-y-1.5">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold" style="color: ${tc.hex};">${esc(state.teams[tk].name)}</span>
                ${prop ? `<span class="font-mono-kr text-[10px] px-1.5 py-0.5 rounded animate-pulse" style="background: var(--amber-soft); color: var(--amber);">🗳️ ${SKILL_META[prop.skillKey].short} 투표 ${Object.values(prop.votes || {}).filter(v => v === 'yes').length}/${prop.needed}</span>` : ''}
              </div>
              <div class="flex flex-wrap gap-1">
                ${getModeSkillKeys(modeKey).map(sk => {
                  const m = SKILL_META[sk];
                  const cnt = bag[sk] || 0;
                  return `
                    <button data-host-skill="${tk}:${modeKey}:${sk}" class="px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition"
                      style="background: ${cnt > 0 ? 'var(--bg-elevated)' : 'transparent'}; border: 1px solid ${cnt > 0 ? m.color : 'var(--border)'}; opacity: ${cnt > 0 ? '1' : '0.4'};"
                      ${cnt <= 0 ? 'disabled' : ''} title="${esc(m.name)}: ${esc(m.desc)}">
                      <span>${m.icon}</span><span>${m.short}</span><span class="font-mono-kr font-bold" style="color:${m.color};">${cnt}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Per-Player Live Submission Status (Random mode) -->
      ${modeKey === 'random' ? renderHostPlayerSubmissionBox() : renderHostTopicActivityBox()}
    </aside>
  `;
}

function renderHostActiveMissionCard(am) {
  const sw = state.stopwatch || { running: false, startedAt: 0, elapsedMs: 0, laps: [] };
  const curMs = sw.elapsedMs + (sw.running ? Date.now() - sw.startedAt : 0);
  const digRes = am.digitalType && am.revealed ? evaluateDigitalMission(am) : null;
  const inputCount = Object.keys(am.inputs || {}).length;
  return `
    <div class="surface-card rounded-2xl p-3.5 space-y-2.5 animate-enter" style="border: 2px solid var(--amber);">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-black" style="color: var(--amber);">🎯 진행 중: ${esc(am.title)}</span>
        <button id="btn-host-close-mission" class="btn-ghost px-2 py-0.5 rounded text-[11px]">닫기</button>
      </div>
      ${am.digitalType ? `
        <div class="surface-inset rounded-xl p-2.5 space-y-2 text-xs">
          <div class="flex items-center justify-between">
            <span style="color: var(--text-secondary);">실시간 제출: <strong class="font-mono-kr" style="color: var(--amber);">${inputCount}건</strong></span>
            ${!am.revealed ? `<button id="btn-host-reveal-digital" class="btn-accent px-3 py-1 rounded-lg text-xs font-bold">🔓 결과 동시 공개!</button>` : `<span class="font-bold" style="color: var(--correct);">공개 완료</span>`}
          </div>
          ${digRes ? `<div class="font-bold text-xs" style="color: var(--correct);">${esc(digRes.summary)}</div>` : ''}
        </div>
      ` : ''}
      ${am.stopwatch ? `
        <div class="surface-inset rounded-xl p-2.5 space-y-2 text-center">
          <div id="host-stopwatch-readout" class="font-mono-kr font-black text-3xl" style="color: var(--amber);">${(curMs / 1000).toFixed(2)}s</div>
          <div class="flex items-center justify-center gap-1.5">
            <button id="btn-sw-toggle" class="btn-accent px-3 py-1.5 rounded-lg text-xs font-bold">${sw.running ? '⏸ 정지' : '▶ 시작'}</button>
            <button id="btn-sw-lap" class="btn-ghost px-2.5 py-1.5 rounded-lg text-xs font-semibold">🚩 랩 기록</button>
            <button id="btn-sw-reset" class="btn-ghost px-2.5 py-1.5 rounded-lg text-xs">↺ 리셋</button>
          </div>
          ${sw.laps.length ? `<div class="flex flex-wrap gap-1 justify-center pt-1">${sw.laps.map(l => `<span class="tag-pill font-mono-kr text-[10px]">${esc(l.label)}: <strong>${l.sec}s</strong></span>`).join('')}</div>` : ''}
        </div>
      ` : ''}
      <div class="grid grid-cols-3 gap-1.5">
        ${['A', 'B', 'C'].map(tk => `
          <button data-spin-roulette="${tk}" class="py-1.5 rounded-lg text-[11px] font-bold text-white" style="background:${TEAM_COLORS[tk].hex};">🎡 ${esc(state.teams[tk].name)}</button>
        `).join('')}
      </div>
    </div>
  `;
}

function renderHostPlayerSubmissionBox() {
  const subs = state.playerSubmissions || {};
  const totalAssigned = state.players.filter(p => p.team).length;
  const submittedCnt = Object.keys(subs).filter(pid => subs[pid] && subs[pid].optIdx != null).length;
  return `
    <div class="surface-card rounded-2xl p-3.5 space-y-2">
      <div class="flex items-center justify-between text-xs">
        <span class="font-bold">👥 개인 제출 현황</span>
        <span class="font-mono-kr font-bold" style="color: var(--accent);">${submittedCnt} / ${totalAssigned}명</span>
      </div>
      <div class="space-y-1.5">
        ${['A', 'B', 'C'].map(tk => {
          const members = getTeamMembers(tk);
          const tc = TEAM_COLORS[tk];
          return `
            <div class="surface-inset rounded-xl p-2">
              <div class="flex items-center justify-between text-[11px] mb-1">
                <span class="font-bold" style="color:${tc.hex};">${esc(state.teams[tk].name)}</span>
                <span class="font-mono-kr text-[10px]" style="color:var(--text-muted);">${members.filter(m => subs[m.id] && subs[m.id].optIdx != null).length}/${members.length}</span>
              </div>
              <div class="flex flex-wrap gap-1">
                ${members.length === 0 ? `<span class="text-[10px]" style="color:var(--text-muted);">배정된 팀원 없음</span>` : members.map(m => {
                  const s = subs[m.id];
                  const has = s && s.optIdx != null;
                  const locked = has && isSubmissionLocked(s, state.hintOpened);
                  const isAce = state.acePicks[tk] === m.id;
                  return `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1"
                    style="background:${has ? (locked ? tc.badgeBg : 'var(--amber-soft)') : 'var(--bg-surface)'}; border:1px solid ${has ? (locked ? tc.hex : 'var(--amber)') : 'var(--border)'}; color:${has ? 'var(--text-primary)' : 'var(--text-muted)'};">
                    ${isAce ? '🌟' : ''}${esc(m.name)}${has ? (locked ? ' 🔒' : ' ⏳') : ''}
                  </span>`;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderHostTopicActivityBox() {
  const bets = Object.values(state.topicBets || {});
  const supTotal = ['A', 'B', 'C'].reduce((acc, tk) => acc + Object.keys((state.topicSupporters && state.topicSupporters[tk]) || {}).length, 0);
  return `
    <div class="surface-card rounded-2xl p-3.5 space-y-2 text-xs">
      <div class="font-bold">📡 비전문 참여 현황 (서포터 · 토토)</div>
      <div class="grid grid-cols-2 gap-2">
        <div class="surface-inset rounded-xl p-2 text-center">
          <div class="text-[10px]" style="color:var(--text-muted);">합법 검색 시그널</div>
          <div class="font-mono-kr font-black text-lg" style="color:var(--accent);">${supTotal}건</div>
        </div>
        <div class="surface-inset rounded-xl p-2 text-center">
          <div class="text-[10px]" style="color:var(--text-muted);">관전자 승부예측</div>
          <div class="font-mono-kr font-black text-lg" style="color:var(--amber);">${bets.length}명</div>
        </div>
      </div>
      ${bets.length ? `
        <div class="flex flex-wrap gap-1 pt-1">
          ${bets.map(b => `
            <span class="tag-pill text-[10px]">
              ${esc(b.name)} → ${esc(state.teams[b.targetTeam].name)} <strong style="color:${b.pick === 'correct' ? 'var(--correct)' : 'var(--crimson)'};">${b.pick === 'correct' ? '정배' : '역배'}</strong>
            </span>
          `).join('')}
        </div>
      ` : `<div class="text-[11px]" style="color:var(--text-muted);">참가자 폰에서 검색 시그널 및 승부예측을 보내면 여기에 집계됩니다.</div>`}
    </div>
  `;
}

// =========================================================================
// TAB 1: LOBBY & TEAM DRAFT (2-Pane Tablet Layout)
// =========================================================================
function renderHostLobby() {
  const unassigned = state.players.filter(p => !p.team);
  const stage = state.lobbyStage || 'checkin';
  const curDraftTk = getCurrentDraftTeam();

  return `
    <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-4 animate-enter">
      <!-- Left: Lobby Control Flow -->
      <div class="space-y-4">
        <div class="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="stamp-badge" style="color: var(--accent);">LOBBY · ROOM #${esc(state.roomCode)}</span>
              <h2 class="font-serif-kr font-bold text-xl mt-1">참가자 입장 &amp; 팀 구성 (${state.players.length}명 입장)</h2>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button id="btn-demo-players" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-semibold">👥 12명 데모 채우기</button>
              <button id="btn-auto-balance" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-semibold">🎲 랜덤 균등 배정</button>
              <button id="btn-lobby-start-game" class="btn-accent px-4 py-1.5 rounded-xl text-xs font-bold">🚀 퀴즈쇼 시작 ▶</button>
            </div>
          </div>

          <!-- Stage Steps -->
          <div class="grid grid-cols-4 gap-1.5 text-center text-xs">
            ${[['checkin', '1. 입장·팀장'], ['draft', '2. 드래프트'], ['naming', '3. 팀명 짓기'], ['ready', '4. 준비 완료']].map(([k, lbl]) => `
              <button data-set-lobby-stage="${k}" class="py-2 rounded-xl font-bold transition"
                style="background:${stage === k ? 'var(--accent-soft)' : 'var(--bg-surface-2)'}; color:${stage === k ? 'var(--accent)' : 'var(--text-secondary)'}; border:1px solid ${stage === k ? 'var(--accent-border)' : 'var(--border)'};">${lbl}</button>
            `).join('')}
          </div>

          <!-- Manual Add Player Form -->
          <form id="host-add-player-form" class="flex gap-2">
            <input id="input-host-p-emoji" type="text" class="input-analog w-16 text-center text-base py-1.5" value="😎" maxlength="4" />
            <input id="input-host-p-name" type="text" class="input-analog flex-1 text-sm py-1.5" placeholder="현장 참가자 이름 직접 추가..." maxlength="12" />
            <button type="submit" class="btn-ghost px-4 py-1.5 rounded-xl text-xs font-bold shrink-0">+ 추가</button>
          </form>

          <!-- Stage Action Body -->
          ${stage === 'checkin' ? `
            <div class="surface-inset rounded-xl p-3.5 space-y-3">
              <div class="flex items-center justify-between">
                <div class="text-xs font-bold">대기 인원 (${unassigned.length}명) — 팀장을 지정하면 스네이크 드래프트를 시작할 수 있어요</div>
                <button id="btn-start-draft" class="btn-accent px-3.5 py-1.5 rounded-xl text-xs font-bold">🎯 스네이크 드래프트 시작</button>
              </div>
              <div class="flex flex-wrap gap-2">
                ${unassigned.length === 0 ? `<span class="text-xs" style="color:var(--text-muted);">미배정 대기 인원이 없습니다.</span>` : unassigned.map(p => `
                  <div class="surface-card rounded-xl px-3 py-2 flex items-center gap-2 text-xs">
                    <span class="text-base">${esc(p.emoji)}</span>
                    <span class="font-bold">${esc(p.name)}</span>
                    <div class="flex gap-1 ml-1">
                      ${['A', 'B', 'C'].map(tk => `<button data-cap-team="${p.id}:${tk}" class="px-1.5 py-0.5 rounded font-bold text-[10px] text-white" style="background:${TEAM_COLORS[tk].hex};" title="${TEAM_COLORS[tk].short} 팀장 지정">${tk}장</button>`).join('')}
                      <button data-remove-player="${p.id}" class="px-1 text-[10px]" style="color:var(--crimson);" title="퇴장">✕</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${stage === 'draft' ? `
            <div class="surface-inset rounded-xl p-4 space-y-3" style="border: 2px solid ${TEAM_COLORS[curDraftTk].hex};">
              <div class="flex items-center justify-between">
                <div class="font-bold text-base" style="color: ${TEAM_COLORS[curDraftTk].hex};">
                  🎯 현재 지명 차례 (#${(state.draftPickIdx || 0) + 1}): ${esc(state.teams[curDraftTk].name)}
                </div>
                <span class="text-xs" style="color:var(--text-secondary);">팀장 폰 또는 아래 클릭으로 영입</span>
              </div>
              <div class="flex flex-wrap gap-2">
                ${unassigned.map(p => `
                  <button data-draft-pick="${curDraftTk}:${p.id}" class="surface-card hover:scale-105 transition px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-2">
                    <span class="text-lg">${esc(p.emoji)}</span><span>${esc(p.name)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${stage === 'naming' ? `
            <div class="surface-inset rounded-xl p-4 space-y-3">
              <div class="text-xs font-bold">✨ 팀 이름 짓기 (각 팀장 폰에서 입력하거나 진행자가 직접 확정)</div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                ${['A', 'B', 'C'].map(tk => `
                  <div class="surface-card rounded-xl p-3 space-y-2" style="border-top: 3px solid ${TEAM_COLORS[tk].hex};">
                    <div class="text-xs font-bold" style="color:${TEAM_COLORS[tk].hex};">${TEAM_COLORS[tk].short} ${state.teamNameConfirmed[tk] ? '✅ 확정' : '⏳ 대기'}</div>
                    <div class="flex gap-1">
                      <input id="host-tname-${tk}" type="text" class="input-analog text-xs py-1.5" value="${esc(state.teams[tk].name)}" maxlength="16" />
                      <button data-save-tname="${tk}" class="btn-accent px-2.5 py-1.5 rounded-lg text-xs font-bold shrink-0">확정</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- 3 Team Roster Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          ${['A', 'B', 'C'].map(tk => {
            const t = state.teams[tk];
            const tc = TEAM_COLORS[tk];
            const members = getTeamMembers(tk);
            return `
              <div class="surface-card rounded-2xl p-3.5 space-y-2.5" style="border-top: 4px solid ${tc.hex};">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-base" style="color:${tc.hex};">${esc(t.name)}</span>
                  <span class="font-mono-kr text-xs" style="color:var(--text-muted);">${members.length}/4명</span>
                </div>
                <div class="space-y-1.5">
                  ${members.length === 0 ? `<div class="text-xs py-3 text-center" style="color:var(--text-muted);">배정 대기 중</div>` : members.map(m => {
                    const isCap = t.leaderId === m.id;
                    return `
                      <div class="surface-inset rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1 text-xs">
                        <div class="flex items-center gap-1.5 min-w-0">
                          <span>${esc(m.emoji)}</span>
                          <span class="font-bold truncate">${esc(m.name)}</span>
                          ${isCap ? `<span title="팀장">👑</span>` : ''}
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          ${!isCap ? `<button data-set-leader="${m.id}" class="text-[10px] px-1.5 py-0.5 rounded btn-ghost" title="팀장으로 지정">👑</button>` : ''}
                          <select data-move-player="${m.id}" class="bg-transparent text-[10px] border rounded px-1 py-0.5" style="border-color:var(--border);">
                            <option value="A" ${m.team === 'A' ? 'selected' : ''}>A</option>
                            <option value="B" ${m.team === 'B' ? 'selected' : ''}>B</option>
                            <option value="C" ${m.team === 'C' ? 'selected' : ''}>C</option>
                            <option value="">대기</option>
                          </select>
                          <button data-remove-player="${m.id}" class="text-[10px] px-1" style="color:var(--crimson);">✕</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Right: Quick Connection & Game Setup Card -->
      <aside class="space-y-3">
        <div class="surface-card rounded-2xl p-4 space-y-3">
          <div class="text-xs font-bold flex items-center gap-1.5"><span>📺</span><span>3화면 현장 셋업 체크</span></div>
          <p class="text-xs leading-relaxed" style="color:var(--text-secondary);">
            1) <strong>TV 보드</strong>를 열면 대형 QR 코드가 바로 TV에 뜹니다.<br/>
            2) 친구 12명이 TV QR을 찍고 입장한 뒤, <strong>교차 착석</strong>해 팀 상의 없이 각자 제출합니다.
          </p>
          <div class="grid grid-cols-2 gap-2">
            <button id="btn-lobby-copy-board" class="btn-ghost py-2 rounded-xl text-xs font-semibold">📋 TV 링크 복사</button>
            <button id="btn-lobby-open-board" class="btn-accent py-2 rounded-xl text-xs font-bold">📺 TV 보드 열기</button>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button id="btn-lobby-qr" class="btn-ghost py-2 rounded-xl text-xs font-semibold">📱 참가자 QR 보기</button>
            <button id="btn-lobby-reset-all" class="btn-ghost py-2 rounded-xl text-xs font-semibold" style="color:var(--crimson);">🧹 점수·기록 초기화</button>
          </div>
        </div>
        ${renderDirectorSidebar('random')}
      </aside>
    </div>
  `;
}

// =========================================================================
// TAB 2: RANDOM QUIZ DIRECTOR CONSOLE (Galaxy Tab S9+ 2-Pane)
// =========================================================================
function renderHostRandomConsole() {
  const phase = state.phase || 'draft';
  const rules = state.gameConfig.rules;
  const q = getQuestionById(state.currentQId);
  const pendingQ = getQuestionById(state.pendingQId);

  // Determine the SINGLE primary next-action button so MC never hunts!
  let primaryBtnHtml = '';
  if (phase === 'draft') {
    primaryBtnHtml = `<button id="btn-close-vote" class="btn-accent px-5 py-3 rounded-xl text-sm font-black shadow-lg">🗳️ 투표 마감 &amp; 다음 단계 ▶</button>`;
  } else if (phase === 'ace_prep') {
    primaryBtnHtml = `<button id="btn-launch-from-ace" class="btn-accent px-5 py-3 rounded-xl text-sm font-black shadow-lg">🚀 문제 출제 시작 ▶</button>`;
  } else if (phase === 'question' && !state.optionsOpened) {
    primaryBtnHtml = `<button id="btn-open-options-now" class="btn-accent px-5 py-3 rounded-xl text-sm font-black shadow-lg">⚡ 선지 즉시 오픈 ▶</button>`;
  } else if (phase === 'question' && state.optionsOpened) {
    primaryBtnHtml = `<button id="btn-reveal-selectors" class="btn-accent px-5 py-3 rounded-xl text-sm font-black shadow-lg">👀 선택자 배지 일괄 공개 ▶</button>`;
  } else if (phase === 'selector_reveal') {
    primaryBtnHtml = `<button id="btn-reveal-answer" class="btn-correct px-5 py-3 rounded-xl text-sm font-black shadow-lg">✨ 정답 공개 &amp; 자동 채점 ▶</button>`;
  } else if (phase === 'answer_reveal') {
    primaryBtnHtml = `<button id="btn-next-round" class="btn-accent px-5 py-3 rounded-xl text-sm font-black shadow-lg">🎲 다음 라운드 카드 뽑기 ▶</button>`;
  }

  return `
    <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_415px] gap-4 animate-enter">
      <!-- LEFT MAIN STAGE & DIRECTOR CONTROLS -->
      <div class="space-y-3">
        <!-- Top Primary Action & Live Rules Quick Strip -->
        <div class="surface-card rounded-2xl p-3.5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
              ${[['draft', '1.투표'], ['ace_prep', '2.에이스'], ['question', '3.풀이'], ['selector_reveal', '4.선택자'], ['answer_reveal', '5.채점']].map(([p, lbl]) => `
                <span class="px-2 py-1 rounded-lg" style="background:${phase === p ? 'var(--accent)' : 'var(--bg-surface-2)'}; color:${phase === p ? '#fff' : 'var(--text-muted)'};">${lbl}</span>
              `).join('')}
              <span class="font-mono-kr text-[11px] ml-1" style="color:var(--text-muted);">R#${state.roundSeq} · 소진 ${state.usedIds.length}/${state.questions.length}</span>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              ${phase === 'question' && state.optionsOpened && !state.hintOpened && q && q.hint ? `<button id="btn-open-hint" class="btn-ghost px-3 py-2.5 rounded-xl text-xs font-bold" style="color:var(--amber); border-color:var(--amber-border);">💡 힌트 오픈</button>` : ''}
              ${phase === 'question' && state.optionsOpened ? `<button id="btn-extend-timer" class="btn-ghost px-3 py-2.5 rounded-xl text-xs font-semibold">⏱ +15초</button>` : ''}
              ${primaryBtnHtml}
            </div>
          </div>

          <!-- Instant Live Tuning Strip (No modal hunting during show!) -->
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t text-[11px]" style="border-color: var(--border); color: var(--text-secondary);">
            <label class="inline-flex items-center gap-1">
              <span>후보</span>
              <select id="quick-draft-count" class="bg-transparent border rounded px-1.5 py-0.5 font-mono-kr font-bold" style="border-color:var(--border);">
                ${[3, 4, 5].map(n => `<option value="${n}" ${rules.draftCount == n ? 'selected' : ''}>${n}장</option>`).join('')}
              </select>
            </label>
            <div class="inline-flex items-center gap-1">
              <button id="quick-toggle-reading" class="px-2 py-0.5 rounded-lg border font-semibold" style="border-color:${rules.readingTimeEnabled ? 'var(--correct-border)' : 'var(--border)'}; color:${rules.readingTimeEnabled ? 'var(--correct)' : 'var(--text-muted)'};">
                📖 리딩 ${rules.readingTimeEnabled ? 'ON' : 'OFF'}
              </button>
              ${rules.readingTimeEnabled ? `
                <select id="quick-reading-sec" class="bg-transparent border rounded px-1 py-0.5 font-mono-kr font-bold" style="border-color:var(--border);" title="리딩 타임 초 설정 (자동 = 지문길이·난이도 기준)">
                  <option value="0" ${!rules.readingTimeOverrideSec ? 'selected' : ''}>자동</option>
                  ${[3, 4, 5, 6, 8, 10, 12, 15].map(s => `<option value="${s}" ${Number(rules.readingTimeOverrideSec) === s ? 'selected' : ''}>${s}초</option>`).join('')}
                </select>
              ` : ''}
            </div>
            <label class="inline-flex items-center gap-1">
              <span>오클릭유예</span>
              <select id="quick-undo-sec" class="bg-transparent border rounded px-1.5 py-0.5 font-mono-kr font-bold" style="border-color:var(--border);">
                ${[1, 2, 3].map(n => `<option value="${n}" ${rules.undoGraceSec == n ? 'selected' : ''}>${n}초</option>`).join('')}
              </select>
            </label>
            <button id="quick-toggle-ace" class="px-2 py-0.5 rounded-lg border font-semibold" style="border-color:${rules.acePrepEnabled ? 'var(--accent-border)' : 'var(--border)'}; color:${rules.acePrepEnabled ? 'var(--accent)' : 'var(--text-muted)'};">
              🌟 에이스텀 ${rules.acePrepEnabled ? 'ON' : 'OFF'}
            </button>
            <button id="quick-toggle-bounty" class="px-2 py-0.5 rounded-lg border font-semibold" style="border-color:${rules.bountyEnabled ? 'var(--crimson-border)' : 'var(--border)'}; color:${rules.bountyEnabled ? 'var(--crimson)' : 'var(--text-muted)'};">
              💰 현상금 ${rules.bountyEnabled ? 'ON' : 'OFF'}
            </button>
            <div class="inline-flex items-center gap-1 ml-auto">
              <span>배수:</span>
              ${[1, 1.5, 2].map(m => `
                <button data-set-mult="${m}" class="px-2 py-0.5 rounded-lg font-mono-kr font-bold" style="background:${rules.roundMultiplier == m ? 'var(--crimson)' : 'var(--bg-surface-2)'}; color:${rules.roundMultiplier == m ? '#fff' : 'var(--text-secondary)'};">×${m}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- MAIN STAGE CONTENT BY PHASE -->
        ${phase === 'draft' ? renderHostDraftStage() : ''}
        ${phase === 'ace_prep' ? renderHostAcePrepStage(pendingQ) : ''}
        ${(phase === 'question' || phase === 'selector_reveal' || phase === 'answer_reveal') ? renderHostQuestionStage(q) : ''}
      </div>

      <!-- RIGHT DIRECTOR SIDEBAR -->
      ${renderDirectorSidebar('random')}
    </div>
  `;
}

function renderHostDraftStage() {
  const counts = getVoteCounts();
  const totalVotes = Object.values(counts).reduce((a, b) => a + b, 0);
  const maxV = Math.max(1, ...Object.values(counts));
  const candidates = (state.draftCandidates || []).map(id => getQuestionById(id)).filter(Boolean);

  return `
    <div class="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-serif-kr font-bold text-lg">🗳️ 다음 문제 투표 (후보 ${candidates.length}장 · ${totalVotes}표 참여)</h3>
          <p class="text-xs" style="color:var(--text-muted);">참가자 폰에서 투표 중입니다. 원하는 카드를 바로 클릭해 즉시 출제할 수도 있어요.</p>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <select id="draft-filter-diff" class="input-analog w-auto text-xs py-1.5">
            <option value="all" ${state.draftFilterDiff === 'all' ? 'selected' : ''}>전체 난이도</option>
            <option value="하" ${state.draftFilterDiff === '하' ? 'selected' : ''}>하</option>
            <option value="중" ${state.draftFilterDiff === '중' ? 'selected' : ''}>중</option>
            <option value="상" ${state.draftFilterDiff === '상' ? 'selected' : ''}>상</option>
          </select>
          <button id="btn-redraw-draft" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-semibold">🔄 다시 뽑기</button>
          <button id="btn-instant-random" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-bold" style="color:var(--accent);">⚡ 투표 생략 즉시 출제</button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${candidates.map(c => {
          const v = counts[c.id] || 0;
          const pct = totalVotes > 0 ? Math.round((v / totalVotes) * 100) : 0;
          const leading = totalVotes > 0 && v === maxV;
          return `
            <div data-draft-card="${c.id}" class="mystery-card rounded-2xl p-4 flex flex-col justify-between gap-3 ${leading ? 'is-leading' : ''}">
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-1">
                  <span class="tag-pill text-[11px] font-bold">${esc(c.domain)}</span>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold" style="${diffBadgeStyle(c.diff)}">${esc(c.diff)} · ${esc(c.lenCat || calcLenCat(c.q))}</span>
                </div>
                <div class="font-bold text-lg leading-snug pt-1">${esc(c.teaser || c.domain)}</div>
                <div class="flex flex-wrap gap-1">${(c.tags || []).slice(0, 5).map(tg => `<span class="tag-pill text-[10px]">#${esc(tg)}</span>`).join('')}</div>
                <div class="text-[11px] line-clamp-2" style="color:var(--text-muted);">${esc(c.q)}</div>
              </div>
              <div class="space-y-2 pt-2 border-t" style="border-color:var(--border);">
                <div class="flex items-center justify-between text-xs font-mono-kr">
                  <span style="color:var(--accent); font-weight:700;">${v}표 (${pct}%)</span>
                  <button data-launch-card="${c.id}" class="btn-ghost px-2.5 py-1 rounded-lg text-[11px] font-bold">이 문제 출제 ▶</button>
                </div>
                <div class="h-1.5 rounded-full overflow-hidden" style="background:var(--bg-surface-2);">
                  <div class="h-full rounded-full transition-all" style="width:${pct}%; background:var(--accent);"></div>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderHostAcePrepStage(pendingQ) {
  const bTarget = state.bountyTargetTeam;
  return `
    <div class="surface-card rounded-2xl p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="stamp-badge" style="color:var(--amber);">🌟 공개 에이스 지목 타임</span>
          <h3 class="font-serif-kr font-bold text-xl mt-1">
            선정 카드: ${pendingQ ? `${esc(pendingQ.teaser || pendingQ.domain)} (${esc(pendingQ.domain)} · ${esc(pendingQ.diff)})` : '-'}
          </h3>
          <p class="text-xs mt-0.5" style="color:var(--text-secondary);">
            문제가 공개되기 전에 각 팀 에이스 1명을 공개 선언하세요! 에이스가 정답을 맞히면 개인 점수 <strong>×${state.gameConfig.rules.aceMultiplier}배</strong>!
          </p>
        </div>
        ${bTarget ? `<div class="px-3 py-1.5 rounded-xl text-xs font-bold" style="background:var(--crimson-soft); color:var(--crimson); border:1px solid var(--crimson-border);">💰 현상금 라운드! ${esc(state.teams[bTarget].name)} 격파 시 ${state.gameConfig.rules.bountyStealPts}점 강탈!</div>` : ''}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${['A', 'B', 'C'].map(tk => {
          const tc = TEAM_COLORS[tk];
          const members = getTeamMembers(tk);
          const picked = state.acePicks[tk];
          return `
            <div class="surface-inset rounded-2xl p-3.5 space-y-2.5" style="border-top: 3px solid ${tc.hex};">
              <div class="flex items-center justify-between">
                <span class="font-bold text-sm" style="color:${tc.hex};">${esc(state.teams[tk].name)}</span>
                <span class="text-[11px]" style="color:var(--text-muted);">${picked ? '🌟 지정 완료' : '미지정 (선택)'}</span>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                ${members.map(m => `
                  <button data-pick-ace="${tk}:${m.id}" class="py-2 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
                    style="background:${picked === m.id ? tc.hex : 'var(--bg-surface)'}; color:${picked === m.id ? '#fff' : 'var(--text-primary)'}; border:1px solid ${picked === m.id ? tc.hex : 'var(--border)'};">
                    <span>${picked === m.id ? '🌟' : esc(m.emoji)}</span><span class="truncate">${esc(m.name)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderHostQuestionStage(q) {
  if (!q) return `<div class="surface-card rounded-2xl p-8 text-center text-sm" style="color:var(--text-muted);">문제를 불러오는 중...</div>`;
  const phase = state.phase;
  const subs = state.playerSubmissions || {};
  const expSrc = resolveExpImgSrc(q);
  const readRem = !state.optionsOpened && state.optionsOpenAt ? Math.max(0, Math.ceil((state.optionsOpenAt - Date.now()) / 1000)) : 0;
  const timeRem = state.optionsOpened && state.timerEndsAt ? Math.max(0, Math.ceil((state.timerEndsAt - Date.now()) / 1000)) : null;

  // Group selectors by option index
  const byOpt = [[], [], [], []];
  Object.entries(subs).forEach(([pid, s]) => {
    const p = getPlayerById(pid);
    if (p && s && s.optIdx != null && byOpt[s.optIdx]) byOpt[s.optIdx].push(p);
  });

  return `
    <div class="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
      <!-- Question Header + Live Reading/Answer Timer -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="font-mono-kr text-xs font-bold px-2 py-0.5 rounded" style="background:var(--accent-soft); color:var(--accent);">${esc(q.id)}</span>
          <span class="tag-pill text-xs font-semibold">${esc(q.domain)}</span>
          <span class="px-2 py-0.5 rounded-full text-xs font-bold" style="${diffBadgeStyle(q.diff)}">${esc(q.diff)}</span>
          ${state.bountyTargetTeam ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold" style="background:var(--crimson-soft); color:var(--crimson);">💰 ${esc(state.teams[state.bountyTargetTeam].name)} 현상금</span>` : ''}
        </div>
        <div class="flex items-center gap-2">
          ${!state.optionsOpened ? `
            <span id="host-reading-pill" class="font-mono-kr text-sm font-black px-3 py-1 rounded-xl" style="background:var(--amber-soft); color:var(--amber);">📖 리딩 ${readRem}초</span>
          ` : timeRem !== null ? `
            <span id="timer-sec-text" class="font-mono-kr text-sm font-black px-3 py-1 rounded-xl" style="background:${timeRem <= 10 ? 'var(--crimson-soft)' : 'var(--bg-surface-2)'}; color:${timeRem <= 10 ? 'var(--crimson)' : 'var(--accent)'};">⏱ ${timeRem}초</span>
          ` : ''}
          <button id="btn-toggle-cheat" class="btn-ghost px-2.5 py-1 rounded-lg text-[11px]">${state.showHostCheat ? '👁️ 정답표시 ON' : '🙈 정답숨김'}</button>
          <button data-edit-q="${q.id}" class="btn-ghost px-2.5 py-1 rounded-lg text-[11px]">✏️ 수정</button>
        </div>
      </div>

      <!-- Progress Bar -->
      ${state.optionsOpened && state.timerEndsAt ? `
        <div class="h-1.5 rounded-full overflow-hidden" style="background:var(--bg-surface-2);">
          <div id="timer-progress-bar" class="h-full rounded-full transition-all" style="width:100%; background:var(--accent);"></div>
        </div>
      ` : ''}

      <!-- Question Passage -->
      <div class="text-lg sm:text-xl font-bold leading-relaxed break-keep">${esc(q.q)}</div>

      <!-- Hint Box (Always visible dimmed to Host, highlighted when opened; hidden if no hint) -->
      ${q.hint ? `
      <div class="surface-inset rounded-xl p-3 flex items-start gap-2 text-xs sm:text-sm" style="border-left: 3px solid ${state.hintOpened ? 'var(--amber)' : 'var(--border)'}; opacity: ${state.hintOpened ? '1' : '0.68'};">
        <span class="font-bold shrink-0" style="color:var(--amber);">💡 ${state.hintOpened ? '힌트 공개됨' : '힌트 (미공개)'}</span>
        <span style="color:var(--text-secondary);">${esc(q.hint)}</span>
      </div>
      ` : ''}

      <!-- 4 Options Grid with Live Selector Badges -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${q.opts.map((opt, idx) => {
          const isElim = state.eliminatedOpts.includes(idx);
          const isAns = idx === q.ansIdx;
          const showCorrect = phase === 'answer_reveal' && isAns;
          const showCheat = state.showHostCheat && isAns && phase !== 'answer_reveal';
          const pickers = byOpt[idx];
          return `
            <div class="surface-inset rounded-xl p-3 space-y-2 transition ${isElim ? 'tv-opt-eliminated' : ''} ${showCorrect ? 'tv-opt-correct' : ''}"
              style="${showCheat ? 'border-color: var(--correct-border);' : ''}">
              <div class="flex items-start gap-2">
                <span class="font-mono-kr font-black text-base shrink-0" style="color:${showCorrect || showCheat ? 'var(--correct)' : 'var(--accent)'};">${CIRCLES[idx]}</span>
                <span class="text-sm font-semibold leading-snug flex-1">${esc(opt)}</span>
                ${showCorrect ? `<span class="text-xs font-black px-1.5 py-0.5 rounded" style="background:var(--correct); color:#081c15;">정답</span>` : showCheat ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded" style="background:var(--correct-soft); color:var(--correct);">MC정답</span>` : ''}
              </div>
              ${(phase === 'selector_reveal' || phase === 'answer_reveal' || state.showHostCheat) && pickers.length ? `
                <div class="flex flex-wrap gap-1 pt-1 border-t" style="border-color:var(--border);">
                  ${pickers.map(p => `
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold animate-badge-pop"
                      style="background:${TEAM_COLORS[p.team].badgeBg}; color:${TEAM_COLORS[p.team].hex}; border:1px solid ${TEAM_COLORS[p.team].border};">
                      ${esc(p.emoji)} ${esc(p.name)}
                    </span>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <!-- Explanation & Round Score Breakdown (Shown in Host Cheat or Answer Reveal) -->
      ${phase === 'answer_reveal' || state.showHostCheat ? `
        <div class="surface-inset rounded-xl p-3.5 space-y-2.5" style="border-left: 3.5px solid var(--correct);">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold" style="color:var(--correct);">📖 해설 ${phase !== 'answer_reveal' ? '(MC 미리보기)' : ''}</span>
            ${expSrc ? `<span class="text-[11px] font-semibold" style="color:var(--accent);">🖼️ 해설 도해 연동됨</span>` : ''}
          </div>
          <div class="grid grid-cols-1 ${expSrc ? 'sm:grid-cols-[1fr_220px]' : ''} gap-3 items-center">
            <p class="text-xs sm:text-sm leading-relaxed" style="color:var(--text-secondary);">${esc(q.exp)}</p>
            ${expSrc ? `<img src="${esc(expSrc)}" data-lightbox-src="${esc(expSrc)}" alt="해설 이미지" class="w-full rounded-xl border cursor-zoom-in object-contain bg-[#191816]" style="border-color:var(--border);" />` : ''}
          </div>
        </div>
      ` : ''}

      <!-- Round Scoring Summary Breakdown -->
      ${phase === 'answer_reveal' && state.lastRoundSummary ? renderHostRoundScoreSummary(state.lastRoundSummary) : ''}
    </div>
  `;
}

function renderHostRoundScoreSummary(sum) {
  return `
    <div class="surface-inset rounded-2xl p-3.5 space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold">📊 이번 라운드 팀별·개인별 채점 결과</span>
        ${sum.bountyEvent ? `<span class="text-xs font-bold" style="color:${sum.bountyEvent.defended ? 'var(--correct)' : 'var(--crimson)'};">${sum.bountyEvent.defended ? '🛡️ 1위 팀 현상금 방어!' : `💰 ${esc(state.teams[sum.bountyEvent.winner].name)} 현상금 +${sum.bountyEvent.pts} 강탈!`}</span>` : ''}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        ${['A', 'B', 'C'].map(tk => {
          const tr = sum.teams[tk];
          const tc = TEAM_COLORS[tk];
          return `
            <div class="surface-card rounded-xl p-2.5 space-y-1.5" style="border-top:3px solid ${tc.hex};">
              <div class="flex items-center justify-between">
                <span class="font-bold text-xs" style="color:${tc.hex};">${esc(state.teams[tk].name)}</span>
                <span class="font-mono-kr font-black text-sm" style="color:${tr.total >= 0 ? 'var(--correct)' : 'var(--crimson)'};">${tr.total >= 0 ? '+' : ''}${tr.total}점</span>
              </div>
              <div class="space-y-1">
                ${(tr.memberBreakdown || []).map(mb => `
                  <div class="flex items-center justify-between text-[11px]">
                    <span>${esc(mb.emoji)} ${esc(mb.name)} ${mb.optIdx != null ? CIRCLES[mb.optIdx] : '-'}</span>
                    <span class="font-mono-kr font-bold" style="color:${mb.correct ? 'var(--correct)' : 'var(--text-muted)'};">+${mb.pts}</span>
                  </div>
                `).join('')}
              </div>
              ${tr.notes.length ? `<div class="text-[10px] pt-1 border-t font-semibold" style="border-color:var(--border); color:var(--amber);">${tr.notes.map(esc).join(' · ')}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// =========================================================================
// TAB 3: TOPIC QUIZ DIRECTOR CONSOLE (19-Topic Turn Pick + 8Q->4 Rounds 2-Card Vote + Cross-Team Prediction)
// =========================================================================
function renderHostTopicConsole() {
  const tp = state.topicPhase || 'grid';
  if (tp === 'grid') return renderHostTopicGrid();
  const info = getTopicInfo(state.topicActiveId);
  const curQ = getCurrentTopicQuestion();
  const roundNum = Math.min((state.topicPlayedCount || 0) + 1, state.topicMaxRounds || 4);
  const maxRounds = state.topicMaxRounds || 4;
  const pickTeam = state.topicPickTurnTeam || 'A';

  let primaryBtn = '';
  if (tp === 'setup') primaryBtn = `<button id="btn-topic-start-vote" class="btn-accent px-5 py-3 rounded-xl text-sm font-black">🗳️ ${roundNum}R 문제 2지선다 투표 ▶</button>`;
  else if (tp === 'vote') primaryBtn = `<button id="btn-topic-finalize-vote" class="btn-accent px-5 py-3 rounded-xl text-sm font-black">🚀 투표 마감 · 문제 출제 ▶</button>`;
  else if (tp === 'question' && !state.topicOptionsOpened) primaryBtn = `<button id="btn-topic-open-opts" class="btn-accent px-5 py-3 rounded-xl text-sm font-black">⚡ 선지 즉시 오픈 ▶</button>`;
  else if (tp === 'question') primaryBtn = `<button id="btn-topic-reveal-sel" class="btn-accent px-5 py-3 rounded-xl text-sm font-black">👀 대표 선택 공개 ▶</button>`;
  else if (tp === 'selector_reveal') primaryBtn = `<button id="btn-topic-score" class="btn-correct px-5 py-3 rounded-xl text-sm font-black">✨ 정답·예측 일괄 채점 ▶</button>`;
  else if (tp === 'answer_reveal') primaryBtn = `<button id="btn-topic-next-q" class="btn-accent px-5 py-3 rounded-xl text-sm font-black">${(state.topicPlayedCount || 0) + 1 < maxRounds ? `다음 ${roundNum + 1}라운드 준비 ▶` : '🏆 4라운드 완료 · 다음 팀 턴 ▶'}</button>`;
  else primaryBtn = `<button id="btn-topic-back-grid" class="btn-accent px-5 py-3 rounded-xl text-sm font-black">📋 ${getAllTopicsList().length}개 주제 보드로 돌아가기</button>`;

  return `
    <div class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_415px] gap-4 animate-enter">
      <div class="space-y-3">
        <!-- Topic Top Action Bar -->
        <div class="surface-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <button id="btn-topic-back-grid-top" class="btn-ghost px-2.5 py-1.5 rounded-lg text-xs">← 목록</button>
            <span class="text-xl">${info.icon}</span>
            <div>
              <div class="font-bold text-base">${esc(info.name)}</div>
              <div class="font-mono-kr text-[11px]" style="color:var(--text-muted);">
                ${tp === 'summary' ? `총 ${state.topicPlayedCount}라운드 완주` : `라운드 ${roundNum} / ${maxRounds}`}
                ${curQ ? ` · ${getTopicDiff(curQ)}` : ''}
                · 선택권: <strong style="color:${TEAM_COLORS[pickTeam].hex};">${esc(state.teams[pickTeam].name)}</strong>
              </div>
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            ${tp === 'question' && state.topicOptionsOpened && !state.topicHintOpened && curQ && curQ.hint ? `<button id="btn-topic-hint" class="btn-ghost px-3 py-2.5 rounded-xl text-xs font-bold" style="color:var(--amber); border-color:var(--amber-border);">💡 힌트</button>` : ''}
            ${tp === 'question' && state.topicOptionsOpened ? `<button id="btn-extend-timer" class="btn-ghost px-3 py-2.5 rounded-xl text-xs">⏱ +15초</button>` : ''}
            ${primaryBtn}
          </div>
        </div>

        <!-- 4-Round Progress Bar -->
        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          ${Array.from({ length: maxRounds }, (_, i) => {
            const playedId = (state.topicQueue || [])[i];
            const qItem = playedId ? getTopicQuestionById(playedId) : null;
            const done = i < (state.topicPlayedCount || 0) || tp === 'summary';
            const active = i === (state.topicPlayedCount || 0) && tp !== 'summary';
            return `
              <div class="px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5"
                style="background:${active ? 'var(--accent)' : done ? 'var(--correct-soft)' : 'var(--bg-surface)'}; color:${active ? '#fff' : done ? 'var(--correct)' : 'var(--text-secondary)'}; border:1px solid ${active ? 'var(--accent)' : 'var(--border)'};">
                <span>${done ? '✓' : (i + 1)}R</span>
                ${qItem ? `<span>${getTopicDiff(qItem)}</span><span class="opacity-75 text-[10px]">${esc(qItem.sub)}</span>` : `<span class="opacity-75 text-[10px]">2지선다 투표</span>`}
              </div>
            `;
          }).join('')}
        </div>

        <!-- SETUP PHASE: Pick 1 Representative per Team + Quick Difficulty Tuning for 8 Pool Qs -->
        ${tp === 'setup' ? `
          <div class="surface-card rounded-2xl p-5 space-y-4">
            <div>
              <h3 class="font-serif-kr font-bold text-lg">🎯 ${roundNum}라운드 출전 대표 지정 (각 팀 1명 · 출전 제한 없음)</h3>
              <p class="text-xs mt-1" style="color:var(--text-secondary);">
                • <strong>출전 대표 3인</strong>: 2장의 후보 카드 중 1장을 투표로 뽑아 대결합니다.<br/>
                • <strong>나머지 9명</strong>: 자기 팀이 아니어도 맞출 것 같은 대표(또는 전원 오답)를 예측해 팀 점수를 얻습니다! (검색 지원은 <strong>🔍 검색 찬스</strong> 스킬 발동 시에만 오픈)
              </p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${['A', 'B', 'C'].map(tk => {
                const tc = TEAM_COLORS[tk];
                const e = state.topicEntries[tk] || { role: 'compete', playerId: null };
                const members = getTeamMembers(tk);
                return `
                  <div class="surface-inset rounded-2xl p-3.5 space-y-2.5" style="border-top: 3.5px solid ${tc.hex};">
                    <div class="flex items-center justify-between">
                      <span class="font-bold text-sm" style="color:${tc.hex};">${esc(state.teams[tk].name)}</span>
                      <div class="flex gap-1">
                        <button data-topic-role="${tk}:compete" class="px-2 py-0.5 rounded text-[11px] font-bold" style="background:${e.role === 'compete' ? tc.hex : 'var(--bg-surface)'}; color:${e.role === 'compete' ? '#fff' : 'var(--text-muted)'};">출전</button>
                        <button data-topic-role="${tk}:spectate" class="px-2 py-0.5 rounded text-[11px] font-bold" style="background:${e.role === 'spectate' ? 'var(--amber)' : 'var(--bg-surface)'}; color:${e.role === 'spectate' ? '#111' : 'var(--text-muted)'};">관전</button>
                      </div>
                    </div>
                    ${e.role === 'compete' ? `
                      <div class="grid grid-cols-2 gap-1.5">
                        ${members.map(m => `
                          <button data-topic-rep="${tk}:${m.id}" class="py-1.5 px-2 rounded-lg text-xs font-bold truncate"
                            style="background:${e.playerId === m.id ? tc.badgeBg : 'var(--bg-surface)'}; color:${e.playerId === m.id ? tc.hex : 'var(--text-primary)'}; border:1px solid ${e.playerId === m.id ? tc.hex : 'var(--border)'};">
                            ${esc(m.emoji)} ${esc(m.name)}
                          </button>
                        `).join('')}
                      </div>
                    ` : `<div class="text-xs py-3 text-center rounded-xl" style="background:var(--bg-surface); color:var(--amber);">🎯 팀원 전원 정답자 예측 모드!</div>`}
                  </div>
                `;
              }).join('')}
            </div>

            <!-- Inline 8-Question Pool Preview & Quick Difficulty Override -->
            <div class="surface-inset rounded-2xl p-3 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="font-bold">📚 이번 세션 추출 풀 (${(state.topicPool || []).length}장 / 전체 ${getActiveQuestionsForTopic(state.topicActiveId).length}문항)</span>
                <div class="flex items-center gap-2">
                  <span class="text-[11px]" style="color:var(--text-muted);">쉬움2·보통4·어려움2 순으로 2장씩 투표</span>
                  ${(state.topicPlayedCount || 0) === 0 && getActiveQuestionsForTopic(state.topicActiveId).length > 8 ? `
                    <button id="btn-reshuffle-topic-pool" class="btn-secondary px-2 py-0.5 rounded-lg text-[11px] font-bold">🎲 8장 다시 뽑기</button>
                  ` : ''}
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                ${(state.topicPool || []).map(qid => {
                  const q = getTopicQuestionById(qid);
                  if (!q) return '';
                  const used = (state.topicUsedInSession || []).includes(qid);
                  const d = getTopicDiff(q);
                  return `
                    <div class="surface-card rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs ${used ? 'opacity-45' : ''}">
                      <div class="truncate">
                        <span class="font-mono-kr text-[10px]" style="color:var(--text-muted);">${esc(q.id)}</span>
                        <span class="font-bold ml-1">${esc(q.sub)}</span>
                      </div>
                      <div class="flex gap-1 shrink-0">
                        ${['쉬움', '보통', '어려움'].map(lv => `
                          <button data-set-topic-diff="${esc(q.id)}:${lv}" class="px-1.5 py-0.5 rounded text-[10px] font-bold"
                            style="${d === lv ? diffBadgeStyle(lv) : 'background:var(--bg-surface-2); color:var(--text-muted);'}">${lv}</button>
                        `).join('')}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        ` : ''}

        <!-- VOTE PHASE: 3 Competing Reps Vote 1 of 2 Candidate Questions! -->
        ${tp === 'vote' ? renderHostTopicVoteStage() : ''}

        <!-- QUESTION / SELECTOR REVEAL / ANSWER REVEAL -->
        ${(tp === 'question' || tp === 'selector_reveal' || tp === 'answer_reveal') && curQ ? renderHostTopicQuestionStage(curQ) : ''}

        <!-- SUMMARY -->
        ${tp === 'summary' ? `
          <div class="surface-card rounded-2xl p-8 text-center space-y-3">
            <div class="text-5xl">${info.icon}</div>
            <h3 class="font-serif-kr font-black text-2xl">${esc(info.name)} 4라운드 완주!</h3>
            <p class="text-sm" style="color:var(--text-secondary);">
              다음 주제 선택권이 <strong style="color:${TEAM_COLORS[pickTeam].hex};">${esc(state.teams[pickTeam].name)}</strong>으로 넘어갔습니다!
            </p>
          </div>
        ` : ''}
      </div>

      ${renderDirectorSidebar('topic')}
    </div>
  `;
}

function renderHostTopicVoteStage() {
  const pair = (state.topicVotePair || []).map(id => getTopicQuestionById(id)).filter(Boolean);
  const votes = state.topicRepVotes || {};
  const voteCount = Object.keys(votes).length;
  return `
    <div class="surface-card rounded-2xl p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="stamp-badge" style="color:var(--accent);">🗳️ 출전 대표 3인 · 2지선다 문제 투표</span>
          <h3 class="font-serif-kr font-bold text-xl mt-1">두 문제 중 이번 라운드에 풀 1문항을 선택 중! (${voteCount}/3표)</h3>
          <p class="text-xs mt-0.5" style="color:var(--text-secondary);">대표 폰에서 투표하거나, 진행자가 원하는 카드를 직접 클릭해 즉시 출제할 수 있습니다. (동점 시 주제 선택팀 우선)</p>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${pair.map((c, i) => {
          const voters = ['A', 'B', 'C'].filter(tk => votes[tk] === c.id);
          const d = getTopicDiff(c);
          return `
            <div class="mystery-card rounded-2xl p-4 flex flex-col justify-between gap-3 ${voters.length >= 2 ? 'is-leading' : ''}">
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="font-mono-kr text-xs font-black px-2 py-0.5 rounded" style="background:var(--accent-soft); color:var(--accent);">후보 ${i === 0 ? 'A' : 'B'} · ${esc(c.id)}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-black" style="${diffBadgeStyle(d)}">${d}</span>
                </div>
                <div class="font-black text-xl leading-snug pt-1">${esc(c.sub)}</div>
                ${(c.tags || []).length ? `<div class="flex flex-wrap gap-1">${(c.tags || []).slice(0, 5).map(tg => `<span class="tag-pill text-[10px]">#${esc(tg)}</span>`).join('')}</div>` : ''}
                <div class="text-xs line-clamp-2" style="color:var(--text-muted);">${esc(c.q)}</div>
              </div>
              <div class="space-y-2 pt-2 border-t" style="border-color:var(--border);">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <div class="flex flex-wrap gap-1">
                    ${voters.length ? voters.map(tk => {
                      const rep = getPlayerById(state.topicEntries[tk] && state.topicEntries[tk].playerId);
                      return `<span class="px-2 py-0.5 rounded-full text-xs font-bold" style="background:${TEAM_COLORS[tk].badgeBg}; color:${TEAM_COLORS[tk].hex};">${rep ? esc(rep.name) : state.teams[tk].name}</span>`;
                    }).join('') : `<span class="text-xs" style="color:var(--text-muted);">아직 투표 없음</span>`}
                  </div>
                  <button data-topic-force-q="${esc(c.id)}" class="btn-ghost px-2.5 py-1 rounded-lg text-xs font-bold" style="color:var(--accent);">이 문제 출제 ▶</button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderHostTopicGrid() {
  const topics = getAllTopicsList();
  const completed = new Set((state.topicCompletedIds || []).map(String));
  const pickTeam = state.topicPickTurnTeam || 'A';
  return `
    <div class="space-y-4 animate-enter">
      <div class="surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span class="stamp-badge" style="color: var(--accent);">TOPIC ARENA · ${topics.length} TOPICS · 14문항 중 8장 추출 → 4라운드 투표</span>
          <h2 class="font-serif-kr font-bold text-xl mt-1">고인물 주제 퀴즈 보드 (완료 ${completed.size} / ${topics.length})</h2>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="inline-flex items-center gap-1 rounded-xl p-1 surface-inset text-xs">
            <span class="px-2 font-bold" style="color:var(--text-muted);">선택권:</span>
            ${['A', 'B', 'C'].map(tk => `
              <button data-topic-pick-turn="${tk}" class="px-2.5 py-1 rounded-lg font-black transition"
                style="background:${pickTeam === tk ? TEAM_COLORS[tk].hex : 'transparent'}; color:${pickTeam === tk ? '#fff' : TEAM_COLORS[tk].hex};">
                ${esc(state.teams[tk].name)}
              </button>
            `).join('')}
          </div>
          <button id="btn-new-topic" class="btn-accent px-3 py-1.5 rounded-xl text-xs font-bold">+ 새 주제 만들기</button>
          <button id="btn-add-topic-q" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-bold">+ 문항 추가</button>
          ${completed.size ? `<button id="btn-reset-topic-done" class="btn-ghost px-3 py-1.5 rounded-xl text-xs" style="color:var(--crimson);">완료 초기화</button>` : ''}
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        ${topics.map(t => {
          const qs = getActiveQuestionsForTopic(t.id);
          const isDone = completed.has(String(t.id));
          return `
            <div class="surface-card rounded-2xl p-4 text-left space-y-2 hover:border-[var(--accent)] transition relative overflow-hidden ${isDone ? 'opacity-65' : ''}">
              <button data-select-topic="${esc(t.id)}" class="w-full text-left space-y-2">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-2xl">${t.icon}</span>
                  <span class="font-mono-kr text-[10px] px-1.5 py-0.5 rounded-full" style="background:${isDone ? 'var(--correct-soft)' : (qs.length === 0 ? 'var(--crimson-soft)' : 'var(--bg-surface-2)')}; color:${isDone ? 'var(--correct)' : (qs.length === 0 ? 'var(--crimson)' : 'var(--text-muted)')};">
                    ${isDone ? '✓ 완료' : `${qs.length}문항`}
                  </span>
                </div>
                <div class="font-bold text-sm leading-tight">${esc(t.name)}</div>
                <div class="text-[11px] flex items-center gap-1" style="color:var(--text-muted);">
                  <span>${esc(t.cat)}</span>
                  ${t.isCustom ? `<span class="px-1 py-0 rounded text-[9px] font-bold" style="background:var(--accent-soft); color:var(--accent);">커스텀</span>` : ''}
                </div>
              </button>
              ${t.isCustom ? `<button type="button" data-edit-custom-topic="${esc(t.id)}" title="주제 편집/삭제" class="btn-ghost px-1.5 py-0.5 rounded-lg text-[10px] absolute bottom-2 right-2">✏️</button>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderHostTopicQuestionStage(q) {
  const tp = state.topicPhase;
  const d = getTopicDiff(q);
  const byOpt = [[], [], [], []];
  ['A', 'B', 'C'].forEach(tk => {
    const e = state.topicEntries[tk];
    if (e && e.role === 'compete' && e.optIdx != null) {
      const rep = getPlayerById(e.playerId);
      byOpt[e.optIdx].push({ team: tk, name: rep ? rep.name : state.teams[tk].name, emoji: rep ? rep.emoji : TEAM_COLORS[tk].emoji });
    }
  });
  const timeRem = state.topicOptionsOpened && state.topicTimerEndsAt ? Math.max(0, Math.ceil((state.topicTimerEndsAt - Date.now()) / 1000)) : null;
  const searchTeams = state.topicActiveSearchTeams || [];

  return `
    <div class="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-black" style="${diffBadgeStyle(d)}">${d}</span>
          <span class="tag-pill text-xs font-semibold">${esc(q.sub)}</span>
          <span class="font-mono-kr text-xs" style="color:var(--text-muted);">${esc(q.id)}</span>
          ${searchTeams.map(tk => `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold" style="background:${TEAM_COLORS[tk].badgeBg}; color:${TEAM_COLORS[tk].hex};">🔍 ${esc(state.teams[tk].name)} 검색 중</span>`).join('')}
        </div>
        <div class="flex items-center gap-2">
          ${timeRem !== null ? `<span id="timer-sec-text" class="font-mono-kr text-sm font-black px-3 py-1 rounded-xl surface-inset" style="color:${timeRem <= 10 ? 'var(--crimson)' : 'var(--accent)'};">⏱ ${timeRem}초</span>` : ''}
          <button data-edit-topic-q="${esc(q.id)}" class="btn-ghost px-2.5 py-1 rounded-lg text-[11px]">✏️ 수정</button>
        </div>
      </div>

      <div class="text-lg sm:text-xl font-bold leading-relaxed break-keep">${esc(q.q)}</div>

      ${q.hint ? `
      <div class="surface-inset rounded-xl p-3 text-xs sm:text-sm" style="border-left:3px solid ${state.topicHintOpened ? 'var(--amber)' : 'var(--border)'}; opacity:${state.topicHintOpened ? '1' : '0.7'};">
        <strong style="color:var(--amber);">💡 ${state.topicHintOpened ? '힌트 공개됨' : '힌트(미공개)'}:</strong>
        <span style="color:var(--text-secondary);">${esc(q.hint)}</span>
      </div>
      ` : ''}

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${q.opts.map((opt, idx) => {
          const isElim = state.topicEliminatedOpts.includes(idx);
          const isAns = idx === q.ansIdx;
          const showCorrect = tp === 'answer_reveal' && isAns;
          const showCheat = state.showHostCheat && isAns && tp !== 'answer_reveal';
          return `
            <div class="surface-inset rounded-xl p-3 space-y-2 ${isElim ? 'tv-opt-eliminated' : ''} ${showCorrect ? 'tv-opt-correct' : ''}" style="${showCheat ? 'border-color:var(--correct-border);' : ''}">
              <div class="flex items-start gap-2">
                <span class="font-mono-kr font-black text-base" style="color:${showCorrect || showCheat ? 'var(--correct)' : 'var(--accent)'};">${CIRCLES[idx]}</span>
                <span class="text-sm font-semibold flex-1">${esc(opt)}</span>
                ${showCorrect ? `<span class="text-xs font-black px-1.5 py-0.5 rounded" style="background:var(--correct); color:#081c15;">정답</span>` : showCheat ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded" style="background:var(--correct-soft); color:var(--correct);">MC정답</span>` : ''}
              </div>
              ${byOpt[idx].length ? `
                <div class="flex flex-wrap gap-1 pt-1 border-t" style="border-color:var(--border);">
                  ${byOpt[idx].map(p => `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold" style="background:${TEAM_COLORS[p.team].badgeBg}; color:${TEAM_COLORS[p.team].hex};">${esc(p.emoji)} ${esc(p.name)}</span>`).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <!-- Manual Representative Answer Entry for Host Convenience -->
      ${tp === 'question' && state.topicOptionsOpened ? `
        <div class="surface-inset rounded-xl p-3 space-y-2">
          <div class="text-[11px] font-bold" style="color:var(--text-muted);">🎛️ 출전 대표 제출 현황 (폰 제출 자동 반영 · 진행자 대리 입력 가능)</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            ${['A', 'B', 'C'].map(tk => {
              const e = state.topicEntries[tk];
              const rep = e && e.playerId ? getPlayerById(e.playerId) : null;
              if (!e || e.role !== 'compete') return `<div class="surface-card rounded-lg p-2 text-center text-xs" style="color:var(--amber);">${esc(state.teams[tk].name)} · 🎰 관전</div>`;
              return `
                <div class="surface-card rounded-lg p-2 space-y-1.5">
                  <div class="text-xs font-bold flex justify-between"><span style="color:${TEAM_COLORS[tk].hex};">${esc(state.teams[tk].name)} (${rep ? esc(rep.name) : '-'})</span><span>${e.optIdx != null ? CIRCLES[e.optIdx] : '대기'}</span></div>
                  <div class="grid grid-cols-4 gap-1">
                    ${[0, 1, 2, 3].map(i => `<button data-host-topic-pick="${tk}:${i}" class="py-1 rounded text-xs font-bold" style="background:${e.optIdx === i ? TEAM_COLORS[tk].hex : 'var(--bg-surface-2)'}; color:${e.optIdx === i ? '#fff' : 'var(--text-primary)'};">${CIRCLES[i]}</button>`).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="surface-inset rounded-xl p-3 text-xs sm:text-sm" style="border-left:3.5px solid var(--correct);">
        <strong style="color:var(--correct);">📖 해설:</strong> <span style="color:var(--text-secondary);">${esc(q.exp)}</span>
      </div>

      ${tp === 'answer_reveal' && state.topicLastSummary ? `
        <div class="surface-inset rounded-xl p-3 space-y-2">
          <div class="grid grid-cols-3 gap-2 text-center">
            ${['A', 'B', 'C'].map(tk => {
              const tr = state.topicLastSummary.teams[tk];
              return `<div class="surface-card rounded-xl p-2"><div class="text-xs font-bold" style="color:${TEAM_COLORS[tk].hex};">${esc(state.teams[tk].name)}</div><div class="font-mono-kr font-black text-base" style="color:${tr.total > 0 ? 'var(--correct)' : 'var(--text-muted)'};">+${tr.total}점</div><div class="text-[10px]" style="color:var(--amber);">${tr.notes.map(esc).join(' ')}</div></div>`;
            }).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

// =========================================================================
// TAB 4: QUESTION BANK (Random + Topic + Live Overrides)
// =========================================================================
function renderHostBank() {
  const isTopic = state.bankTab === 'topic';
  const search = (state.bankSearch || '').trim().toLowerCase();
  const list = isTopic
    ? state.topicQuestions.filter(q => {
        if (state.bankTopicFilter !== 'all' && String(q.topicId) !== String(state.bankTopicFilter)) return false;
        if (search && !`${q.id} ${q.topic} ${q.sub} ${q.q} ${q.opts.join(' ')}`.toLowerCase().includes(search)) return false;
        return true;
      })
    : state.questions.filter(q => {
        if (state.bankDiff !== 'all' && q.diff !== state.bankDiff) return false;
        if (state.bankDomain !== 'all' && q.domain !== state.bankDomain) return false;
        if (state.bankStatus === 'used' && !state.usedIds.includes(q.id)) return false;
        if (state.bankStatus === 'unused' && state.usedIds.includes(q.id)) return false;
        if (search && !`${q.id} ${q.teaser} ${q.q} ${q.opts.join(' ')}`.toLowerCase().includes(search)) return false;
        return true;
      });

  return `
    <div class="space-y-3 animate-enter">
      <div class="surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <button data-bank-tab="random" class="px-3.5 py-2 rounded-xl text-xs font-bold" style="background:${!isTopic ? 'var(--accent)' : 'var(--bg-surface-2)'}; color:${!isTopic ? '#fff' : 'var(--text-secondary)'};">상식 퀴즈 (${state.questions.length})</button>
          <button data-bank-tab="topic" class="px-3.5 py-2 rounded-xl text-xs font-bold" style="background:${isTopic ? 'var(--accent)' : 'var(--bg-surface-2)'}; color:${isTopic ? '#fff' : 'var(--text-secondary)'};">주제 퀴즈 (${state.topicQuestions.length})</button>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <input id="bank-search-input" type="text" class="input-analog w-52 text-xs py-1.5" placeholder="문제·선지·ID 검색..." value="${esc(state.bankSearch)}" />
          ${!isTopic ? `
            <select id="bank-diff-select" class="input-analog w-auto text-xs py-1.5">
              <option value="all">전체 난이도</option>
              <option value="하" ${state.bankDiff === '하' ? 'selected' : ''}>하</option>
              <option value="중" ${state.bankDiff === '중' ? 'selected' : ''}>중</option>
              <option value="상" ${state.bankDiff === '상' ? 'selected' : ''}>상</option>
            </select>
            <select id="bank-domain-select" class="input-analog w-auto text-xs py-1.5">
              <option value="all">전체 분야</option>
              ${['역사·지리', '생물·인체', '언어·문화', '자연·과학', '생활·공학', '한국·제도'].map(d => `<option value="${d}" ${state.bankDomain === d ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
          ` : `
            <select id="bank-topic-select" class="input-analog w-auto text-xs py-1.5">
              <option value="all">전체 ${getAllTopicsList().length}개 주제</option>
              ${getAllTopicsList().map(t => `<option value="${esc(t.id)}" ${String(state.bankTopicFilter) === String(t.id) ? 'selected' : ''}>${t.icon} ${esc(t.name)}${t.isCustom ? ' [커스텀]' : ''}</option>`).join('')}
            </select>
            <button id="btn-bank-new-topic" class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-bold">+ 새 주제</button>
            ${state.bankTopicFilter !== 'all' && getTopicInfo(state.bankTopicFilter).isCustom ? `<button id="btn-bank-edit-topic" data-edit-custom-topic="${esc(state.bankTopicFilter)}" class="btn-ghost px-2.5 py-1.5 rounded-xl text-xs">✏️ 주제 편집</button>` : ''}
          `}
          <button id="btn-bank-add-new" class="btn-accent px-3.5 py-1.5 rounded-xl text-xs font-bold">+ 새 문제 추가</button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        ${(() => {
          const limit = Math.max(60, Number(state.bankVisibleCount) || 60);
          return list.slice(0, limit).map(q => {
            const isUsed = !isTopic && state.usedIds.includes(q.id);
            const isOff = isTopic && !!q.disabled;
            const hasImg = !!resolveExpImgSrc(q);
            const tDiff = isTopic ? getTopicDiff(q) : q.diff;
            const tags = (q.tags || []).slice(0, 6);
            return `
              <div class="surface-card rounded-2xl p-3.5 space-y-2 ${isUsed || isOff ? 'opacity-55' : ''}">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-mono-kr text-xs font-bold" style="color:var(--accent);">${esc(q.id)}</span>
                    ${isTopic
                      ? `<span class="tag-pill text-[11px]">${esc(q.topic)} · ${esc(q.sub)}</span>`
                      : `<span class="tag-pill text-[11px]">${esc(q.domain)}</span><span class="px-1.5 py-0.5 rounded text-[10px] font-bold" style="${diffBadgeStyle(q.diff)}">${esc(q.diff)}</span>`}
                    ${hasImg ? `<span class="text-[10px]" title="해설 이미지 포함">🖼️</span>` : ''}
                  </div>
                  <div class="flex items-center gap-1 flex-wrap">
                    ${isTopic ? `
                      <div class="inline-flex rounded-lg p-0.5 surface-inset gap-0.5">
                        ${['쉬움', '보통', '어려움'].map(lv => `
                          <button data-set-topic-diff="${esc(q.id)}:${lv}" class="px-1.5 py-0.5 rounded text-[10px] font-bold"
                            style="${tDiff === lv ? diffBadgeStyle(lv) : 'color:var(--text-muted);'}">${lv}</button>
                        `).join('')}
                      </div>
                      <button data-toggle-topic-disabled="${esc(q.id)}" class="btn-ghost px-2 py-0.5 rounded-lg text-[10px] font-bold"
                        style="color:${isOff ? 'var(--crimson)' : 'var(--correct)'};">${isOff ? '제외됨' : '탑재중'}</button>
                    ` : `<button data-bank-launch="${esc(q.id)}" class="btn-ghost px-2 py-1 rounded-lg text-[11px] font-bold" style="color:var(--accent);">출제</button>`}
                    <button data-bank-edit="${isTopic ? 'topic' : 'random'}:${esc(q.id)}" class="btn-ghost px-2 py-1 rounded-lg text-[11px]">편집</button>
                  </div>
                </div>
                <div class="text-xs sm:text-sm font-semibold leading-snug">${esc(q.q)}</div>
                ${tags.length ? `<div class="flex flex-wrap gap-1">${tags.map(tg => `<span class="tag-pill text-[10px]">#${esc(tg)}</span>`).join('')}</div>` : ''}
                <div class="text-[11px]" style="color:var(--correct);">정답: ${CIRCLES[q.ansIdx]} ${esc(q.opts[q.ansIdx])}</div>
              </div>
            `;
          }).join('');
        })()}
      </div>
      ${(() => {
        const limit = Math.max(60, Number(state.bankVisibleCount) || 60);
        const shown = Math.min(limit, list.length);
        if (list.length <= limit) {
          return list.length > 60
            ? `<div class="text-center py-3 flex items-center justify-center gap-2 text-xs" style="color:var(--text-muted);"><span>총 ${list.length}건 전체 표시 중</span><button id="btn-bank-collapse" class="btn-ghost px-3 py-1 rounded-xl text-xs font-bold">상위 60건만 보기</button></div>`
            : `<div class="text-center text-xs py-2" style="color:var(--text-muted);">총 ${list.length}건 표시</div>`;
        }
        const rem = list.length - shown;
        return `
          <div class="surface-card rounded-2xl p-3 flex flex-wrap items-center justify-center gap-2.5 text-xs">
            <span style="color:var(--text-muted);">현재 <strong class="font-mono-kr" style="color:var(--text-primary);">${shown}</strong> / 총 <strong class="font-mono-kr" style="color:var(--text-primary);">${list.length}</strong>건 표시 (${rem}건 더 있음)</span>
            <button id="btn-bank-load-more" class="btn-accent px-4 py-1.5 rounded-xl text-xs font-bold">+${Math.min(60, rem)}개 더 불러오기</button>
            <button id="btn-bank-load-all" class="btn-ghost px-3.5 py-1.5 rounded-xl text-xs font-bold">전체 보기 (${list.length}건)</button>
          </div>
        `;
      })()}
    </div>
  `;
}

// =========================================================================
// TAB 5: BUILT-IN PHONE SIMULATOR (QA & Host Preview)
// =========================================================================
function renderHostSimulator() {
  const players = state.players || [];
  if (!state.simPlayerId && players.length) state.simPlayerId = players[0].id;
  return `
    <div class="max-w-lg mx-auto space-y-3 animate-enter">
      <div class="surface-card rounded-2xl p-3 flex items-center justify-between gap-2">
        <span class="text-xs font-bold">📱 참가자 폰 시뮬레이터</span>
        <select id="sim-player-select" class="input-analog w-auto text-xs py-1">
          ${players.length === 0 ? `<option value="">입장한 참가자 없음</option>` : players.map(p => `<option value="${p.id}" ${state.simPlayerId === p.id ? 'selected' : ''}>${esc(p.emoji)} ${esc(p.name)} (${p.team || '대기'})</option>`).join('')}
        </select>
      </div>
      <div class="surface-card rounded-3xl p-4" style="border: 2px solid var(--border-strong);">
        ${state.simPlayerId ? renderPlayerPhoneBody(state.simPlayerId, true) : `<div class="py-12 text-center text-xs" style="color:var(--text-muted);">로비에서 참가자를 먼저 추가해 주세요.</div>`}
      </div>
    </div>
  `;
}
