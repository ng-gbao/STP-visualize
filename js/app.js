import { draw } from "./visualization/map.js";
const main = document.querySelector("main");
function home() {
  let nodes = [
    [330, 100],
    [135, 255],
    [525, 255],
    [330, 410],
  ].map(([x, y], i) => ({ x, y, id: "s" + (i + 1) }));
  let links = ["12", "13", "24", "34", "23"].map(([a, b]) => ({
    a: "s" + a,
    b: "s" + b,
  }));
  let ports = {};
  links.forEach(({ a, b }, i) => {
    ports[a + "-" + i] = { state: "forwarding" };
    ports[b + "-" + i] = { state: i > 2 ? "blocking" : "forwarding" };
  });
  main.innerHTML = `<section class="hero"><div><small>IEEE 802.1D &nbsp; / &nbsp; CLASSIC STP</small><h1>Spanning Tree<br><span>Protocol</span></h1><p>See how switches prevent Layer 2 loops. Follow BPDU exchanges, watch a root bridge emerge and explore how a network recovers from failure.</p></div><div class="grid preview"><small>ILLUSTRATIVE ANIMATION</small><svg viewBox="0 0 660 480">${draw({ nodes, links }, ports, ["s1"], "", true)}</svg><div class="legend"><span style="--c:#46e3ae">Forwarding</span><span style="--c:#ff708a">Blocking</span><span style="--c:#70edff">BPDU</span></div></div></section>
<section class="cards">${[
    [
      "learn",
      "Learn & Explore",
      "Trace a broadcast storm, walk through STP elections and compare real lab results.",
      "Start learning",
      "M3 5Q9 3 12 6Q15 3 21 5V19Q15 17 12 20Q9 17 3 19ZM12 6V20",
    ],
    [
      "sandbox",
      "Interactive Sandbox",
      "Build a topology, tune bridge priorities and break links in a live simulation.",
      "Open sandbox",
      "M3 3H9V9H3ZM15 3H21V9H15ZM9 15H15V21H9ZM6 9V12H18V9M12 12V15",
    ],
  ]
    .map(
      ([url, title, body, cta, path]) =>
        `<a class="card" href="#${url}"><svg width="28" height="28" viewBox="0 0 24 24"><path d="${path}" stroke="currentColor" fill="none" stroke-width="1.7"/></svg><h2>${title}</h2><p>${body}</p><b>${cta} &nbsp; →</b></a>`,
    )
    .join("")}</section>`;
}
let cleanup;
async function route() {
  cleanup?.();
  window.scrollTo(0, 0);
  let [, page, sub] = location.hash.match(/^#(\w+)(?:\/(.*))?$/) || [];
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.classList.toggle("active", a.hash === "#" + (page || "home")),
    );
  if (page === "learn" || page === "sandbox") {
    let hash = location.hash;
    let mod = await import("./" + page + "/index.js");
    if (hash === location.hash) cleanup = await mod.mount(main, sub);
  } else home();
}
window.onhashchange = route;
route();
