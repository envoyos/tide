---
"@envoyos/tide-server": patch
---

Add a daily `derived.retention` sweep at 03:35 UTC for what tide parses out of captures and reads only recently: trends and unknown operations are kept 30 days; browsing sessions, views, clicks, searches and video watches 90 days. The activity log and Library's "read" and "opened" filters now reach back 90 days. Post analytics, interactions, actions, X notifications and the audit log are kept as before.
