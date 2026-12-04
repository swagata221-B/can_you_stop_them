export const missionSeconds = 60;
export const boardSize = 5;
const cells = boardSize * boardSize;
const wrap = (value, limit) => ((value % limit) + limit) % limit;
const row = cell => Math.floor(cell / boardSize);
const col = cell => cell % boardSize;
const mirror = cell => row(cell) * boardSize + boardSize - 1 - col(cell);
const distance = (from, to) => Math.abs(row(from) - row(to)) + Math.abs(col(from) - col(to));

export const missions = {
  hall: {
    name: 'Osmany Hall Safe Passage', arena: 'Osmany Hall · Indoor Courtyard', art: 'osmany-hall-inside',
    track: 'approach', hero: 4, target: 2, unit: 'cadets evacuated',
    goal: 'Escort two cadets to the exit.',
    guide: 'Move one tile at a time. Reach a cadet, then guide them back to the exit. Red tiles mark the next patrol step. Decoy lets you cross red tiles for four seconds.',
    intro: 'Two cadets are stranded across the hall. Bring them out one at a time.',
  },
  restore: {
    name: 'Twin Towers Intercept', arena: 'Twin Towers Rooftop', art: 'zone3',
    track: 'anthem', hero: 3, target: 4, unit: 'strikes intercepted',
    goal: 'Intercept four rooftop strikes.',
    guide: 'Pick the marked relay before the strike lands. Reflect a Beam or Ground a Surge. Three failed interceptions end the run.',
    intro: 'The next strike is already on radar. Read the warning and respond.',
  },
  rescue: {
    name: 'Monpura Buoy Rescue', arena: 'Monpura Lake', art: 'zone4',
    track: 'approach', hero: 1, target: 4, unit: 'pods rescued',
    goal: 'Rescue four drifting pods with six net throws.',
    guide: 'The wind moves your net one tile. Select a tile to preview its landing, then press Throw Net.',
    intro: 'Four pods are stranded. Aim upwind before you throw.',
  },
  archive: {
    name: 'Library Access Codes', arena: 'MIST Central Library', art: 'central-library',
    track: 'approach', hero: 2, target: 3, unit: 'doors unlocked',
    goal: 'Unlock three library doors.',
    guide: 'Read the symbols from left to right. When they disappear, tap those same symbols in order. Scan shows the current code again.',
    intro: 'Three doors are locked. Memorize each access code to open its door.',
  },
  sprint: {
    name: 'Storm Circuit', arena: 'MIST Sports Field', art: 'mist-field',
    track: 'approach', hero: 6, target: 3, unit: 'beacons checked in',
    goal: 'Check in at three beacons, then reach the finish.',
    guide: 'Use the four arrows or tap an adjacent tile. Press F or tap Lift Off to cross flooded tiles and lightning zones. Reach the finish after checking in at every beacon.',
    intro: 'Get to the three beacons, then reach the flag. Fly over the storm hazards.',
  },
  contain: {
    name: 'Breaker Core Overload', arena: 'The Secret Lab', art: 'zone5',
    track: 'final', hero: 5, target: 3, unit: 'core hits',
    goal: 'Hit Breaker with three linked pulses.',
    guide: 'Select one socket on each side of the same lane. Read Breaker’s next lane and Pulse when he is between your sockets. Each hit burns out both sockets.',
    intro: 'Breaker’s core is exposed. Set two anchors and time the pulse.',
  },
};

export const opKinds = {sprint:'Traversal', rescue:'Wind aim', hall:'Evacuation', archive:'Memory', restore:'Reaction', contain:'Timing'};
export const campaignMissions = {'2-3':'hall', '3-3':'restore', '4-3':'rescue', '5-2':'contain'};
export const missionBriefs = Object.fromEntries(Object.entries(missions).map(([id, info]) =>
  [id, [[info.intro, 'happy'], [info.guide, 'worried']]]));

const symbols = [['★','Star'],['◆','Diamond'],['▲','Triangle'],['●','Circle'],['☾','Moon'],['✚','Cross']];
const winds = [[0,1,'→ east'],[1,0,'↓ south'],[0,-1,'← west'],[-1,0,'↑ north']];
const podLayouts = [[6,8,16,18],[7,11,13,17],[6,12,13,17]];
const codeSeeds = [[0,3,1,4,2],[2,5,1,3,0],[4,1,5,0,2]];
const path = [2,3,1,4,0,2];

