import { lab } from "../lab.js";
import { preset } from "../engine/model.js";
const lessons = {
  "broadcast-storm": "Broadcast storm",
  "stp-solution": "STP solution",
  algorithm: "Algorithm walkthrough",
  python: "Python replay",
  ovs: "OVS replay",
  comparison: "Comparison",
};
const steps = [
  [
    0,
    "Every bridge starts as its own root. Designated ports listen while the first BPDUs travel.",
  ],
  [
    10,
    "Each link delivers its first BPDUs. S1 wins by the lowest MAC at equal priority. S3 selects P1 at cost 19.",
  ],
  [
    20,
    "S2 and S3 both reach S1 at cost 19. On their shared link S2 wins designated by sender ID. S3 P2 blocks.",
  ],
  [
    15000,
    "One Forward Delay has elapsed. Learning ports can record sources but cannot yet forward frames.",
  ],
  [
    30000,
    "A second Forward Delay opens the tree. Only links with two forwarding endpoints carry data.",
  ],
  [
    40000,
    "The S1–S2 link fails. Both ports disable and S2 loses its root path.",
  ],
  [
    40010,
    "S3 P2 becomes designated and starts listening. It advertises its route to S1.",
  ],
  [40020, "S2 chooses S3 as parent. Path cost is now 19 + 19 = 38."],
  [
    55010,
    "S3 P2 enters Learning. The control path is ready but data still waits.",
  ],
  [
    70010,
    "S3 P2 forwards. The backup path now carries traffic between S1 and S2.",
  ],
];
export async function mount(main, sub) {
  let list = Object.keys(lessons),
    i = list.indexOf(sub);
  main.innerHTML =
    '<small>LEARN & EXPLORE &nbsp; / &nbsp; IEEE 802.1D</small><div class="tabs">' +
    list
      .map(
        (key, j) =>
          `<a class="${i === j ? "active" : ""}" href="#learn/${key}">0${j + 1} &nbsp;${lessons[key]}</a>`,
      )
      .join("") +
    '</div><article></article><div class="bar pager">' +
    (i > 0 ? `<a href="#learn/${list[i - 1]}">← Previous lesson</a>` : "") +
    (i < 5
      ? `<a href="#learn/${list[i + 1]}">Next · ${lessons[list[i + 1]]} →</a>`
      : "") +
    "</div>";
  let area = main.querySelector("article");
  if (i < 0) {
    area.innerHTML =
      '<h2>Follow a frame through a Layer 2 network</h2><p>Start with a loop, discover how bridges break it, then check the predictions against a real lab.</p><div class="cards">' +
      [
        "Send a frame into a triangle and watch copies multiply.",
        "Keep every cable and change which ports forward.",
        "Step through elections, timers and a failed uplink.",
        "Replay six discrete-event experiments.",
        "Inspect sampled switch ports and captured BPDUs.",
        "Compare convergence, forwarding trees and reachability.",
      ]
        .map(
          (text, j) =>
            `<a class="card" href="#learn/${list[j]}"><small>0${j + 1}</small><h2>${lessons[list[j]]}</h2><p>${text}</p><b>Explore →</b></a>`,
        )
        .join("") +
      "</div>";
    return;
  }
  if (i >= 3) {
    const { replay } = await import("./replay.js");
    return replay(area, sub);
  }
  let shape =
      i === 1
        ? sessionStorage.getItem("storm-shape") || "Triangle"
        : "Triangle",
    on = i !== 0,
    stop;
  function load() {
    let m = preset(shape, i !== 2);
    m.stp = on;
    area.innerHTML = `<h2>${lessons[sub]}</h2><p>${["Broadcasts flood out every other forwarding port. Ethernet has no hop limit. Returning copies move the learned source between ports. Try Mesh for multiple loops.", "The cables stay connected. STP blocks a redundant endpoint on each extra path. Send the same frame in both modes and compare duplicates.", "A configuration BPDU advertises a root, cost and sender. Add the receiving port cost, then compare root ID, total cost, sender ID, sender port and local port in order. Lower wins. Select a switch to inspect the decision."][i]}</p><div id="lab"></div>`;
    stop = lab(area.querySelector("#lab"), m, {
      steps: i === 2 ? steps : null,
      toggle:
        i !== 2
          ? (name, stp) => {
              stop();
              shape = name;
              sessionStorage.setItem("storm-shape", name);
              on = stp;
              load();
            }
          : null,
      shape,
    });
  }
  load();
  return () => stop?.();
}
