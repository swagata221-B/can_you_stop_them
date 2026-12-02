const DAY_MS = 86_400_000;
export const missionSeconds = 60;

export const missions = {
  rescue: {
    name: 'Monpura Rescue', arena: 'Monpura Lake', art: 4, track: 'lake', target: 3,
    goal: 'Bring three survey drones back to the jetty.',
    guide: 'Dispatch through the fast channel or take an outer route. Use Tether’s Net just before a drone reaches a surfacing Diver.',
    action: 'Tether · Cast Net', unit: 'drones recovered', intro: 'Three survey drones are stranded on the lake. Get them back before the storm cuts us off.',
  },
  restore: {
    name: 'Rooftop Blackout', arena: 'Twin Towers Rooftop', art: 3, track: 'rooftop', target: 8,
    goal: 'Keep all three rooftop beacons powered together for eight seconds.',
    guide: 'Match each beacon with a spare feeder in its lane or one lane away. Select a feeder, then a beacon. Use Mushi’s Shield before the Jet Drone strikes.',
    action: 'Mushi · Shield Network', unit: 'seconds at full power', intro: 'The towers have gone dark. Get the emergency beacons back online before the evacuation.',
  },
  contain: {
    name: 'Breaker Containment', arena: 'The Secret Lab', art: 5, track: 'final', target: 1,
    goal: 'Guide Breaker into the containment bay and seal it.',
    guide: 'Switch the belt points into a route to the bay. Use Swag’s Hex when Breaker is over the bay, then seal the gate.',
    action: 'Swag · Cast Hex', unit: 'Breaker contained', intro: 'Breaker is inside the lab. Route him into the blast bay before he reaches the campus.',
  },
};

const rhythm = ['rescue', 'hold', 'restore', 'hold', 'contain', 'rescue', 'hold', 'restore'];
const dayNumber = date => Math.floor(Date.parse(date + 'T00:00:00Z') / DAY_MS);
export const dailyMissionFor = date => rhythm[((dayNumber(date) % rhythm.length) + rhythm.length) % rhythm.length];
export const campaignMissions = {'3-3': 'restore', '4-3': 'rescue', '5-2': 'contain'};
export const lanes = [0, 1, 2, 3, 4];
const wrap = (n, base) => ((n % base) + base) % base;

export class CampusMission {
  constructor(id, date, level = null) {
    this.id = id;
    this.date = date;
    this.level = level;
    this.info = missions[id];
    this.variant = level ? 1 : wrap(dayNumber(date) * 17 + Math.floor(dayNumber(date) / rhythm.length), 6);
    this.time = 0;
    this.progress = 0;
    this.cooldown = 0;
    this.effectUntil = 0;
    this.status = 'ready';
    this.message = this.info.intro;
    this.events = [];
    this.routeHistory = [];
    this.fastLane = [1, 2, 3][this.variant % 3];
    this.attackAt = 7 + this.variant % 3;
    this.feeders = this.variant % 2 ? [0, 1, 3] : [1, 3, 4];
    this.beacons = [0, 2, 4];
    this.connections = new Map();
    this.feeder = null;
    this.fullPower = 0;
    this.bay = 1 + this.variant % 3;
    this.breakerLane = this.variant < 3 ? 4 : 0;
    this.breakerX = 100;
    this.switches = [0, 0, 0];
    this.switchStep = 0;
  }

  start() {
    if (this.status !== 'ready') return;
    this.status = 'play';
    this.message = this.info.guide;
    this.events.push('go');
  }

  get diverUp() {
    return (this.time + this.variant) % 8 >= 4.5;
  }

  get inBay() {
    return this.breakerLane === this.bay && this.breakerX >= 9 && this.breakerX <= 29;
  }

  get sealed() {
    return this.inBay && this.time < this.effectUntil;
  }

  get attackLane() {
    return this.beacons[wrap(this.variant + Math.round((this.attackAt - 7 - this.variant % 3) / 11), 3)];
  }

  route(lane) {
    if (this.status !== 'play' || this.id !== 'rescue' || this.drone) return;
    this.drone = {lane, x: 97};
    this.routeHistory.push(lane === this.fastLane ? 'Fast channel' : 'Outer route');
    this.message = lane === this.fastLane ? 'Fast channel selected. Watch for the Diver.' : 'Outer route selected. This crossing takes longer.';
    this.events.push('place');
  }

