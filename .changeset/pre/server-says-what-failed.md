---
"@envoyos/tide-server": patch
"@envoyos/tide-domain": patch
---

Ask and the Telegram bot say when storage or Core is down, instead of asking for a different photo or blaming a screenshot. An outage of Core or storage answers the retryable `Unavailable` like a database outage does. A request whose body breaks off answers 400, not "too large". Logs say whether an outage or a bug stopped a job, and keep the cause of every failure Tide works around.
