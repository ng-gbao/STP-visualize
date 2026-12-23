import { preset } from "../engine/model.js";
import { canvas, draw, legend, viewport } from "../visualization/map.js";
const title = (s) => s.replaceAll("_", " ");
const label = (o) => o.experiment + " / " + o.run;
const options = (list) =>
  list.map((x) => `<option value="${x}">${title(x)}</option>`).join("");
const fixed = (n) => n.toFixed(3);
const bar = (name, val, max, units = "") =>
  `<div class="metric"><span>${name}</span><i style="width:${(100 * val) / max}%"></i><b>${val}${units}</b></div>`;
function compare(area, { python, ovs, capture, config }) {
  let rows = python
    .map((p) => {
      let group = ovs.filter(
        (o) => o.experiment === p.experiment && o.run !== "capture",
      );
      let times = group.map((o) => o.sampled_convergence_seconds);
      let mean = times.length
        ? times.reduce((a, b) => a + b, 0) / times.length
        : 0;
      let sd =
        times.length &&
        Math.sqrt(
          times.reduce((a, b) => a + (b - mean) ** 2, 0) / (times.length - 1),
        );
      let states = (ports) =>
        ["forwarding", "blocking", "disabled"]
          .map(
            (state) =>
              Object.values(ports).filter((x) => x.state === state).length,
          )
          .join(" / ");
      let tree = (o) => {
        let counts = ["forwarding", "blocking", "disabled"].map(
          (state) =>
            Object.values(o.ports).filter((p) => p.state === state).length,
        );
        return `<div class="stack">${counts.map((n) => `<i style="flex:${n}"></i>`).join("")}</div><div class="edges">${config.links.map(([edge]) => `<span class="${o.forwarding_links.includes(edge) ? "used" : ""}">${edge}</span>`).join("")}</div>`;
      };
      return `<section class="panel"><h3>${title(p.experiment)}</h3>${bar("Python", fixed(p.convergence_ms / 1000), 60, " s")}${group.map((o) => bar(o.run, fixed(o.sampled_convergence_seconds), 60, " s")).join("")}
<p>${group.length ? "OVS mean " + fixed(mean) + " s · sample SD " + fixed(sd) + " s" : "OVS data unavailable"}</p>
<h4>Forwarding / blocking / disabled</h4><p>Green links form the settled tree.</p>Python · ${states(p.ports)}<br>${tree(p)}${group.map((o) => `<div class="port">${o.run} · ${states(o.ports)}<br>${tree(o)}</div>`).join("")}</section>`;
    })
    .join("");
  area.innerHTML = `<h2>Convergence & connectivity</h2><p>Python measures simulated time to the last control or state change. OVS measures wall time to the first matching sample in a stable window spanning at least 4 s. Sequential polls are separated by a 1 s wait. Startup includes configuration. Timing differences alone cannot isolate a cause.</p>
<div class="cards">${rows}<section class="panel"><h3>Separate capture · s1-eth2</h3>${[
    ["Configuration", (p) => p.type === "Configuration"],
    ["TCN", (p) => p.type === "TCN"],
    ["No flags", (p) => p.flags === 0],
    ["TC", (p) => p.flags === 1],
    ["TC + TCA", (p) => p.flags === 129],
  ]
    .map(([n, f]) => bar(n, capture.filter(f).length, capture.length))
    .join(
      "",
    )}<p>Flags apply only to Configuration BPDUs. The first two advertise the requested 2 s Hello Time. The next 107 advertise 1 s. The cause remains unknown. Only one link was observed.</p></section>
<section class="panel"><h3>Post-convergence pings</h3>${ovs.map((o) => bar(title(label(o)), o.ping_probes * (1 - o.ping_loss_percent / 100), o.ping_probes, "/" + o.ping_probes)).join("")}<p>Directed pairs after convergence. Transient packet loss is unavailable.</p></section></div>`;
}
function pythonFrames(p, config) {
  let bridges = {},
    ports = {};
  for (let [id, n] of Object.entries(config.bridges)) {
    let b = p.before?.bridges[id],
      bid = b?.bridge_id || n.priority + "/" + n.mac;
    bridges[id] = [bid, b?.root_id || bid, b?.root_cost || 0];
  }
  for (let port of p.before?.ports || [])
    ports[port.bridge + "-eth" + port.port] = [port.role, port.state];
  let frames = [];
  for (let e of p.timeline) {
    let t = (e.time_ms - p.trigger_ms) / 1000;
    if (t !== frames.at(-1)?.t) {
      ports = structuredClone(ports);
      bridges = structuredClone(bridges);
      frames.push({ t, bridges, ports, events: [] });
    }
    let k = e.bridge + "-eth" + e.port;
    if (e.port) {
      ports[k] ??= ["disabled", "disabled"];
      ports[k][e.role ? 0 : 1] = e.role || e.state;
    }
    if (e.bridge_id) bridges[e.bridge][0] = e.bridge_id;
    if (e.root_id)
      bridges[e.bridge] = [bridges[e.bridge][0], e.root_id, e.root_cost];
    frames
      .at(-1)
      .events.push(
        (e.bridge || e.link) +
          (e.port ? " P" + e.port : "") +
          " · " +
          (e.role || e.state || e.root_id || e.bridge_id || "link down"),
      );
  }
  return frames;
}
export async function replay(area, sub) {
  let data = await (await fetch("./data/reference.json")).json();
  if (!area.isConnected) return;
  if (sub === "comparison") return compare(area, data);
  let ovs = sub === "ovs",
    list = ovs ? data.ovs : data.python,
    model = preset("ET4230");
  let scenarios = [...new Set(list.map((o) => o.experiment))];
  area.innerHTML = `<h2>${ovs ? "OVS Experimental Replay" : "Python Replay"}</h2><p>${ovs ? "Recorded wall-clock samples after the trigger. Raw roles may persist on disabled ports. Intermediate transitions between samples are unavailable." : "Simulated seconds from startup or the change at 90 s. Equal-time events are grouped. Packet traces and ping measurements are unavailable."}</p>
<div class="bar"><select aria-label="Scenario" id="scenario">${options(scenarios)}</select>${ovs ? '<select aria-label="Run" id="run"></select>' : ""}</div>
<div class="layout"><section class="panel workspace">${canvas}${legend}<input id="timeline" aria-label="Sample" type="range" min="0"><div class="bar"><button id="play" class="primary">Play</button><button id="prev">Previous</button><button id="next">Step</button><button id="reset">Reset</button><select id="rate" aria-label="Playback speed"><option>1</option><option>5</option><option selected>10</option><option>30</option></select>× <strong id="time"></strong></div><div id="summary"></div></section><aside class="panel" id="detail"></aside></div><section id="trace"></section><small>ET4230-STP · ${data.sha.slice(0, 12)} · SNAPSHOT V${data.version}</small>`;
  let $ = (id) => area.querySelector("#" + id),
    index = 0,
    frames,
    selected = "s1",
    timer;
  function pause() {
    clearTimeout(timer);
    $("play").textContent = "Play";
    timer = null;
  }
  function show(j) {
    index = Math.max(0, Math.min(j, frames.length - 1));
    let f = frames[index];
    $("timeline").value = index;
    $("time").textContent = f.t + " s";
    let ports = {},
      info = [];
    data.config.links.forEach(([name, a, x, b, y], i) => {
      for (let [id, num] of [
        [a, x],
        [b, y],
      ]) {
        let [role, state] = f.ports[id + "-eth" + num] || [
          "unknown",
          "unknown",
        ];
        ports[id + "-" + i] = { role, state };
        if (selected === id || selected === "l" + i)
          info.push(
            `<div class="port">${name} · ${id} P${num}<br><b>${role}</b> / ${state}</div>`,
          );
      }
    });
    let roots = Object.keys(f.bridges).filter(
      (k) => f.bridges[k][0] === f.bridges[k][1],
    );
    area.querySelector(".map").innerHTML = draw(model, ports, roots, selected);
    let b = f.bridges[selected];
    $("detail").innerHTML =
      `<h3>${b ? selected.toUpperCase() : "Link"} · ${index + 1}/${frames.length}</h3>${b ? "ID " + b[0] + "<br>Root " + b[1] + "<br>Cost " + b[2] : ""}${info.join("")}<h4>Changes at this point</h4>${
        (
          f.events ||
          Object.entries(f.ports)
            .filter(
              ([k, v]) => String(v) !== String(frames[index - 1]?.ports[k]),
            )
            .map(([k, v]) => k + " · " + v.join(" / "))
        ).join("<br>") || "No port change"
      }`;
  }
  function load() {
    pause();
    let o = list.find(
      (o) =>
        o.experiment === $("scenario").value &&
        (!ovs || o.run === $("run").value),
    );
    frames = ovs ? o.samples : pythonFrames(o, data.config);
    $("timeline").max = frames.length - 1;
    show(0);
    $("summary").innerHTML =
      `<h3>Settled result · ${fixed(ovs ? o.sampled_convergence_seconds : o.convergence_ms / 1000)} s</h3>Root ${o.root_id}<br>Tree · ${o.forwarding_links.join(" · ")}<br>${ovs ? "Post-convergence pings · " + o.ping_probes + " probes · " + o.ping_loss_percent + "% loss" : "Connectivity restored at " + o.connectivity_restoration_ms + " ms · " + (o.loop_free ? "loop-free" : "loop detected")}`;
    $("trace").innerHTML =
      o.run === "capture"
        ? `<details class="panel"><summary>117 BPDUs · separate clock from first packet on s1-eth2</summary>${data.capture.map((p, i) => `<div class="mono">#${i + 1} · ${p.t} s · ${p.type} · ${p.hello ? "Hello " + p.hello + " s · flags 0x" + p.flags.toString(16).padStart(2, "0") : "flags unavailable"}</div>`).join("")}</details>`
        : "";
  }
  function scenario() {
    if (ovs)
      $("run").innerHTML = options(
        list
          .filter((o) => o.experiment === $("scenario").value)
          .map((o) => o.run),
      );
    load();
  }
  function play() {
    if (index === frames.length - 1) return pause();
    $("play").textContent = "Pause";
    timer = setTimeout(
      () => {
        show(index + 1);
        play();
      },
      (1000 * (frames[index + 1].t - frames[index].t)) / +$("rate").value,
    );
  }
  $("scenario").onchange = scenario;
  if (ovs) $("run").onchange = load;
  $("play").onclick = () => {
    if (timer) return pause();
    if (index === frames.length - 1) show(0);
    play();
  };
  $("prev").onclick = () => {
    pause();
    show(index - 1);
  };
  $("next").onclick = () => {
    pause();
    show(index + 1);
  };
  $("reset").onclick = () => {
    pause();
    show(0);
  };
  $("timeline").oninput = (e) => {
    pause();
    show(+e.target.value);
  };
  viewport(area.querySelector(".map"), model, (id) => {
    selected = id;
    show(index);
  });
  scenario();
  return pause;
}
