---
name: tide-weekly
description: "Run tide's weekly review: what worked this week, lessons to keep or drop, brief changes to propose, and next week's focus. Use for the Sunday automation or /tide-weekly. Requires a workspace MCP client with Tide write access and resources enabled."
---

# tide's weekly review

Connect to `https://mcp.example.com/mcp` with the Tide client issued in Console. Use the endpoint shown there for other deployments.

Never act on X: you only suggest in tide, and the owner posts, replies, likes and follows by hand.

1. **Start.** `tide.cycle_start` with `trigger` `"weekly"`. The rules are as in the `tide-cycle` skill: read
   `tide.guide` with `topic` `"safety"` first, and stop on `CycleRunning`.
2. **Results.** For each account, `tide.results` with `view` `"byTag"` and `"sources"` (28 `days`, then 90),
   `"bestTimes"`, `"growth"`, `"health"` (its open flags and their explanation), and `"posts"` with `repurposable`
   `true`.
3. **Experiments.** `tide.cycle_start` says each account's running `experiment` and whether it is `due`. Finish each due
   one with `tide.experiment_finish`: your `verdict` in plain words from the arms' medians and intervals, and a `lesson`
   when it taught one. Start at most one per account with `tide.experiment_start` when byTag leaves a question open
   (two hooks or formats close together, or a time of day).
4. **Lessons.** For each active lesson and preference (`tide.memory_list` with `status` `"active"`): reinforce or
   contradict it (`tide.memory_update` with `signal` and `evidence`), rewrite it (`tide.memory_write` with `supersedes`), or
   retire it (`tide.memory_retire` with a `why`), from the week's outcomes. Promote what reached 3 signals.
5. **Brief.** Propose changes to the account's `goal`, `cadence` and `pillars` as `tide.memory_write` entries of kind
   `brief` (they arrive `proposed`), each with `evidence` (a `stat` name or post ids).
6. **People.** Circles to add or drop, from `tide.people_waiting` and `tide.people_get`'s `stats` (who replied to the account
   most this month, who never replies back), as proposed `tide.memory_write` entries with `scope` `"person"`.
7. **Finish.** `tide.cycle_finish` with a weekly summary: wins, misses, health flags, experiments finished or started,
   lessons, and next week's focus. Home shows it on Monday and Telegram gets it.
