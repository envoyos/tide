---
"@envoyos/tide-domain": patch
"@envoyos/tide-server": patch
"@envoyos/tide-web": patch
"@envoyos/tide-extension": patch
---

Tide's API contract is now version 6: People's list counts and Home's suggestion summary come from their own endpoints, and a live `people.changed` event tells People to read again. Update the extension and reload open Tide pages after upgrading the server.
