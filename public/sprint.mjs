// Eight deliveries roll toward Aj; catch seven. The lead bot and crate use separate lanes.
// Every run for the same date has the same sequence, including after a retry.
const PICKUP_MARK = 24;
const ENTRY = 96;
const LEAD_SECONDS = 1.7;

export class SupplySprint {
  constructor(variant) {
    this.lane = 2;
    this.index = 0;
    this.deliveries = 0;
    const order = [2, 0, 4, 1, 3, 2, 4, 0];
    this.schedule = order.map((base,i)=>{
      const crate = (base + variant) % 5;
      // Occasionally the Sweeper camps the supply lane. Take flight or skip this crate.
      const sweeper = i % 3 === 2 ? crate : (crate + 1 + (variant+i)%4) % 5;
      return {crate,sweeper,at:5+i*4.5};
    });
  }

  get next() {return this.schedule[this.index];}

  preview(time) {
    const shot = this.next;
    if (!shot) return null;
    const left = shot.at - time;
    const approach = Math.min(1,Math.max(0,left/LEAD_SECONDS));
    return {...shot,left,visible:left<=LEAD_SECONDS,x:PICKUP_MARK+(ENTRY-PICKUP_MARK)*approach};
  }

  advance(time, flightUntil) {
    const shot = this.next;
    if (!shot || time < shot.at) return null;
    this.index++;
    if (this.lane === shot.sweeper && shot.at >= flightUntil) return 'blocked';
    if (this.lane !== shot.crate) return 'missed';
    this.deliveries++;
    return 'delivered';
  }
}
