// Prof. Rafi: the MIST professor who built the robots for the science fair... and "lost control" of them.
// He explains each round in simple English, reacts during battles and comments on your result.

// ---------------------------------------------------------------- the character (an original cartoon, drawn as SVG)
export const PROF_SVG = `<svg class="prof-svg" viewBox="0 0 200 250" aria-hidden="true">
  <defs>
    <linearGradient id="pf-coat" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9e2ec"/></linearGradient>
    <linearGradient id="pf-skin" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d9a06a"/><stop offset="1" stop-color="#c48650"/></linearGradient>
    <radialGradient id="pf-lens" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e9f6ff" stop-opacity=".55"/><stop offset=".6" stop-color="#bfe3ff" stop-opacity=".18"/><stop offset="1" stop-color="#8fc8ff" stop-opacity=".1"/></radialGradient>
  </defs>
  <g class="pf-body">
    <path d="M38 250 L48 182 Q100 160 152 182 L162 250 Z" fill="url(#pf-coat)" stroke="#9aa9ba" stroke-width="2"/>
    <path d="M82 172 L100 214 L118 172 Q100 166 82 172 Z" fill="#6a3fb5"/>
    <path d="M78 174 L100 222 L70 250 L52 250 L60 186 Z" fill="#eef3f8" stroke="#9aa9ba" stroke-width="2"/>
    <path d="M122 174 L100 222 L130 250 L148 250 L140 186 Z" fill="#eef3f8" stroke="#9aa9ba" stroke-width="2"/>
    <path d="M88 176 L100 184 L112 176 L112 192 L100 184 L88 192 Z" fill="#e0412f" stroke="#a52a1d" stroke-width="1.5"/>
    <rect x="124" y="198" width="14" height="18" rx="2" fill="#7fd0ff" stroke="#3d6e8f" stroke-width="1.5"/>
    <path d="M128 198 L128 192 M134 198 L134 194" stroke="#e8a33a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="70" cy="232" r="3" fill="#b8c4d2"/>
  </g>
  <g class="pf-head">
    <path d="M58 92 Q40 70 52 50 Q46 36 62 32 Q60 18 78 20 Q84 8 100 14 Q116 6 124 20 Q142 16 140 32 Q156 36 148 52 Q162 72 142 92 Z" fill="#f2f4f7" stroke="#c3cad3" stroke-width="2"/>
    <path d="M48 96 Q30 88 34 74 Q26 62 40 58 M152 96 Q170 88 166 74 Q174 62 160 58" fill="none" stroke="#f2f4f7" stroke-width="12" stroke-linecap="round"/>
    <ellipse cx="54" cy="112" rx="9" ry="13" fill="#c48650"/><ellipse cx="146" cy="112" rx="9" ry="13" fill="#c48650"/>
    <ellipse cx="100" cy="112" rx="46" ry="56" fill="url(#pf-skin)"/>
    <path d="M70 66 Q100 50 130 66 Q118 58 100 58 Q82 58 70 66 Z" fill="#e8b47e" opacity=".7"/>
    <ellipse cx="88" cy="70" rx="12" ry="5" fill="#fff" opacity=".25"/>
    <g class="pf-brows">
      <path class="pf-brow-l" d="M62 88 Q76 78 92 86" fill="none" stroke="#f4f6f8" stroke-width="7" stroke-linecap="round"/>
      <path class="pf-brow-r" d="M108 86 Q124 78 138 88" fill="none" stroke="#f4f6f8" stroke-width="7" stroke-linecap="round"/>
    </g>
    <g class="pf-eyes">
      <ellipse class="pf-eye" cx="80" cy="104" rx="6.5" ry="7.5" fill="#1b2230"/>
      <ellipse class="pf-eye" cx="120" cy="104" rx="6.5" ry="7.5" fill="#1b2230"/>
      <circle cx="82" cy="101" r="2.2" fill="#fff"/><circle cx="122" cy="101" r="2.2" fill="#fff"/>
    </g>
    <g class="pf-glasses">
      <circle cx="80" cy="104" r="17" fill="url(#pf-lens)" stroke="#2b3240" stroke-width="5"/>
      <circle cx="120" cy="104" r="17" fill="url(#pf-lens)" stroke="#2b3240" stroke-width="5"/>
      <path d="M97 103 Q100 99 103 103" fill="none" stroke="#2b3240" stroke-width="4"/>
      <path d="M63 101 L52 98 M137 101 L148 98" stroke="#2b3240" stroke-width="4" stroke-linecap="round"/>
      <path d="M70 94 Q76 90 82 92" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
      <path d="M110 94 Q116 90 122 92" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
    </g>
    <path d="M96 112 Q100 124 106 122" fill="none" stroke="#a96b39" stroke-width="3" stroke-linecap="round"/>
    <g class="pf-mouth">
      <path class="pf-m pf-m-happy" d="M84 140 Q100 156 116 140 Q100 148 84 140 Z" fill="#5a1f1a"/>
      <path class="pf-m pf-m-worried" d="M86 148 Q100 138 114 148" fill="none" stroke="#5a1f1a" stroke-width="4" stroke-linecap="round"/>
      <ellipse class="pf-m pf-m-shock" cx="100" cy="145" rx="8" ry="10" fill="#5a1f1a"/>
      <path class="pf-m pf-m-smug" d="M86 142 Q104 152 118 136" fill="none" stroke="#5a1f1a" stroke-width="4" stroke-linecap="round"/>
    </g>
    <path class="pf-stache" d="M68 132 Q78 122 92 126 Q100 120 108 126 Q122 122 132 132 Q124 140 112 134 Q104 138 100 134 Q96 138 88 134 Q76 140 68 132 Z" fill="#f4f6f8" stroke="#cfd5dc" stroke-width="1.5"/>
  </g>
  <g class="pf-spark"><path d="M168 40 l5 10 l10 5 l-10 5 l-5 10 l-5 -10 l-10 -5 l10 -5 Z" fill="#ffd54a"/></g>
</svg>`;