const tile = (symbol, label, tone = '', actor = '') => ({symbol,label,tone,actor});

export class CampusMission {
  constructor(id, date, level = null) {
    this.id = id;
    this.date = date;
    this.level = level;
    this.info = missions[id];
    const day = Math.floor(Date.parse(date + 'T00:00:00Z') / 86_400_000);
    this.variant = level === null ? wrap(day + Math.floor(day / 6), 6) : 1;
    this.time = 0;
    this.progress = 0;
    this.status = 'ready';
    this.events = [];
    this.message = this.info.intro;
    this.mistakes = 0;
    this.turn = 0;
    this.effectUntil = 0;
    this.cooldown = 0;
    this.position = id === 'hall' ? 10 : id === 'sprint' ? 20 : 12;
    this.carrying = false;
    this.exit = this.position;
    this.cadets = new Set((this.variant % 2 ? [4,19] : [9,24]));
    this.flood = new Set((this.variant % 2 ? [6,8,11,13,16,18,22] : [1,3,6,8,12,16,18]));
    this.beacons = new Set((this.variant % 2 ? [0,12,24] : [5,17,23]));
    this.finishTile = 4;
    this.pods = new Set(podLayouts[this.variant % 3].map(i=>this.variant >= 3 ? mirror(i) : i));
    this.throws = 6;
    this.attackAt = 6;
    this.selected = null;
    this.scans = 2;
    this.codeIndex = 0;
    this.revealUntil = 5;
    this.anchors = [null,null];
    this.lastPulse = -1;
    this.burnedSockets = new Set();
  }

  start() {
    if (this.status !== 'ready') return;
    this.status = 'play';
    this.message = '';
    this.events.push('go');
  }

  get flying() { return this.time < this.effectUntil; }
  get wind() { return winds[(this.variant + this.turn) % winds.length]; }
  get strikeCell() { return [6,8,12,16,18][(this.variant + this.turn * 3) % 5]; }
  get strike() { return (this.turn + this.variant) % 2 ? 'Surge' : 'Beam'; }
  get code() { return codeSeeds[this.progress % 3].slice(0, this.progress + 3).map(n=>wrap(n + this.variant, symbols.length)); }
  get patrol() { return [10 + (this.turn + this.variant + 2) % 5, 15 + (this.turn * 2 + this.variant + 1) % 5]; }
  get phase() { return Math.floor(this.time / 2.7); }
  get bossLane() { return path[(this.phase + this.variant) % path.length]; }
  get nextBossLane() { return path[(this.phase + this.variant + 1) % path.length]; }
  get lightning() {
    const safe = [2,7,9,14,15,19,21];
    return safe[Math.floor(this.time / 3.2 + this.variant) % safe.length];
  }

  preview(cell) {
    if (this.id !== 'rescue' || !Number.isInteger(cell)) return null;
    const [dy,dx] = this.wind;
    const y = row(cell) + dy, x = col(cell) + dx;
    return y >= 0 && y < boardSize && x >= 0 && x < boardSize ? y * boardSize + x : null;
  }

  move(dy, dx) {
    const y = row(this.position) + dy, x = col(this.position) + dx;
    if (y >= 0 && y < boardSize && x >= 0 && x < boardSize) this.choose(y * boardSize + x);
  }

  choose(cell) {
    if (this.status !== 'play' || !Number.isInteger(cell) || cell < 0 || cell >= cells) return;
    if (this.id === 'hall' || this.id === 'sprint') { this.walk(cell); return; }
    if (this.id === 'rescue') { this.selected = cell; return; }
    if (this.id === 'restore' && [6,8,12,16,18].includes(cell)) {
      this.selected = cell;
      this.events.push('place');
    }
    if (this.id === 'archive') this.enterSymbol(cell);
    if (this.id === 'contain' && [0,4].includes(col(cell)) && !this.burnedSockets.has(cell)) {
      this.anchors[col(cell) === 0 ? 0 : 1] = cell;
      this.events.push('place');
    }
  }

