---
"@envoyos/tide-server": patch
---

Look a Telegram link up in Core once per request or worker lease for up to 30 seconds, and read the chat's conversation without a row lock, so notifications, bot turns and button presses for one owner no longer queue behind each other.
