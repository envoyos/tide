---
"@envoyos/tide-domain": minor
"@envoyos/tide-server": patch
"@envoyos/tide-web": patch
---

Type each display preference by its key: `me.preferences` returns `Preferences` and `me.setPreference` takes a `Preference` union, so a value of the wrong type is refused. A stored value that no longer fits its key is left out when read.
