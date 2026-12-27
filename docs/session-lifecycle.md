<!-- diagram-sources: src/services/sessionStateMachine.ts=2fd5e9473bd2, netlify/services/marketSession.mts=ad96acc27ffa, src/services/visitStateMachine.ts=dd4faf447f36, netlify/services/visitQueue.mts=75f73bdfe5b9 -->

# Session lifecycle

A market session is one row in the `market_events` table. Its `status` column drives what the app
allows at any moment: whether guests can register, whether the lottery can run, whether the queue is
live. The allowed transitions are declared in
[`src/services/sessionStateMachine.ts`](../src/services/sessionStateMachine.ts) and enforced on the
server in [`netlify/services/marketSession.mts`](../netlify/services/marketSession.mts) — the browser
only ever offers the buttons; the backend decides whether a transition is legal.

The diagram is written in [Mermaid](https://mermaid.js.org/), a plain-text diagram format GitHub
renders automatically when viewing this file on github.com. It is maintained by hand — see
[keeping the diagrams honest](data-model.md#keeping-the-diagrams-honest).

Companion diagrams: [`data-model.md`](data-model.md) for the database tables, and
[`user-journey.md`](user-journey.md) for what a guest experiences while a session moves through
these states.

Sessions are not created by hand one at a time. A market location has a weekly **recurrence
pattern** ([`src/models/recurrence-pattern.ts`](../src/models/recurrence-pattern.ts)), and the
moment a session ends the pattern creates the next one — the earliest occurrence whose registration
opens after that moment, passing over any date the market is closed on. Closing a date whose
Pending session already exists replaces that session, if nobody has joined it. Staff can also add a **one-off** session outside the pattern. Only one
unfinished session exists per location at a time; a partial unique index on `market_events`
enforces it.

Transitions labelled with a command name are admin actions. Those marked _(automatic)_ happen on
their own when wall-clock time passes a deadline — `SessionTimeline.statusAt`
([`src/models/session-timeline.ts`](../src/models/session-timeline.ts)) is applied whenever the
current session is read. So that nothing depends on a visitor loading the app at the right moment,
each deadline also has a delayed Async Workload timer (`netlify/functions/market-session-timer.mts`)
for registration close, the lottery draw, and auto-close. A timer carries the time it was due when
sent; if the session's time has moved since, the timer does nothing.

```mermaid
stateDiagram-v2
    [*] --> scheduled : created from the pattern<br/>when the last session ended,<br/>or added as a one-off

    scheduled --> scheduled : postpone_registration
    scheduled --> registration_open : open_registration (Start Now)<br/>or open time passes (automatic)
    scheduled --> registration_closed : close time passes (automatic)
    scheduled --> lottery_pending : close time and grace period<br/>already passed (automatic)

    registration_open --> registration_open : update_registration
    registration_open --> registration_closed : close_registration<br/>or close time passes (automatic)

    registration_closed --> registration_open : reopen_registration
    registration_closed --> lottery_pending : grace period ends (automatic)

    lottery_pending --> lottery_pending : postpone_lottery / pause_lottery
    lottery_pending --> service_started : run_lottery (Run Immediately)<br/>or draw time passes (automatic)

    service_started --> ended : close_session
    ended --> [*]

    note right of ended
        reset_session ends any session that has opened,
        and auto-close ends any unfinished session.
        close_session and auto-close create the next
        session from the pattern; reset does not.
    end note
```

Four commands change a session without changing its state: `postpone_registration` shifts a
scheduled window later, `update_registration` extends the close time or capacity of an open one (but
never past its auto-close time), and `postpone_lottery` pushes an automatic draw back by 1–10
minutes. `pause_lottery` clears the lottery delay, invalidating queued draw timers and leaving
the draw available as a manual action.

Two optional offsets on a session drive its automatic steps:

- **Lottery delay** — with a delay, the lottery draws on its own that many minutes after the grace
  deadline. Without one (the default) staff draw it by hand. The draw only ever runs from its timer
  or a staff action, never as a side effect of reading the session, because it is irreversible and
  notifies every registered guest.
- **Auto-close** — the session ends on its own that many minutes after registration opens (12 hours
  by default). It counts from the actual opening, so Start Now moves it. An overdue auto-close is
  also applied when the session is read, so a lost timer heals.

## What each state means

- **`scheduled`** — the next session: a future registration window is set and will open on its own
  when the time arrives. Guests see when it opens. The overview's `nextRegistration` names that
  window; on market day, before this session exists, it is the pattern's next occurrence, so the
  guest's copy can give the date rather than "next Saturday". The overview's `closures` lists the
  closed dates from today up to that window, so guests learn why it is further off than usual. It has not opened, so it cannot be reset — a
  one-off session is deleted instead.
- **`registration_open`** — guests can register. Each registration creates a `visits` row with
  status `registered`.
- **`registration_closed`** — the form is closed, but an in-flight self-service request may still
  commit during the 10-second grace period. Reaching this state queues a `registration_closed`
  notification (push only, no text message) for everyone already holding a `registered` visit.
- **`lottery_pending`** — the grace period has ended and the registration pool is frozen. New
  lottery entries are rejected, and the draw can now run without racing a late request.
- **`service_started`** — the lottery has run. Up to `capacity` visits become `waiting` with a
  `queue_position`; the rest become `not_placed`. Workers run the queue from here — see
  [the visit lifecycle](#the-visit-lifecycle) below.
- **`ended`** — the session is finished (closed, auto-closed, or reset) and is no longer the current
  session. Ended sessions appear in the admin history view. However it ended, every visit still
  `registered`, `waiting`, or `called` is resolved to `cancelled` in the same transaction
  (`endSession` in `netlify/services/sessionEnding.mts`), so ending a session never leaves a guest in
  a status that implies service is still coming. It is `cancelled` rather than `no_show` because the
  market ended the visit; a no-show is only ever recorded by a worker.

The frontend treats no session and an `ended` one as a single `inactive` state
(`currentSessionState`), because from a guest's point of view there is simply no session to join.
After a reset there is genuinely no session until staff create the next one from the pattern.

## The visit lifecycle

A session's status says what the market is doing; a **visit's** status says what is happening to one
guest. Each guest who registers gets one row in `visits`, and its `status` column moves through its
own small state machine, declared in
[`src/services/visitStateMachine.ts`](../src/services/visitStateMachine.ts) and enforced on the
server in [`netlify/services/visitQueue.mts`](../netlify/services/visitQueue.mts).

Only the transitions below are possible. The server rejects anything else with a `409`, so a
mis-tap cannot move a served guest back into the queue.

```mermaid
stateDiagram-v2
    [*] --> registered : guest registers, or a worker<br/>enters them in the draw
    [*] --> waiting : worker gives a guest<br/>a spot in the line,<br/>or puts them on standby
    [*] --> served : worker records someone<br/>served outside the app,<br/>or a volunteer joins the premarket

    registered --> waiting : select (lottery win)
    registered --> not_placed : skip (lottery loss),<br/>or its phone number<br/>was already entered
    registered --> cancelled : cancel (by the guest),<br/>or the session ends

    waiting --> called : call
    waiting --> no_show : mark_no_show
    waiting --> cancelled : cancel (by the guest),<br/>or the session ends

    called --> served : serve
    called --> no_show : mark_no_show,<br/>or the session ends
    called --> waiting : return_to_queue
    called --> cancelled : the session is reset,<br/>or a worker takes a standby<br/>guest off the list

    no_show --> waiting : return_to_queue
    not_placed --> waiting : the guest scans in<br/>to standby
    no_show --> waiting : the guest scans in<br/>to standby
    cancelled --> waiting : the guest scans in<br/>to standby

    served --> cancelled : cancel (a worker removes<br/>a premarket volunteer)
    served --> [*]
    not_placed --> [*]
    cancelled --> [*]
```

Those statuses group three ways, and the module exports two of the groups because screens key off
them: `registered` is before the draw, `outstandingVisitStatuses` (`waiting`, `called`) still needs
a worker, and `finishedVisitStatuses` (`served`, `not_placed`, `no_show`, `cancelled`) does not.
`no_show` sits in the last group even though `return_to_queue` leads back out of it: nothing is owed
to that guest unless a worker chooses to put them back. The grouping is what closing a session
resolves over, and what tells the queue screen there is nobody left to call.

Who owns each transition matters:

- **The lottery** owns `select` and `skip`. `run_lottery` shuffles the `registered` visits, gives the
  first `capacity` of them a `queue_position`, and marks the rest `not_placed`. Any guest a worker
  already placed in the line is `waiting` before the draw runs, so those spots come out of
  `capacity` first and the winners are numbered and ordered behind them. The shuffle is weighted by each
  visit's `lottery_weight` (`weightedShuffle`): a visit weighted 2 is twice as likely as a 1 to
  land near the front, but nothing is guaranteed — every weight defaults to 1, which makes the
  draw a plain even shuffle unless a worker deliberately raised someone's odds.
- **One entry per phone number.** Anyone can register again from a second browser, so the draw
  counts only the earliest visit guests registered with each number (`DrawPool`). The rest become
  `not_placed` without being drawn or using `capacity`: their history says `repeat_entry` instead of
  `not_drawn`, so they are no miss in anyone's lottery record or the reports, and their phone says
  the number was already entered. No notification goes out for them. A visit a worker added is never
  left out, which is how staff give a second household sharing a phone its own chance. Numbers are
  not verified, so this does not stop someone who enters a different one each time.
- **The guest** owns `cancel`, from their own status screen, and only while `registered` or
  `waiting`.
- **The session ending** resolves every visit still in line, on the server, never as a command. A
  guest `called` when the market closes — by a worker or the auto-close timer — was asked to come
  and did not, and becomes a `no_show`, recorded with the cause `session_ended`. A guest still
  `waiting` or `registered` was never called, so the market ended their visit and it is
  `cancelled`. A standby guest (the `postmarket` track) is never a no-show: standby promised
  nothing, so a called standby guest is `cancelled` when the session ends. A reset is a do-over
  rather than a market day, so it cancels everyone and leaves no no-show on anyone's record.
- **A worker** owns `call`, `serve`, `mark_no_show`, and `return_to_queue`. These are the four
  the admin UI offers for the line, and it offers only the ones legal from a visit's current status.
  A premarket volunteer is `served` from the moment they join, with no number and outside the draw,
  so none of those apply; the one thing a worker can do is remove them with `cancel`, which clears
  `served_at`. `VisitCommands` (`src/models/visit-commands.ts`) is that rule, shared by the server
  and the screens. A removed volunteer who then registers for the lottery enters the draw on the
  lottery's track, like anyone who cancelled.
  A standby guest (the `postmarket` track, see [standby.md](standby.md)) moves through `waiting`,
  `called` and `served` like the line, but is never marked a no-show: a worker takes them off the
  list with `cancel` instead, from `waiting` or `called`. Calling one sends no text or push, and
  `return_to_queue` puts them back on the list in their S order rather than in the line.

Three of those also write a timestamp. `call` stamps `called_at`, which is what the queue screen
counts up from to show how long a guest has been standing at the table — the signal for deciding a
no-show. `serve` stamps `served_at`, which is what reporting measures service against. Who made each
change, and when, is recorded separately in `visit_events`. `return_to_queue` is the
recovery path — a guest marked no-show who turns up after all, or one called by mistake, goes back
to `waiting` and is notified again when re-called — so it clears `called_at` on the way out.
Nothing transitions out of `served`, so `served_at` is only ever written once.

These are the transitions of a running session. After a session has ended, a status recorded wrong
on the day can be corrected to any other finished status — including out of `served`, which clears
`served_at` — outside this state machine; see
[Correcting a status after a session](roles.md#correcting-a-status-after-a-session).

`return_to_queue` can also say where the guest goes: `placement: 'end'` behind everyone waiting, or
`'next'` at the front — the same placements as adding a guest by hand. The volunteer queue screen
sends `end` unless the worker picks the front, since a no-show has lost their turn; without a
placement the guest goes back to the place they had.

A guest's number never changes once given: it is on their phone, their text, their name tag, and any
screenshot they bring. Where they stand is held apart from it, in `queue_front` and `queue_order`
(`LineOrder` in [`src/models/line-order.ts`](../src/models/line-order.ts)), so placing a guest only
ever writes their own row. A returned guest keeps their number. A guest a worker adds at the front
ahead of others gets the next number in a priority series of its own — `P1`, `P2`, … — rather than
taking someone else's, and guests put at the front are called first come first served among
themselves.

Workers call guests in batches. `call_next` on `/api/admin/queue` takes the next N waiting guests in
queue order and calls them in a single statement, so two workers running the queue at the same time
cannot claim the same guest.

`serve_and_call_next` on the same endpoint is the step a worker at the entrance repeats all day:
`serve` for one `called` visit, then `call` for the next waiting guest, in one transaction. It adds
no transition of its own. If the visit is no longer `called` — another worker already finished it —
the whole step is refused with a `409` and nobody is called.

`queue_position` is display ordering, not an identifier — there is no unique constraint on it. A
guest a worker places in the line goes either at the front of the waiting guests (shifting them
down by one) or at the end, whether that happens during service or ahead of the draw.
