// Stable insertion after equal timestamps, bounded even during frame multiplication.
export class Queue {
  items = [];
  now = 0;
  halt = "";
  schedule(delay, fn) {
    let q = this.items,
      t = this.now + delay,
      l = 0,
      r = q.length;
    if (r >= 12000) {
      this.halt = "Queue limit reached. Restart to continue.";
      return;
    }
    while (l < r) {
      let mid = (l + r) >> 1;
      if (q[mid].t <= t) l = mid + 1;
      else r = mid;
    }
    q.splice(l, 0, { t, fn });
  }
  run(to, budget = 50000) {
    if (to < this.now) throw Error("Time cannot reverse");
    while (!this.halt && this.items[0]?.t <= to) {
      if (!budget--) {
        this.halt = "Event budget reached. Restart to continue.";
        break;
      }
      let { t, fn } = this.items.shift();
      this.now = t;
      fn();
    }
    if (!this.halt) this.now = to;
  }
}
