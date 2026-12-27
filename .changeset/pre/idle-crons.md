---
"@envoyos/tide-server": patch
---

Drop the `storage.transfers`, `windows.resume` and `capture.resume` crons, which ran every one or two minutes on an idle install. Expired transfers are already deleted when a ticket is made, and a reply window's claim commits with its job. A capture whose parse is asked for now arms a one-off `capture.resume` timer for that hour, so lost parses are asked for again only while such captures exist. Restored captures ask for their parse at once.
