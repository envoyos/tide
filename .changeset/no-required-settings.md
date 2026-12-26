---
"@envoyos/tide-server": minor
"@envoyos/tide-web": patch
---

Tide has no required settings. It knows the ID of its own extension, so `TIDE_EXTENSION_ORIGIN` is gone, and it no longer stores a hash of the client's address with audit events, so `TIDE_AUDIT_IP_SALT` is gone. Remove both from a manual installation. This needs a fresh database.
