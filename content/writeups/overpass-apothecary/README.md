## Challenge overview

Apothecary was a **Pwn** challenge in the **OVERPASS 2026 qualifiers**. The archive supplied a 64-bit x86 executable and matching runtime libraries. The analysis focused on how the program stores user input and what its binary hardening can protect.

## Root cause

The original report identifies a **stack buffer overflow**. A stack buffer has a fixed capacity, and an input operation that writes past that capacity can overwrite adjacent values in the stack frame. The program must enforce the destination size where it reads or copies the input. Checking the input only after the copy leaves the out-of-bounds write possible.

## Hardening observed

| Protection | Reported configuration | What it protects |
| --- | --- | --- |
| RELRO | Partial | Protects some relocation-related memory after loading. |
| Stack canary | Absent | A canary can detect certain overwrites of a protected stack frame. |
| NX | Enabled | Marks data pages non-executable where applicable. |
| PIE | Disabled | PIE allows the executable itself to load at a randomized address when supported. |

NX limits instruction execution from data pages. The application still has to bound its writes, and stack protection provides an additional check for some forms of corruption.

## Result

I completed Apothecary during the competition. The original report records this flag.

```text
OVERPASS{apothecary_hbdkwoem6zkgcpnxcayr}
```

## Defensive takeaway

Pass the actual destination capacity to each input operation and account for any string terminator. Test input at the limit and beyond it, and define how the application handles a truncated or rejected input. Run those cases with AddressSanitizer in development and enable stack protection, PIE, and full RELRO for release builds where supported.
