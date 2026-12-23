---
"@envoyos/tide-server": patch
---

A device token renews itself each time it is used, so a paired extension in use keeps working past 30 days. Settings stops listing a device 30 days after it was revoked or expired, and old pairing codes are cleared.
