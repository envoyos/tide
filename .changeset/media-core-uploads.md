---
"@envoyos/tide-server": minor
"@envoyos/tide-domain": minor
"@envoyos/tide-web": patch
---

Upload draft images and Ask screenshots straight to Core. An upload now declares the file's SHA-256 and gets one signed PUT URL per part (`parts`, `partSize`) instead of a single Tide `url`. Confirming publishes the upload in Core and keeps it only when it is the announced image type. Image views redirect to Core's signed download link, so Tide no longer stages upload bodies in Postgres or streams image bytes itself. The `transfers` table and the `/transfers/:token` route are gone, and quota comes from Core alone. An upload never confirmed releases its reservation when it is swept.
