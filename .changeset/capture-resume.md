---
"@envoyos/tide-server": patch
---

Ask again for a capture's parse when its run was lost. A capture still stored an hour after its parse was asked for gets a new run, and restored captures get their first.
