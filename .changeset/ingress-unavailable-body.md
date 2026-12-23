---
"@envoyos/tide-server": patch
"@envoyos/tide-domain": patch
---

Answer an EnvoyOS issuer outage with a decodable `Unavailable { dependency: "platform" }` body instead of an empty 503.
