---
"@envoyos/tide-ui": patch
"@envoyos/tide-web": patch
"@envoyos/tide-extension": patch
---

Load Inter, Inter Tight and JetBrains Mono from the app instead of relying on fonts installed on the device. Only the Latin variable files load, about 130 kB in all, and Home preloads Inter. Pages import `@envoyos/tide-ui/fonts.css` beside `styles.css`.
