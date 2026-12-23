---
"@envoyos/tide-ui": patch
"@envoyos/tide-web": patch
---

Open in the stored dark theme without a light frame first, including the launch screen. The account's theme is cached on the device for the next load, a theme choice shows at once instead of after the save returns, and it reverts if the save throws. Pages add `themeBoot()` from `@envoyos/tide-ui/lib/theme-boot` to their Vite plugins.
