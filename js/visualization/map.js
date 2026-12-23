const color = {
  forwarding: "#46e3ae",
  blocking: "#ff708a",
  disabled: "#737c92",
  learning: "#ffca5c",
  listening: "#ffa650",
  unknown: "#8496b6",
};
export const legend =
  '<div class="legend">' +
  Object.entries(color)
    .slice(0, 5)
    .map(([s, c]) => `<span style="--c:${c}">${s}</span>`)
    .join("") +
  "</div>";
const device = (host) =>
  host
    ? `<rect x="-27" y="-23" width="54" height="37" rx="5" fill="#172d4a" stroke="#86caff" stroke-width="2"/><path stroke="#86caff" stroke-width="4" d="M0 14v8m-14 0h28"/>`
    : `
<path d="M-43 -7L-26 -27H27L43 -7V15L39 19H-39L-43 15Z" fill="#224f91" stroke="#78ccff" stroke-width="1.5"/>
<rect x="-43" y="-7" width="86" height="26" rx="4" fill="#102e57" stroke="#78ccff" stroke-width="1.5"/>
<path d="M-18 -14h29l-5 -4m12 -3h-29l5 4" stroke="white" stroke-width="2" fill="none"/>
${Array.from({ length: 6 }, (_, i) => `<rect x="${i * 10 - 36}" y="1" width="7" height="9" rx="1" fill="#061427" stroke="#7ab1ec"/>`).join("")}<circle cx="32" cy="6" r="3" fill="#57ffc3"/>`;
export function draw(
  { nodes, links },
  ports = {},
  roots = [],
  selected = "",
  hero = false,
) {
  const get = (id) => nodes.find((n) => n.id === id);
  return (
    links
      .map(({ a, b }, i) => {
        let A = get(a),
          B = get(b),
          dx = B.x - A.x,
          dy = B.y - A.y;
        let states = [a, b].map(
          (id) => ports[id + "-" + i]?.state || "unknown",
        );
        let block = states.some((s) => ["disabled", "blocking"].includes(s));
        return `<g data-id="l${i}" class="wire"><path d="M${A.x} ${A.y}l${dx} ${dy}" stroke="transparent" stroke-width="20"/><path d="M${A.x} ${A.y}l${dx} ${dy}" stroke="${selected === "l" + i ? "white" : block ? color[states.find((s) => ["disabled", "blocking"].includes(s))] : states.every((s) => s === "forwarding") ? "#3cc69e" : "#5382b5"}" stroke-width="3" stroke-dasharray="${block ? "8 7" : "none"}"/>
${states
  .map((s, k) => {
    let t = Math.min(0.4, 1 / Math.max(Math.abs(dx) / 55, Math.abs(dy) / 68));
    if (k) t = 1 - t;
    return `<circle cx="${A.x + t * dx}" cy="${A.y + t * dy}" r="7" fill="${color[s]}" stroke="#091424" stroke-width="2"/>`;
  })
  .join("")}
${hero && !block ? `<circle r="6" fill="#70edff"><animateMotion dur="${2 + i * 0.17}s" repeatCount="indefinite" path="M${A.x} ${A.y}L${B.x} ${B.y}"/></circle>` : ""}</g>`;
      })
      .join("") +
    nodes
      .map(
        ({ id, x, y }) =>
          `<g transform="translate(${x} ${y})" data-id="${id}">${selected === id ? '<rect x="-49" y="-33" width="98" height="59" rx="8" fill="#49ceff30" stroke="#61dcff"/>' : ""}${device(id.startsWith("h"))}<text y="44">${id.toUpperCase()}</text>${roots.includes(id) ? '<rect x="-34" y="-57" width="68" height="23" rx="7" fill="#103c50" stroke="#4ddcff"/><text y="-40" style="fill:#62eaff;font-size:14px">ROOT</text>' : ""}</g>`,
      )
      .join("")
  );
}
export function viewport(el, model, select, move) {
  let box = [0, 0, 720, 480],
    drag;
  function apply() {
    el.setAttribute("viewBox", box.join(" "));
  }
  function zoom(f) {
    box[0] += (box[2] * (1 - f)) / 2;
    box[1] += (box[3] * (1 - f)) / 2;
    box[2] *= f;
    box[3] *= f;
    apply();
  }
  function fit() {
    let xs = model.nodes.map((n) => n.x),
      ys = model.nodes.map((n) => n.y);
    if (xs.length) {
      let x = Math.min(...xs),
        y = Math.min(...ys);
      box = [
        x - 85,
        y - 80,
        Math.max(...xs) - x + 170,
        Math.max(...ys) - y + 150,
      ];
    } else box = [0, 0, 720, 480];
    apply();
  }
  fit();
  el.nextElementSibling.onclick = (e) => {
    let z = e.target.dataset.zoom;
    if (z) z === "fit" ? fit() : zoom(+z);
  };
  el.onpointerdown = (e) => {
    let id = e.target.closest("[data-id]")?.dataset.id;
    drag = { id, x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
  };
  el.onpointermove = (e) => {
    if (!drag) return;
    let scale = el.getScreenCTM().a,
      dx = (e.clientX - drag.x) / scale,
      dy = (e.clientY - drag.y) / scale;
    if (!dx && !dy) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    let n = model.nodes.find((n) => n.id === drag.id);
    if (n && move) {
      n.x = Math.max(-3000, Math.min(3000, n.x + dx));
      n.y = Math.max(-3000, Math.min(3000, n.y + dy));
      move();
    } else if (!drag.id) {
      box[0] -= dx;
      box[1] -= dy;
      apply();
    }
  };
  el.onpointerup = () => {
    if (drag?.id) select(drag.id);
    drag = null;
  };
  el.onpointercancel = () => (drag = null);
}
export const canvas =
  '<div class="grid"><svg class="map" aria-label="Network topology"></svg><div class="zoom"><button data-zoom=".8">+</button><button data-zoom="1.25">−</button><button data-zoom="fit">Fit</button></div></div>';
// Separate overlay keeps animations alive when a new batch updates the graph.
export function animatePackets(layer, model, batch) {
  for (let { i, from, frame } of batch) {
    if (
      layer.childElementCount >= 24 ||
      layer.querySelector('[data-link="' + i + '"]')
    )
      continue;
    let { a, b } = model.links[i];
    let start = model.nodes.find((n) => n.id === from),
      end = model.nodes.find((n) => n.id === (from === a ? b : a));
    let marker = document.createElementNS("http://www.w3.org/2000/svg", "g");
    marker.dataset.link = i;
    marker.innerHTML = frame
      ? '<rect x="-8" y="-6" width="16" height="12" rx="2" stroke="#563c08" fill="#ffca5c"/>'
      : '<circle r="7" fill="#70edff" stroke="#102744"/>';
    layer.append(marker);
    let animation = marker.animate(
      [start, end].map(({ x, y }) => ({
        transform: "translate(" + x + "px," + y + "px)",
      })),
      550,
    );
    animation.onfinish = () => marker.remove();
  }
}