export const PROF_NAME = 'Prof. Rafi';

// ---------------------------------------------------------------- what he says
const pick = (list, seed = Math.random()) => list[Math.floor(seed * list.length) % list.length];

const ARENA_LINES = {
  gate: ['The sky is clear today. Classic rules.', 'Good weather today. No excuses!'],
  night: ['Night Raid! It is dark. Energy cores give 35 energy tonight.', 'It is night. The robots can see in the dark. Sorry!'],
  storm: ['Monsoon Storm! Lightning hits the first robot every 8 seconds. Energy cores wash away fast, so grab them quickly.', 'Rain and robots today. Grab the energy cores before the rain takes them!'],
  heat: ['Heatwave! Robots slowly melt, but your cards recharge slower.', 'It is very hot. The robots melt a little. Your cards are slower.'],
  fog: ['Winter Fog! You cannot see far. Watch for red eyes.', 'Thick fog today. Red eyes in the fog are robots!'],
};
const TWIST_LINES = [
  'Twist: Rush Hour. The robots are faster. Place students early.',
  'Twist: Energy Storm. Lots of energy cores pop up. Tap them all!',
  'Twist: Armor. The robots are 30% stronger.',
  'Twist: Supercharged. Powers charge 50% faster. Use them a lot!',
  'Twist: Combo Frenzy. Quick KOs in a row give up to ×8 points.',
  'Twist: Supply Drop. You start with 100 extra energy.',
  'Twist: Glass Cannon. Your students hit twice as hard, but they break easily.',
  'Twist: Swarm. Many small fast mini-bots are coming.',
  'Twist: Golden Robots. Every 5th robot is gold. It gives big points!',
  'Twist: Giant Robots. They have 60% more health.',
  'Twist: Tiny Robots. They are small and fast, but there are many.',
  'Twist: Lucky Cores. Gold energy cores give 3 times the energy.',
  'Twist: Overclock. Your team shoots faster, but cards cost 25 more.',
  'Twist: Meteor Shower. A red circle shows where a meteor will hit.',
];

