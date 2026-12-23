---
"@envoyos/tide-server": patch
---

Judge an unsure match once per post: one `matchJudge` call weighs the post against up to 10 candidate suggestions, instead of one call per suggestion.
