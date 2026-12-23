import { mac } from "../engine/model.js";
import { fields } from "../engine/stp.js";
export function inspect(s, id) {
  let b = s.bridges[id];
  if (!b) {
    let link = s.model.links[+id.slice(1)];
    return link
      ? `<h3>${link.a} ↔ ${link.b}</h3>Cost ${link.cost} · ${link.down ? "Down" : "Up"}` +
          [link.a, link.b]
            .map((n) => port(s.ports[n + "-" + id.slice(1)]))
            .join("")
      : "Select a switch, host or link.";
  }
  if (b.host) return "<h3>" + id + "</h3>" + mac(id) + " · Host";
  let [winner, other] = b.options;
  let fmt = (v) =>
    v
      .map((x, i) =>
        i === 0 || i === 2 ? x.slice(0, 5) + "/" + x.slice(-2) : x,
      )
      .join(" · ");
  let table = Object.entries(b.table)
    .map(([h, num]) => mac(h) + " → P" + num)
    .join("<br>");
  return `<h3>${id.toUpperCase()} · Bridge</h3><div class="mono">ID &nbsp; ${b.bid}<br>Root ${s.model.stp ? b.root : "STP off"}<br>Cost ${b.cost} · ${b.rp ? "Root port P" + b.rp.num : "No root port"}</div>${other ? `<h4>BPDU comparison</h4>Root / cost / sender / TX / RX<br>IDs show priority and last MAC byte.<div class="mono">${b.options.map(fmt).join("<br>")}</div>First beats second by <b>${fields[winner.findIndex((v, i) => v !== other[i])]}</b>.` : ""}<h4>Ports · role / state</h4>${b.ports.map(port).join("")}<h4>MAC table</h4>${table || "No learned addresses"}`;
}
function port(p) {
  return `<div class="port">${p.b.id} P${p.num} → ${p.peer.b.id} · ${p.cost}<br><b>${p.role}</b> / ${p.state}${p.rx ? `<div class="mono">BPDU · Root ${p.rx.v[0]}<br>Cost ${p.rx.v[1]} · TX P${p.rx.v[3]}<br>Sender ${p.rx.v[2]}<br>Expires ${p.rx.expiry} ms${designated(p)}</div>` : ""}</div>`;
}
function designated(p) {
  if (!p.rx || p.role === "root") return "";
  let a = [p.b.root, p.b.cost, p.b.bid, p.num],
    b = p.rx.v;
  let decisive = a.findIndex((x, i) => x !== b[i]);
  return decisive < 0
    ? ""
    : "<br>Designated election · " +
        (p.role === "alternate" ? "peer" : "local") +
        " wins by " +
        fields[decisive];
}
