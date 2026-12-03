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

const ARENA_TIPS = {
  night: 'Grab energy cores in the dark.',
  storm: 'Grab cores before the rain washes them away.',
  heat: 'Student powers charge slower in this heat.',
  fog: 'Fog will roll in from the right.',
};

export const INVASION_INTRO = [
  ['Robots have invaded MIST!', 'worried'],
  ['Our students are here to defend the campus. Hold the gate!', 'happy'],
];

export function roundBriefing({ arena, weekend = false }) {
  return [
    ['Robots have invaded MIST. Our students are here to defend it!', 'worried'],
    [weekend ? 'Two twists today. Watch the wave warnings.' :
      ARENA_TIPS[arena] || 'Place students where the robots are coming.', 'happy'],
  ];
}

export function drillDialog({ twist = '', place = '', full = true }) {
  const objective = place ? `Hold ${place} for 60 seconds.` : 'Hold the gate for 60 seconds.';
  if (full) return [
    ['Robots have invaded MIST. Our students are here to defend it!', 'worried'],
    ['Pick a student, then tap a tile. Mushi can hit three lanes. Place him in a middle lane.', 'happy'],
    ['Purple orbs pay for Fahim, Tether, Zub, and Mushi. Cyan orbs pay for Portal, Swag, Aj, and Raks.', 'happy'],
    ['When a student glows, tap them to use their power. At 0:00, finish off the remaining robots.', 'happy'],
  ];
  return [[twist ? `${objective} Today: ${twist}.` : objective, 'worried']];
}

/** Lines for things that happen in a battle. Return null to stay quiet. */
const EVENT_LINES = {
  reactor: [['Big blast coming! Fly up or take cover behind Mushi.', 'shock']],
  boss: [['Breaker is here. Keep Aj or Raks ready!', 'shock']],
  drone: [['A drone saved the gate. Cover that lane!', 'worried']],
  last10: [['Ten seconds. Hold the gate!', 'shock']],
};
const VILLAIN_LINES = {
  boss: [['Breaker, show them what you can do.', 'evil']],
  reactor: [['Now, Breaker. Let it rip!', 'evil']],
  drone: [['How many drones do you have left?', 'evil']],
};
export const eventLine = (kind, villain = false) => (villain && VILLAIN_LINES[kind]) ? pick(VILLAIN_LINES[kind]) : EVENT_LINES[kind] ? pick(EVENT_LINES[kind]) : null;
/** The ending of the campaign. */
export const finaleLine = won => won
  ? ['You beat Breaker. Fine. I’ll build toasters.', 'shock']
  : ['Breaker wins this round.', 'evil'];

export function resultLine({ won, stars, streak = 0, tip = '' }) {
  if (!won) return [tip || 'Try a different lane next time.', 'worried'];
  if (streak >= 2) return [`Gate held. That’s ${streak} days in a row!`, 'happy'];
  return [stars >= 3 ? 'Three stars! Nice work.' : 'You kept the campus safe.', 'happy'];
}

// Show each line at once so the buttons always move the conversation forward.
export function speaker(root, { voice = () => {} } = {}) {
  const svg = root.querySelector('.prof-svg');
  const text = root.querySelector('.prof-text');
  let talkTimer, hideTimer;
  function stop() {
    clearTimeout(talkTimer);
    clearTimeout(hideTimer);
    svg?.classList.remove('talk');
    root.classList.remove('speaking', 'leaving');
  }
  return {
    say(line, mood) {
      stop();
      text.textContent = line;
      root.hidden = false;
      svg?.setAttribute('data-mood', mood || 'happy');
      svg?.classList.add('talk');
      root.classList.add('speaking');
      voice();
      talkTimer = setTimeout(() => {
        svg?.classList.remove('talk');
        root.classList.remove('speaking');
      }, 260);
    },
    hide() {
      stop();
      root.classList.add('leaving');
      hideTimer = setTimeout(() => {
        root.hidden = true;
        root.classList.remove('leaving');
      }, 300);
    },
    stop,
  };
}
