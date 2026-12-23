---
"@envoyos/tide-ui": minor
---

TimePicker names times on a 24-hour clock by default; pass `hourCycle={12}` for "9:30 PM". A value between steps gets its own option, so it shows as chosen, and a value of 1440 or more wraps to the next day instead of reading "24:00". A step that isn't a positive whole number falls back to 15, and a step that doesn't divide the day still offers its last slot. `twentyFourHour` formats minutes as "21:30", beside `twelveHour`.
