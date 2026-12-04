export const missionSeconds = 60;
export const boardSize = 5;
const cells = boardSize * boardSize;
const wrap = (value, limit) => ((value % limit) + limit) % limit;
export const missionVariant=(date,level=null)=>{
  const day=Math.floor(Date.parse(date+'T00:00:00Z')/86_400_000);
  return level===null?wrap(day+Math.floor(day/6),6):1;
};
const row = cell => Math.floor(cell / boardSize);
const col = cell => cell % boardSize;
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
    name: 'Twin Towers Flight Run', arena: 'Twin Towers Rooftop', art: 'zone3',
    track: 'anthem', hero: 7, target: 6, unit: 'cores collected',
    goal: 'Fly through six cyan cores without hitting a robot.',
    guide: 'Raks is already airborne. Tap a lane or use Left/Right. Collect cyan cores as they reach Raks. One collision with a red robot ends the run.',
    intro: 'Raks, sweep the rooftop for cyan cores. Watch for red patrol drones.',
  },
  rescue: {
    name: 'Monpura Raft Defense', arena: 'Monpura Lake', art: 'zone4',
    goal: 'Build floating platforms and stop the Diver attack.',
  },
  archive: {
    name: 'Library Access Codes', arena: 'MIST Central Library', art: 'central-library',
    track: 'approach', hero: 2, target: 3, unit: 'doors unlocked',
    goal: 'Unlock three library doors.',
    guide: 'Read the symbols from left to right. When they disappear, tap those same symbols in order. Scan shows the current code again.',
    intro: 'Three doors are locked. Memorize each access code to open its door.',
  },
  'library-defense': {
    name: 'Library Stairwell Defense', arena: 'MIST Central Library', art: 'central-library',
    track: 'approach', target: 8, unit: 'robots stopped',
    goal: 'Stop eight robots before they reach the library floor.',
    guide: 'Tap a descending robot to throw a pulse from your point of view. Hit armored robots twice. Three robots reaching the floor ends the run.',
    intro: 'Robots are coming down the library stairs. Aim at them and throw a pulse.',
  },
  sprint: {
    name: 'Storm Circuit', arena: 'MIST Sports Field', art: 'mist-field',
    track: 'approach', hero: 6, target: 3, unit: 'beacons checked in',
    goal: 'Check in at three beacons, then reach the finish.',
    guide: 'Use the four arrows or tap an adjacent tile. Press F or tap Lift Off to cross flooded tiles and lightning zones. Reach the finish after checking in at every beacon.',
    intro: 'Get to the three beacons, then reach the flag. Fly over the storm hazards.',
  },
  contain: {
    name: 'Breaker Shockwave', arena: 'The Secret Lab', art: 'zone5',
    track: 'final', target: 4, unit: 'core hits',
    goal: 'Dodge the shockwaves, then fire at Breaker’s exposed core.',
    guide: 'Tap a lane or use Left/Right to escape the red floor warnings. After each shockwave, tap the exposed core or press Space. Three hits from Breaker end the run.',
    intro: 'Breaker’s shockwave exposes its core. Dodge first, then fire.',
  },
};

export const opKinds = {sprint:'Traversal', rescue:'Lane defense', hall:'Evacuation', archive:'Memory', 'library-defense':'First-person defense', restore:'Flight', contain:'Boss fight'};
export const campaignMissions = {'2-3':'hall', '3-3':'restore', '5-2':'contain'};
export const missionBriefs = Object.fromEntries(Object.entries(missions).filter(([,info])=>info.guide).map(([id, info]) =>
  [id, [[info.intro, 'happy'], [info.guide, 'worried']]]));

const symbols = [['★','Star'],['◆','Diamond'],['▲','Triangle'],['●','Circle'],['☾','Moon'],['✚','Cross']];
const lastAccessCodesKey = 'mist-last-access-codes';
let lastAccessCodes;
function newAccessCodes() {
  let previous=lastAccessCodes;
  try{previous=JSON.parse(localStorage.getItem(lastAccessCodesKey))??previous;}catch{}
  const codes=[3,4,5].map((length,index)=>{
    const pool=symbols.map((_,i)=>i), code=[];
    while(code.length<length)code.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
    if(code.join(',')===previous?.[index]?.join(','))code.push(code.shift());
    return code;
  });
  lastAccessCodes=codes;
  try{localStorage.setItem(lastAccessCodesKey,JSON.stringify(codes));}catch{}
  return codes;
}

