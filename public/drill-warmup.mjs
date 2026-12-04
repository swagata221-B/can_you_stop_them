import {COL, GRID, ROAD, ROW, center, Defense, HERO} from './engine.mjs';

// Practice uses the real card prices and placement rules with fixed, teachable reserves.
export class DrillWarmup extends Defense {
  constructor(date) {
    super(date, 'drill', {twists:[]});
    this.warmup = true;
    this.t = 0;
    this.roster = [0,1,2,4];
    this.energy = [150,50];
    this.orbValue = 25;
    this.lane = 2;
    this.column = 1;
    this.trainingType = 1;
    this.step = 'card';
  }

  get drillClosing() { return false; }
  get picking() { return ['card','reinforce','pick-friend'].includes(this.step); }
  get placing() { return ['place','place-reinforcement','place-friend'].includes(this.step); }
  get collecting() { return this.step==='collect'||this.step==='collect-cyan'; }
  earlyEvents() {} // All practice enemies and orbs are placed by the tutorial.

  select(type) {
    if(type!==this.trainingType||(!this.picking&&!this.placing)||!super.select(type))return false;
    if(this.picking)this.step={card:'place',reinforce:'place-reinforcement','pick-friend':'place-friend'}[this.step];
    return true;
  }

  place(lane,col) {
    if(!this.placing||lane!==this.lane||col!==this.column||!super.place(lane,col))return false;
    if(this.step==='place-friend'){
      this.fahim.charge=this.heroes.at(-1).charge=1;
      this.step='combo';
      return true;
    }
    if(this.step==='place-reinforcement'){
      this.fahim=this.heroes.at(-1);
      this.spawnTutorialOrb(1);
      this.step='collect-cyan';
      return true;
    }
    this.scout=this.spawn(0,lane,center(col+3));
    this.scout.hp=this.scout.maxHp=1;
    this.scout.pace=.55;
    this.step='defend';
    return true;
  }

  spawnTutorialOrb(type) {
    this.orbs.length=0;
    const y=ROAD+(this.lane+.5)*ROW;
    this.orb(type,center(this.column+2),y,y);
    this.trainingOrb=this.orbs[0];
    this.trainingOrb.life=Infinity;
  }

  collect(orb) {
    if(!this.collecting||orb!==this.trainingOrb||orb.collect)return;
    super.collect(orb);
    if(orb.type===1){this.fahim.charge=1;this.step='power';return;}
    this.trainingType=0;
    this.lane=3;
    this.step='reinforce';
  }

  power(hero) {
    if(this.step!=='power'||hero!==this.fahim||!super.power(hero))return false;
    this.trainingType=2;
    this.column=this.fahim.col+1;
    this.energy[0]+=this.cost(2); // A practice refill keeps the combo exercise short.
    this.step='pick-friend';
    return true;
  }

  duoPower(pair) {
    if(this.step!=='combo'||!super.duoPower(pair))return false;
    this.step='ready';
    return true;
  }

  tick(dt) {
    if(this.step!=='defend'&&!this.orbs.length&&!this.fx.length)return;
    super.tick(dt);
    if(this.step==='defend'&&this.scout.dead!==undefined){
      this.spawnTutorialOrb(0);
      this.step='collect';
    }
  }

  click(x,y,radius=36) {
    if(this.status!=='play')return;
    if(this.placing){
      this.place(Math.floor((y-ROAD)/ROW),Math.floor((x-GRID)/COL));
    }else if(this.collecting&&Math.hypot(this.trainingOrb.x-x,this.trainingOrb.y-y)<radius){
      this.collect(this.trainingOrb);
    }else if(this.step==='power'){
      const {x:heroX,y:feet,type}=this.fahim;
      if(Math.abs(x-heroX)<60&&y>=feet-HERO[type].height-10&&y<=feet+15)this.power(this.fahim);
    }else if(this.step==='combo'){
      const pair=this.duoPairs()[0];
      if(!pair)return;
      const spot=this.duoSpot(pair);
      if(Math.hypot(spot.x-x,spot.y-y)<55)this.duoPower(pair);
    }
  }

  confirmTarget() {
    if(this.placing)this.place(this.lane,this.column);
    else if(this.collecting)this.collect(this.trainingOrb);
    else if(this.step==='power')this.power(this.fahim);
    else if(this.step==='combo'){
      const pair=this.duoPairs()[0];
      if(pair)this.duoPower(pair);
    }
  }
}
