## Challenge overview

Quartermaster was a **Pwn** challenge in the **OVERPASS 2026 qualifiers**. The challenge archive supplied an executable and its matching runtime libraries. My analysis focused on whether the program’s references to heap objects stayed valid across allocation, use, and release.

## Root cause

The writeup identifies a **use-after-free**. When an object is released, every reference that can still reach it becomes stale. If a later operation accepts one of those references, it can treat memory as the original object even though the allocator may have reassigned those bytes. In Quartermaster, that inconsistency broke the boundary between valid application state and released memory.

This is an object-lifetime problem. Validation at creation time and hardening at compile time still leave the program responsible for invalidating references when their underlying object is released.

## Hardening observed

| Protection | Reported configuration | What it protects |
| --- | --- | --- |
| RELRO | Full | Makes relocation data read-only after loading. |
| Stack canary | Present | Detects some overwrites of protected stack frames. |
| NX | Enabled | Marks data pages non-executable where applicable. |
| PIE | Enabled | Allows the executable’s load address to be randomized. |

These layers limit different classes of corruption or reduce predictability. The lifetime check belongs in the application’s ownership and lookup logic.

## Result

I completed Quartermaster in the competition environment. The original report records the flag below.

```text
OVERPASS{quartermaster_nqppx4qy5cap3rwu2i76}
```

## Defensive takeaway

Give each allocation a clear owner and retire its public handle as part of the release operation. If the application reuses numeric handles, bind each handle to a generation so a stale handle cannot resolve to a different object. Add regression tests for repeated release, lookups after release, and use of stale handles after a slot is reused. AddressSanitizer builds can help detect accidental access to freed memory during those tests.
