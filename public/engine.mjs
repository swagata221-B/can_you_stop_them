import { DRILL_SECONDS } from './daily.mjs';
import { PLACES } from './places.mjs';

export const W = 1600, H = 900, LANES = 5, COLS = 8;
export const ROAD = 262, ROW = 124, GATE = 150, GRID = 180, COL = 140, SPAWN = 1680;
export const foot = lane => ROAD + (lane + 1) * ROW - 14;
export const center = col => GRID + (col + .5) * COL;
export const HERO = [
  ['Fahim',100,1,15,1.05,1,950,118,'Pulse Beam','#55e6ff'],
  ['Tether',75,1,6,1.35,1,900,96,'Web Net','#ffd673'],
  ['Zub',150,1,10,1.7,2,1000,124,'Lightning Storm','#b0ff54'],
  ['Mushi',150,1,26,1.6,1,850,120,'Shield Throw','#ffb74c'],
  ['Portal',100,2,9,1.1,1,950,120,'Portal','#ff9758'],
  ['Swag',150,2,9,1.5,2,900,118,'Chaos Hex','#dd72ff'],
  ['Aj',200,2,12,1.45,2,1000,122,'Core Beam','#ffc965'],
  ['Raks',200,2,16,1.35,3,1100,120,'Photon Blast','#59f6ff']
].map(([name,cost,level,hp,fire,dmg,speed,height,power,color])=>Object.freeze({name,cost,level,hp,fire,dmg,speed,height,power,color}));
const TYPES = [
  ['Skiff',5,40,1,124,10],['Mini-bot',2,62,.6,78,5],['Prism',8,44,1.3,124,20],
  ['Prism Illusion',1,44,.5,124,2],['Furnace',15,32,2,128,30],['Maul',26,34,2.4,134,50],
  ['Breaker',200,17,6,196,500],
  // campaign-only villains
  ['Shade',7,46,1.2,124,25],['Jet Drone',5,64,0,108,20],['Diver',9,40,1.3,120,25],['Shield Bearer',12,30,2,134,40]
];
export const SHADE=7, JET=8, DIVER=9, SHIELD=10;
export const ENEMY = TYPES.map(([name,hp,speed,dps,height,score])=>({name,hp,speed,dps,height,score}));
const SWAG = 5, HEX_SECONDS = 5;
// Friend Combos: two friends standing side by side in one lane, both charged, can team up for one big move.
export const DUOS = [
  {a:0, b:2, name:'Thunder Beam', text:'Fahim + Zub: a beam down the lane that chains lightning into the lanes next to it.', color:'#9dffea'},
  {a:1, b:3, name:'Net Wall', text:'Tether + Mushi: freeze every robot in three lanes and shove them back.', color:'#ffe2a0'},
  {a:4, b:5, name:'Hex Gate', text:'Portal + Swag: send the whole lane back and hex it.', color:'#ff9be0'},
  {a:6, b:7, name:'Sky Strike', text:'Aj + Raks: hit every robot on campus at once.', color:'#ffe98a'},
];
export const duoOf = (t1, t2) => DUOS.find(d => (d.a === t1 && d.b === t2) || (d.a === t2 && d.b === t1));
// The 60-second Drill is three stages. Clear a stage and the next one starts at once with a twist;
// stall and it starts anyway when its clock runs out. At 60 seconds, stop the reinforcements and clear the remaining robots.
const DRILL = {speed:1.52, stage2At:21, stage3At:39, breather:1.8};
const FINAL_ATTACK_START = .8;
const THREAT_NOTICE = 4;
const FORMATION_START_DAY = '2026-12-03';
// [enemy type, seconds after the previous robot]
const DRILL_STAGES = [
  [[0,.4],[0,1.2],[2,1.5],[0,1.1],[4,1.5],[0,1]],
  [[0,.3],[2,.9],[4,1.1],[0,.9],[5,1.5],[0,.9],[4,1.1],[2,1]],
  [[0,.3],[2,.5],[0,.6],[4,.7],[2,.6],[5,.8],[0,.7],[4,.7],[2,.7],[0,.6],[4,.8],[2,.7]],
];
function drillLanes(date, stage) {
  const random=rng(seedFrom(date+'-drill-lanes-'+stage));
  const lanes=Array.from({length:LANES},(_,i)=>i);
  for(let i=lanes.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [lanes[i],lanes[j]]=[lanes[j],lanes[i]];
  }
  return lanes;
}
function finalFormation(date) {
  if(date<FORMATION_START_DAY)return [];
  const lanes=drillLanes(date,3);
  const split=Math.floor(Date.parse(date+'T00:00:00Z')/86_400_000)%2===0;
  // A three-lane power cannot cover both fronts of the split push.
  const front=split?lanes.find(lane=>lane!==2):lanes[0];
  const other=lanes.find(lane=>Math.abs(lane-front)>=3);
  const first={lane:front,label:split?'Split push':'Maul incoming'};
  return split?[first,{lane:other,label:first.label}]:[first];
}
export const DRILL_TWISTS = [
  {id:'shade',name:'Stealth Shades',text:'Invisible robots join the attack. Only a student close by can see them.'},
  {id:'jet',name:'Jet Strike',text:'Flying drones cross the lanes. Ground hits only do half damage to them.'},
  {id:'shield',name:'Shield Wall',text:'Shield Bearers block shots from the front until the shield breaks.'},
  {id:'swarm',name:'Mini-bot Swarm',text:'A crowd of fast little mini-bots pours down every lane.'},
  {id:'gold',name:'Gold Rush',text:'Every robot in this stage is gold: tougher, but worth double points.'},
];
export const drillTwistFor = date => DRILL_TWISTS[Math.floor(rng(seedFrom(date + '-drill-twist'))() * DRILL_TWISTS.length)];
// Campus events: halfway through a level (and twice in the Full Daily Defense) something happens on campus.
export const CAMPUS_EVENTS = [
  {id:'surge',name:'Power Surge',text:'The campus grid is overloaded. Energy cores pop up very fast for 12 seconds!',good:true},
  {id:'overdrive',name:'Robot Overdrive',text:'Someone hacked the robots. They move much faster for 10 seconds!',good:false},
  {id:'cheer',name:'Campus Cheer',text:'Students are cheering from the windows. All heroes heal and their powers charge!',good:true},
  {id:'emp',name:'EMP Blast',text:'The physics lab fired an EMP. Robots are slowed for 6 seconds!',good:true},
  {id:'backup',name:'Robot Backup',text:'More robots climbed over the campus wall!',good:false},
];
/** Student of the day: one hero from today's squad hits 30% harder. */
export const starFor = (date, roster) => { const list = roster && roster.length ? roster : [0,1,2,3,4,5,6,7]; return list[Math.floor(rng(seedFrom(date + '-star'))() * list.length)]; };
export const DRILL_STAGE_NAMES = ['Scouts', 'Twist', 'Last assault'];
const BREAKER=6, STONES=['Time','Power','Space','Reality','Soul','Mind'];
const stoneColor=['#62ed88','#bf83ff','#7fbaff','#f97b88','#ffc05d','#fcf083'];
export const utcDay = (date = new Date()) => date.toISOString().slice(0,10);
// One twist per day, the same for everyone (the Original Campaign picks a random one).
export const TWISTS = [
  {name:'Rush Hour', text:'Robots march 20% faster'},
  {name:'Energy Storm', text:'Energy cores pop up almost twice as often'},
  {name:'Armored Robots', text:'Robots have 30% more armor'},
  {name:'Supercharged', text:'Student powers charge 50% faster'},
  {name:'Combo Frenzy', text:'Combos multiply your score up to x8'},
  {name:'Supply Drop', text:'Start with 100 extra purple energy'},
  {name:'Glass Cannon', text:'Students hit twice as hard but have half the health'},
  {name:'Swarm', text:'Fast mini-bots pour in from every lane'},
  {name:'Golden Robots', text:'Every 5th robot is gold: 3 energy cores and triple points'},
  {name:'Giant Robots', text:'Huge robots with 60% more health'},
  {name:'Mini Swarm', text:'Tiny, fast robots with half the health, and lots more of them'},
  {name:'Lucky Cores', text:'Some energy cores glow gold and give triple energy'},
  {name:'Overclock', text:'Students fire much faster, but every card costs 25 more'},
  {name:'Meteor Shower', text:'Meteors crash into the robots every few seconds'},
];
// Weekends (Saturday and Sunday, UTC) stack a second twist on top of the first.
// The Drill's daily squad: the same 5 of the 8 students for everyone. It always has Zub or Mushi, a cheap student and two damage dealers.
export function squadFor(date) {
  const r = rng(seedFrom(date + '-squad'));
  for (let tries = 0; tries < 50; tries++) {
    const pool = [0, 1, 2, 3, 4, 5, 6, 7], pick = [];
    while (pick.length < 5) pick.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    if (pick.filter(t => [0, 2, 5, 6, 7].includes(t)).length >= 2 && pick.some(t => [0, 1, 4].includes(t)) && pick.some(t => t === 2 || t === 3)) return pick.sort((a, b) => a - b);
  }
  return [0, 1, 2, 3, 6];
}
export function drillFriendPair(date) {
  const roster=squadFor(date);
  return DUOS.find(({a,b})=>roster.includes(a)&&roster.includes(b));
}
export const isWeekend = date => [0, 6].includes(new Date(date + 'T00:00:00Z').getUTCDay());
export function twistsFor(date) {
  const first = twistIndex(date);
  return isWeekend(date) ? [first, (first + 5) % TWISTS.length] : [first];
}
// One arena per day too. Arena and twist cycle separately, so the same pair returns only every 45 days.
export const ARENAS = [
  {id:'gate', name:'Clear Day', text:'Clear sky, classic siege rules.'},
  {id:'night', name:'Night Raid', text:'The campus is dark. Energy cores give 35 energy instead of 25.'},
  {id:'storm', name:'Monsoon Storm', text:'Lightning hits the first robot every 8 s, but energy cores wash away fast.'},
  {id:'heat', name:'Heatwave', text:'Robots overheat and slowly lose health, but student powers charge 25% slower.'},
  {id:'fog', name:'Winter Fog', text:'The field starts clear. Fog gradually hides the right entrance.'},
];
const dayIndex = date => Math.floor(Date.parse(date + 'T00:00:00Z') / 86_400_000);
export const twistIndex = date => ((dayIndex(date) % TWISTS.length) + TWISTS.length) % TWISTS.length;
export const arenaIndex = date => ((dayIndex(date) % ARENAS.length) + ARENAS.length) % ARENAS.length;
const alive = enemy => enemy.dead === undefined;
const airborne = hero=>hero.flyT>0 || hero.lift>.5;
const ready = hero=>hero.type>=6 && hero.flyT<=0 && hero.lift<.05 && hero.flyCd<=0 && hero.stun<=0;
const near = (a,b) => Math.abs(a-b)<=1;
function seedFrom(text) {
  let seed=2166136261;
  for(const code of text) seed=Math.imul(seed^code.charCodeAt(0),16777619);
  return seed>>>0;
}
function rng(seed) {
  return () => {
    seed=(seed+0x6D2B79F5)|0;
    let t=Math.imul(seed^(seed>>>15),1|seed);
    t=t+Math.imul(t^(t>>>7),61|t)^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
const ENDLESS_SECONDS = 45;
const endlessRoute = [
  {...PLACES[0], arena:0, enemies:[0,0,2]},
  {...PLACES[3], arena:0, enemies:[8,0,8,2]},
  {...PLACES[4], arena:1, enemies:[7,0,7,2]},
  {name:'Monpura Lake', art:'zone4', arena:2, enemies:[9,0,9,4]},
  {...PLACES[1], arena:1, enemies:[7,4,5,0]},
  {...PLACES[2], arena:2, enemies:[0,2,4,5]},
  {name:'The Secret Lab', art:'zone5', arena:3, enemies:[10,2,10,5]},
];
export class Defense {
  tw(id) { return this.twists.includes(id); }
  get drillClosing() { return this.mode==='drill'&&this.t>=this.duration-1e-9; }
  drillRemaining() { return this.enemies.filter(alive).length+this.pending.filter(alive).length; }
  cost(type) { return Math.round(HERO[type].cost * ((this.single||this.mode==='drill') && HERO[type].level === 2 ? .75 : 1) / 5) * 5 + (this.tw(12) ? 25 : 0); }
  pool(type) { return this.single ? 0 : HERO[type].level - 1; }
  canBuild(lane, col) { const k = lane * 9 + col; return !this.blocked.has(k) && (!this.water.has(lane) || this.rafts.has(k)); }
  /** Shades stay hidden until a student is close, Divers while underwater; a hex reveals both. */
  visible(v) {
    if (v.hexUntil > this.t) return true;
    if (v.type === DIVER && v.under) return false;
    if (v.type !== SHADE) return true;
    return this.heroes.some(h => Math.abs(h.lane - v.lane) <= 1 && Math.abs(h.x - v.x) < COL * 2.6);
  }
  constructor(date, mode='daily', options={}) {
    this.date=date; this.mode=mode;
    const L=this.lvl=mode==='level'?options.level:null;
    const key=mode==='classic'?date+'-'+Math.random():L?'level-'+L.id:date;
    this.endless=mode==='classic'&&!options.demo;
    this.duration=this.endless?Infinity:mode==='drill'?DRILL_SECONDS:L?L.duration:240;
    // Campaign uses one pool. The Drill has both colors available from the start.
    this.single=Boolean(L);
    this.roster=mode==='drill'?squadFor(date):L?L.roster:null;
    this.blocked=new Set(L?.blocked||[]);this.water=new Set(L?.water||[]);this.rafts=new Set(L?.rafts||[]);this.conveyor=new Set(L?.conveyor||[]);
    this.raftKits=L?.raftKits??0;this.raftSelected=false;this.lastRaft=null;
    this.special=L?.special||null;this.beltT=9;this.lostHeroes=0;
    this.random=rng(seedFrom(key));
    this.twists=L?[]:mode==='classic'?[Math.floor(rng(seedFrom(key+'-twist'))()*TWISTS.length)]:twistsFor(date);
    if(Array.isArray(options.twists))this.twists=options.twists;
    this.twistId=this.twists[0];
    this.twist=TWISTS[this.twistId]??{name:L?.name||'',text:L?.goal||''};
    this.twist2=this.twists[1]===undefined?null:TWISTS[this.twists[1]];
    this.meteorT=mode==='drill'?7:9;this.meteors=[];
    this.arenaId=L?options.arena??0:mode==='classic'?Math.floor(rng(seedFrom(key+'-arena'))()*ARENAS.length):arenaIndex(date);
    this.arena=ARENAS[this.arenaId]??{id:'zone',name:L?.name||'',text:L?.goal||''};
    if(L&&L.special==='surge')this.arenaId=2; // the monsoon surge brings the lightning
    this.bonus=Math.max(0,Math.min(100,options.bonus|0));
    this.orbValue=(this.arenaId===1?35:25)+(mode==='drill'?5:0);
    this.stormT=6;this.heatT=4;this.spawnCount=0;this.goldKills=0;
    this.events=[];
    this.orbRandom=rng(seedFrom(key+'-orbs'));
    this.waveRandom=rng(seedFrom(key+'-waves'));
    this.t=-3.2; this.status='play'; this.level=1; this.score=0; this.kills=0;
    this.defenderKills=0; this.deployments=0;
    this.energy=mode==='drill'?[200,200]:[(L?L.energy:25)+(this.tw(5)?100:0)+this.bonus,0];
    this.heroes=[]; this.enemies=[]; this.pending=[]; this.orbs=[]; this.shots=[];
    this.enemyShots=[]; this.stones=[]; this.fx=[]; this.queue=[];
    this.drones=Array.from({length:LANES},(_,lane)=>({available:true,x:GATE-60,lane,target:null}));
    this.cadence=(L?L.spawns:mode==='drill'?[]:[[0,9,8.5,3.2],[2,22,10,5],[4,36,12,7],[5,78,12,7]]).slice();
    if(this.tw(7)&&mode!=='drill')this.cadence.push([1,12,6,3.5]);
    // the Drill's stages
    this.stage=0;this.stageQueue=[];this.stageTotal=0;this.stageKilled=0;this.stageClears=0;this.clearedStages=new Set();this.nextStageAt=0;
    this.drillTwist=mode==='drill'?drillTwistFor(date):null;
    this.finalFormation=mode==='drill'?finalFormation(date):[];
    this.star=starFor(date,this.roster);
    this.surgeUntil=0;this.overdriveUntil=0;this.empUntil=0;
    const er=rng(seedFrom(date+'-event-'+mode+(L?L.id:'')));
    const times=this.endless?[]:L?(L.id==='5-3'||!Number.isFinite(L.duration)?[]:[Math.round(L.duration*.45)]):mode==='daily'||mode==='classic'?[45,160]:[];
    this.campusPlan=times.map(at=>({at,event:CAMPUS_EVENTS[Math.floor(er()*CAMPUS_EVENTS.length)],done:false}));
    this.nextSpawn=this.cadence.map(c=>c[1]);
    this.warnTimes=L?L.waves.map(w=>w.at).concat(L.boss?[L.boss]:[]):mode==='drill'?[]:[56,102,120]; this.orbTimes=[.4,mode==='drill'?1.3:71];
    this.levelWaves=L?L.waves.map(w=>({...w,done:false})):[];
    this.wave1=false;this.wave2=false;this.bossShown=false;this.bossHint=false;this.flyHint=false;
    this.combo=0;this.comboT=0;this.rally=0;this.banner='';this.bannerUntil=0;
    this.selected=null;this.sell=false;this.endAt=null;this.won=false;
    if(this.endless){
      this.energy=[300,150];this.level=2;
      this.endlessStage=0;
      this.endlessTwistRandom=rng(seedFrom(key+'-route'));
      this.enterEndlessSite();
    }
  }
  get endlessSeconds() { return Math.max(0, Math.ceil(this.siteStart + ENDLESS_SECONDS - Math.max(this.siteStart,this.t))); }

  enterEndlessSite() {
    const first = this.endlessStage === 0;
    this.endlessSite = endlessRoute[this.endlessStage % endlessRoute.length];
    this.nextEndlessSite = endlessRoute[(this.endlessStage + 1) % endlessRoute.length];
    this.endlessStage++;
    this.siteStart = first ? 0 : this.t;
    const previous = first ? -1 : this.twists[0];
    let twist = Math.floor(this.endlessTwistRandom() * (TWISTS.length - Number(!first)));
    if (previous >= 0 && twist >= previous) twist++;
    const wasFragile = !first && this.tw(6);
    this.twists = [twist];this.twistId = twist;this.twist = TWISTS[twist];this.twist2 = undefined;
    if (wasFragile !== this.tw(6)) {
      for (const hero of this.heroes) {
        const maxHp = HERO[hero.type].hp * (this.tw(6) ? .5 : 1);
        hero.hp *= maxHp / hero.maxHp;
        hero.maxHp = maxHp;
      }
    }
    if (this.tw(5)) this.energy[0] += 100;
    this.spawnCount = 0;
    this.arenaId = this.endlessSite.arena;this.arena = ARENAS[this.arenaId];
    this.orbValue = this.arenaId === 1 ? 35 : 25;
    this.orbTimes = [this.siteStart + .4, this.siteStart + 1.3];
    this.heatT = this.siteStart + 4;this.stormT = this.siteStart + 7;this.meteorT = this.siteStart + 8;
    this.meteors = [];
    this.orbs = [];
    this.stones = [];
    this.shots = [];
    this.enemyShots = [];
    this.enemies = [];
    this.pending = [];
    this.fx = [];
    this.warnTimes = [];
    const spacing = Math.max(1.3,2.65 - (this.endlessStage - 1) * .16) * (this.tw(10) ? .72 : 1);
    const count = Math.min(25,15 + this.endlessStage);
    const enemies = this.endlessSite.enemies;
    this.queue = Array.from({length:count},(_,i)=>({
      type:enemies[(i+Math.floor(this.waveRandom()*enemies.length))%enemies.length],
      at:this.siteStart + 4 + i * spacing,
    })).filter(entry=>entry.at < this.siteStart + ENDLESS_SECONDS);
    // Guarantee the location's signature enemy in the opening sequence.
    this.queue[0].type = enemies[0];
    if (this.tw(7)) {
      for(let lane=0;lane<LANES;lane++)this.queue.push({type:1,at:this.siteStart+22+lane*.45,lane});
    }
    if (!first) {
      this.energy[0] += 75;this.energy[1] += 40;
      for (const drone of this.drones) {drone.target=null;drone.x=GATE-60;}
      const spent = this.drones.find(drone=>!drone.available);
      if(spent)spent.available=true;
      this.ev('relocate',{place:this.endlessSite.name,twist:this.twist.name});
    }
  }

  notice(text) {this.banner=text;this.bannerUntil=this.t+3.4;}
  ev(kind,data={}) {if(this.events.length<300)this.events.push({kind,...data});}
  effect(x,y,targetX,targetY,color,ttl=.27,width=6) {
    this.fx.push({x,y,targetX,targetY,color,ttl,max:ttl,width});
  }
  // Energy cores rise out of the campus power grid under the floor (or drop from destroyed robots).
  orb(type,x,start=null,landing=null) {
    const lucky=this.tw(11)&&this.orbRandom()<.2, land=landing??(ROAD+30+this.orbRandom()*(ROW*5-60));
    const rise=start===null;
    const origin=rise?land+45:start??land;
    this.orbs.push({type,x,y:origin,origin,land,rise,born:this.t,life:this.arenaId===2?6:9,collect:0,lucky});
  }
  cardBlock(type) {
    const spec=HERO[type];
    if(this.roster&&!this.roster.includes(type))return 'squad';
    if(!this.single&&this.mode!=='drill'&&spec.level>this.level)return 'locked';
    if(this.energy[this.pool(type)]<this.cost(type))return 'energy';
    return null;
  }
  selectRaft() {
    if (this.status !== 'play' || this.raftKits <= 0) return false;
    this.selected = null;
    this.raftSelected = true;
    this.notice('Nila selected · tap an open water tile');
    return true;
  }
  canRaft(lane,col) {
    const key = lane * 9 + col;
    return col >= 0 && col < COLS && this.water.has(lane) && !this.blocked.has(key) && !this.rafts.has(key);
  }
  placeRaft(lane,col) {
    if (!this.raftSelected || this.status !== 'play' || this.raftKits <= 0) return false;
    if (!this.canRaft(lane,col)) {this.notice('Choose open water for Nila’s raft');return false;}
    this.rafts.add(lane * 9 + col);
    this.raftKits--;
    this.raftSelected = false;
    this.lastRaft = {lane,col,until:this.t+1};
    this.notice('Raft ready · pick a warrior and deploy on it');
    this.ev('deploy',{type:0,x:center(col),y:foot(lane)});
    return true;
  }
  select(type) {
    if(this.status!=='play')return false;
    const block=this.cardBlock(type);
    if(block) {
      this.notice(block==='squad'?(this.lvl?'Not unlocked yet':'Not in today’s squad'):block==='locked'?'Unlocks in Level 2':`Need ${this.cost(type)} ${this.pool(type)?'cyan':'purple'} energy`);
      return false;
    }
    this.raftSelected=false; this.sell=false; this.selected=type; return true;
  }
  place(lane,col) {
    const type=this.selected;
    if(type===null||this.status!=='play'||lane<0||lane>=5||col<0||col>=COLS||
      this.heroes.some(h=>h.lane===lane&&h.col===col)) return false;
    if(!this.canBuild(lane,col)){this.notice(this.water.has(lane)?'Build on a raft in the water lanes':'Can’t build on a skylight');return false;}
    const spec=HERO[type];
    if(this.cardBlock(type)) return false;
    this.energy[this.pool(type)]-=this.cost(type);
    const maxHp=this.tw(6)?spec.hp/2:spec.hp;
    this.heroes.push({type,lane,col,x:center(col),y:foot(lane),hp:maxHp,maxHp,charge:0,fireT:.5,
      poseUntil:0,attackUntil:0,flyT:0,flyCd:4,lift:0,launch:0,airShotT:0,stun:0});
    this.firstDeployment ??= type;
    this.deployments++;this.selected=null;this.ev('deploy',{type,x:center(col),y:foot(lane)});return true;
  }
  sellHero(h) {
    this.energy[this.pool(h.type)]+=Math.floor(HERO[h.type].cost/2);
    this._selling=true;this.removeHero(h);this._selling=false;this.sell=false;
  }
  removeHero(h) {
    this.heroes=this.heroes.filter(item=>item!==h);
    if(!this._selling)this.lostHeroes++;
    this.ev(this._selling?'sell':'heroLost',{type:h.type,x:h.x,y:h.y});
    this.effect(h.x-20,h.y-25,h.x+12,h.y-55,'#ff9a81',.34,8);
  }
  spawn(type,lane,x=SPAWN, queue=this.enemies, stage=0) {
    if(lane===-1) lane=type===DIVER&&this.water.size?[...this.water][Math.floor(this.waveRandom()*this.water.size)]:Math.floor(this.waveRandom()*LANES);
    const spec=ENEMY[type], maxHp=type!==BREAKER&&this.tw(2)?Math.round(spec.hp*1.3):spec.hp, v={type,lane,x,hp:maxHp,maxHp,slow:0,freeze:0,hexUntil:0,knock:0,attack:0,shot:0,
      ability:type===BREAKER?4:0,summon:0,blast:0,warn:-1,teleported:false,rage:false,flash:0};
    if(this.tw(8)&&[0,2,4,5].includes(type)&&++this.spawnCount%5===0){v.gold=true;v.hp=v.maxHp=Math.round(v.maxHp*1.5);}
    if(type!==BREAKER&&this.tw(9)){v.size=1.3;v.pace=this.mode==='drill'?1:.85;v.hp=v.maxHp=Math.round(v.maxHp*1.6);}
    if(type!==BREAKER&&this.tw(10)){v.size=.72;v.pace=1.25;v.hp=v.maxHp=Math.max(1,Math.ceil(v.maxHp*.5));}
    if(type===JET)v.fly=true;
    if(type===DIVER){v.dive=2+this.waveRandom()*3;v.under=false;}
    if(type===SHIELD)v.shield=10;
    if(type===BREAKER&&this.lvl)v.hp=v.maxHp=160;
    if(stage)v.stage=stage;
    queue.push(v);
    if(type===2&&this.waveRandom()<.6) for(const adjacent of [lane-1,lane+1]) {
      if(adjacent>=0&&adjacent<5)this.spawn(3,adjacent,x+30,queue);
    }
    return v;
  }
  hugeWave(count,maul,types=null) {
    this.ev('wave');
    for(let i=0;i<count;i++){
      const n=this.waveRandom();
      this.queue.push({at:this.t+2+i*.65,type:maul&&i%5===0?5:types?types[i%types.length]:n<.45?0:n<.78?2:4});
    }
  }
  lose(reason) {
    if(this.endAt!==null)return;
    this.reason=reason;this.endAt=this.t+1.6;this.notice(reason);this.ev('lose');
  }
  damage(v,amount,heroType=null,opts={}) {
    if(!alive(v))return;
    if(heroType!==null&&heroType!==SWAG&&v.hexUntil>this.t)amount++;
    if(heroType!==null&&this.tw(6))amount*=2;
    if(heroType!==null&&heroType===this.star)amount*=1.3;
    if(v.type===JET&&opts.ground)amount*=.5;
    if(v.type===SHIELD&&v.shield>0&&opts.front){const soak=Math.min(v.shield,amount);v.shield-=soak;amount-=soak;v.flash=.08;
      this.ev('shieldHit',{x:v.x-40,y:foot(v.lane)-ENEMY[v.type].height*.55,broke:v.shield<=0});if(amount<=0)return;}
    if(v.type===BREAKER){
      if(heroType===7)amount*=2;
      if(heroType!==6&&heroType!==7){if(v.hp>60){v.hp=Math.max(60,v.hp-amount);v.flash=.12;this.ev('hit',{x:v.x,y:foot(v.lane)-ENEMY[v.type].height*.6,amount,boss:true});}return;}
    }
    v.hp-=amount;v.flash=.12;
    this.ev('hit',{x:v.x,y:foot(v.lane)-ENEMY[v.type].height*.6,amount,boss:v.type===BREAKER});
    if(v.hp<=0){
      if(heroType!==null&&v.type!==3){this.defenderKills++;if(v.gold)this.goldKills++;
        if(!this.lvl?.special&&this.orbRandom()<(v.type>=4?.5:.22)&&v.x<W-40)this.orb(0,v.x,null,foot(v.lane)-30); // salvage: robots drop energy cores
        if(this.special==='outage'){this.energy[0]+=25;this.ev('lucky',{x:v.x,y:foot(v.lane)-60,type:0});}}
      this._byHero=heroType!==null;this.destroy(v);this._byHero=false;
    }
  }
  destroy(v, laneSweep = false) {
    v.dead=this.t;

    const spec=ENEMY[v.type];
    if(v.type===3){this.score+=spec.score;this.ev('poof',{x:v.x,y:foot(v.lane)});return;}
    this.kills++;
    this.rally=Math.min(1,this.rally+spec.score/500);
    const chance=({0:.04,2:.08,4:.16,5:.4})[v.type]??0;
    if(this.random()<chance)this.stones.push({kind:Math.floor(this.random()*6),x:v.x,y:foot(v.lane)-70,life:10});
    this.combo=this.comboT>0?this.combo+1:1;
    this.comboT=1.1;if(this._byHero){this.bestCombo=Math.max(this.bestCombo||0,this.combo);if(v.mega)this.megaKills=(this.megaKills||0)+1;}
    const gained=spec.score*Math.min(this.tw(4)?8:5,this.combo);
    this.score+=gained*(v.gold?3:1);
    this.ev('kill',{x:v.x,y:foot(v.lane),type:v.type,combo:this.combo,gained:gained*(v.gold?3:1)});
    if(v.gold){
      this.ev('gold',{x:v.x,y:foot(v.lane)-ENEMY[v.type].height*.5});
      for(let i=0;i<3;i++)this.orb(0,v.x+(i-1)*44,foot(v.lane)-90,foot(v.lane)-30-i*12);
    }
    this.effect(v.x-24,foot(v.lane)-50,v.x+26,foot(v.lane)-58,'#ffba82',.35,14);
    if(v.type===0&&!laneSweep&&!this.drillClosing){
      for(let i=0;i<2;i++)this.spawn(1,v.lane,v.x+30+i*46,this.pending,v.stage).knock=120+i*80;
    }
    if(this.special!=='laststand'&&this.special!=='outage'&&this.random()<.18&&v.type!==1)this.orb((this.level===2||this.mode==='drill')&&this.random()<.5?1:0,v.x,foot(v.lane)-65,foot(v.lane)-40);
    if(v.type===BREAKER&&this.endAt===null){
      this.won=true;this.finishTime=this.t;this.endAt=this.t+2.6;
      if(!laneSweep)for(const enemy of this.enemies.filter(alive)){enemy.dead=this.t;this.kills++;this.score+=ENEMY[enemy.type].score;}
      this.score+=Math.floor(Math.max(0,240-this.t))*10+this.drones.filter(d=>d.available).length*150;
      this.notice(this.lvl?'Breaker is defeated · The campus is safe!':'Breaker is defeated · MIST still stands');
      this.ev('bossDown',{x:v.x,y:foot(v.lane)});
    }
  }
  focusTarget(h,special=false) {
    const visible=this.enemies.filter(v=>alive(v)&&v.x<W-20&&this.visible(v));
    const boss=visible.find(v=>v.type===BREAKER);
    if(boss)return boss;
    if(special)return visible.sort((a,b)=>ENEMY[b.type].hp-ENEMY[a.type].hp)[0];
    const distance=v=>Math.abs(v.lane-h.lane)*300+v.x-h.x;
    return visible.filter(v=>v.x>=h.x-40).sort((a,b)=>distance(a)-distance(b))[0];
  }
  attackInAir(h,special=false) {
    const target=this.focusTarget(h,special), spec=HERO[h.type];
    h.airShotT=target?.type===BREAKER?spec.fire*.6:spec.fire;
    if(!target)return;
    const y=h.y-h.lift*185-spec.height*.66;
    const targets=[target];
    if(special){
      const lanes=new Set([target.lane]);
      for(const enemy of this.enemies){
        if(targets.length===3)break;
        if(alive(enemy)&&enemy.x<W&&enemy.x>=h.x-40&&!lanes.has(enemy.lane)){
          targets.push(enemy);
          lanes.add(enemy.lane);
        }
      }
    }
    for(const enemy of targets){
      this.effect(h.x+26,y,enemy.x-10,foot(enemy.lane)-ENEMY[enemy.type].height*.55,spec.color,special?1:.28,special?30:9);
      this.damage(enemy,special?(h.type===7?8:6):spec.dmg,h.type);
    }
  }
  selectedFriend() {
    if(this.selected===null)return null;
    const combo=DUOS.find(({a,b})=>this.selected===a||this.selected===b);
    if(!combo)return null;
    const type=this.selected===combo.a?combo.b:combo.a;
    const block=this.cardBlock(type);
    return block==='squad'||block==='locked'?null:{type,combo};
  }
  friendTiles(type) {
    const tiles=new Set();
    for(const hero of this.heroes){
      if(hero.type!==type)continue;
      for(const col of [hero.col-1,hero.col+1]){
        if(col<0||col>=COLS||!this.canBuild(hero.lane,col))continue;
        if(this.heroes.some(h=>h.lane===hero.lane&&h.col===col))continue;
        tiles.add(hero.lane*COLS+col);
      }
    }
    return tiles;
  }
  /** Friend pairs standing side by side in a lane. ready: both are charged and on the ground. */
  duoPairs() {
    const pairs=[];
    for(const h of this.heroes)for(const k of this.heroes){
      if(h.lane!==k.lane||k.col!==h.col+1)continue;
      const duo=duoOf(h.type,k.type);
      if(duo)pairs.push({duo,a:h,b:k,ready:h.charge>=1&&k.charge>=1&&!airborne(h)&&!airborne(k)&&h.stun<=0&&k.stun<=0});
    }
    return pairs;
  }
  duoSpot(p) {return {x:(p.a.x+p.b.x)/2,y:p.a.y-Math.max(HERO[p.a.type].height,HERO[p.b.type].height)-82};}
  duoPower(p) {
    if(!p.ready||this.status!=='play')return false;
    const {duo,a,b}=p;a.charge=b.charge=0;a.poseUntil=b.poseUntil=this.t+.9;
    this.duoUses=(this.duoUses||0)+1;
    this.lastDuo = duo.name;
    const spot=this.duoSpot(p), y=a.y-70, foes=this.enemies.filter(alive);
    this.ev('duo',{name:duo.name,color:duo.color,a:a.type,b:b.type,x:spot.x,y:spot.y+40,lane:a.lane});
    this.notice('Friend Combo · '+duo.name);
    const zap=(v,dmg,color=duo.color)=>{this.effect(spot.x,y,v.x,foot(v.lane)-ENEMY[v.type].height*.5,color,.7,18);this.damage(v,dmg,a.type);};
    if(duo.name==='Thunder Beam'){
      this.effect(b.x+24,y,W+60,y,duo.color,1.1,40);
      foes.filter(v=>v.lane===a.lane&&v.x>a.x-20).forEach(v=>this.damage(v,10,a.type));
      foes.filter(v=>Math.abs(v.lane-a.lane)===1&&v.x<W-10).forEach(v=>zap(v,5,'#b0ff54'));
    }else if(duo.name==='Net Wall'){
      foes.filter(v=>near(v.lane,a.lane)&&v.x<W).forEach(v=>{zap(v,2);if(alive(v)){v.freeze=v.type===BREAKER?2:5;if(v.type!==BREAKER)v.knock=260;}});
    }else if(duo.name==='Hex Gate'){
      foes.filter(v=>v.lane===a.lane&&v.x<W).forEach(v=>{zap(v,4);if(alive(v)){v.hexUntil=this.t+HEX_SECONDS;if(v.type!==BREAKER)v.x=Math.min(SPAWN-10,v.x+600);}});
    }else{
      foes.filter(v=>v.x<W-10).forEach(v=>zap(v,v.type===BREAKER?4:7));
    }
    return true;
  }
  canFly(h) {return ready(h);}
  fly(h) {
    if(!ready(h))return false;
    h.flyT=h.type===7?7:4.5;h.launch=.17;h.airShotT=.35;this.ev('fly',{x:h.x,y:h.y});return true;
  }
  power(h) {
    if(h.charge<1||this.status!=='play')return false;
    h.charge=0;h.poseUntil=this.t+.7;
    this.ev('power',{type:h.type,x:h.x,y:h.y-h.lift*185-HERO[h.type].height*.5});
    const spec=HERO[h.type], y=h.y-spec.height*.55;
    this.notice(spec.power);
    if(airborne(h)){this.attackInAir(h,true);return true;}
    const foes=this.enemies.filter(alive), lane=foes.filter(v=>v.lane===h.lane&&v.x>h.x-20);
    const blast=(v,dmg)=>{this.effect(h.x+24,y,v.x,foot(v.lane)-ENEMY[v.type].height*.5,spec.color,.65,16);this.damage(v,dmg,h.type);};
    switch(h.type){
      case 0: case 6: case 7:
        this.effect(h.x+24,y,W+60,y,spec.color,1,h.type===7?34:26);
        lane.forEach(v=>this.damage(v,h.type===0?7:h.type===6?5:8,h.type));break;
      case 1:
        lane.filter(v=>v.x<W).forEach(v=>{v.freeze=v.type===BREAKER?1.5:4;this.effect(h.x+20,y,v.x,foot(v.lane)-60,'#f4faff',.6);});break;
      case 2:
        foes.filter(v=>near(v.lane,h.lane)&&v.x<=W-20).forEach(v=>blast(v,3));break;
      case 3:
        foes.filter(v=>near(v.lane,h.lane)&&v.x>h.x-20).forEach(v=>{blast(v,3);if(alive(v)&&v.type!==BREAKER)v.knock=320;});break;
      case 4:
        lane.filter(v=>v.x<W&&v.type!==BREAKER).forEach(v=>{this.effect(v.x,foot(v.lane)-70,v.x+100,foot(v.lane)-70,spec.color,.65,13);v.x=Math.min(SPAWN-10,v.x+400);});break;
      case SWAG:
        foes.filter(v=>v.x<W-10&&v.x>GATE).sort((a,b)=>a.x-b.x).slice(0,7).forEach(v=>{
          blast(v,6);
          if(alive(v))v.hexUntil=this.t+HEX_SECONDS;
        });
        break;
    }
    return true;
  }
  useRally() {
    if(this.rally<1||this.status!=='play')return false;
    this.rally=0;
    for(const h of this.heroes){h.charge=1;h.hp=h.maxHp;}
    this.notice('Student Rally · Healed and charged');return true;
  }
  useStone(s) {
    s.life=0;this.notice(STONES[s.kind]+' Core');this.ev('stone',{x:s.x,y:s.y});
    const foes=this.enemies.filter(v=>alive(v)&&v.x<W-10);
    if(s.kind===0)this.enemies.filter(alive).forEach(v=>v.freeze=v.type===BREAKER?2:6);
    if(s.kind===1)this.enemies.filter(v=>alive(v)&&v.x<W).forEach(v=>this.damage(v,6));
    if(s.kind===2)this.enemies.filter(v=>alive(v)&&v.type!==BREAKER).forEach(v=>v.knock=520);
    if(s.kind===3)foes.filter(v=>v.type!==BREAKER).slice(0,4).forEach(v=>{v.dead=this.t;this.orb((this.level===2||this.mode==='drill')&&this.random()<.5?1:0,v.x,foot(v.lane)-60,foot(v.lane)-40);});
    if(s.kind===4)this.heroes.forEach(h=>h.hp=h.maxHp);
    if(s.kind===5)this.heroes.forEach(h=>h.charge=1);
  }
  collect(o) {
    if(o.collect)return;
    o.collect=.0001;o.fromX=o.x;o.fromY=o.y;
    this.energy[o.type]+=this.orbValue*(o.lucky?3:1);
    this.ev(o.lucky?'lucky':'orb',{type:o.type,x:o.x,y:o.y});
  }
  click(x,y,orbRadius=36) {
    if(this.status!=='play')return;
    const lane=Math.floor((y-ROAD)/ROW), col=Math.floor((x-GRID)/COL);
    const placed=this.raftSelected?this.placeRaft(lane,col):this.selected!==null&&this.place(lane,col);
    if(this.t<0)return;
    const o=this.orbs.find(o=>!o.collect&&(!o.rise||this.t-o.born>=.18)&&Math.hypot(o.x-x,o.y-y)<orbRadius);
    if(o)this.collect(o);
    if(placed||o)return;
    const s=this.stones.find(s=>s.life>0&&Math.hypot(s.x-x,s.y-y)<35);
    if(s){this.useStone(s);return;}
    const duo=this.duoPairs().find(p=>p.ready&&Math.hypot(x-this.duoSpot(p).x,y-this.duoSpot(p).y)<40);
    if(duo&&!this.sell){this.duoPower(duo);return;}
    const wing=this.heroes.find(h=>ready(h)&&Math.hypot(x-h.x-40,y-h.y+HERO[h.type].height+44)<34);
    if(wing){this.fly(wing);return;}
    const unit=this.heroes.findLast(h=>Math.abs(x-h.x)<51&&y<h.y-h.lift*185+15&&y>h.y-h.lift*185-HERO[h.type].height-13);
    if(unit&&this.sell){this.sellHero(unit);return;}
    if(unit&&unit.charge>=1)this.power(unit);
  }
  levelEvents() {
    const L=this.lvl, spawning=this.t<this.duration;
    for(const w of this.levelWaves)if(!w.done&&this.t>=w.at){w.done=true;this.hugeWave(w.size,w.maul,w.types||null);}
    if(L.boss&&!this.bossShown&&this.t>=L.boss){this.bossShown=true;this.spawn(BREAKER,2);this.ev('boss');this.notice('Breaker has arrived');}
    if(this.endAt!==null)return;
    if(this.arenaId===2&&this.t>=this.stormT){
      this.stormT=this.t+8;
      const v=this.enemies.filter(v=>alive(v)&&v.x<W-30&&v.type!==BREAKER).sort((a,b)=>a.x-b.x)[0];
      if(v){this.ev('lightning',{x:v.x,y:foot(v.lane)-ENEMY[v.type].height*.5});this.damage(v,8);}
    }
    if(this.conveyor.size&&this.t>=this.beltT){ // conveyor belts slide students one tile toward the robots
      this.beltT=this.t+9;this.ev('belt');
      for(const h of [...this.heroes].filter(h=>this.conveyor.has(h.lane)).sort((a,b)=>b.col-a.col)){
        if(h.col>=COLS){this.energy[0]+=Math.floor(HERO[h.type].cost/2);this._selling=true;this.removeHero(h);this._selling=false;this.notice('A hero fell off the moving floor · half refund');continue;}
        if(this.heroes.some(o=>o.lane===h.lane&&o.col===h.col+1))continue;
        h.col++;h.x=center(h.col);
      }
    }
    if(spawning){
      for(let i=0;i<this.cadence.length;i++){
        const [type,start,early,late]=this.cadence[i];
        if(this.t>=this.nextSpawn[i]){
          this.spawn(type,-1);
          const k=Math.min(1,Math.max(0,(this.t-start)/Math.max(30,this.duration===Infinity?90:this.duration-10)));
          this.nextSpawn[i]=this.t+(early+(late-early)*k)*(.85+this.waveRandom()*.3)*(this.bossShown?1.4:1);
        }
      }
    }
    for(const wave of this.queue.filter(w=>w.at<=this.t))this.spawn(wave.type,-1);
    this.queue=this.queue.filter(w=>w.at>this.t);
    if(this.special!=='laststand'&&this.special!=='outage'&&this.t>=this.orbTimes[0]){
      this.orb(0,GRID+40+this.orbRandom()*(COL*COLS-80));
      this.orbTimes[0]=this.t+(2+this.orbRandom()*.9)*(this.t<this.surgeUntil?.35:1);
    }
    // past the time limit no new robots come; clear the road to win
    if(!spawning&&!L.boss&&!this.queue.length&&!this.pending.length&&!this.enemies.some(alive)){
      if(L.requiresStudentKO&&this.defenderKills===0){
        this.missedObjective=true;
        this.reason='Deploy a student on a raft and defeat at least one robot.';
        this.status='result';
        return;
      }
      this.won=true;this.finishTime=this.t;this.endAt=this.t+1.2;this.notice('Level cleared!');this.ev('cleared');
    }
  }
  startStage(n) {
    this.stage=n;this.nextStageAt=0;
    const lanes=drillLanes(this.date,n);
    let list=DRILL_STAGES[n-1].map(([type,gap])=>({type,gap}));
    if(n===2){
      const id=this.drillTwist.id, extra={shade:[SHADE,SHADE,SHADE],jet:[JET,JET,JET],shield:[SHIELD,SHIELD],swarm:[1,1,1,1,1,1]}[id]||[];
      extra.forEach((type,i)=>list.splice(2+i*2,0,{type,gap:id==='swarm'?.35:1}));
      this.ev('twist',{name:this.drillTwist.name,text:this.drillTwist.text});
    }
    const formation=n===3?this.finalFormation:[];
    if(n===3){
      if(formation.length===1){
        const maul=list.find(item=>item.type===5);
        maul.type=list[0].type;
        list[0].type=5;
      }
      list.push({type:5,gap:1.2,mega:true});this.ev('finalWave');
    }
    if(n===1)this.ev('stage',{n:1});
    let at=this.t+(n===1?1.15:FINAL_ATTACK_START);
    const laneCount=n===1?2:LANES;
    const firstArrival=at+list[0].gap;
    this.stageQueue=list.map((item,i)=>{
      at+=item.gap;
      const threat=formation[i];
      const lane=threat?.lane??(formation.length===1&&i===1?formation[0].lane:lanes[i%laneCount]);
      const arrival=formation.length===2&&i===1?firstArrival:at;
      return {...item,at:arrival,lane,label:threat?.label};
    });
    this.stageTotal=list.length;
    this.stageKilled=0;
  }
  drillThreats() {
    if(this.status!=='play'||this.endAt!==null||this.drillClosing||!this.finalFormation.length)return [];
    const threats=this.stage===3?this.stageQueue.filter(item=>item.label):
      this.stage===2?this.finalFormation.map(threat=>({...threat,at:(this.nextStageAt||DRILL.stage3At)+FINAL_ATTACK_START+DRILL_STAGES[2][0][1]})):[];
    return threats.filter(({at})=>at>this.t&&at<this.duration&&at-this.t<=THREAT_NOTICE);
  }
  stageDeadline(){return this.nextStageAt?Infinity:this.stage===1?DRILL.stage2At:this.stage===2?DRILL.stage3At:Infinity;}
  drillStages() {
    if(this.endAt!==null)return;
    if(this.stage===0){if(!this.drillClosing)this.startStage(1);return;}
    const stage=this.stage;
    while(this.stageQueue.length&&this.stageQueue[0].at<=this.t&&this.stageQueue[0].at<this.duration){
      const item=this.stageQueue.shift();
      const v=this.spawn(item.type,item.lane,W+30,this.enemies,stage);
      v.waveRobot=true; // Split bots must be stopped, but do not inflate the HUD's original-wave count.
      if(stage===2&&this.drillTwist.id==='gold'&&!v.gold){
        v.gold=true;v.hp=v.maxHp=Math.round(v.maxHp*1.5);
      }
      if(stage===1){v.hp=v.maxHp=Math.max(1,Math.round(v.maxHp*.7));}
      if(item.mega){v.mega=true;v.size=1.45;v.hp=v.maxHp=Math.round(v.maxHp*2);this.ev('mega',{x:v.x,lane:v.lane});}
    }
    if(this.drillClosing){this.stageQueue.length=0;return;}
    if(stage===3&&this.clearedStages.has(3))return;
    const road=[...this.enemies,...this.pending].filter(v=>alive(v)&&v.type!==3);
    this.stageKilled=this.stageTotal-this.stageQueue.length-road.filter(v=>v.stage===stage&&v.waveRobot).length;
    const clear=!this.stageQueue.length&&!road.some(v=>stage===3||v.stage===stage);
    if(this.nextStageAt){if(this.t>=this.nextStageAt){this.nextStageAt=0;this.startStage(stage+1);}return;}
    if(clear){
      this.clearedStages.add(stage);
      this.stageClears=this.clearedStages.size;
      if(stage===3){this.drillClearTime=this.t;this.ev('cleared');return;}
      this.ev('stageClear',{n:stage});
      for(let i=0;i<4;i++)this.orb(i%2,GRID+60+this.orbRandom()*(COL*COLS-120));
      this.nextStageAt=this.t+DRILL.breather;return;
    }
    if(this.t>=this.stageDeadline())this.startStage(stage+1);
  }
  campusEvents() {
    for(const p of this.campusPlan){
      if(p.done||this.t<p.at||this.endAt!==null)continue;p.done=true;const e=p.event;
      if(e.id==='surge'){this.surgeUntil=this.t+12;this.orbTimes=this.orbTimes.map(()=>this.t);}
      if(e.id==='overdrive')this.overdriveUntil=this.t+10;
      if(e.id==='emp')this.empUntil=this.t+6;
      if(e.id==='cheer')for(const h of this.heroes){h.charge=1;h.hp=h.maxHp;}
      if(e.id==='backup')for(const [i,type] of [0,0,2,4].entries())this.queue.push({type,at:this.t+.5+i*.7});
      this.ev('campusEvent',{name:e.name,text:e.text,good:e.good});
    }
  }
  earlyEvents() {
    const drill=this.mode==='drill';
    this.campusEvents();
    if(this.lvl){this.levelEvents();return;}
    if(!this.endless&&!drill&&this.level===1&&this.t>=70) {
      this.level=2;this.orbTimes[1]=this.t+.5;this.ev('level');this.notice('Level 2 · new heroes use cyan orbs');
    }
    if(drill)this.drillStages();
    if(!this.endless&&!drill&&!this.wave1&&this.t>=56){this.wave1=true;this.hugeWave(8,false);}
    if(!this.endless&&!drill&&!this.wave2&&this.t>=102){this.wave2=true;this.hugeWave(13,true);}
    if(!this.endless&&!drill&&!this.bossHint&&this.t>=114){this.bossHint=true;this.notice('Breaker is coming · ready Aj or Raks for the finish');}
    if(this.endAt!==null)return;
    if(this.arenaId===2&&this.t>=this.stormT){
      this.stormT=this.t+8;
      const v=this.enemies.filter(v=>alive(v)&&v.x<W-30&&v.type!==BREAKER).sort((a,b)=>a.x-b.x)[0];
      if(v){this.ev('lightning',{x:v.x,y:foot(v.lane)-ENEMY[v.type].height*.5});this.damage(v,8);}
    }
    if(this.arenaId===3&&this.t>=this.heatT){
      this.heatT=this.t+4;
      for(const v of this.enemies.filter(v=>alive(v)&&v.x<W-30&&v.type!==BREAKER&&v.type!==3))this.damage(v,1);
    }
    if(this.tw(13)&&this.t>=this.meteorT&&this.heroes.length){ // meteors only come once you are defending // pick a target now, crash 1.4 s later
      this.meteorT=this.t+(drill?7:9);
      const v=this.enemies.filter(v=>alive(v)&&v.x<W-60&&v.x>GRID+COL).sort(()=>this.waveRandom()-.5)[0];
      if(v){const m={x:v.x-ENEMY[v.type].speed*1.2,lane:v.lane,at:this.t+1.4};this.meteors.push(m);this.ev('meteorWarn',{x:m.x,y:foot(m.lane)});}
    }
    for(const m of this.meteors.filter(m=>m.at<=this.t)){
      this.ev('meteor',{x:m.x,y:foot(m.lane)});
      for(const v of this.enemies.filter(v=>alive(v)&&v.type!==BREAKER&&Math.abs(v.lane-m.lane)<=1&&Math.abs(v.x-m.x)<(v.lane===m.lane?130:70)))this.damage(v,v.lane===m.lane?4:2);
    }
    this.meteors=this.meteors.filter(m=>m.at>this.t);
    const cadence=this.endless?[]:this.cadence;
    const ramp=100;
    for(let i=0;i<cadence.length;i++){
      const [type,start,early,late]=cadence[i];
      if(this.t>=this.nextSpawn[i]){
        this.spawn(type,-1);
        const k=Math.min(1,Math.max(0,(this.t-start)/ramp));
        this.nextSpawn[i]=this.t+(early+(late-early)*k)*(.85+this.waveRandom()*.3)*(this.bossShown?1.3:1)*(this.tw(10)?.6:1);
      }
    }
    if(!this.endless&&!drill&&!this.bossShown&&this.t>=120){
      this.bossShown=true;this.spawn(BREAKER,2);this.status='boss';this.ev('boss');this.notice('Breaker has arrived');
    }
    for(const wave of this.queue.filter(w=>w.at<=this.t))this.spawn(wave.type,wave.lane??-1);
    this.queue=this.queue.filter(w=>w.at>this.t);
    for(let i=0;i<(drill?2:this.level);i++)if(this.t>=this.orbTimes[i]){
      this.orb(i,GRID+40+this.orbRandom()*(COL*COLS-80));
      this.orbTimes[i]=this.t+((i?2.2:2)+this.orbRandom()*.9)*(this.tw(1)?.55:1)*(this.mode==='drill'?.85:1.1)*(this.t<this.surgeUntil?.35:1);
    }
    if(!this.endless&&!drill&&this.t>=240)this.lose('Time’s up · Breaker took MIST');
  }
  advanceHeroes(dt) {
    const chargeRate=(this.arenaId===3?.75:1)*(this.tw(3)?1.5:1);
    for(const h of this.heroes){
      const spec=HERO[h.type];
      h.stun=Math.max(0,h.stun-dt);
      h.charge=Math.min(1,h.charge+dt/(h.type===5?26:16)*chargeRate);
      if(h.type>=6){
        if(h.flyT>0&&h.launch>0)h.launch-=dt;
        else if(h.flyT>0){h.flyT-=dt;h.lift=Math.min(1,h.lift+dt*1.9);h.airShotT-=dt;if(h.lift>.6&&h.airShotT<=0)this.attackInAir(h);}
        else if(h.lift>0){h.lift=Math.max(0,h.lift-dt*1.45);if(!h.lift)h.flyCd=9;}
        else if(h.flyCd>0){
          h.flyCd-=dt;
          if(h.flyCd<=0&&!this.flyHint){
            this.flyHint=true;
            if(this.mode==='drill'||this.endless)this.notice('Wing icon ready · tap it to fly');
            else if(!this.lvl?.timedMission)this.status='flight';
          }
        }
      }
      if(airborne(h)||h.stun>0)continue;
      h.fireT-=dt;
      if(h.fireT>0)continue;
      const lanes=h.type===3?[h.lane-1,h.lane,h.lane+1]:[h.lane];
      for(const lane of lanes){
        if(!this.enemies.some(v=>alive(v)&&v.lane===lane&&v.x>h.x-30&&v.x<W-30&&this.visible(v)))continue;
        this.shots.push({type:h.type,lane,x:h.x+34,y:foot(lane)-spec.height*.55,remaining:h.type===3?2:1,hit:new Set()});
        h.fireT=spec.fire*(this.tw(12)?.6:1);h.attackUntil=this.t+.17;this.ev('shot',{type:h.type});
      }
      h.fireT=Math.max(0,h.fireT);
    }
  }
  advanceShots(dt) {
    for(const shot of this.shots){
      shot.x+=HERO[shot.type].speed*dt;
      for(const v of this.enemies){
        if(!alive(v)||v.lane!==shot.lane||v.x>W-10||shot.hit.has(v)||Math.abs(v.x-shot.x)>(v.type===BREAKER?55:33)||!this.visible(v))continue;
        shot.hit.add(v);this.damage(v,HERO[shot.type].dmg,shot.type,{ground:shot.type!==2,front:true});
        if(shot.type===1)v.slow=2.5;
        if(--shot.remaining<=0)break;
      }
    }
    this.shots=this.shots.filter(s=>s.remaining>0&&s.x<W+120);
    for(const shot of this.enemyShots){
      shot.x+=shot.speed*dt;
      const h=this.heroes.find(h=>h.lane===shot.lane&&!airborne(h)&&Math.abs(shot.x-h.x)<=24);
      if(h){shot.dead=true;if(h.type!==3){h.hp-=shot.damage;if(h.hp<=0)this.removeHero(h);}}
    }
    this.enemyShots=this.enemyShots.filter(x=>!x.dead&&x.x>GATE);
  }
  bossPowers(v,dt){
    if(v.x>W-60||this.endAt!==null)return;
    v.ability+=dt;v.summon+=dt;v.blast+=dt;
    if(v.warn>=0){
      v.warn-=dt;
      if(v.warn<0){
        const shield=this.heroes.filter(h=>h.type===3&&h.lane===v.lane&&h.x<v.x&&!airborne(h)).sort((a,b)=>b.x-a.x)[0];
        const stop=shield?shield.x+30:GATE;
        this.effect(stop,foot(v.lane)-108,v.x-40,foot(v.lane)-108,'#db80ff',1,46);
        this.heroes.filter(h=>h.lane===v.lane&&h.x<v.x&&h.x>stop&&!airborne(h)).forEach(h=>this.removeHero(h));
        if(shield)shield.hp=Math.max(1,shield.hp-12);
        this.notice('Reactor blast');this.ev('blast',{lane:v.lane});
      }
    }else if(v.blast>=17){v.blast=0;v.warn=1.8;this.ev('warn');this.notice('Big blast coming · fly or hide behind Mushi');}
    if(v.ability>=(this.lvl?20:12)&&this.heroes.length){
      v.ability=0;
      let pool=this.heroes.filter(h=>h.x<v.x&&!airborne(h));
      if(!pool.length)pool=this.heroes.filter(h=>!airborne(h));
      if(pool.length){this.removeHero(pool[Math.floor(this.random()*pool.length)]);this.notice('Breaker snapped a student');}
    }
    if(v.summon>=(this.lvl?18:14)){
      v.summon=0;
      for(const delta of [-1,1])this.spawn([0,2,4,5][Math.floor(this.random()*4)],Math.max(0,Math.min(4,v.lane+delta)),v.x+40,this.pending);
      this.notice('Breaker summoned reinforcements');
    }
  }
  advanceEnemies(dt){
    for(const v of this.enemies){
      if(!alive(v))continue;
      const spec=ENEMY[v.type];
      v.flash=Math.max(0,v.flash-dt);v.slow=Math.max(0,v.slow-dt);
      if(v.knock>0){v.x=Math.min(SPAWN,v.x+v.knock*dt);v.knock=Math.max(0,v.knock-900*dt);}
      if(v.freeze>0){v.freeze-=dt;continue;}
      if(v.type===4&&v.hp<spec.hp/2)v.rage=true;
      if(v.type===BREAKER)this.bossPowers(v,dt);
      if(v.type===DIVER){v.dive-=dt;if(v.dive<=0){v.under=!v.under;v.dive=v.under?2:3.2+this.waveRandom()*2;if(v.under&&v.hexUntil<=this.t)this.ev('dive',{x:v.x,y:foot(v.lane)});}if(v.hexUntil>this.t)v.under=false;}
      if(v.type===JET){ // flies over students, dropping a small bomb on the ones below
        v.ability+=dt;const below=this.heroes.find(h=>h.lane===v.lane&&!airborne(h)&&Math.abs(h.x-v.x)<40);
        if(below&&v.ability>=1.6){v.ability=0;below.hp-=2;this.ev('bomb',{x:below.x,y:below.y-40});if(below.hp<=0)this.removeHero(below);}
      }
      const blocker=()=>v.fly||v.under?null:this.heroes.filter(h=>h.lane===v.lane&&!airborne(h)&&v.x-h.x>-20&&v.x-h.x<(v.type===BREAKER?84:58)).sort((a,b)=>b.x-a.x)[0];
      let h=blocker();
      if(h&&v.type===2&&!v.teleported){v.teleported=true;v.x=Math.max(GATE+70,h.x-150);h=blocker();}
      const rage=v.rage?1.6:1;
      if(h){
        h.hp-=spec.dps*rage*dt;
        if(v.type===5){v.ability+=dt;if(v.ability>=5){
          v.ability=0;h.hp-=6;this.heroes.filter(h=>h.lane===v.lane&&!airborne(h)&&v.x-h.x>-20&&v.x-h.x<320).forEach(h=>h.stun=2.5);
          this.notice('Maul’s hammer smash');
        }}
        if(h.hp<=0)this.removeHero(h);
      }else{
        const ranged=({0:[6,1,-700,'#ff6559'],2:[5,1,-620,'#71ff96'],4:[4,1.5,-560,'#ff9b52']})[v.type];
        if(ranged&&v.x<W-40){
          v.shot+=dt;
          if(v.shot>=ranged[0]&&this.heroes.some(h=>h.lane===v.lane&&!airborne(h)&&h.x<v.x&&v.x-h.x<700)){
            v.shot=0;this.enemyShots.push({lane:v.lane,x:v.x-30,y:foot(v.lane)-spec.height*.6,damage:ranged[1],speed:ranged[2],color:ranged[3]});
          }
        }
        if(this.endAt===null||this.won)v.x-=spec.speed*rage*(v.slow>0?.5:1)*(this.tw(0)?(this.mode==='drill'?1.1:1.2):1)*(this.mode==='drill'?DRILL.speed:1)*(v.pace??1)*(this.lvl?this.lvl.speed:1)*(this.water.has(v.lane)&&v.type!==DIVER?.8:1)*(this.t<this.overdriveUntil?1.4:1)*(this.t<this.empUntil?.35:1)*dt;
      }
      if(v.x<GATE+24&&this.endAt===null){
        const d=this.drones[v.lane];
        if(d.target)continue;
        if(d.available){
          d.available=false;d.target=v;
          this.notice(`Lane ${v.lane+1} drone launched`);
          this.ev('drone',{lane:v.lane});
        }else this.lose(`Lane ${v.lane+1} was overrun. Its drone had already launched.`);
      }
    }
    this.enemies.push(...this.pending);this.pending=[];
    this.enemies=this.enemies.filter(v=>alive(v)||this.t-v.dead<=.7);
  }
  advanceDrones(dt){
    for(const d of this.drones){ // Each bay launches one drone, which sweeps its lane.
      if(d.x<0||!d.target)continue;
      d.x+=700*dt;
      if(d.x>=d.target.x-10){
        const y=foot(d.lane)-45;
        this.effect(d.x,y,SPAWN,y,'#81eaff',.28,10);
        for(const v of this.enemies){
          if(!alive(v)||v.lane!==d.lane)continue;
          if(v.type===BREAKER&&this.lvl?.id==='5-3'){
            v.x=Math.min(SPAWN,Math.max(v.x,GATE+24)+360);
            v.flash=.12;
            this.notice('Drone pushed Breaker back · Finish it with Aj or Raks!');
          }else this.destroy(v,true);
        }
        this.ev('droneHit',{lane:d.lane});d.x=-1;d.target=null;
      }
    }
  }
  tick(dt){
    if(this.status!=='play')return;
    this.t+=dt;
    if(this.t<0)return;
    
    if(this.endAt!==null&&this.t>=this.endAt){
      this.status='result';
      return;
    }
    this.comboT=Math.max(0,this.comboT-dt);
    this.earlyEvents();this.advanceHeroes(dt);this.advanceShots(dt);this.advanceEnemies(dt);
    for(const o of this.orbs){
      if(o.collect){
        o.collect+=dt/.5;
        const p=Math.min(1,o.collect**2);
        o.x=o.fromX+((o.type?132:58)-o.fromX)*p;o.y=o.fromY*(1-p);
        if(o.collect>=1)o.life=0;
      }else if(o.rise&&this.t-o.born<.76){
        const rise=Math.max(0,(this.t-o.born-.18)/.58);
        o.y=o.land+(o.origin-o.land)*(1-rise)**3;
      }else{
        o.y=o.y<o.land?Math.min(o.land,o.y+120*dt):o.land;
        if(o.y===o.land)o.life-=dt;
      }
    }
    this.orbs=this.orbs.filter(o=>o.life>0);
    this.stones.forEach(s=>s.life-=dt);this.stones=this.stones.filter(s=>s.life>0);
    this.advanceDrones(dt);
    if(this.endless&&this.endAt===null&&this.endlessSeconds===0&&!this.queue.length&&!this.enemies.some(alive)&&!this.pending.some(alive))this.enterEndlessSite();
    if(this.drillClosing&&this.endAt===null){
      if(this.drillRemaining()===0){
        this.clearedStages.add(3);this.stageClears=this.clearedStages.size;
        this.won=true;this.finishTime=this.t;this.status='result';
      }else if(!this.cleanupAnnounced){
        this.cleanupAnnounced=true;
        this.ev('drillCleanup');
      }
    }
    this.fx.forEach(e=>e.ttl-=dt);this.fx=this.fx.filter(e=>e.ttl>0);
  }
  result(){
    const drones=this.drones.filter(d=>d.available).length;
    if(this.lvl){
      const stars=this.won?1+(drones>=4?1:0)+(drones===5&&this.lostHeroes===0?1:0):0;
      return {date:this.date,level:this.lvl.id,won:this.won,score:this.score,kills:this.kills,duoUses:this.duoUses||0,drones,defenderKills:this.defenderKills,stars,lost:this.lostHeroes,time:Math.round(this.finishTime??this.t),reason:this.reason};
    }
    // Drill: 100 per student KO, 100 per drone saved, +500 for holding the full 60 seconds
    const left=this.clearedStages.has(3)?Math.max(0,Math.floor(this.duration-(this.drillClearTime??this.duration))):0;
    const score=this.mode==='drill'?100*this.defenderKills+200*this.goldKills+100*drones+(this.won?500:0)+150*(this.stageClears-Number(this.clearedStages.has(3)))+(this.clearedStages.has(3)?300+20*left:0):this.score;
    return {date:this.date,won:this.won,score,kills:this.kills,drones,defenderKills:this.defenderKills,
      deployments:this.deployments,sites:this.endless?this.endlessStage-1:undefined,stages:this.stageClears,clearedStages:[...this.clearedStages],cleared:this.clearedStages.has(3),bestCombo:this.bestCombo||0,megaKills:this.megaKills||0,goldKills:this.goldKills||0,duoUses:this.duoUses||0,reason:this.reason,time:Math.min(this.duration,Math.max(0,Math.floor(this.finishTime??this.t)))};
  }
}
export {stoneColor, STONES};
