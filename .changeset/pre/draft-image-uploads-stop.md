---
"@envoyos/tide-ui": patch
"@envoyos/tide-web": patch
---

Removing a draft image while it uploads stops the transfer. An image over X's size limit (5 MB, or 15 MB for a GIF) is refused before it is sent, and the editor says why. An upload whose confirmation fails takes the image back out, so trying again can't attach it twice.
