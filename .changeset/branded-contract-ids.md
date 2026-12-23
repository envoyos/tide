---
"@envoyos/tide-domain": minor
"@envoyos/tide-server": patch
"@envoyos/tide-web": patch
"@envoyos/tide-extension": patch
---

Brand the remaining ids, days and handles in the contract. `CycleRunning.cycleId`, `NotEnoughSignals.id` and `Conflict.existingId` carry their ids; a model `Origin` names one of the server's jobs; health days, spend rows and the context's day are a `Day`; an account's handle is a `Handle`; Ask's angle ids are an `AngleId`; draft reviews have a `ReviewId` and send `expiresAt` as a date-time; the MCP config has its shape.
