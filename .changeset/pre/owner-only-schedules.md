---
"@envoyos/tide-server": patch
---

Run every schedule for the installed owner only, under the owner's own lease. Guests and testers get no background work, and a failing schedule now fails its run instead of being logged and skipped.
