---
"@envoyos/tide-domain": patch
"@envoyos/tide-server": patch
"@envoyos/tide-web": patch
---

A thread takes up to four images on each part, as its draft schema says, instead of four for the whole suggestion. `withMedia` refuses a fifth image on a full post or part, and `mediaCapacity` gives how many a draft holds. A reply, which holds no images, is now refused at upload.
