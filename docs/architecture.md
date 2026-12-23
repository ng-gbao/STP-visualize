# Architecture

The hash router in js/app.js loads Learn or Sandbox on demand. Both mount js/lab.js, which owns simulated time, the action journal and controls. Seeking constructs a fresh model and replays inputs at their original times. Structural changes and shared timer edits start another simulation. Recorded playback separately groups simultaneous Python events or displays actual OVS samples. Both paths use the same SVG renderer. Animation time is illustrative and does not feed back into STP.

## Control plane

Queue insertion is stable among equal integer millisecond timestamps. At zero, bridges recompute in node order, followed by Hello. A bridge ranks its own candidacy against unexpired advertisements by root ID, total path cost, sender ID, sender port and local port. Zero-padded priorities precede lowercase MACs in internal comparisons. A designated port advertises the local vector. Relays carry the original expiry and a link epoch invalidates stale deliveries. Each receiving port stores the latest vector. Identical duplicates have no effect. Expiry is conditional on cache identity.

Active root and designated roles share a transition sequence. Listening and Learning each last one Forward Delay. A version counter invalidates delayed transitions after blocking or disabling. Physical failures affect both endpoints together. There is no wire serialization, exact message-age processing or live TCN state machine. Transient stale routes or loops remain possible.

## Ethernet and safety

A source host broadcasts without a TTL. Learning and forwarding ports learn the source. Only forwarding ports flood, excluding ingress. Each broadcast tracks repeated host deliveries. MAC flaps count changes of learned ingress. There is no unicast, aging, bandwidth model or VLAN support. Per run limits are 30,000 transmissions and 12,000 pending events. An advance stops at 50,000 callbacks. Very dense topologies or long seeks can hit a guard before settlement. The UI reports a stop. At most 24 markers animate at once. The log displays the latest 80 matches from a rolling buffer of up to 600 entries.

## Topology JSON

Exported objects contain nodes, links, stp and timers. Switch IDs s1–s20 and host IDs h1–h20 determine unique MACs. Positions x and y are finite SVG coordinates within ±3000. Priority ranges from 0 to 61440 in steps of 4096. Link order determines local port numbers, starting at 1. Each link has distinct endpoints a and b, positive integer cost up to 200000000 and boolean down. Hosts have one interface. Parallel edges and direct host pairs are rejected. Import limit is 100 KB.

Timers hello, max_age and forward_delay are integer milliseconds. Ranges are 1000–10000, 6000–40000 and 4000–30000 respectively. Max Age must lie between twice (Hello + 1000) and twice (Forward Delay − 1000), inclusive.
