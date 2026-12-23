# Reference audit

Source [ng-gbao/ET4230-STP](https://github.com/ng-gbao/ET4230-STP/tree/1045e5d0078bd18d1a6d4f1a74256d3852fb77ca) at 1045e5d0078bd18d1a6d4f1a74256d3852fb77ca. The project context identifies 88f77ca5b52d418ed92c5b7ef8e5567dc0f913c6 as the original OVS collection revision. No standalone license file was found. Attribution is retained for the requested experimental facts. No upstream implementation, figures or raw packet files are bundled. Confirm redistribution rights before reuse outside this project.

Use a local read-only checkout containing the pinned revision. Run the following from the target root.

```sh
node scripts/import.js /path/to/ET4230-STP
python3 -B scripts/differential.py /path/to/ET4230-STP
npm test
git diff --exit-code -- data/reference.json tests/reference.sha256
```

The importer uses git show at the pinned object. Snapshot v1 records source paths and SHA-256 for experiments/five_switch.json, python-simu/output/summary.json, mininet-ovs/output/run-{1,2,3}.json, capture.json and stp.pcap. The independent snapshot digest is in tests/reference.sha256. Reproduction requires no GitHub calls once the source is local. The optional Python command uses the original runner and simulator without writing reference files.

The configuration defines five switches, eight inter-switch links, cost 19 and 10 ms propagation. Priority and failure changes occur after 90 s. The upstream pytest.xml reports 85 tests with no failures, errors or skips. Six Python summaries include events, baseline when applicable and final state. OVS has three repetitions for each of three shared cases, plus a separate link-failure capture. Each case records 20 probes and zero percent loss. Port 5 host probes are outside the inter-switch diagrams.

The importer decodes little-endian Ethernet PCAP records with LLC and version checks. On s1-eth2 there are 117 packets, 109 Configuration and 8 TCN. Configuration flags are 24 clear, 78 TC and 7 TC plus TCA. Two advertise 2 s Hello and 107 advertise 1 s. The harness requested 2 s. The internal cause is unresolved. Capture offsets start at the first packet and are never joined to case timestamps.

Python convergence ends at the final control or state change relative to the trigger. OVS uses sequential polls with a one-second wait and a stable span of at least four seconds, reporting the first matching sample. Only case-phase samples are replayed. Raw disabled ports can retain a role. Final comparisons use normalized evidence. Successful post-convergence pings do not establish continuous connectivity.
