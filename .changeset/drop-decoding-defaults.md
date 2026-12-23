---
"@envoyos/tide-domain": minor
---

Require every field that older servers or stored rows could leave out. Decoding no longer fills Settings, Suggestion, CaptureHealth, IngestReceipt, Conversation `intent`, BriefFacts `weekly` and `text`, PersonDetail `stats`, PostStory `tags`, PlannedPost `partOf`, Cadence `long` or XUser `affiliate`. Reset data stored before these fields existed.
