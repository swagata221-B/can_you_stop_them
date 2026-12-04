import {COL, GRID, ROAD, ROW, center, Defense, HERO} from './engine.mjs';

// This practice board uses the same placement, projectiles and energy pickup as the Drill.
export class DrillWarmup extends Defense {
  constructor(date) {
    super(date, 'drill', {twists:[]});
    this.warmup = true;
    this.t = 0;
    this.lane = 2;
    this.column = 1;
    this.trainingType = [1,0,...this.roster].find(type=>this.roster.includes(type)&&HERO[type].level===1);
    this.step = 'card';
  }

  get drillClosing() { return false; }
  get picking() { return this.step==='card'||this.step==='reinforce'; }
  get placing() { return this.step==='place'||this.step==='place-reinforcement'; }
  get targetColumn() { return this.step==='place-reinforcement'?this.column+1:this.column; }
  earlyEvents() {} // The only enemy and energy core come from the exercise.

  select(type) {
    if (type!==this.trainingType||(!this.picking&&!this.placing)||!super.select(type))return false;
    if(this.picking)this.step=this.step==='card'?'place':'place-reinforcement';
    return true;
  }

  place(lane, col) {
    if(!this.placing||lane!==this.lane||col!==this.targetColumn||!super.place(lane,col))return false;
    if(this.step==='place-reinforcement'){this.step='ready';return true;}
    this.scout = this.spawn(0,lane,center(col+3));
    this.scout.hp = this.scout.maxHp = 1;
    this.scout.pace = .55;
    this.step = 'defend';
    return true;
  }

  collect(orb) {
    if(this.step!=='collect'||orb!==this.trainingOrb||orb.collect)return;
    super.collect(orb);
    const next=this.roster.find(type=>type!==this.trainingType&&this.cardBlock(type)===null);
    if(next===undefined){this.step='ready';return;}
    this.trainingType=next;
    this.step='reinforce';
  }

  tick(dt) {
    if(this.step!=='defend'&&this.step!=='collect'&&!this.orbs.length)return;
    super.tick(dt);
    if (this.step==='defend'&&this.scout.dead!==undefined) {
      this.orbs.length=0;
      const y=ROAD+(this.lane+.5)*ROW;
      this.orb(0,center(this.column+2),y,y);
      this.trainingOrb=this.orbs[0];
      this.trainingOrb.life=Infinity;
      this.step='collect';
    }
  }

  click(x,y,radius=36) {
    if(this.status!=='play')return;
    if(this.placing){
      this.place(Math.floor((y-ROAD)/ROW),Math.floor((x-GRID)/COL));
    }else if(this.step==='collect'&&Math.hypot(this.trainingOrb.x-x,this.trainingOrb.y-y)<radius){
      this.collect(this.trainingOrb);
    }
  }

  confirmTarget() {
    if(this.placing)this.place(this.lane,this.targetColumn);
    else if(this.step==='collect')this.collect(this.trainingOrb);
  }
}
