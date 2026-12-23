export const timers = { hello: 2000, max_age: 20000, forward_delay: 15000 };
export function validate(m) {
  const ok = (cond, msg) => {
    if (!cond) throw Error(msg);
  };
  const int = (n, l, h) => Number.isInteger(n) && n >= l && n <= h;
  const {
    nodes,
    links,
    stp,
    timers: { hello: h, max_age: a, forward_delay: f },
  } = m;
  ok(
    int(h, 1000, 10000) &&
      int(a, 6000, 40000) &&
      int(f, 4000, 30000) &&
      2 * (h + 1000) <= a &&
      a <= 2 * (f - 1000),
    "Invalid timers. Require 2 × (Hello + 1000) ≤ Max Age ≤ 2 × (Delay − 1000).",
  );
  ok(
    Array.isArray(nodes) &&
      nodes.length <= 40 &&
      Array.isArray(links) &&
      links.length <= 210 &&
      typeof stp === "boolean",
    "Invalid topology",
  );
  const ids = new Set(),
    hosts = new Set(),
    edges = new Set();
  for (let { id, x, y, priority } of nodes) {
    ok(
      typeof id === "string" &&
        /^[sh]([1-9]|1\d|20)$/.test(id) &&
        !ids.has(id) &&
        [x, y].every((v) => Number.isFinite(v) && Math.abs(v) <= 3000),
      "Invalid device or position (20 per type)",
    );
    if (id[0] === "s")
      ok(
        int(priority, 0, 61440) && priority % 4096 === 0,
        "Priority must be 0–61440 in steps of 4096",
      );
    ids.add(id);
  }
  for (let { a, b, cost, down } of links) {
    let key = [a, b].sort().join("-");
    ok(
      ids.has(a) &&
        ids.has(b) &&
        a !== b &&
        !edges.has(key) &&
        !(a[0] === "h" && b[0] === "h"),
      "Choose two different, unconnected devices including a switch",
    );
    ok(
      int(cost, 1, 200000000) && typeof down === "boolean",
      "Cost must be 1–200000000 and down must be boolean",
    );
    edges.add(key);
    for (let id of [a, b])
      if (id[0] === "h") {
        ok(!hosts.has(id), "Hosts have one interface");
        hosts.add(id);
      }
  }
  return m;
}
export const link = (a, b, cost = 19) => ({ a, b, cost, down: false });
export const names = [
  "Triangle",
  "Square",
  "Ring",
  "Mesh",
  "Tree",
  "Redundant network",
  "ET4230",
  "Blank",
];
export function preset(name = "Triangle", hosts = true) {
  let i = names.indexOf(name),
    count = [3, 4, 6, 4, 7, 5, 5, 0][i];
  let points =
    i === 4
      ? [
          [360, 75],
          [200, 210],
          [520, 210],
          [110, 370],
          [260, 370],
          [460, 370],
          [610, 370],
        ]
      : i === 5 || i === 6
        ? [
            [360, 70],
            [180, 210],
            [540, 210],
            [180, 405],
            [540, 405],
          ]
        : null;
  let nodes = Array.from({ length: count }, (_, j) => {
    let angle = (2 * Math.PI * j) / count + (count === 4 ? Math.PI / 4 : 0);
    let [x, y] = points?.[j] || [
      360 + 220 * Math.sin(angle),
      240 - 165 * Math.cos(angle),
    ];
    return { id: "s" + (j + 1), priority: 32768, x, y };
  });
  let links = [
    "12 13 23",
    "12 23 34 41",
    "12 23 34 45 56 61",
    "12 23 34 41 13 24",
    "12 13 24 25 36 37",
    "12 13 23 24 35 45",
    "12 13 23 24 25 34 35 45",
    "",
  ][i]
    .split(" ")
    .filter(Boolean)
    .map(([a, b]) => link("s" + a, "s" + b));
  if (hosts && count && i !== 6) {
    let left = nodes.reduce((a, b) => (a.x < b.x ? a : b)),
      right = nodes.reduce((a, b) => (a.x > b.x ? a : b));
    nodes.push(
      { id: "h1", x: left.x - 135, y: left.y },
      { id: "h2", x: right.x + 135, y: right.y },
    );
    links.push(link(left.id, "h1"), link(right.id, "h2"));
  }
  return { nodes, links, stp: true, timers: { ...timers } };
}
export const mac = (id) =>
  (id[0] === "h" ? "06" : "02") +
  ":00:00:00:00:" +
  Number(id.slice(1)).toString(16).padStart(2, "0");
