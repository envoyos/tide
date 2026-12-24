---
"@envoyos/tide-ui": minor
---

Add `@envoyos/tide-ui/format` and `FormatProvider`/`useFormat`: one formatter for displayed times, dates and numbers, in the owner's zone and on their clock. It replaces `tide/time-words`, the time picker's `twelveHour` and `twentyFourHour`, and each row's `timeZone` prop. `hourCycle` is now `"h23" | "h12"` and defaults to the provider's clock.
