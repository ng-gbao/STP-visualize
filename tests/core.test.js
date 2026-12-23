import test from "node:test";
import assert from "node:assert/strict";
import { Simulation, compare } from "../js/engine/stp.js";
import { preset, validate } from "../js/engine/model.js";
test("timers, failure and recovery", () => {
  let s = new Simulation(preset("Triangle", false)),
    p = s.ports["s3-2"];
  s.q.run(14999);
  assert.equal(s.ports["s1-0"].state, "listening");
  s.q.run(15000);
  assert.equal(s.ports["s1-0"].state, "learning");
  s.q.run(30000);
  assert.equal(p.state, "blocking");
  s.change("l1", { down: true });
  s.q.run(90000);
  assert.equal(p.state, "forwarding");
  s.change("l1", { down: false });
  s.q.run(150000);
  assert.equal(p.state, "blocking");
});
test("tie breaks at every field", () => {
  for (let i = 0; i < 5; i++) {
    let v = Array(5).fill(1),
      w = [...v];
    w[i] = 2;
    assert.equal(compare(v, w), -1);
  }
});
test("storm bounded, tree delivers once", () => {
  for (let stp of [true, false]) {
    let s = new Simulation({ ...preset("Mesh"), stp });
    s.q.run(40000);
    s.send("h1");
    s.q.run(50000);
    assert.equal(s.stats.received, 1);
    assert.equal(!!s.q.halt, !stp);
    assert.equal(s.stats.flaps > 0, !stp);
    assert.equal(s.stats.duplicates > 0, !stp);
  }
});
test("triangle storm stops at exactly 30,000 transmissions", () => {
  const sim = new Simulation({ ...preset("Triangle"), stp: false });
  sim.send("h1");
  sim.q.run(180000);
  assert.equal(sim.stats.sent, 30_000);
  assert.match(sim.q.halt, /Frame safety limit \(30,000 transmissions\)/);
});
test("invalid links and timers", () => {
  let m = preset();
  m.links.push(m.links[0]);
  assert.throws(() => validate(m));
  m.links.pop();
  m.timers.hello = 10000;
  assert.throws(() => validate(m));
});
