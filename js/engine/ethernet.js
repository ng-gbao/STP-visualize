export const FRAME_LIMIT = 30_000;

export function broadcast(sim, source) {
  const { q, stats } = sim;
  const delivered = new Set([source]);
  function send(p) {
    if (!p || p.state !== "forwarding" || q.halt) return;
    if (stats.sent >= FRAME_LIMIT) {
      q.halt = `Frame safety limit (${FRAME_LIMIT.toLocaleString("en-US")} transmissions). Restart to continue.`;
      return;
    }
    stats.sent++;
    const epoch = p.epoch;
    q.schedule(10, () => {
      if (p.epoch !== epoch) return;
      let r = p.peer,
        b = r.b;
      sim.log("Frame", source + " via " + p.b.id + " → " + b.id, {
        i: p.i,
        from: p.b.id,
        frame: true,
      });
      if (b.host) {
        if (delivered.has(b.id)) stats.duplicates++;
        else {
          stats.received++;
          delivered.add(b.id);
        }
        return;
      }
      if (!["learning", "forwarding"].includes(r.state)) return;
      let old = b.table[source];
      if (old && old !== r.num) {
        stats.flaps++;
        sim.log(
          "MAC",
          b.id + " learned " + source + " on P" + r.num + " instead of P" + old,
        );
      }
      b.table[source] = r.num;
      if (r.state === "forwarding")
        for (let next of b.ports) if (next !== r) send(next);
    });
  }
  send(sim.bridges[source]?.ports[0]);
}
