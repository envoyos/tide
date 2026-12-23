---
"@envoyos/tide-server": patch
---

Smart lists read follower counts from a column Postgres keeps beside each profile, joined to the account's relationships, and read followers 30 days ago only for "Rising". A list's first page takes about a third less time.