  walk(cell) {
    if (distance(this.position, cell) !== 1) return;
    if (this.id === 'hall') {
      const noticed = cell !== this.exit && !this.flying && this.patrol.includes(cell);
      this.turn++;
      if (noticed) {
        this.miss('Patrol spotted you. Choose another route or use Decoy.');
        return;
      }
      this.position = cell;
      if (this.cadets.has(cell) && !this.carrying) {
        this.cadets.delete(cell);
        this.carrying = true;
        this.message = 'Cadet with you. Head back to the exit.';
        this.events.push('power');
      }
      if (cell === this.exit && this.carrying) {
        this.carrying = false;
        this.advance('Cadet safe. Find the next one.');
      }
      return;
    }
    if (!this.flying && (this.flood.has(cell) || cell === this.lightning)) {
      this.message = 'Hazard ahead. Go around or press F to fly.';
      this.events.push('shield');
      return;
    }
    this.position = cell;
    if (this.beacons.delete(cell)) {
      this.progress++;
      this.events.push('cleared');
      this.message = this.progress === this.info.target ? 'All beacons checked in. Reach the flag.' : 'Beacon checked in.';
    }
    if (cell === this.finishTile) {
      if (this.progress === this.info.target) this.finish(true);
      else this.message = 'Check in at the remaining beacons first.';
    }
  }

  castNet(cell) {
    const landed = this.preview(cell);
    if (landed === null) { this.message = 'That aim would send the net off the board.'; return; }
    this.throws--;
    this.turn++;
    this.selected = null;
    if (this.pods.delete(landed)) this.advance('Pod rescued. Read the new wind.');
    else {
      this.mistakes++;
      this.message = 'The net missed. Check the wind preview.';
      this.events.push('shield');
    }
    if (this.status === 'play' && this.throws < this.pods.size) {
      this.message = 'Too few nets left to rescue the remaining pods.';
      this.finish(false);
    }
  }

  enterSymbol(cell) {
    const symbol = cell - 10;
    if (symbol < 0 || symbol >= symbols.length || this.time < this.revealUntil) return;
    if (this.code[this.codeIndex] !== symbol) {
      this.codeIndex = 0;
      this.miss('Wrong symbol. Start the code again.');
      return;
    }
    this.codeIndex++;
    this.events.push('place');
    if (this.codeIndex === this.code.length) {
      this.codeIndex = 0;
      this.revealUntil = this.time + 4;
      this.advance('Code recovered. Watch the next pattern.');
    }
  }

  actions() {
    if (this.id === 'restore') return [['reflect','Reflect'],['ground','Ground']];
    if (this.id === 'hall') return [['decoy','Decoy']];
    if (this.id === 'rescue') return [['net','Throw Net']];
    if (this.id === 'sprint') return [['flight','Lift Off · F']];
    if (this.id === 'archive') return [['scan','Scan · ' + this.scans]];
    if (this.id === 'contain') return [['pulse','Pulse']];
    return [];
  }

  canAct(action) {
    if (this.status !== 'play') return false;
    if (action === 'scan') return this.scans > 0 && this.time >= this.revealUntil;
    if (action === 'net') return this.preview(this.selected) !== null;
    if (action === 'reflect' || action === 'ground') return this.selected !== null;
    if (action === 'pulse') return this.anchors.every(anchor=>anchor !== null) && this.phase !== this.lastPulse;
    return this.time >= this.cooldown;
  }

  act(action) {
    if (!this.canAct(action)) return;
    if (action === 'net') {
      this.castNet(this.selected);
    } else if (action === 'decoy' || action === 'flight') {
      this.effectUntil = this.time + (action === 'decoy' ? 4 : 2.2);
      this.cooldown = this.time + (action === 'decoy' ? 9 : 4);
      this.events.push('power');
      this.message = action === 'decoy' ? 'Patrol distracted.' : 'Aj airborne · move with arrows or tap.';
    } else if (action === 'scan') {
      this.scans--;
      this.codeIndex = 0;
      this.revealUntil = this.time + 4;
      this.events.push('power');
    } else if (action === 'pulse') {
      this.lastPulse = this.phase;
      if (this.anchors.every(anchor=>row(anchor) === this.bossLane)) {
        for (const anchor of this.anchors) this.burnedSockets.add(anchor);
        this.anchors = [null,null];
        this.advance('Core hit. Link a fresh pair of sockets.');
      } else this.miss('Pulse missed. Line up with Breaker’s current lane.');
    } else {
      const correct = this.selected === this.strikeCell &&
        (this.strike === 'Beam' ? action === 'reflect' : action === 'ground');
      this.nextStrike();
      if (correct) this.advance('Strike intercepted.');
      else this.miss('Strike got through. Check the relay and strike type.');
    }
  }

