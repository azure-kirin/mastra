# Studio demo layer

Plays the agent chat through recorded data: every state of a conversation (a step running, a schedule counting down, an approval waiting, a run failing) can be shown and stepped through without an LLM, an API key or a running Mastra server. Nothing is sent to a server while it is on.

It exists for design review, before/after screenshots and screen recordings of the chat, and for anyone who opens Studio without a server.

## Turning it on

Add `?demo=<scenario>` to any Studio address. The tab opens the scenario's thread at its first step and stays in demo mode across reloads; `?demo=off` turns it off.

| Parameter                           | Effect                                                                       |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| `demo=<scenario>`                   | Starts the scenario at its first step.                                       |
| `step=<n>`                          | Starts at step `n`, counted from 1 as the control shows it.                  |
| `controls=0`                        | Hides the step control (for clean screenshots); `controls=1` shows it again. |
| `demo=off`                          | Back to the real server.                                                     |
| `stream=principle` / `stream=today` | The chat's own switch; every scenario plays in both.                         |

Example: `http://localhost:5173/?demo=schedule-and-approval&stream=principle`

The step control sits in the bottom-right corner: scenario, step n/N, previous, next, restart. `]` steps forward and `[` back, also while the control is hidden (and while the composer is focused but empty).

- **Next** plays the step's user action through the page when the page has the control for it: it sends the scripted message from the composer, clicks Approve, Decline or Pause (found by its text or, for an icon control, its name; the dock's first, as its request is the oldest). The app runs its own flow (pending bubble, the dock's 4-second outcome row). Where the page has no such control (today's chat has no Pause), the step is entered directly.
- **Previous** and **Restart** reload the page: the chat only adds what a live server sends, so going back rebuilds it from the mocked server.
- Countdowns and "x ago" run in real time: entering a step rebases every recorded time so the step's recorded moment is now. The other recorded threads (not the scenario's own) were recorded at other moments; they move back together, order kept, so the latest of them ended before the step's moment, and no run, message or update of theirs lies ahead of now (`recordedSnapshot` in `scenarios/build.ts`).

## What works on the page

