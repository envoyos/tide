---
"@envoyos/tide-extension": patch
---

Form each upload batch by reading only the records it takes. With 500 MB queued, forming a batch now holds about 16 MB in memory instead of the whole queue.