/** Spoken when a round starts: today's arena, then the twist(s). */
export function roundBriefing({ arena, twists, firstVisit = false, weekend = false, seed = Math.random() }) {
  const lines = [];
  if (firstVisit) lines.push(['Hello! I am Prof. Rafi. I made these robots for the science fair. Now they are attacking the campus. Please help me stop them!', 'worried']);
  lines.push([pick(ARENA_LINES[arena] || ARENA_LINES.gate, seed), arena === 'fog' || arena === 'night' ? 'worried' : 'smug']);
  if (weekend) lines.push(['It is the weekend, so there are TWO twists today!', 'shock']);
  for (const id of twists) lines.push([TWIST_LINES[id], [2, 7, 9, 10].includes(id) ? 'worried' : 'happy']);
  return lines;
}

/** How to play, told as a short chat: one simple line at a time, OK after each, GO at the end. */
export function drillDialog({ twist = '', star = '', full = true, stages = true, place = '', duo = '' }) {
  const lines = [];
  if (full) {
    lines.push(['Hi! I am Prof. Rafi. Robots are attacking MIST!', 'worried']);
    lines.push([place ? `Today they are at ${place}. They come from the right!` : 'They come from the right. Do not let them get in.', 'shock']);
    lines.push(['Tap a student card at the top. Then tap a square to place them.', 'happy']);
    lines.push(['Tap the purple cores. They give you energy.', 'happy']);
    if (stages) lines.push(['Stop all the robots to go to the next stage. There are 3 stages.', 'happy']);
  } else lines.push([place ? `Welcome back! Robots are at ${place} today.` : 'Welcome back! Ready to save MIST again?', 'happy']);
  if (twist) lines.push([`Today’s twist in stage 2: ${twist}!`, 'shock']);
  if (star) lines.push([`Star student today: ${star}. Hits 30% harder!`, 'smug']);
  if (duo) lines.push([`Friends on duty: ${duo}. Put them side by side for a 🤝 Friend Combo!`, 'happy']);
  lines.push(['You have 60 seconds. Good luck!', 'happy']);
  if (!stages) lines.pop();
  return lines;
}

/** Lines for things that happen in a battle. Return null to stay quiet. */
const EVENT_LINES = {
  start: [['Here they come! Tap the energy cores and place your heroes!', 'shock'], ['Get ready! Pick a card, then pick a square!', 'happy']],
  firstDeploy: [['Good spot!', 'smug'], ['Nice! Now they cannot just walk in.', 'happy']],
  warn: [['A big wave is coming! Get ready!', 'shock'], ['Here comes a huge wave!', 'shock']],
  reactor: [['Breaker is charging a big attack! Fly with Aj or Raks, or hide behind Mushi!', 'shock']],
  boss: [['That is Breaker, my biggest robot! Stop him!', 'shock']],
  lightning: [['ZAP! The storm helps us!', 'happy'], ['Lightning hit a robot. Nice!', 'smug']],
  meteor: [['Meteor hit! Great!', 'smug'], ['BOOM! Good shot, space!', 'happy']],
  gold: [['Gold robot down! Big points!', 'happy'], ['You got a gold robot!', 'smug']],
  combo: [['×5 combo! Great job!', 'smug'], ['What a combo!', 'happy']],
  drone: [['A campus drone stopped that robot. We only have 5 drones!', 'worried']],
  heroLost: [['We lost a hero! Put a new one there, quick!', 'worried'], ['A hero is down! Fill that gap!', 'shock']],
  power: [['A glowing hero is ready. Tap it to use its power!', 'happy']],
  last10: [['10 seconds left! Hold on!', 'shock']],
  win: [['You stopped them! Well done!', 'happy']],
  lose: [['They broke through. Try again!', 'worried']],
};
const VILLAIN_LINES = { // the final level, after the twist
  boss: [['Go, Breaker! Crush them!', 'evil']],
  reactor: [['Charge up, Breaker! Make them run!', 'evil']],
  drone: [['Ha! Your drones will not last.', 'evil']],
};
export const eventLine = (kind, villain = false) => (villain && VILLAIN_LINES[kind]) ? pick(VILLAIN_LINES[kind]) : EVENT_LINES[kind] ? pick(EVENT_LINES[kind]) : null;
/** The ending of the campaign. */
export const finaleLine = won => won
  ? ['NO! You beat Breaker! Okay, you win. The campus is safe. I will go back to building toasters.', 'shock']
  : ['Ha! Breaker wins! Come back and try again!', 'evil'];

