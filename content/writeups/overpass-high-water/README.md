## The simulated incident

High Water is an operational technology challenge by **fr1d4y** in OVERPASS 2026. It takes place at Riverside Pump Station PS-3, a fictional station with two lift pumps that manage stormwater entering a wet well. The authorized exercise asked whether a failure in the station’s access controls could produce a sustained overflow in the simulator.

## What the evidence shows

The terminal capture shows the simulator marking the challenge complete and recording **302 seconds above the overflow threshold**. The report lists **386 challenge points**. The incident brief establishes the scenario, and the accompanying Python utility reads station state. The report’s control example was reconstructed from session notes. The terminal capture records the final state, so the result is attributed to the recorded session rather than a new reproduction.

## Why it matters

The exercise illustrates two distinct responsibilities in pump-station design. Maintenance authorization protects who can change operating state. Independent process safeguards protect the station when a command or equipment fault puts it in an unsafe state. If information exposed by the station itself is enough to obtain maintenance authority, network access can turn into a process-safety risk.

## Defensive takeaways

- Restrict OPC UA to authorized engineering and supervisory hosts. Use authenticated, encrypted sessions with managed certificates.
- Keep maintenance credentials separate from operator displays and process data. Authorize and log changes to operating mode and pump control.
- Alert operators to sustained high water, unexpected mode changes, and simultaneous loss of pump capacity.
- Validate independent high-level alarms and safety interlocks against the station’s engineering requirements. Verify that routine supervisory commands cannot disable those protections.
