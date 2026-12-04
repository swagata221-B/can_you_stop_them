import {COL, GRID, ROAD, ROW, center, Defense} from './engine.mjs';

// Practice uses the real card prices and placement rules with fixed, teachable reserves.
export class DrillWarmup extends Defense {
  constructor(date) {
    super(date, 'drill', {twists:[]});
    this.warmup = true;
    this.t = 0;
    this.roster = [0,1,4];
    this.energy = [150,50];
    this.orbValue = 25;
    this.lane = 2;
    this.column = 1;
    this.trainingType = 1;
    this.step = 'card';
  }

  get drillClosing() { return false; }
  get picking() { return this.step==='card'||this.step==='reinforce'; }
  get placing() { return this.step==='place'||this.step==='place-reinforcement'; }
  get collecting() { return this.step==='collect'||this.step==='collect-cyan'; }
  earlyEvents() {} // All practice enemies and orbs are placed by the tutorial.

  select(type) {
    if(type!==this.trainingType||(!this.picking&&!this.placing)||!super.select(type))return false;
    if(this.picking)this.step=this.step==='card'?'place':'place-reinforcement';
    return true;
  }

  place(lane,col) {
    if(!this.placing||lane!==this.lane||col!==this.column||!super.place(lane,col))return false;
    if(this.step==='place-reinforcement'){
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
    if(orb.type===1){this.step='ready';return;}
    this.trainingType=0;
    this.lane=3;
    this.step='reinforce';
  }

  tick(dt) {
    if(this.step!=='defend'&&!this.orbs.length)return;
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
    }
  }

  confirmTarget() {
    if(this.placing)this.place(this.lane,this.column);
    else if(this.collecting)this.collect(this.trainingOrb);
  }
}
