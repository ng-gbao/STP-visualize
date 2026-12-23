import { lab } from "../lab.js";
import { preset, names, validate, link } from "../engine/model.js";
const key = "stp-lab-v1";
export function mount(main) {
  main.innerHTML = `<small>NETWORK EDITOR</small><h2>Interactive Sandbox</h2>
<p>Drag devices to move them. Select a device or cable to edit it. Structural edits and timer changes restart the clock.</p>
<section class="panel"><div class="bar"><select aria-label="Preset" id="preset">${names.map((n) => "<option>" + n + "</option>").join("")}</select><button id="load">Load preset</button><button id="switch">+ Switch</button><button id="addhost">+ Host</button><button id="connect">Connect</button><button id="mode"></button><button id="clear">Reset</button></div>
<div class="bar"><details><summary>Shared timers (ms)</summary><form class="bar">${["Hello", "Max Age", "Forward Delay"].map((n, i) => `<label>${n} <input type="number" required min="${[1000, 6000, 4000][i]}" max="${[10000, 40000, 30000][i]}"></label>`).join("")}<button>Apply timers</button></form></details>
<button id="export">Export JSON</button><label class="button">Import JSON<input id="file" type="file" accept=".json" hidden></label></div>
<div id="error" class="error" role="alert"></div></section><div id="lab"></div>`;
  let $ = (id) => main.querySelector("#" + id),
    stop,
    current,
    connecting = false,
    first;
  let error = (msg) => ($("error").textContent = msg);
  function guard(fn) {
    try {
      error("");
      fn();
    } catch (e) {
      error(e.message);
    }
  }
  function save(m) {
    current = m;
    try {
      localStorage.setItem(key, JSON.stringify(m));
    } catch {
      error("Browser storage unavailable. Export to save.");
    }
  }
  function load(m, id) {
    validate(m);
    stop?.();
    save(m);
    connecting = false;
    first = null;
    $("connect").textContent = "Connect";
    $("mode").textContent = m.stp ? "STP ON" : "STP OFF";
    let form = main.querySelector("form");
    let keys = ["hello", "max_age", "forward_delay"];
    keys.forEach((k, i) => (form.elements[i].value = m.timers[k]));
    form.onsubmit = (e) => {
      e.preventDefault();
      guard(() =>
        load({
          ...current,
          timers: Object.fromEntries(
            keys.map((k, i) => [k, +form.elements[i].value]),
          ),
        }),
      );
    };
    stop = lab($("lab"), m, {
      editor: { selected: id || m.nodes[0]?.id || "", save, select, edit },
    });
  }
  function select(id, m) {
    save(m);
    if (!connecting) return false;
    if (id[0] === "l") {
      error("Choose a device.");
      return true;
    }
    if (!first) {
      first = id;
      error("From " + first + " · Choose a second device.");
      return true;
    }
    guard(() =>
      load(
        { ...m, links: [...m.links, link(first, id)] },
        "l" + m.links.length,
      ),
    );
    return true;
  }
  function edit(el, id, m, change) {
    current = m;
    let isLink = id.startsWith("l"),
      idx = +id.slice(1),
      node = isLink ? m.links[idx] : m.nodes.find((n) => n.id === id);
    if (!node) {
      el.innerHTML = "";
      return;
    }
    let field = isLink ? "cost" : "priority";
    el.innerHTML = `<div class="bar">${id.startsWith("h") ? "" : `<label>${isLink ? "Path cost" : "Bridge priority"} <input type="number" value="${node[field]}" step="${isLink ? 1 : 4096}"></label><button id="apply">Apply</button>`}${isLink ? `<button id="failure">${node.down ? "Restore link" : "Fail link"}</button>` : ""}<button id="remove">Remove</button></div>`;
    if ($("apply"))
      $("apply").onclick = () =>
        guard(() => change({ [field]: +el.querySelector("input").value }));
    if (isLink)
      $("failure").onclick = () => guard(() => change({ down: !node.down }));
    $("remove").onclick = () =>
      guard(() =>
        load({
          ...m,
          nodes: m.nodes.filter((n) => n.id !== id),
          links: m.links.filter((l, i) =>
            isLink ? i !== idx : l.a !== id && l.b !== id,
          ),
        }),
      );
  }
  $("connect").onclick = () => {
    connecting = !connecting;
    first = null;
    $("connect").textContent = connecting ? "Cancel" : "Connect";
    error(connecting ? "Choose the first device." : "");
  };
  function add(type) {
    guard(() => {
      let n = 1;
      while (current.nodes.some((d) => d.id === type + n)) n++;
      let id = type + n,
        x,
        y;
      for (let j = 0; j < 100; j++) {
        x = 90 + 145 * (j % 5);
        y = 85 + 155 * Math.floor(j / 5);
        if (
          !current.nodes.some(
            (d) => Math.abs(x - d.x) < 110 && Math.abs(y - d.y) < 120,
          )
        )
          break;
      }
      load(
        {
          ...current,
          nodes: [...current.nodes, { id, x, y, priority: 32768 }],
        },
        id,
      );
    });
  }
  $("switch").onclick = () => add("s");
  $("addhost").onclick = () => add("h");
  $("load").onclick = () => guard(() => load(preset($("preset").value)));
  $("mode").onclick = () =>
    guard(() => load({ ...current, stp: !current.stp }));
  $("clear").onclick = () =>
    guard(() => {
      $("preset").value = "Triangle";
      load(preset());
    });
  $("file").onchange = async (e) => {
    let f = e.target.files[0];
    if (!f) return;
    e.target.value = "";
    if (f.size > 100000) return error("File exceeds 100 KB");
    try {
      let m = JSON.parse(await f.text());
      guard(() => load(m));
    } catch {
      error("Invalid JSON");
    }
  };
  $("export").onclick = () => {
    let a = document.createElement("a");
    a.download = "topology.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(current, null, 2)], {
        type: "application/json",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  try {
    load(validate(JSON.parse(localStorage.getItem(key))));
  } catch {
    load(preset());
  }
  return () => stop?.();
}
