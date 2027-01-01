import {COL, GRID, ROAD, ROW, center, Defense, HERO} from './engine.mjs';

// Practice uses the real card prices and placement rules with fixed, teachable reserves.
export class DrillWarmup extends Defense {
  constructor(date, {quick = false} = {}) {
    super(date, 'drill', {twists:[]});
    this.warmup = true;
    this.quick = quick;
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
      this.heroes.at(-1).flyCd=0;
      this.step='combo';
      return true;
    }
    if(this.step==='place-reinforcement'){
      this.fahim=this.heroes.at(-1);
      if(!this.quick)this.spawnTutorialOrb(1);
      this.step=this.quick?'ready':'collect-cyan';
      return true;
    }
    this.scout=this.spawn(0,lane,center(col+3));
    this.scout.hp=this.scout.maxHp=1;
    this.scout.pace=.55;
    this.step='defend';
    return true;
  }

  startPowerPractice() {
    if(!this.quick||this.step!=='ready')return false;
    this.quick=false;
    this.spawnTutorialOrb(1);
    this.step='collect-cyan';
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
    if(this.step==='air-power'&&hero.type===7&&hero.flyT>0&&super.power(hero)){
      this.step='ready';
      return true;
    }
    if(this.step!=='power'||hero!==this.fahim||!super.power(hero))return false;
    this.trainingType=2;
    this.column=this.fahim.col+1;
    this.energy[0]+=this.cost(2); // A practice refill keeps the combo exercise short.
    this.step='pick-friend';
    return true;
  }

  duoPower(pair) {
    if(this.step!=='combo'||!super.duoPower(pair))return false;
    this.roster.push(6,7);
    this.energy[1]+=this.cost(6)+this.cost(7);
    for(const [type,lane] of [[6,1],[7,4]]){
      super.select(type);
      super.place(lane,0);
      this.heroes.at(-1).charge=1;
      this.heroes.at(-1).flyCd=0;
    }
    this.step='fly-aj';
    return true;
  }

  get traineeFlyer() {
    const type=this.step==='fly-aj'?6:this.step==='fly-raks'?7:null;
    return this.heroes.find(hero=>hero.type===type);
  }

  fly(hero) {
    if(hero!==this.traineeFlyer||!super.fly(hero))return false;
    this.step=hero.type===6?'fly-raks':'air-power';
    if(hero.type===7){
      for(const lane of [0,2,4]){
        const target=this.spawn(0,lane,center(6));
        target.hp=target.maxHp=5;
        target.freeze=12;
      }
    }
    return true;
  }

  tick(dt) {
    if(this.step==='air-power'){
      const raks=this.heroes.find(hero=>hero.type===7);
      // Keep the practice target airborne while the player reads.
      raks.flyT=Math.max(raks.flyT,2);
      raks.airShotT=Math.max(raks.airShotT,.5);
      const aj=this.heroes.find(hero=>hero.type===6);
      aj.airShotT=Math.max(aj.airShotT,.5);
    }
    if(!['defend','fly-raks','air-power','ready'].includes(this.step)&&!this.orbs.length&&!this.fx.length)return;
    super.tick(dt);
    if(this.step==='defend'&&this.scout.dead!==undefined){
      this.spawnTutorialOrb(0);
      this.step='collect';
    }
  }

  click(x,y,radius=36) {
    if(this.status!=='play')return;
    if(this.traineeFlyer){
      const hero=this.traineeFlyer;
      if(Math.hypot(x-hero.x-40,y-hero.y+HERO[hero.type].height+44)<Math.max(radius,45))this.fly(hero);
      return;
    }
    if(this.step==='air-power'){
      const hero=this.heroes.find(unit=>unit.type===7);
      if(Math.abs(x-hero.x)<65&&Math.abs(y-(hero.y-hero.lift*185-HERO[7].height*.5))<75)this.power(hero);
      return;
    }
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
    if(this.traineeFlyer)this.fly(this.traineeFlyer);
    else if(this.step==='air-power')this.power(this.heroes.find(hero=>hero.type===7));
    else if(this.placing)this.place(this.lane,this.column);
    else if(this.collecting)this.collect(this.trainingOrb);
    else if(this.step==='power')this.power(this.fahim);
    else if(this.step==='combo'){
      const pair=this.duoPairs()[0];
      if(pair)this.duoPower(pair);
    }
  }
}
