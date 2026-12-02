## Challenge overview

Ferryman was a **Pwn** challenge in the **OVERPASS 2026 qualifiers**. The challenge archive supplied a 64-bit x86 executable and matching runtime libraries. I reviewed the executable's hardening and how the program handles input in a stack buffer.

## Root cause

The writeup identifies a **stack buffer overflow**. The program accepts input that can exceed the space reserved for it on the stack. Bytes beyond the end of the buffer can corrupt adjacent data in the function's stack frame. Depending on what is overwritten, the program can crash or lose control of its execution flow.

The application needs to enforce the buffer's capacity at the point where it reads or copies input. Compiler and loader hardening can reduce the potential impact of a memory-safety bug, while the bounds check addresses the underlying error.

## Hardening observed

| Protection | Reported configuration | What it protects |
| --- | --- | --- |
| RELRO | Full | Makes relocation data read-only after loading. |
| Stack canary | Absent | A canary can detect certain overwrites of a protected stack frame. |
| NX | Enabled | Marks data pages non-executable where applicable. |
| PIE | Disabled | PIE allows the executable itself to load at a randomized address when supported. |

## Result

I completed Ferryman during the competition. The original report records the following flag.

```text
OVERPASS{ferryman_uhr6zyv3sin6ljea3ihh}
```

## Defensive takeaway

Bound each input operation by the size of its destination and handle oversized input explicitly. Add tests for empty input, inputs at the capacity boundary, and inputs beyond that boundary. Run the tests under AddressSanitizer and enable stack protection and PIE for release builds where supported.
