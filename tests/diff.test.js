import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { Simulation } from "../js/engine/stp.js";
import { preset } from "../js/engine/model.js";
let raw = fs.readFileSync("data/reference.json");
let { python, ovs, capture, config } = JSON.parse(raw);
test("snapshot and capture integrity", () => {
  assert.equal(
    createHash("sha256").update(raw).digest("hex"),
    fs.readFileSync("tests/reference.sha256", "utf8").trim(),
  );
  assert.deepEqual(
    [0, 1, 129, undefined].map(
      (flag) => capture.filter((p) => p.flags === flag).length,
    ),
    [24, 78, 7, 8],
  );
  assert.equal(capture.length, 117);
  assert.equal(ovs.length, 10);
  assert.equal(python.length, 6);
});
for (let [i, p] of python.entries())
  test(p.experiment, () => {
    let c = config.experiments[i],
      m = preset("ET4230");
    m.timers = p.timers_ms;
    m.links.forEach((l) => (l.cost = p.path_costs[l.a + "-" + l.b]));
    let s = new Simulation(m);
    if (p.trigger_ms) {
      s.q.run(p.trigger_ms);
      s.events.length = 0;
      if (c.priority) s.change(c.priority[0], { priority: c.priority[1] });
      else
        s.change("l" + config.links.findIndex((l) => l[0] === c.fail_link), {
          down: true,
        });
    }
    s.q.run(p.observed_until_ms);
    assert.equal(s.q.halt, "");
    for (let [k, b] of Object.entries(p.bridges)) {
      let v = s.bridges[k];
      assert.deepEqual(
        [v.root.replace(/^0+/, ""), v.cost, v.rp?.num ?? null],
        [b.root_id, b.root_cost, b.root_port],
      );
    }
    for (let port of p.ports) {
      let v = s.bridges[port.bridge].ports[port.port - 1];
      assert.deepEqual(
        [v.role, v.state, v.peer.b.id, v.peer.num],
        [port.role, port.state, port.peer, port.peer_port],
      );
    }
    let tree = m.links.flatMap(({ a, b }, j) =>
      [a, b].every((k) => s.ports[k + "-" + j].state === "forwarding")
        ? [a + "-" + b]
        : [],
    );
    assert.deepEqual(tree, p.forwarding_links);
    let changes = s.events.filter((e) =>
      ["Role", "Root", "State", "Change"].includes(e.type),
    );
    assert.deepEqual(
      changes.map((e) => [e.t, e.type]),
      p.timeline.map((e) => [
        e.time_ms,
        { port_role: "Role", port_state: "State", root_selection: "Root" }[
          e.kind
        ] || "Change",
      ]),
    );
    assert.equal(changes.at(-1).t - p.trigger_ms, p.convergence_ms);
    for (let o of ovs.filter((o) => o.experiment === p.experiment)) {
      assert.deepEqual(o.forwarding_links, tree);
      assert.equal(o.ping_probes, 20);
      assert.equal(o.ping_loss_percent, 0);
      for (let v of p.ports)
        assert.deepEqual(o.ports[v.bridge + "-eth" + v.port], {
          role: v.role,
          state: v.state,
        });
      for (let [k, b] of Object.entries(p.bridges)) {
        let [, root, cost] = o.samples.at(-1).bridges[k];
        assert.equal(root.slice(-2), b.root_id.slice(-2));
        assert.equal(cost, b.root_cost);
      }
    }
  });