  selectFeeder(lane) {
    if (this.status !== 'play' || !this.feeders.includes(lane)) return;
    this.feeder = lane;
  }

  wire(lane) {
    if (this.status !== 'play' || !this.beacons.includes(lane)) return;
    if (this.feeder === null || Math.abs(this.feeder - lane) > 1) {
      this.message = 'Select a feeder in the same lane or one lane away.';
      return;
    }
    for (const [beacon, feeder] of this.connections) {
      if (feeder === this.feeder) this.connections.delete(beacon);
    }
    this.connections.set(lane, this.feeder);
    this.feeder = null;
    this.message = 'Beacon linked. Watch for the next Jet Drone strike.';
    this.events.push('place');
  }

  steer(index) {
    if (this.status !== 'play' || this.id !== 'contain' || index < this.switchStep) return;
    const directions = [0, -1, 1];
    this.switches[index] = directions[(directions.indexOf(this.switches[index]) + 1) % directions.length];
    this.events.push('place');
  }

  power() {
    if (this.status !== 'play' || this.time < this.cooldown) return;
    if (this.id === 'contain' && !this.inBay) {
      this.message = 'Wait for Breaker to enter the highlighted bay.';
      return;
    }
    this.effectUntil = this.time + (this.id === 'contain' ? 4 : 5);
    this.cooldown = this.time + 10;
    this.message = {
      rescue: 'Net deployed. The fast channel is clear for five seconds.',
      restore: 'Shield active for five seconds.',
      contain: 'Breaker is slowed. Seal the gate now!',
    }[this.id];
    this.events.push('power');
  }

  seal() {
    if (this.status === 'play' && this.sealed) {
      this.progress = 1;
      this.finish(true);
    }
  }

  tick(seconds) {
    if (this.status !== 'play') return;
    const dt = Math.min(seconds, missionSeconds - this.time);
    this.time += dt;
    if (this.id === 'rescue' && this.drone) this.moveDrone(dt);
    if (this.id === 'restore') this.updateNetwork(dt);
    if (this.id === 'contain') this.moveBreaker(dt);
    if (this.status === 'play' && this.time >= missionSeconds) this.finish(false);
  }

  moveDrone(dt) {
    const drone = this.drone;
    const fast = drone.lane === this.fastLane;
    const blocked = fast && drone.x < 62 && drone.x > 34 && this.diverUp && this.time >= this.effectUntil;
    if (blocked) return;
    drone.x -= dt * (fast ? 10 : 5.3);
    if (drone.x > 5) return;
    this.drone = null;
    this.progress++;
    this.message = this.progress + ' of 3 recovered. Choose a route for the next drone.';
    this.events.push('cleared');
    if (this.progress === this.info.target) this.finish(true);
  }

  updateNetwork(dt) {
    if (this.time >= this.attackAt) {
      if (this.time >= this.effectUntil && this.connections.delete(this.attackLane)) {
        this.message = 'A Jet Drone knocked a beacon offline. Reconnect it.';
        this.events.push('shield');
      }
      this.attackAt += 11;
    }
    this.fullPower = this.connections.size === 3 ? this.fullPower + dt : 0;
    this.progress = Math.max(this.progress, this.fullPower);
    if (this.fullPower >= this.info.target) this.finish(true);
  }

  moveBreaker(dt) {
    this.breakerX -= dt * (this.sealed ? .7 : 3.5);
    if (this.switchStep < this.switches.length && this.breakerX <= [83, 61, 39][this.switchStep]) {
      this.breakerLane = Math.max(0, Math.min(4, this.breakerLane + this.switches[this.switchStep]));
      this.switchStep++;
    }
    if (this.breakerX <= 4) this.finish(false);
  }

  finish(won) {
    this.status = 'result';
    const remaining = Math.max(0, Math.floor(missionSeconds - this.time));
    const progress = Math.min(this.info.target, Math.floor(this.progress));
    this.result = {
      won, remaining, progress, stars: won ? 1 + Number(remaining >= 10) + Number(remaining >= 25) : 0,
      score: Math.round(progress / this.info.target * 1000) + (won ? 1000 + remaining * 50 : 0),
    };
  }
}
