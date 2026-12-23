import { validate, mac } from "./model.js";
import { Queue } from "./queue.js";
import { broadcast } from "./ethernet.js";
export const fields = [
  "Root ID",
  "Root path cost",
  "Sender ID",
  "Sender port",
  "Local port",
];
export function compare(a, b) {
  let i = a.findIndex((x, i) => x !== b[i]);
  return i < 0 ? 0 : a[i] < b[i] ? -1 : 1;
}
const bid = (n) => String(n.priority).padStart(5, "0") + "/" + mac(n.id);
const active = (r) => ["root", "designated"].includes(r);
export class Simulation {
  q = new Queue();
  bridges = {};
  ports = {};
  events = [];
  stats = { sent: 0, duplicates: 0, received: 0, flaps: 0 };
  constructor(model) {
    this.model = validate(model);
    for (let n of model.nodes) {
      let host = n.id.startsWith("h");
      this.bridges[n.id] = {
        id: n.id,
        bid: host ? "" : bid(n),
        root: host ? "" : bid(n),
        cost: 0,
        host,
        ports: [],
        table: {},
      };
    }
    model.links.forEach(({ a, b, down, cost }, i) => {
      let pair = [a, b].map((id) => {
        let b = this.bridges[id],
          p = {
            b,
            num: b.ports.length + 1,
            i,
            up: !down,
            cost,
            epoch: 0,
            version: 0,
            role: "disabled",
            state: "disabled",
          };
        b.ports.push(p);
        return (this.ports[id + "-" + i] = p);
      });
      pair[0].peer = pair[1];
      pair[1].peer = pair[0];
    });
    for (let b of Object.values(this.bridges))
      this.q.schedule(0, () => this.compute(b));
    if (model.stp) this.q.schedule(0, () => this.hello());
    this.q.run(0);
  }
  get now() {
    return this.q.now;
  }
  log(type, text, packet) {
    this.events.push({ t: this.now, type, text, packet });
    if (this.events.length > 600) this.events.splice(0, 100);
  }
  hello() {
    for (let b of Object.values(this.bridges)) this.advertise(b);
    this.q.schedule(this.model.timers.hello, () => this.hello());
  }
  advertise(b) {
    if (b.host || !this.model.stp) return;
    let expiry = b.rp?.rx?.expiry ?? this.now + this.model.timers.max_age;
    for (let p of b.ports) {
      if (p.role !== "designated" || p.peer.b.host || expiry <= this.now + 10)
        continue;
      let v = [b.root, b.cost, b.bid, p.num],
        epoch = p.epoch;
      this.q.schedule(10, () => {
        let r = p.peer;
        if (
          epoch !== r.epoch ||
          !r.up ||
          (r.rx?.expiry === expiry && !compare(v, r.rx.v))
        )
          return;
        let msg = (r.rx = { v, expiry });
        this.log(
          "BPDU",
          b.id +
            " P" +
            p.num +
            " → " +
            r.b.id +
            " P" +
            r.num +
            " · root " +
            v[0].slice(-2) +
            " · cost " +
            v[1],
          { from: b.id, i: p.i },
        );
        this.q.schedule(expiry - this.now, () => {
          if (r.rx === msg) {
            r.rx = null;
            this.log("Expiry", r.b.id + " P" + r.num);
            this.compute(r.b);
          }
        });
        if (!this.compute(r.b) && r.b.rp === r) this.advertise(r.b);
      });
    }
  }
  compute(b) {
    let enabled = this.model.stp && !b.host;
    let valid = (p) => p.up && p.rx?.expiry > this.now;
    let options = [[b.bid, 0, b.bid, 0, 0]];
    for (let p of b.ports)
      if (valid(p)) {
        let [root, cost, sender, num] = p.rx.v;
        options.push([root, cost + p.cost, sender, num, p.num]);
      }
    options.sort(compare);
    b.options = options;
    let [root, cost, , , num] = options[0],
      rp = b.ports[num - 1];
    let changed = root !== b.root || cost !== b.cost || rp !== b.rp;
    Object.assign(b, { root, cost, rp });
    if (changed)
      this.log(
        "Root",
        b.id +
          " chose " +
          root +
          " · cost " +
          cost +
          " · " +
          (num ? "P" + num : "self"),
      );
    for (let p of b.ports) {
      let role = !p.up
        ? "disabled"
        : !enabled
          ? "access"
          : p === rp
            ? "root"
            : valid(p) && compare(p.rx.v, [root, cost, b.bid, p.num]) < 0
              ? "alternate"
              : "designated";
      if (role === p.role) continue;
      changed = true;
      let was = active(p.role);
      p.role = role;
      this.log("Role", b.id + " P" + p.num + " → " + role);
      if (!active(role))
        this.state(
          p,
          role === "alternate"
            ? "blocking"
            : role === "access"
              ? "forwarding"
              : "disabled",
        );
      else if (!was) this.state(p, "listening");
    }
    if (changed) this.advertise(b);
    return changed;
  }
  state(p, state) {
    p.state = state;
    let token = ++p.version;
    this.log("State", p.b.id + " P" + p.num + " → " + state);
    if (["listening", "learning"].includes(state))
      this.q.schedule(this.model.timers.forward_delay, () => {
        if (p.version === token)
          this.state(p, state === "listening" ? "learning" : "forwarding");
      });
  }
  change(id, patch) {
    let isLink = id.startsWith("l"),
      i = +id.slice(1),
      item = isLink
        ? this.model.links[i]
        : this.model.nodes.find((n) => n.id === id);
    let old = { ...item };
    Object.assign(item, patch);
    try {
      validate(this.model);
    } catch (e) {
      Object.assign(item, old);
      throw e;
    }
    this.log("Change", id + " " + JSON.stringify(patch));
    if (isLink) {
      let pair = [item.a, item.b].map((n) => this.ports[n + "-" + i]);
      for (let p of pair) {
        if (old.down !== item.down) {
          p.up = !item.down;
          p.epoch++;
          p.rx = null;
        }
        p.cost = item.cost;
      }
      for (let p of pair) this.compute(p.b);
    } else {
      let b = this.bridges[id];
      b.bid = bid(item);
      if (!this.compute(b)) this.advertise(b);
    }
  }
  send(id) {
    if (this.bridges[id]?.host) broadcast(this, id);
  }
}
