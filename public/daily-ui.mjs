import { drillFriendPair, HERO } from './engine.mjs';
import { dayOffset, drillObjectiveFor, objectiveFor, recordRun, STARTERS, streak } from './daily.mjs';


const storageKey = 'mist-defense-daily-v2';
const by = id => document.getElementById(id);
const reddit = document.documentElement.dataset.platform === 'reddit';
const pollOptions = by('poll-options');
let history = {};
try { history = JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {}; } catch {}
let board = null;
let pollDate;
let pending = false;
let loading = false;

const saveHistory = next => {
  history = next;
  try { localStorage.setItem(storageKey, JSON.stringify(history)); } catch {}
};

function renderPoll(date) {
  const hasBoard = board?.date === date;
  const pick = reddit ? (hasBoard ? board.pick : null) : history[date]?.pick;
  const total = hasBoard ? board.votes.reduce((a, b) => a + b, 0) : 0;
  [...pollOptions.children].forEach((button, i) => {
    const share = total ? Math.round((board.votes[i] / total) * 100) : 0;
    button.innerHTML = `<img src="./assets/hero${i}.webp" alt=""><span class="poll-name">${STARTERS[i]}</span>` +
      (hasBoard ? `<span class="poll-bar"><i style="width:${share}%"></i></span><span class="poll-pct">${share}% · ${board.votes[i]}</span>` : '');
    button.setAttribute('aria-pressed', String(i === pick));
    button.disabled = pending || (reddit && (!hasBoard || !board.canVote));
  });
}

async function loadPoll(date) {
  loading = true;
  try {
    const response = await fetch('/api/tactics', { cache: 'no-store' });
    if (!response.ok) throw new Error('Poll unavailable');
    const data = await response.json();
    if (date !== pollDate || data.date !== date) return;
    board = data;
    by('poll-status').textContent = data.canVote ? '' : 'Sign in on Reddit to vote.';
    renderPoll(date);
  } catch {
    if (date === pollDate) by('poll-status').textContent = 'The subreddit vote is temporarily unavailable.';
  } finally {
    loading = false;
  }
}

async function vote(option) {
  const date = pollDate;
  if (!reddit) {
    saveHistory({ ...history, [date]: { ...history[date], pick: option } });
    by('poll-status').textContent = `You picked ${STARTERS[option]}.`;
    renderPoll(date);
    return;
  }
  if (pending) return;
  pending = true;
  renderPoll(date);
  try {
    const response = await fetch(`/api/tactics?date=${date}&starter=${option}`, { method: 'POST' });
    if (!response.ok) throw new Error('Vote failed');
    const data = await response.json();
    if (date !== pollDate) return;
    board = data;
    by('poll-status').textContent = `Vote saved for ${STARTERS[option]}.`;
  } catch {
    if (date === pollDate) by('poll-status').textContent = 'Vote could not be saved. Try again.';
  } finally {
    pending = false;
    renderPoll(pollDate);
  }
}

for (let i = 0; i < STARTERS.length; i++) {
  const button = document.createElement('button');
  button.type = 'button';
  button.onclick = () => vote(i);
  pollOptions.append(button);
}
by('poll-help').textContent = 'Vote, then see which opening move the subreddit picked today.';
// The poll is a community feature: it only makes sense inside a Reddit post, where everyone's votes are counted together.
by('poll').hidden = !reddit;

let leadersDate;
async function loadLeaders() {
  try {
    const response = await fetch('/api/leaderboard?mode=drill', { cache: 'no-store' });
    if (!response.ok) return;
    const data = await response.json();
    const el = by('leaders');
    by('subreddit-card').hidden = false;
    el.hidden = false;
    if (!data.players) { el.innerHTML = '<p class="muted">No one has played today’s Drill yet. Be the first!</p>'; return; }
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const medals = ['🥇', '🥈', '🥉'];
    el.innerHTML = `<p class="leaders-title">Drill leaders · ${data.players.toLocaleString()} played</p><ol class="leaders">` +
      data.top.slice(0, 3).map((t, i) => `<li><span>${medals[i]} u/${esc(t.name)}${t.streak >= 2 ? ` <i class="streak">🔥${t.streak}</i>` : ''}</span><b>${Number(t.score).toLocaleString()}</b></li>`).join('') + '</ol>';
  } catch {}
}

export function refreshBriefing(date, now) {
  const objective = drillObjectiveFor(date);
  const pair = objective.requiresFriendCombo && drillFriendPair(date);
  by('drill-objective').textContent = '🎯 Today: ' + objective.title +
    (pair ? ` Try ${HERO[pair.a].name} + ${HERO[pair.b].name}.` : '');
  by('menu-objective').textContent = '🎯 Full Defense objective: ' + objectiveFor(date).title;
  const current = history[date];
  by('drill-progress').textContent = current?.drillBest === undefined
    ? 'Daily Drill · No result yet'
    : `Daily Drill · Best ${current.drillBest.toLocaleString()} · ${current.drillCleared ? 'Objective cleared' : 'Objective open'}`;
  const best = current?.best === undefined ? 'No daily run yet' : `Best today ${current.best.toLocaleString()} · ${current.cleared ? 'Objective cleared' : 'Objective open'}`;
  const days = streak(history, date);
  by('daily-progress').textContent = days ? `${best} · ${days}-day streak on this device` : best;
  by('tile-drill').textContent = current?.drillBest === undefined ? '—' : current.drillBest.toLocaleString();
  by('tile-drill-sub').textContent = current?.drillBest === undefined ? 'not played' : current.drillCleared ? '✓ objective cleared' : 'objective open';
  by('tile-defense').textContent = current?.best === undefined ? '—' : current.best.toLocaleString();
  by('tile-defense-sub').textContent = current?.best === undefined ? 'not played' : current.cleared ? '✓ objective cleared' : 'objective open';
  by('tile-streak').textContent = String(days);
  const remaining = Math.max(0, Date.parse(dayOffset(date, 1) + 'T00:00:00Z') - now);
  by('next-day').textContent = `Next challenge in ${Math.floor(remaining / 3_600_000)}h ${Math.floor(remaining / 60_000) % 60}m`;
  if (pollDate !== date) {
    pollDate = date;
    by('poll-status').textContent = '';
    if (!reddit && current?.pick !== undefined) by('poll-status').textContent = `You picked ${STARTERS[current.pick]}.`;
  }
  if (reddit && board?.date !== date && !loading) void loadPoll(date);
  if (reddit && leadersDate !== date) { leadersDate = date; void loadLeaders(); }
  renderPoll(date);
}

export function saveDailyResult(run, drill) {
  const field = drill ? 'drillBest' : 'best';
  const previousBest = history[run.date]?.[field];
  saveHistory(recordRun(history, run, drill));
  const objective = drill ? drillObjectiveFor(run.date) : objectiveFor(run.date);
  return {
    objective,
    cleared: (!drill || run.won) && objective.test(run),
    days: drill ? 0 : streak(history, run.date),
    // Best for this date on this device: a new day starts a new record.
    best: history[run.date]?.[field] ?? run.score,
    newBest: previousBest === undefined || run.score > previousBest,
  };
}