Pause, Resume, Run again and Run now, Approve, Decline, Stop, copy ID (the object chip), open (the dock's schedule line, the tracker's title or the answer's ID chip: the schedule page opens in a new tab, in demo mode on the same state), expanding a step's raw payload, reload. They change the mocked server the way the real API would: pause sets the status and leaves the next fire time, resume counts from now, an approval resumes the waiting run, and a manual run (`POST /schedules/:id/run`) leaves the next fire time and is recorded as a `manual` trigger once it has started, 2 s after the request (`RUN_LANDS_MS`), so the chat and the page show it starting first. Doing the action a step scripts plays that step, and what the page did before stays done: a schedule paused while a request waits is still paused once the request is approved. Sending from the composer plays the next step when it is a scripted user turn; otherwise the message is not sent and the control says so.

The schedule's page works on the same state, in its own tab or in the chat's: its Run now (Run again after a failed run), Pause and Resume, and **Delete**, which removes the schedule and its trigger history from the mocked server as `DELETE /schedules/:id` does (the thread, the costs and the traces stay). Tabs of one demo share the state: what the schedule's page does, the chat's tab shows at once (the dock drops the schedule's line, the tracker in its step reads Deleted, the ID in the answer is plain code again). Entering another step or **Restart** brings the schedule back. Each run's row on the page reads its outcome and duration from that run's trace: the mocked server answers `GET /observability/traces/light?runId=` with the run's root span built from the recorded trace summary. The row links to Studio's trace route (`/traces?traceId=…`); the demo has no recorded spans, so that page cannot draw the trace tree there.

## Scenarios

| Scenario                 | Steps                                                                                                                                                                                                                                                                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schedule-and-approval`  | 1 new thread · 2 "Tell me the SPCX stock price now, then every minute.", web search running · 3 search done, schedule running, answer · 4 first scheduled run · 5 second scheduled run · 6 "Create notes.md with three lines, then delete it.", file written, delete waits for approval · 7 approved, closing answer · 8 schedule paused |
| `approval-declined`      | 1 delete waits for approval · 2 declined                                                                                                                                                                                                                                                                                                 |
| `schedule-failed`        | 1 one scheduled run · 2 the second run failed; Run again recovers it                                                                                                                                                                                                                                                                     |
| `schedule-failed-again`  | as `schedule-failed`, but Run again fails too                                                                                                                                                                                                                                                                                            |
| `two-schedules`          | 1 one schedule running · 2 two schedules running in the thread                                                                                                                                                                                                                                                                           |
| `requests-and-schedules` | 1 two schedules, one of them failed · 2 "Delete notes.md, prices.md and summary.md.", three deletes wait at once over the two schedules · 3 the first approved, two wait; decide on them by hand                                                                                                                                         |
| `long-thread`            | 1 the ten-run thread as recorded, for scroll and density                                                                                                                                                                                                                                                                                 |
| `thinking`               | 1 the message is sent and the run has started, nothing has come back yet                                                                                                                                                                                                                                                                 |
| `schedule-deleted`       | 1 the schedule paused, as at the end of `schedule-and-approval` · 2 the schedule deleted                                                                                                                                                                                                                                                 |

## Recorded and simulated

Recorded from a local Mastra server (core 1.85) by `record/record-fixtures.mjs`, read-only: the agent, the thread list, three threads' messages, their schedules, triggers, run costs (the metrics breakdown), observational and working memory, each turn's trace, and the settings Studio reads on load. Fixtures are typed against `@mastra/client-js`; fields the client's types do not declare (the recorded server is older than this client) are dropped.

Redacted at record time (`sanitize` in the recorder), since the fixtures are published with the code:

- **Provider-encrypted and provider-signed payloads:** a web search result's `encryptedContent`, a citation's `encryptedIndex` / `encrypted_index` (any `encrypted*` field) become `'<encrypted by the provider>'`; a reasoning part's `signature` becomes `'<signed by the provider>'`. They are opaque blobs tied to the recording's API session. Studio branches on none of them: a search's results keep their titles, domains and count, and Code prints the stand-in where the blob was (a search's Code still runs past 8 lines and shows "Show more").
- **Credentials:** headers, cookies, keys, tokens and secrets by field name, the credential in a signed URL's query, and any other long opaque base64 or JWT value become `'<redacted>'`. The current recordings hold none.
- **The machine:** the home directory becomes `~`, the project folder before `src/mastra` becomes `~/code/studio-demo`, time zones become `UTC`.

Built from the recordings:

- In-between states (a call still running, an approval still waiting) are the recorded final messages cut back to that moment.
- The first turn's stored message lost its later steps (`start_schedule` and the answer); they are read back from that turn's trace.
- `schedule-and-approval` leaves out the recorded "Stop the schedule" turn, so the approval meets a running schedule; the schedule is then paused with the button.

Simulated (each scenario's `simulated` field says so):

- **`schedule-failed`:** the server has no failed schedule status; a failed run is recorded on its trigger (`outcome: "failed"`, `error`). The scenario fails the second run that way, with an invented error and no reply. Studio's chat shows a schedule whose latest run failed as Failed.
- **A manual run** (Run again, Run now): it goes as the schedule's latest recorded run that went well went: that run's trigger shape, its cost groups (in `schedule-failed`, the first recorded run: $0.105718 + $0.00309) and its trace summary, under a run id of its own and the moment it was asked for. A schedule that has not run yet at the current step takes its run from the scenario's later steps. No turn is added to the thread. In `schedule-failed-again` the manual run fails instead, with the scenario's invented error, no cost and no trace (`manualRunFailure`).
- **`approval-declined`:** the recorded run was approved. The declined call carries core's decline reason as its result; no closing answer exists for it.
- **`two-schedules`:** the second schedule is the one recorded in thread `4825b4dd-…`, moved into this thread.
- **`requests-and-schedules`:** the second schedule is the one recorded in thread `4825b4dd-…`, moved into this thread; its one run is made to fail, with the invented error of `schedule-failed`. The request is the recorded notes.md one reworded for three files, and the reply asks for three deletes at once: the recorded delete call, once per file, each with a result worded as the recorded one. No closing answer exists for it.
- **`schedule-deleted`:** the recorded schedule was never deleted. Step 2 removes it and its trigger history as the API does; the thread, the costs and the traces stay. Deleting from the schedule's page does the same on any step.
- **A run's root span** (`GET /observability/traces/light`) is built from the recorded trace summary: its trace and run ids and times are recorded; the span's own id and name are not (the trace id and `agent run` stand in), and a run that ended reads `success` (every recorded run did). In `schedule-failed` the failed fire started no run, so it has no trace.
- **The approval decision survives a reload.** The demo server records it on the call (`toolInvocation.approval`, core's format for an approval answer), which the chat reads. The real server does not persist the decision yet: after a reload Studio shows the step without its Approved or Declined record.

## How it works

- `boot.ts` reads the switch before Studio starts (`src/bootstrap.ts` is the only seam). With the demo off nothing else of the layer loads; the rest is one lazy chunk.
- `intercept.ts` answers every request to the server (`/api`, `/voice`, `/refresh-events`, the server origin) in the page with MSW's `getResponse` and the handlers in `handlers.ts`: the same `http.*` handlers the house MSW tests use, no service worker. A request no handler answers fails at once and is named in the console (`[demo] No recorded response for …`). `index.html` keeps the dev refresh stream closed in demo mode.
- `server.ts` (`DemoServer`) is the mocked server: the scenario step it stands at, what the page did since, the thread subscription it pushes run status on (`start`, `thread-run-status`). State is kept in `localStorage` (`mastra-studio:demo-state`); the on/off switch in `sessionStorage` (`mastra-studio:demo`).
- `layer.tsx` listens for the stored state changing in another tab (`storage` event) and hands it to `DemoServer.sync`, which emits the change like any other.
- `controls.tsx` draws the step control inside Studio's query client and refetches every query when the mocked server changes, as a live server's push and polling would bring the change in. `page.ts` holds the page touches: the composer guard, demo mode for new tabs, playing a step's action.

## Adding a scenario

1. Record what it needs: `node src/demo/record/record-fixtures.mjs <threadId> …` against a server holding the conversation (Node 24), then `pnpm exec oxfmt src/demo/fixtures/recorded`. Re-recording replaces the files; the default thread list is in the script.
2. In `scenarios/index.ts`, build its steps from the recorded thread with the helpers in `scenarios/build.ts` (`messageOf`, `traceOf`, `withTracedSteps`, `callInProgress`, `awaitingApproval`, `decided`, `scheduleAt`, `triggersUntil`, `costsOf`). Each step names its recorded moment (`at`), the user action that leads into it (`via`, with `message` for a send), the run in progress (`run`), and the server snapshot.
3. Say in `simulated` what is not as recorded, and add it to `SCENARIOS`.
4. Cover it in `__tests__/scenario-player.test.ts`.
