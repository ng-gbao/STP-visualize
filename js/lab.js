import { FRAME_LIMIT } from "./engine/ethernet.js";
import { Simulation } from "./engine/stp.js";
import {
  canvas,
  draw,
  legend,
  viewport,
  animatePackets,
} from "./visualization/map.js";
import { inspect } from "./visualization/inspect.js";
export function lab(el, model, { steps, toggle, shape, editor }) {
  let selected = editor?.selected || "s3",
    s,
    interval,
    actions = [],
    base = structuredClone(model),
    last = 0;
  let $ = (key) => el.querySelector("#" + key);
  let limit = steps ? 70010 : 180000;
  if (steps) actions.push({ t: 40000, id: "l0", patch: { down: true } });
  el.innerHTML = `<div class="layout"><section class="workspace panel"><div class="bar"><small>LIVE SIMULATION</small>${toggle ? `<select id="shape" aria-label="Network"><option>Triangle</option><option>Mesh</option></select><button id="toggle">STP ${model.stp ? "ON" : "OFF"}</button>` : ""}<strong id="time"></strong></div>
${canvas}${legend}<div id="lesson"></div>
<input id="timeline" aria-label="Simulation time" type="range" min="0" max="${limit}" step="10">
<div class="bar"><button id="play" class="primary">Play</button><button id="previous">Previous</button><button id="step">Step</button><button id="reset">${editor ? "Restart" : "Reset"}</button>
<select id="speed" aria-label="Speed">${[0.05, 0.1, 1, 5, 10, 30].map((n) => `<option value="${n}">${n}×</option>`).join("")}</select></div>
${steps ? "" : '<div class="bar"><select aria-label="Source" id="host"></select><button id="send">Send broadcast</button><span id="stats"></span></div>'}
<div id="notice" role="status"></div>
<details><summary>Simulation limits</summary>Cyan markers show BPDUs. Gold squares show Ethernet frames. 10 ms propagation. Up to ${FRAME_LIMIT.toLocaleString("en-US")} frame transmissions, 12,000 queued events and 50,000 operations per advance. Last 500–600 events retained. Animation groups up to 24 packets, one marker per link. Frame limits are safety stops, not a TTL. Drag the background to pan.</details></section>
<aside class="panel"><div id="edit"></div><div id="inspect"></div></aside></div>
<section class="panel log"><div class="bar"><h3>Event log</h3><input id="filter" placeholder="Filter by type or device"></div><div id="rows"></div></section>`;
  $("speed").value = steps ? 5 : toggle ? 0.1 : 1;
  if (toggle) {
    $("shape").value = shape;
    $("shape").onchange = (e) => toggle(e.target.value, model.stp);
    $("toggle").onclick = () => toggle(shape, !model.stp);
  }
  function pause() {
    clearInterval(interval);
    interval = null;
    $("play").textContent = "Play";
  }
  function play() {
    if (interval) return pause();
    if (s.now >= limit) seek(0);
    $("play").textContent = "Pause";
    interval = setInterval(
      () => advance(Math.min(limit, s.now + 100 * Number($("speed").value))),
      100,
    );
  }
  function action(a) {
    if (a.patch) s.change(a.id, a.patch);
    else s.send(a.id);
  }
  function advance(t) {
    const from = s.now;
    for (let a of actions)
      if (a.t > from && a.t <= t) {
        s.q.run(a.t);
        if (!s.q.halt) action(a);
        if (editor && a.patch) edit();
      }
    s.q.run(t);
    if (s.q.halt || s.now >= limit) pause();
    render();
  }
  function seek(t) {
    el.querySelector(".packets")?.replaceChildren();
    pause();
    s = new Simulation(structuredClone(base));
    last = 0;
    for (let a of actions) if (!a.t) action(a);
    advance(t);
    edit();
  }
  function log() {
    let query = $("filter").value.toLowerCase();
    $("rows").innerHTML = s.events
      .filter((e) => (e.type + " " + e.text).toLowerCase().includes(query))
      .slice(-80)
      .reverse()
      .map(
        (e) =>
          `<div>${(e.t / 1000).toFixed(3)} s &nbsp; <b>${e.type}</b> &nbsp; ${e.text}</div>`,
      )
      .join("");
  }
  function render() {
    let roots = s.model.stp
      ? Object.values(s.bridges)
          .filter((b) => !b.host && b.root === b.bid)
          .map((b) => b.id)
      : [];
    let packets = s.events
      .filter((e) => e.packet && e.t > last)
      .slice(-24)
      .map((e) => e.packet);
    last = s.now;
    let svg = el.querySelector(".map");
    let scene = svg.querySelector(".scene");
    if (!scene) {
      svg.innerHTML =
        '<g class="scene"></g><g class="packets" pointer-events="none"></g>';
      scene = svg.firstElementChild;
    }
    scene.innerHTML = draw(model, s.ports, roots, selected);
    animatePackets(svg.lastElementChild, model, packets);
    $("inspect").innerHTML = inspect(s, selected);
    $("timeline").value = s.now;
    $("time").textContent = (s.now / 1000).toFixed(3) + " s";
    $("notice").textContent = s.q.halt;
    if (steps) {
      let i = steps.findLastIndex(([t]) => s.now >= t);
      $("lesson").innerHTML =
        "<b>" + (i + 1) + " / " + steps.length + "</b> &nbsp; " + steps[i][1];
    } else {
      let { sent, received, duplicates, flaps } = s.stats;
      $("stats").textContent =
        `${sent} sent · ${received} received · ${duplicates} duplicates · ${flaps} MAC flaps`;
    }
    log();
  }
  function edit() {
    editor?.edit($("edit"), selected, s.model, (patch) => {
      pause();
      s.change(selected, patch);
      actions = actions.filter((a) => a.t <= s.now);
      actions.push({ t: s.now, id: selected, patch });
      editor.save(s.model);
      render();
      edit();
    });
  }
  $("filter").oninput = log;
  $("play").onclick = play;
  $("timeline").oninput = (e) => seek(+e.target.value);
  $("previous").onclick = () =>
    seek(
      steps
        ? steps.findLast(([t]) => t < s.now)?.[0] || 0
        : Math.max(0, s.now - 10),
    );
  $("step").onclick = () => {
    pause();
    advance(
      Math.min(
        limit,
        steps
          ? steps.find(([t]) => t > s.now)?.[0] || limit
          : (s.q.items[0]?.t ?? s.now + 10),
      ),
    );
    edit();
  };
  $("reset").onclick = () => {
    if (editor) {
      editor.save(s.model);
      base = structuredClone(s.model);
      actions = [];
    } else if (!steps) actions = [];
    seek(0);
  };
  if (!steps) {
    let hosts = model.nodes.filter((n) => n.id[0] === "h");
    $("host").innerHTML = hosts
      .map((n) => "<option>" + n.id + "</option>")
      .join("");
    $("send").disabled = !hosts.length;
    $("send").onclick = () => {
      let id = $("host").value,
        p = s.bridges[id].ports[0];
      if (!p?.up || p.peer.state !== "forwarding") {
        pause();
        $("notice").textContent =
          "Connect a host and wait for its switch port to forward.";
        return;
      }
      actions = actions.filter((a) => a.t <= s.now);
      let a = { t: s.now, id };
      actions.push(a);
      action(a);
      if (!interval) play();
    };
  }
  viewport(
    el.querySelector(".map"),
    model,
    (id) => {
      if (editor?.select(id, s.model)) return;
      selected = id;
      render();
      edit();
    },
    editor
      ? () => {
          for (let n of model.nodes)
            for (let m of [s.model, base])
              Object.assign(
                m.nodes.find((x) => x.id === n.id),
                { x: n.x, y: n.y },
              );
          editor.save(s.model);
          render();
        }
      : null,
  );
  seek(toggle && model.stp ? 30000 : 0);
  return pause;
}