/** What he says on the result screen. */
export function resultLine({ won, stars, drill, streak = 0, tip = '' }) {
  let line, mood;
  if (won && stars >= 3) [line, mood] = [pick(['Three stars! Amazing!', 'Perfect! I need better robots.']), 'shock'];
  else if (won) [line, mood] = [pick(['Well done! Come back tomorrow for a new day.', drill ? 'Good Drill! Now try to clear all 3 stages.' : 'You stopped them! The campus is safe for today.']), 'happy'];
  else [line, mood] = [pick(['The robots got in. Try again!', 'So close! Here is a tip:']) + (tip ? ' ' + tip : ''), 'worried'];
  if (streak >= 2) line += ` You have a ${streak}-day streak!`;
  return [line, mood];
}

// ---------------------------------------------------------------- speech bubble with a typewriter and a babbling voice
export function speaker(root, { voice = () => {} } = {}) {
  const svg = root.querySelector('.prof-svg'), text = root.querySelector('.prof-text');
  let timer = null, hideTimer = null, queue = [], busy = false, onDone = null, typing = false, full = '';
  const setMood = mood => svg?.setAttribute('data-mood', mood || 'happy');
  function type(line, mood, hold) {
    clearTimeout(timer); clearTimeout(hideTimer);
    busy = true; root.hidden = false; root.classList.add('speaking'); root.classList.remove('leaving');
    setMood(mood); svg?.classList.add('talk');
    let i = 0; text.textContent = ''; typing = true; full = line;
    const step = () => {
      i += 1; text.textContent = line.slice(0, i);
      const ch = line[i - 1];
      if (i % 2 === 0 && /[a-z0-9]/i.test(ch)) voice(ch);
      if (i < line.length) timer = setTimeout(step, /[.!?…]/.test(ch) ? 160 : /[,:]/.test(ch) ? 90 : 26);
      else {
        typing = false;
        svg?.classList.remove('talk'); root.classList.remove('speaking');
        timer = setTimeout(() => { busy = false; next(); }, hold);
      }
    };
    step();
  }
  function next() {
    if (busy) return;
    const item = queue.shift();
    if (item) { type(item[0], item[1], item[2] ?? 2600); return; }
    if (onDone) { const done = onDone; onDone = null; done(); }
  }
  return {
    say(line, mood, hold) { queue = [[line, mood, hold]]; busy = false; next(); },
    sequence(lines, hold = 3200, done = null) { queue = lines.map(([l, m]) => [l, m, hold]); onDone = done; busy = false; next(); },
    skip() { if (busy) { clearTimeout(timer); svg?.classList.remove('talk'); root.classList.remove('speaking'); busy = false; } next(); },
    hide(after = 0) { hideTimer = setTimeout(() => { root.classList.add('leaving'); setTimeout(() => { root.hidden = true; root.classList.remove('leaving'); }, 300); }, after); },
    busy: () => busy,
    typing: () => typing,
    /** show the whole line at once (for impatient readers) */
    complete() { if (!typing) return; clearTimeout(timer); typing = false; text.textContent = full; svg?.classList.remove('talk'); root.classList.remove('speaking'); },
    stop() { clearTimeout(timer); clearTimeout(hideTimer); queue = []; busy = false; typing = false; svg?.classList.remove('talk'); },
  };
}