export const actionMissions=new Set(['library-defense','restore','contain']);
const flightRows=[
  [1,3],[2,0],[3,1],[4,2],[2,3],[1,4],[0,2],[3,0],[2,4],[1,0],
];
const stairLanes=[1,2,0,1,0,2,2,1,0,2,1,0,1,2,0];

const tile = (symbol, label, tone = '', actor = '') => ({symbol,label,tone,actor});

export class CampusMission {
  constructor(id, date, level = null) {
    this.id = id;
    this.date = date;
    this.level = level;
    this.info = missions[id];
    this.variant = missionVariant(date,level);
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
    if (actionMissions.has(id)) {
      this.lane = 2;
      this.incoming = [];
      this.nextAt = id==='contain'?4:1.1;
      this.shot = 0;
    }
    if(id==='archive')this.codes=newAccessCodes();
    this.scans = 2;
    this.codeIndex = 0;
    this.revealUntil = 5;
  }

  start() {
    if (this.status !== 'ready') return;
    this.status = 'play';
    this.message = '';
    this.events.push('go');
  }

  get flying() { return this.time < this.effectUntil; }
  get code() { return this.codes[Math.min(this.progress,this.codes.length-1)]; }
  get patrol() { return [10 + (this.turn + this.variant + 2) % 5, 15 + (this.turn * 2 + this.variant + 1) % 5]; }
  get warningLanes() {
    const primary=(this.variant+this.turn*2)%5;
    return this.turn%3===0?[primary,(primary+1)%5]:[primary,(primary+2)%5,(primary+3)%5];
  }
  get coreOpen() { return this.openUntil>this.time && !this.coreHit; }
  get warning() { return this.time>=this.nextAt-1.65; }

  aim(lane) {
    if(this.status==='play'&&Number.isInteger(lane)&&lane>=0&&lane<boardSize)this.lane=lane;
  }

  shoot(id) {
    if(this.status!=='play'||this.time<this.cooldown)return;
    if(this.id==='contain'){
      if(!this.coreOpen)return;
      this.coreHit=true;
      this.shot++;
      this.events.push('power');
      this.advance('Core hit. Watch for the next wave.');
    }
    if(this.id==='library-defense'){
      const target=this.incoming.find(enemy=>enemy.id===id);
      if(!target)return;
      this.cooldown=this.time+.24;
      this.shot++;
      this.events.push('power');
      target.hp--;
      if(target.hp===0){
        this.incoming=this.incoming.filter(enemy=>enemy!==target);
        this.advance('Robot stopped.');
      }else this.message='Armor cracked. Hit it again.';
    }
  }

  tickAction() {
    if(this.id==='contain'){
      if(this.time<this.nextAt)return;
      if(this.warningLanes.includes(this.lane))this.miss('Shockwave hit. Move out of the red lanes.');
      this.turn++;
      this.nextAt+=4.6;
      this.openUntil=this.time+1.55;
      this.coreHit=false;
      return;
    }
    const flying=this.id==='restore';
    while(this.time>=this.nextAt){
      const id=this.turn++;
      const born=this.nextAt;
      if(flying){
        const [core,robot]=flightRows[(id+this.variant)%flightRows.length];
        this.incoming.push({id:id*2,lane:core,born,arrival:born+2.7,core:true},
          {id:id*2+1,lane:robot,born,arrival:born+2.7,core:false});
      }else{
        const hp=id%4===3?2:1;
        this.incoming.push({id,lane:stairLanes[(id+this.variant)%stairLanes.length],
          born,arrival:born+3.5,hp,armored:hp===2});
      }
      this.nextAt+=flying?2.3:Math.max(1.25,2.1-this.turn*.07);
    }
    const arriving=this.incoming.filter(object=>object.arrival<=this.time);
    if(!arriving.length)return;
    this.incoming=this.incoming.filter(object=>object.arrival>this.time);
    if(flying){
      const caught=arriving.find(object=>object.lane===this.lane);
      if(caught?.core)this.advance('Cyan core collected.');
      else if(caught){this.message='Raks collided with a patrol robot.';this.events.push('shield');this.finish(false);}
    }else for(const enemy of arriving){
      this.miss('A robot reached the floor.');
      if(this.status!=='play')break;
    }
  }
  get lightning() {
    const safe = [2,7,9,14,15,19,21];
    return safe[Math.floor(this.time / 3.2 + this.variant) % safe.length];
  }

