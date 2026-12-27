---
"@envoyos/tide-server": patch
"@envoyos/tide-extension": patch
"@envoyos/tide-web": patch
---

A rate limited or oversized request now gets the platform's typed `RateLimited` or `PayloadTooLarge` error, so the web app keeps showing the last data while throttled and the extension reports too many pairing tries reliably.
