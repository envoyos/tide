---
"@envoyos/tide-domain": patch
"@envoyos/tide-server": patch
---

A request over its size limit that didn't declare its length is answered 413 `PayloadTooLarge`, not 500. The trial's API declares `RateLimited` and `PayloadTooLarge` as the main one does.
