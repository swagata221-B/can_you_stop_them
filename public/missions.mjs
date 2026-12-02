import {SupplySprint} from './sprint.mjs';
import {archiveSections, createArchiveBoard, rotateRelay, traceArchive} from './archive.mjs';

const DAY_MS = 86_400_000;
export const missionSeconds = 60;

export const missions = {
  rescue: {
    name: 'Monpura Rescue', arena: 'Monpura Lake', art: 'zone4', track: 'lake', target: 4, hero: 1,
    goal: 'Bring 4 survey drones back to the jetty.',
    guide: 'Dispatch through the fast channel or take an outer route. Use Tether’s Net just before a drone reaches a surfacing Diver.',
    action: 'Net', unit: 'drones home', intro: 'Three survey drones are stranded on the lake. Get them back before the storm cuts us off.',
  },
  restore: {
    name: 'Rooftop Blackout', arena: 'Twin Towers Rooftop', art: 'zone3', track: 'rooftop', target: 20, hero: 3,
    goal: 'Keep all 3 rooftop lights on for 20 seconds.',
    guide: 'Match each beacon with a spare feeder in its lane or one lane away. Select a feeder, then a beacon. Use Mushi’s Shield before the Jet Drone strikes.',
    action: 'Shield', unit: 'seconds lit', intro: 'The towers have gone dark. Get the emergency beacons back online before the evacuation.',
  },
  hall: {
    name: 'Osmany Hall Night Watch', arena: 'Osmany Hall · Indoor Courtyard', art: 'osmany-hall-inside', track: 'night', target: 5, hero: 4,
    goal: 'Carry the power cell to the common room unseen.',
    guide: 'Move one checkpoint at a time. Reach the same lane or an adjacent one. Avoid the patrolled lanes unless Portal’s decoy is active.',
    action: 'Decoy', unit: 'rooms reached', intro: 'A Shade patrol is sweeping the residence hall. Portal can slip past it with the power cell.',
  },
  archive: {
    name: 'Library Signal Lock', arena: 'MIST Central Library', art: 'central-library', track: 'night', target: 3, hero: 2,
    goal: 'Fix 3 library terminals before the Indexer locks them.',
    guide: 'Tap a relay to turn it. Join the left socket to the right socket. Use Zub’s Jam when the Indexer is about to rotate a relay.',
    action: 'Jam', unit: 'terminals fixed', intro: 'The Indexer has scrambled the library backup. Reconnect the signal before it does another sweep.',
  },
  sprint: {
    name: 'Monsoon Supply Run', arena: 'MIST Sports Field', art: 'mist-field', track: 'lake', target: 7, hero: 6,
    goal: 'Catch 7 of the 8 supply crates on the rainy field.',
    guide: 'Tap any lane or steer with the arrow keys. Be in the crate’s lane when it crosses the marked pickup line. Press Space or tap Lift Off to fly over the Sweeper.',
    action: 'Lift Off', unit: 'crates caught', intro: 'The field is our emergency drop zone. Get the supplies before the Sweeper cuts them off.',
  },
  contain: {
    name: 'Breaker Containment', arena: 'The Secret Lab', art: 'zone5', track: 'final', target: 1, hero: 5,
    goal: 'Steer Breaker into the yellow bay and seal it.',
    guide: 'Switch the belt points into a route to the bay. Use Swag’s Hex when Breaker is over the bay, then seal the gate.',
    action: 'Hex', unit: 'Breaker trapped', intro: 'Breaker is inside the lab. Route him into the blast bay before he reaches the campus.',
  },
};

