---
"@envoyos/tide-ui": patch
---

`Sparkline` with fewer than two values draws an empty surface of its height instead of a broken chart, so callers need no guard.
