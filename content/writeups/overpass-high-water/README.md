## Challenge overview

High Water is an operational technology challenge by **fr1d4y** in OVERPASS 2026. The scenario takes place at Riverside Pump Station PS-3, a fictional station with two lift pumps and a wet well. The exercise examined how a failure in maintenance access controls could affect the physical process in the simulator.

| Item | Detail |
| --- | --- |
| Category | Industrial control systems / IoT |
| Station | Riverside Pump Station PS-3 |
| Supervisory protocol | OPC UA |
| Endpoint format | `opc.tcp://<simulator-host>:<port>` |
| Challenge points | 386 |

## Evidence review

1. **Establish the scenario.** The incident brief identifies the two lift pumps and explains how their availability affects the wet-well level.
2. **Review the recorded state.** The terminal capture records both the time above the overflow threshold and the simulator’s completion indicator.
3. **Verify the result.** Match the completion indicator and elapsed time against the supplied report. The control example in the report was reconstructed from session notes.

| Captured field | Observed value | What it establishes |
| --- | --- | --- |
| `OverflowHoldSec` | `302.0` | Time above the overflow threshold |
| `Solved` | `True` | Simulator recorded a completed challenge |

Selected lines transcribed from the recorded terminal capture:

```text
OverflowHoldSec = 302.0
Solved = True
Flag = OVERPASS{high_water_bhr5hmd3z3yl4rax4iqd}
```

## Check the evidence locally

Save the two transcribed lines above in `high-water-evidence.txt`. To find both fields with standard Linux tools:

```bash
grep -E '^(OverflowHoldSec|Solved)[[:space:]]*=' high-water-evidence.txt
```

This Python example reads the same local excerpt and summarizes the outcome. It operates on the saved text.

```python
from pathlib import Path

evidence = Path("high-water-evidence.txt").read_text(encoding="utf-8")
fields = {}

for line in evidence.splitlines():
    name, separator, value = line.partition("=")
    if separator:
        fields[name.strip()] = value.strip()

print(f"Seconds above threshold: {float(fields['OverflowHoldSec']):g}")
print(f"Challenge completed: {fields['Solved'] == 'True'}")
```

## Defensive findings

Maintenance authorization governs who can change the operating state. Independent process safeguards limit the consequences of a bad command or equipment fault. The recorded result illustrates why a pump station needs both.

| Risk | Defensive action |
| --- | --- |
| Maintenance information exposed through supervisory interfaces | Separate maintenance credentials from displayed process data and restrict access by role. |
| Unauthorized changes to operating state | Require authenticated, encrypted OPC UA sessions and restrict supervisory access to approved hosts. Log changes to operating mode and pump control. |
| Sustained high water or simultaneous loss of pump capacity | Alert operators and validate independent high-level alarms and interlocks against the station’s engineering requirements. |
