---
"@envoyos/tide-ui": patch
---

NumberInput puts `aria-describedby`, `aria-invalid`, `autoComplete` and `inputMode` on its input instead of the wrapper, and its unit now describes the input, so a screen reader reads "4, seats".
