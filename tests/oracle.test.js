import test from "node:test";
import assert from "node:assert/strict";
import { Simulation } from "../js/engine/stp.js";
import { preset, names, link } from "../js/engine/model.js";
function oracle(s) {
  let { nodes, links } = s.model;
  let ids = nodes.map((n) => n.id),
    d = {};
  for (let a of ids) {
    d[a] = {};
    for (let b of ids) d[a][b] = a === b ? 0 : Infinity;
  }
  for (let { a, b, cost, down } of links) if (!down) d[a][b] = d[b][a] = cost;
  for (let k of ids)
    for (let a of ids)
      for (let b of ids) d[a][b] = Math.min(d[a][b], d[a][k] + d[k][b]);
  let rank = (id) =>
    nodes.find((n) => n.id === id).priority * 100 + Number(id.slice(1));
  let root = (a) =>
    ids.filter((b) => isFinite(d[a][b])).sort((x, y) => rank(x) - rank(y))[0];
  let cost = (a) => d[a][root(a)];
  let edges = 0;
  for (let id of ids) {
    let bridge = s.bridges[id],
      r = root(id);
    assert.equal(bridge.root, s.bridges[r].bid);
    assert.equal(bridge.cost, cost(id));
    let parent = ids
      .filter((k) =>
        links.some(
          (l) =>
            !l.down &&
            [l.a, l.b].includes(id) &&
            [l.a, l.b].includes(k) &&
            k !== id &&
            cost(k) + l.cost === cost(id),
        ),
      )
      .sort((a, b) => rank(a) - rank(b))[0];
    assert.equal(bridge.rp?.peer.b.id, parent);
    for (let p of bridge.ports) {
      let k = p.peer.b.id;
      let role = links[p.i].down
        ? "disabled"
        : parent === k
          ? "root"
          : cost(id) < cost(k) || (cost(id) === cost(k) && rank(id) < rank(k))
            ? "designated"
            : "alternate";
      assert.equal(p.role, role);
      assert.equal(
        p.state,
        role === "disabled"
          ? "disabled"
          : role === "alternate"
            ? "blocking"
            : "forwarding",
      );
      if (p.state === "forwarding" && p.peer.state === "forwarding") edges++;
    }
  }
  assert.equal(edges / 2, ids.length - new Set(ids.map(root)).size);
}
for (let name of names.slice(0, -1))
  test("graph oracle " + name, () => {
    let s = new Simulation(preset(name, false));
    s.q.run(90000);
    oracle(s);
    s.change("l0", { cost: 100 });
    s.q.run(180000);
    oracle(s);
    s.change("s3", { priority: 4096 });
    s.q.run(270000);
    oracle(s);
    for (let p of s.bridges.s3.ports) s.change("l" + p.i, { down: true });
    s.q.run(360000);
    oracle(s);
  });
test("20 switch ring and cache expiry", () => {
  let m = preset("Blank");
  for (let i = 1; i <= 20; i++) {
    m.nodes.push({ id: "s" + i, x: i * 100, y: 200, priority: 32768 });
    m.links.push(link("s" + i, "s" + ((i % 20) + 1)));
  }
  let s = new Simulation(m);
  s.q.run(90000);
  oracle(s);
  let pair = preset("Blank");
  pair.nodes = m.nodes.slice(0, 2);
  pair.links = m.links.slice(0, 1);
  let t = new Simulation(pair);
  t.q.run(100);
  t.advertise = () => {};
  t.q.run(19999);
  assert.equal(t.bridges.s2.cost, 19);
  t.q.run(20000);
  assert.equal(t.bridges.s2.cost, 0);
});
