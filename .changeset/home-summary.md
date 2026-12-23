---
"@envoyos/tide-domain": minor
"@envoyos/tide-server": patch
"@envoyos/tide-web": patch
---

Add `GET /suggestions/summary`: one account's count of suggestions awaiting review, the next to review and the next four scheduled, read in the database. Home's counts, "Review next", "Coming up" and the Suggestions badge read it, so they stay right past 100 open suggestions. "Recently closed" shows a plus when a day closed more than its page holds.
