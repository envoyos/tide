---
"@envoyos/tide-ui": patch
---

PasswordInput puts `aria-describedby`, `aria-invalid` and `inputMode` on its input instead of the wrapper. While Caps Lock is on, the badge describes the input, so screen readers hear it too.
