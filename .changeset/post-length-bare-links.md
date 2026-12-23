---
"@envoyos/tide-domain": patch
"@envoyos/tide-ui": patch
---

Count a bare domain such as `tide.dev` as a 23-character link, as X does, and colour the draft preview by the same rules: an email address is no link, a hashtag takes accented letters, and a link keeps a closing bracket it opened.
