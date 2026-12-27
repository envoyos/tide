---
"@envoyos/tide-server": patch
"@envoyos/tide-domain": patch
---

Answer `Unavailable` (503) instead of failing with a defect when storage is down while a draft image or an Ask screenshot is uploaded, confirmed, stored or removed, or when an image link is made. Retrying once storage is back succeeds.
