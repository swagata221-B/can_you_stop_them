// Eight deliveries cross Aj's pickup line. High drops need a timed flight.
// Every run for the same date has the same sequence, including after a retry.
const PICKUP_MARK = 24;
const ENTRY = 96;
const LEAD_SECONDS = 2.9;

export class SupplySprint {
  constructor(variant) {
    this.lane = 2;
    this.index = 0;
    this.deliveries = 0;
    const order = [2, 0, 4, 1, 3, 2, 4, 0];
    this.schedule = order.map((base,i)=>{
      const crate = (base + variant) % 5;
      const high = [2, 5, 7].includes(i);
      const sweeper = high ? crate : (crate + 1 + (variant+i)%4) % 5;
      return {crate,sweeper,high,at:3.2+i*3.4};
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
    if (this.lane !== shot.crate) return 'missed';
    if (shot.high && shot.at >= flightUntil) return 'blocked';
    this.deliveries++;
    return 'delivered';
  }
}