  nextStrike() {
    this.turn++;
    this.attackAt = this.time + 5;
    this.selected = null;
  }

  advance(message) {
    this.progress++;
    this.events.push('cleared');
    this.message = message;
    if (this.progress >= this.info.target) this.finish(true);
  }

  miss(message) {
    this.mistakes++;
    this.events.push('shield');
    this.message = message;
    if (this.mistakes >= 3) this.finish(false);
  }

  tick(seconds) {
    if (this.status !== 'play') return;
    this.time = Math.min(missionSeconds, this.time + seconds);
    if (this.id === 'restore' && this.time >= this.attackAt) {
      this.nextStrike();
      this.miss('Strike landed. React before the countdown reaches zero.');
    }
    if (this.status === 'play' && this.time >= missionSeconds) this.finish(false);
  }

  cue() {
    switch(this.id) {
      case 'hall': return this.flying ? 'Decoy active' : this.carrying ? 'Escort your cadet to the exit' : 'Find a cadet · red shows the next patrol step';
      case 'rescue': return 'Wind ' + this.wind[2] + ' · ' + this.throws + ' nets left';
      case 'restore': return this.strike + ' incoming · ' + Math.max(1,Math.ceil(this.attackAt - this.time)) + 's';
      case 'archive': return this.time < this.revealUntil
        ? 'Memorize: ' + this.code.map(i=>symbols[i][0]).join('  →  ')
        : 'Tap the symbols in order · ' + this.codeIndex + '/' + this.code.length;
      case 'sprint': return this.flying ? 'Airborne' : this.progress >= this.info.target ? 'Reach the flag' : 'Find the beacons · F flies over hazards';
      case 'contain': return 'Breaker in lane ' + (this.bossLane + 1) + ' · Next: ' + (this.nextBossLane + 1);
    }
  }

  cell(cell) {
    switch(this.id) {
      case 'hall':
        if (cell === this.position) return tile(this.carrying?'◆':'●',this.carrying?'Portal escorting a cadet':'Portal','player','hero4');
        if (cell === this.exit) return tile('⇥','Exit','goal');
        if (this.cadets.has(cell)) return tile('◆','Cadet','goal');
        if (!this.flying && this.patrol.includes(cell)) return tile('◉','Next patrol step','danger');
        break;
      case 'rescue':
        if (this.pods.has(cell)) return tile('◈','Rescue pod','goal');
        break;
      case 'restore':
        if (cell === this.strikeCell) return tile(this.strike==='Beam'?'⚡':'◉','Incoming ' + this.strike,this.selected===cell?'chosen':'danger');
        if ([6,8,12,16,18].includes(cell)) return tile('◇','Relay',this.selected===cell?'chosen':'');
        break;
      case 'archive': {
        const symbol=symbols[cell-10];
        if (symbol) return tile(symbol[0],symbol[1],'symbol');
        break;
      }
      case 'sprint':
        if (cell === this.position) return tile('',this.flying?'Aj flying':'Aj','player','hero6');
        if (cell === this.finishTile) return tile('⚑','Finish',this.progress===this.info.target?'goal':'');
        if (this.beacons.has(cell)) return tile('◆','Beacon','goal');
        if (cell === this.lightning) return tile('⚡','Lightning','danger');
        if (this.flood.has(cell)) return tile('≈','Flooded','water');
        break;
      case 'contain':
        if (col(cell) === 2 && row(cell) === this.bossLane) return tile('◉','Breaker','danger','foe6');
        if (col(cell) === 2 && row(cell) === this.nextBossLane) return tile('↓','Breaker next lane','forecast');
        if ([0,4].includes(col(cell)) && !this.burnedSockets.has(cell))
          return tile('◇','Pulse socket',this.anchors.includes(cell)?'chosen':'symbol');
        break;
    }
    return tile('·','Empty tile');
  }

  finish(won) {
    this.status = 'result';
    const remaining = Math.max(0, Math.floor(missionSeconds - this.time));
    this.result = {won,remaining,progress:this.progress,
      stars:won ? 1 + Number(this.mistakes === 0) + Number(remaining >= 15) : 0,
      score:Math.round(this.progress / this.info.target * 1000) + (won ? 1000 + remaining * 50 : 0)};
  }
}