  move(dy, dx) {
    const y = row(this.position) + dy, x = col(this.position) + dx;
    if (y >= 0 && y < boardSize && x >= 0 && x < boardSize) this.choose(y * boardSize + x);
  }

  choose(cell) {
    if (this.status !== 'play' || !Number.isInteger(cell) || cell < 0 || cell >= cells) return;
    if (this.id === 'hall' || this.id === 'sprint') { this.walk(cell); return; }
    if (this.id === 'archive') this.enterSymbol(cell);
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

  enterSymbol(cell) {
    const symbol = cell - 10;
    if (symbol < 0 || symbol >= symbols.length || this.time < this.revealUntil) return;
    const correct = this.code[this.codeIndex] === symbol;
    this.lastSymbol = {cell, correct, until:this.time + (correct ? .42 : .65)};
    if (!correct) {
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
    if (this.id === 'hall') return [['decoy','Decoy']];
    if (this.id === 'sprint') return [['flight','Lift Off · F']];
    if (this.id === 'archive') return [['scan','Scan · ' + this.scans]];
    if (this.id === 'contain') return [['core','Fire power']];
    return [];
  }

  canAct(action) {
    if (this.status !== 'play') return false;
    if (action === 'scan') return this.scans > 0 && this.time >= this.revealUntil;
    if (action === 'core') return this.coreOpen;
    return this.time >= this.cooldown;
  }

  act(action) {
    if (!this.canAct(action)) return;
    if (action === 'decoy' || action === 'flight') {
      this.effectUntil = this.time + (action === 'decoy' ? 4 : 2.2);
      this.cooldown = this.time + (action === 'decoy' ? 9 : 4);
      this.events.push('power');
      this.message = action === 'decoy' ? 'Patrol distracted.' : 'Aj airborne · move with arrows or tap.';
    } else if (action === 'scan') {
      this.scans--;
      this.codeIndex = 0;
      this.revealUntil = this.time + 4;
      this.events.push('power');
    } else if (action === 'core') this.shoot();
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
    if(actionMissions.has(this.id))this.tickAction();
    if (this.status === 'play' && this.time >= missionSeconds) this.finish(false);
  }

  cue() {
    switch(this.id) {
      case 'hall': return this.flying ? 'Decoy active' : this.carrying ? 'Escort your cadet to the exit' : 'Find a cadet · red shows the next patrol step';
      case 'restore': return 'Catch cyan cores · avoid red robots';
      case 'library-defense': return `${this.mistakes}/3 robots breached · tap to fire`;
      case 'archive': return this.time < this.revealUntil
        ? 'Memorize: ' + this.code.map(i=>symbols[i][0]).join('  →  ')
        : 'Tap the symbols in order · ' + this.codeIndex + '/' + this.code.length;
      case 'sprint': return this.flying ? 'Airborne' : this.progress >= this.info.target ? 'Reach the flag' : 'Find the beacons · F flies over hazards';
      case 'contain': return this.coreOpen?'Core exposed · fire!':this.warning?'Shockwave incoming · reach a safe lane':`Shielded · damage ${this.mistakes}/3`;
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
      case 'archive': {
        const symbol=symbols[cell-10];
        if (symbol) return tile(symbol[0],symbol[1],this.code.slice(0,this.codeIndex).includes(cell-10)?'registered':'symbol');
        break;
      }
      case 'sprint':
        if (cell === this.position) return tile('',this.flying?'Aj flying':'Aj','player','hero6');
        if (cell === this.finishTile) return tile('⚑','Finish',this.progress===this.info.target?'goal':'');
        if (this.beacons.has(cell)) return tile('◆','Beacon','goal');
        if (cell === this.lightning) return tile('⚡','Lightning','danger');
        if (this.flood.has(cell)) return tile('≈','Flooded','water');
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
