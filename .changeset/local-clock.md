---
"@envoyos/tide-domain": patch
"@envoyos/tide-server": patch
---

Read the user's clock in one place. A time zone the runtime doesn't know now reads as UTC everywhere, instead of failing a job, skipping the morning brief or sending at UTC depending on the rule. `Day` is branded and lives in `time/LocalClock`.
