import {COL, GRID, ROAD, ROW, center, Defense, HERO} from './engine.mjs';

// This practice board uses the same placement, projectiles and energy pickup as the Drill.
export class DrillWarmup extends Defense {
  constructor(date) {
    super(date, 'drill', {twists:[]});
    this.warmup = true;
    this.t = 0;
    this.lane = 2;
    this.column = 1;
    this.trainingType = this.roster.includes(1) ? 1 : this.roster.find(type=>HERO[type].level===1);
    this.step = 'card';
  }

  get drillClosing() { return false; }
  earlyEvents() {} // The only enemy and energy core come from the exercise.

  select(type) {
    if (type !== this.trainingType || !['card','place'].includes(this.step) || !super.select(type)) return false;
    this.step = 'place';
    return true;
  }

  place(lane, col) {
    if (this.step !== 'place' || lane !== this.lane || col !== this.column || !super.place(lane,col)) return false;
    this.scout = this.spawn(0,lane,center(col+3));
    this.scout.hp = this.scout.maxHp = 1;
    this.scout.pace = .55;
    this.step = 'defend';
    return true;
  }

  collect(orb) {
    if(this.step!=='collect'||orb!==this.trainingOrb||orb.collect)return;
    super.collect(orb);
    this.step='ready';
  }

  tick(dt) {
    if (this.step==='card'||this.step==='place'||(this.step==='ready'&&!this.orbs.length))return;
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
    if(this.step==='place'){
      this.place(Math.floor((y-ROAD)/ROW),Math.floor((x-GRID)/COL));
    }else if(this.step==='collect'&&Math.hypot(this.trainingOrb.x-x,this.trainingOrb.y-y)<radius){
      this.collect(this.trainingOrb);
    }
  }

  confirmTarget() {
    if(this.step==='place')this.place(this.lane,this.column);
    else if(this.step==='collect')this.collect(this.trainingOrb);
  }
}
