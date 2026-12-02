// Badges: small goals that give players a reason to come back and try something new. Saved on this device.
const KEY = 'cyst-badges-v1';
export const BADGES = [
  { id: 'first', icon: '🎓', name: 'First Day', text: 'Play your first Drill.' },
  { id: 'stage1', icon: '🧹', name: 'Clean Sweep', text: 'Clear Stage 1 of a Drill.' },
  { id: 'twist', icon: '🌀', name: 'Twist Tamer', text: 'Clear the twist stage of a Drill.' },
  { id: 'safe', icon: '🏛️', name: 'MIST Is Safe', text: 'Clear all 3 stages of a Drill.' },
  { id: 'mega', icon: '🔨', name: 'Mega Crusher', text: 'Destroy a Mega Maul.' },
  { id: 'nodrone', icon: '🛸', name: 'Drones Grounded', text: 'Win a Drill without using a drone.' },
  { id: 'combo', icon: '⚡', name: 'Chain Reaction', text: 'Get a ×5 combo.' },
  { id: 'gold', icon: '🪙', name: 'Gold Hunter', text: 'Destroy 3 gold robots in one run.' },
  { id: 'duo', icon: '🤝', name: 'Best Friends', text: 'Use a Friend Combo.' },
  { id: 'op', icon: '🎯', name: 'Campus Operative', text: 'Finish a campus mission.' },
  { id: 'streak3', icon: '🔥', name: 'Three in a Row', text: 'Play on 3 days in a row.' },
  { id: 'zone1', icon: '🗺️', name: 'Plaza Guard', text: 'Finish Zone 1 of the campaign.' },
  { id: 'campaign', icon: '👑', name: 'Campus Legend', text: 'Beat Breaker in level 5-3.' },
  { id: 'stars', icon: '⭐', name: 'Star Student', text: 'Collect 30 campaign stars.' },
];
export function loadBadges() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
function save(b) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch {} }
/** Check a finished run. Returns the badges earned for the first time. */
export function awardBadges(run, extra = {}) {
  const have = loadBadges(), fresh = [];
  const give = id => { if (!have[id]) { have[id] = Date.now(); fresh.push(BADGES.find(b => b.id === id)); } };
  if (run.mode === 'drill') {
    give('first');
    if (run.clearedStages?.includes(1)) give('stage1');
    if (run.clearedStages?.includes(2)) give('twist');
    if (run.cleared) give('safe');
    if (run.won && run.drones >= 5) give('nodrone');
  }
  if (run.mode === 'op' && run.won) give('op');
  if (run.duoUses > 0) give('duo');
  if (run.megaKills > 0) give('mega');
  if (run.bestCombo >= 5) give('combo');
  if (run.goldKills >= 3) give('gold');
  if (extra.streak >= 3) give('streak3');
  if (extra.level === '1-3' && run.won) give('zone1');
  if (extra.level === '5-3' && run.won) give('campaign');
  if (extra.stars >= 30) give('stars');
  if (fresh.length) save(have);
  return fresh;
}