// Campus missions live in the campaign (and practice); the daily game is Hold the Gate.
const rhythm = ['archive', 'rescue', 'hall', 'restore', 'sprint', 'contain'];
const dayNumber = date => Math.floor(Date.parse(date + 'T00:00:00Z') / DAY_MS);
export const opKinds = {sprint: 'Arcade', rescue: 'Rescue', restore: 'Power grid', hall: 'Stealth', archive: 'Puzzle', contain: 'Boss trap'};
// Prof. Rafi explains each Campus Op in short lines before it starts (OK ▶ … GO).
export const missionBriefs = {
  rescue: [['Survey drones are stuck on Monpura Lake!', 'worried'], ['Tap a lane to send one drone home. ⚡ Fast is quicker.', 'happy'],
    ['A Diver robot pops up in the fast lane and stops the drone.', 'shock'], ['Tap Tether’s Net to clear it for 5 seconds. Bring 4 drones home!', 'smug']],
  restore: [['The Twin Towers rooftop went dark!', 'worried'], ['Tap a battery, then a light in the same lane or the next lane.', 'happy'],
    ['Keep all 3 lights on for 20 seconds.', 'happy'], ['Jet Drones knock lights out. Tap Mushi’s Shield just before they hit!', 'shock']],
  hall: [['A Shade patrol is inside Osmany Hall tonight.', 'worried'], ['Portal must carry the power cell to the common room.', 'happy'],
    ['Tap Go on a lane next to you. 👁 lanes are watched.', 'shock'], ['Portal’s Decoy hides you for 5 seconds. Seen 3 times and we lose!', 'smug']],
  archive: [['The Indexer robot scrambled the library network!', 'worried'], ['Tap a tile to turn it. Join the left side to the right side.', 'happy'],
    ['Fix 3 terminals. The Indexer turns a tile every 10 seconds.', 'shock'], ['Tap Zub’s Jam to block it. Go!', 'smug']],
  sprint: [['Supply crates are rolling across the Sports Field!', 'happy'], ['Tap a lane to move Aj. Be in the crate’s lane when it hits the line.', 'happy'],
    ['The Sweeper robot blocks lanes. Tap Lift Off to fly over it.', 'shock'], ['Catch 7 of the 8 crates. Go!', 'smug']],
  contain: [['Breaker is loose in the Secret Lab!', 'shock'], ['Tap the 3 switches to turn the belts. Steer him into the yellow bay.', 'happy'],
    ['When he is on the bay, tap Swag’s Hex, then Seal.', 'smug']],
};
export const campaignMissions = {'2-3': 'hall', '3-3': 'restore', '4-3': 'rescue', '5-2': 'contain'};
export const lanes = [0, 1, 2, 3, 4];
export const hallCheckpoints = ['Hall Entrance', 'Stair Landing', 'Dining Hall', 'Reading Room', 'Common Room'];
const hallRoutes = [
  [[1,2,3], [0,1,3,4], [0,2,4], [0,1,3,4], [1,2,3]],
  [[1,2], [0,2,3], [1,3,4], [0,2,4], [1,2,3]],
  [[2,3], [1,2,4], [0,2,3], [1,3,4], [1,2,3]],
];
const hallTravel = 2.6;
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
    this.hallLane = 2;
    this.hallMove = null;
    this.sightings = 0;
    if (id === 'archive') this.openArchive();
    if (id === 'sprint') this.sprint = new SupplySprint(this.variant);

  }

  start() {
    if (this.status !== 'ready') return;
    this.status = 'play';
    this.message = 'Go!';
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
    return this.beacons[wrap(this.variant + Math.round((this.attackAt - 7 - this.variant % 3) / 10), 3)];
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

  get hallChoices() {
    const choices = hallRoutes[this.variant % hallRoutes.length][this.progress] ?? [];
    return this.variant < 3 ? choices : choices.map(lane => 4 - lane);
  }

  hallPatrolAt(time) {
    const lane = [0, 1, 2, 3, 4, 3, 2, 1][wrap(Math.floor((time + this.variant) / 4), 8)];
    const next = lane + (lane === 4 ? -1 : 1);
    return [lane, next];
  }

  hallAdvance(lane) {
    if (this.status !== 'play' || this.id !== 'hall' || this.hallMove ||
        !this.hallChoices.includes(lane) || Math.abs(lane - this.hallLane) > 1) return;
    this.hallMove = {lane, arrives: this.time + hallTravel};
    this.message = 'Moving to ' + hallCheckpoints[this.progress] + '…';
    this.events.push('place');
  }

  updateHall() {
    const move = this.hallMove;
    if (!move || this.time < move.arrives) return;
    this.hallMove = null;
    if (this.hallPatrolAt(move.arrives).includes(move.lane) && move.arrives >= this.effectUntil) {
      this.sightings++;
      this.message = this.sightings === 3 ? 'The patrol intercepted the cell.' : 'Spotted! Back at the previous shelter. Try another lane or use the decoy.';
      this.events.push('shield');
      if (this.sightings === 3) this.finish(false);
      return;
    }
    this.hallLane = move.lane;
    this.routeHistory.push('Lane ' + (move.lane + 1));
    this.message = hallCheckpoints[this.progress] + ' reached.';
    this.progress++;
    this.events.push('cleared');
    if (this.progress === this.info.target) this.finish(true);
  }

  get hallThreats() {
    const arrival = this.hallMove?.arrives ?? this.time + hallTravel;
    return arrival < this.effectUntil ? [] : this.hallPatrolAt(arrival);
  }

  openArchive() {
    this.relays = createArchiveBoard(this.variant, this.progress);
    this.archiveTrace = traceArchive(this.relays);
    this.indexerAt = this.time + 11;
    this.indexerTile = [3, 5, 4][(this.variant + this.progress) % 3];
  }

  turnRelay(index) {
    if (this.status !== 'play' || this.id !== 'archive' || !Number.isInteger(index) || index < 0 || index >= this.relays.length) return;
    this.relays[index] = rotateRelay(this.relays[index]);
    this.events.push('place');
    this.archiveTrace = traceArchive(this.relays);
    if (!this.archiveTrace.complete) return;
    this.message = archiveSections[this.progress] + ' backup restored.';
    this.progress++;
    this.events.push('cleared');
    if (this.progress === this.info.target) this.finish(true);
    else this.openArchive();
  }

  updateArchive() {
    if (this.time < this.indexerAt) return;
    if (this.time >= this.effectUntil) {
      const tile = this.indexerTile;
      const old = this.relays[tile];
      this.relays[tile] = rotateRelay(old);
      const nextTrace = traceArchive(this.relays);
      if (nextTrace.complete) {
        this.relays[tile] = old;
        this.message = 'The Indexer missed its sweep.';
      } else {
        this.archiveTrace = nextTrace;
        this.message = 'The Indexer rotated the highlighted relay.';
        this.events.push('shield');
      }
    } else {
      this.message = 'Zub blocked the Indexer’s sweep.';
    }
    this.indexerAt = this.time + 10;
    this.indexerTile = (this.indexerTile + 2) % this.relays.length;
  }

  sprintLane(lane) {
    if (this.id === 'sprint' && this.status === 'play' && lanes.includes(lane)) this.sprint.lane = lane;
  }

  updateSprint() {
    const outcome = this.sprint.advance(this.time,this.effectUntil);
    if (!outcome) return;
    if (outcome === 'delivered') {
      this.progress = this.sprint.deliveries;
      this.events.push('cleared');
      this.message = 'Crate secured.';
    } else if (outcome === 'blocked') {
      this.events.push('shield');
      this.message = 'The Sweeper intercepted that pass.';
    } else {
      this.message = 'That crate passed you. Line up with the next delivery.';
    }
    if (this.progress >= this.info.target) this.finish(true);
    else if (!this.sprint.next) this.finish(false);
  }

  power() {
    if (this.status !== 'play' || this.time < this.cooldown) return;
    if (this.id === 'contain' && !this.inBay) {
      this.message = 'Wait for Breaker to enter the highlighted bay.';
      return;
    }
    this.effectUntil = this.time + (this.id === 'sprint' ? 2 : this.id === 'contain' ? 4 : 5);
    this.cooldown = this.time + 10;
    this.message = {
      rescue: 'Net deployed. The fast channel is clear for five seconds.',
      restore: 'Shield active for five seconds.',
      sprint: 'Aj is airborne for two seconds.',
      archive: 'Jammer active for five seconds. Time it to block the Indexer’s sweep.',
      hall: 'Decoy active for five seconds. Pick a lane before the patrol returns.',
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
    if (this.id === 'hall') this.updateHall();
    if (this.id === 'archive') this.updateArchive();
    if (this.id === 'sprint') this.updateSprint();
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
    this.message = this.progress + ' of ' + this.info.target + ' home. Send the next drone.';
    this.events.push('cleared');
    if (this.progress === this.info.target) this.finish(true);
  }

  updateNetwork(dt) {
    if (this.time >= this.attackAt) {
      if (this.time >= this.effectUntil && this.connections.delete(this.attackLane)) {
        this.message = 'A Jet Drone knocked a beacon offline. Reconnect it.';
        this.events.push('shield');
      }
      this.attackAt += 10;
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
