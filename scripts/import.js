import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
const cwd = process.argv[2];
const sha = "1045e5d0078bd18d1a6d4f1a74256d3852fb77ca";
const files = {};
function read(path) {
  let data = execFileSync("git", ["show", sha + ":" + path], {
    cwd,
    maxBuffer: 8e6,
  });
  files[path] = createHash("sha256").update(data).digest("hex");
  return data;
}
const json = (p) => JSON.parse(read(p));
const config = json("experiments/five_switch.json"),
  python = json("python-simu/output/summary.json");
const ovs = [];
for (let run of ["run-1", "run-2", "run-3", "capture"]) {
  for (let {
    experiment,
    root_id,
    sampled_convergence_seconds,
    forwarding_links,
    ping_loss_percent,
    ping_probes,
    ports,
    samples,
  } of json("mininet-ovs/output/" + run + ".json")) {
    ovs.push({
      run,
      experiment,
      root_id,
      sampled_convergence_seconds,
      forwarding_links,
      ping_loss_percent,
      ping_probes,
      ports,
      samples: samples.map(({ elapsed_s, bridges, ports }) => ({
        t: elapsed_s,
        bridges: Object.fromEntries(
          Object.entries(bridges).map(([k, v]) => [
            k,
            [v.stp_bridge_id, v.stp_designated_root, +v.stp_root_path_cost],
          ]),
        ),
        ports: Object.fromEntries(
          Object.entries(ports).map(([k, v]) => [k, [v.stp_role, v.stp_state]]),
        ),
      })),
    });
  }
}
const buf = read("mininet-ovs/output/stp.pcap"),
  capture = [];
if (buf.readUInt32LE() !== 0xa1b2c3d4 || buf.readUInt32LE(20) !== 1)
  throw Error("Unexpected PCAP format");
let start;
for (let offset = 24; offset < buf.length;) {
  let time = buf.readUInt32LE(offset) * 1e6 + buf.readUInt32LE(offset + 4);
  start ??= time;
  let size = buf.readUInt32LE(offset + 8),
    pkt = buf.subarray(offset + 16, offset + 16 + size);
  offset += 16 + size;
  if (
    pkt.subarray(14, 20).toString("hex") !== "424203000000" ||
    ![0, 128].includes(pkt[20])
  )
    throw Error("Unexpected BPDU");
  capture.push({
    t: (time - start) / 1e6,
    ...(pkt[20]
      ? { type: "TCN" }
      : {
          type: "Configuration",
          flags: pkt[21],
          hello: pkt.readUInt16BE(48) / 256,
        }),
  });
}
let snapshot =
  JSON.stringify({
    version: 1,
    source: "ng-gbao/ET4230-STP",
    sha,
    files,
    config,
    python,
    ovs,
    capture,
  }) + "\n";
fs.writeFileSync("data/reference.json", snapshot);
fs.writeFileSync(
  "tests/reference.sha256",
  createHash("sha256").update(snapshot).digest("hex") + "\n",
);
