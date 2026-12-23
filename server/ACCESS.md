# Tide access

An installation has one production owner. A tester gets fictional accounts and a private draft workspace. A reviewer gets one approved copy through Share. A family login alone grants neither. Both features default off.

## Invite a tester

Set `TIDE_TESTERS=true` on the Tide server and restart it. In EnvoyOS, invite a tester to Tide with an expiry and `trial.read`. Add `trial.write` for draft edits. Complete the invitation in Home. A reader or contributor invitation to a named workspace cannot open Tide.

Open Tide as the tester. Check the Trial label and expiry. Switch between Harbor Dispatch and Grove Almanac. Search the example Library, turn a suggestion into a draft and set a calendar time. Nothing posts or sends a reminder. The owner’s extension and accounts stay in the owner workspace.

## Ask for feedback

Grant Tide `sharing.documents` in EnvoyOS and set `TIDE_DRAFT_REVIEWS=true` on the Tide server. Restart the app. Open an eligible saved suggestion and choose **Share for review**. Select the exact text, choose any images, and enable comments only if needed. Check the preview and approve it. Copy the link now. Tide cannot show the secret again.

Anyone with the link can open that copy until it expires or you revoke it. Recipients can copy what they see. A review expires within 24 hours or when the draft expires, whichever comes first. It includes up to four JPEG previews. Core verifies the signed revision covering the text and ordered previews. The link offers no original file, account navigation, posting or scheduling. Edits to the draft do not change an approved copy. Revoke and create another to share changes.

Read comments or revoke from the same menu. Tide permits five approved copies per suggestion. Revoking in Tide frees a slot. Revoking in Console stops access but leaves the stored copy counting toward that limit until expiry.

## Who can do what

The [HTTP integration test](test/integration/modules/trial/Workspace.test.ts) sends a tester cookie to every operation in [TideApi](../domain/src/Api.ts), including the public version endpoint. New routes in that API inherit [the owner check](src/platform/http/Ingress.ts). The [review tests](test/integration/modules/review/Reviews.test.ts) cover signed callbacks, grants, expiry and withdrawal.

| Surface                                                                                            | Owner or owner device                                                         | Tester                                                              | Review link                                 |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------- |
| Static UI, health and version                                                                      | Public, no private content                                                    | Same                                                                | Same                                        |
| Browser login and session                                                                          | Installed owner                                                               | Current invited identity only                                       | No app login                                |
| Production bootstrap, session, profile, preferences, accounts, security, settings                  | Owner. Device access depends on endpoint and scopes                           | Denied                                                              | Denied                                      |
| Device creation, pairing codes, revocation                                                         | Fresh owner for provisioning. Only the configured extension can redeem a code | Denied                                                              | Denied                                      |
| Ingest, captures, overlay, extension Ask                                                           | Paired device with the required scopes. Owner can inspect captures            | Denied                                                              | Denied                                      |
| Activity, feeds, library, search, people, mentions, results, media, memory, export and live events | Owner or authorized owner device where supported                              | Denied                                                              | Denied                                      |
| Ask, models, brief, cycles, experiments, suggestions, plan, windows, MCP and Telegram              | Owner authority. Tools and providers also require Core grants                 | Denied                                                              | Denied                                      |
| Image redirects                                                                                    | Owner browser. Images and uploads use Core's signed URLs                      | Denied                                                              | Denied                                      |
| Maintenance, jobs, retries, restore inventory and outbox                                           | Installed owner and current lease                                             | No jobs                                                             | No jobs                                     |
| GET and POST `/trial/workspace`                                                                    | Denied                                                                        | Own invitation only. Write also needs CSRF and the current revision | Denied                                      |
| `/reviews/*` including image selection, feedback and revoke                                        | Owner browser                                                                 | Denied                                                              | Denied                                      |
| POST `/envoyos/document`                                                                           | Signed Core request only                                                      | Denied                                                              | Denied                                      |
| Share recipient site                                                                               | Owner controls the grant                                                      | Only with a separate link                                           | Fixed preview. Comment only with permission |

Device tokens and browser cookies cannot be combined. An owner-paired extension remains a separate credential even on a computer shared with a tester. Use separate browser profiles or revoke the device before handing over a profile.

## Data boundaries and recovery

- Trial drafts use a separate table keyed by installation, guest and invitation. Each invitation holds at most 80 drafts of 4,000 characters each. No user, production account, file, job or external event is created for a tester. Fictional examples ship with the trial UI.
- Core checks each trial request. A save checks again after obtaining the row lock. Open tabs recheck on focus, return to the tab and every ten seconds while visible. The client clears the workspace at expiry or if it cannot confirm the session. Another invitation starts fresh.
- The owner outbox binds the installation, owner and revision. Workers verify the assignment owner against the leased session. Tide uses Core’s storage upload, notification receipt and model charge contracts. Screen refreshes stay on the local owner stream. Tide declares no cross-app event publication.
- To stop access, revoke the invitation or review in EnvoyOS. The two settings independently disable trials and review resolution. Turning a setting off preserves existing grants. Revoke them before turning it back on if access must stay closed.
- Expired trials and reviews are removed at startup and hourly. Revocation cuts off access before deletion. Earlier backups may contain the copies. Restore through EnvoyOS and keep the current grant state authoritative. Restoring Tide alone cannot issue an invitation, redeem a link or activate a timer from a trial.
