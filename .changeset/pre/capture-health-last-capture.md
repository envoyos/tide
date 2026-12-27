---
"@envoyos/tide-server": patch
---

Open capture health without scanning every capture ever uploaded: each account's last capture is kept as captures parse. It now outlives the capture retention sweep.
