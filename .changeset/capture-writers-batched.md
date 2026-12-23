---
"@envoyos/tide-server": patch
---

Parse a capture in fewer statements: posts, analytics and people histories are read from the point before the new readings and written in batches. Posts and people are locked in key order, so two parses of the same user no longer deadlock.
