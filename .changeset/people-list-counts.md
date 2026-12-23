---
"@envoyos/tide-domain": minor
"@envoyos/tide-server": patch
"@envoyos/tide-web": patch
---

Add `GET /lists?account=`: every smart list's count, the whole list counted from one read of the account's signals. People's navigation reads it instead of nine list pages, and shows exact counts instead of "30+". Add the `people.changed` live change, sent when a capture shows a standing change or an account interacting with someone. People reads again on it and on `waiting.changed`, no longer on every parsed capture.
