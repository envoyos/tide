---
"@envoyos/tide-extension": patch
---

Stop retrying one failing upload forever. A server error now shows "Upload failed" instead of "Can't reach tide", backs off, and after five failures in a row sets the batch aside so later ones go; **Upload now** sends it again. A receipt the extension can't read counts the batch as stored. Network failures and 502, 503 and 504 answers still wait with the batch queued.
