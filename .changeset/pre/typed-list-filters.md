---
"@envoyos/tide-domain": minor
"@envoyos/tide-server": minor
"@envoyos/tide-web": patch
"@envoyos/tide-extension": patch
---

Send list filters as repeated query keys (`status=kept&status=posted`) instead of comma lists. An unknown or malformed value is now a 400 instead of an empty result. This covers the suggestion, memory, activity timeline and overlay filters.
