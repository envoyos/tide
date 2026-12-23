---
"@envoyos/tide-server": patch
---

Unzip and zip capture batches on Node's zlib streams, and write each kept record on its own, so a large upload no longer stalls other requests: a 17 MB batch's longest event-loop stall drops from about 240 ms to about 35 ms.
