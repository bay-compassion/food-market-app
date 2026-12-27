<!-- diagram-sources: src/App.tsx=6363ace2db8e, src/components/guest-view/GuestView.tsx=aa774ba416e7, src/components/routes/SignupView.tsx=1c07d6f24789, src/stores/guest.store.ts=5a1fec7294a3, src/stores/registration.store.ts=1ff2892090d7, src/services/guestVisitApi.ts=5bb7286df10c, src/stores/visit.store.ts=1552b720e33e, src/stores/root.store.ts=1f84973c8469, src/stores/market-session.store.ts=e720eb6b2c55, src/services/page-visibility-poller.ts=723686dcbca6, netlify/services/guest-information.mts=a24710bd9062, netlify/services/guestRegistration.mts=9678a8420412, netlify/routes/guests/guest-information.mts=ab76115e347e, netlify/routes/guests/lottery-registration.mts=561425e5376e, netlify/routes/guests/visit.mts=767033629846, netlify/routes/notifications/sms-subscription.mts=065c72e29d4b, src/components/routes/ClaimView.tsx=b1b51dad524d, src/components/guest-view/identity/GuestClaimCard.tsx=69e4db8bdc17, src/stores/guest-claim.store.ts=39b435cc1f12, netlify/services/guest-claim.mts=2a5168b7c828, netlify/routes/guests/guest-claim.mts=450a115743c2, src/components/premarket/PremarketPage.tsx=3b8e51502a43, src/stores/premarket-entry.store.ts=b02fa43fa33f, netlify/routes/guests/premarket-registration.mts=7b25efb4beec, src/components/guest-view/identity/GuestIdentityMenu.tsx=915e535d4cc2, src/components/ui/app-bar/AppBarMenu.tsx=791de5d1c4c3, src/components/guest-view/GuestVisitState.tsx=3df5aa71fcd2, src/components/guest-view/home-screen/HomeScreenOffer.tsx=c16731649706, src/components/hooks/use-home-screen-install-enabled.ts=2437fef0de4b, src/stores/pwa-install.store.ts=3d3a41ed7e7b, src/pwa/install-environment.ts=ad27bec13e49, src/pwa/home-screen-handoff.ts=ef2edb856809, public/manifest.webmanifest=28377ddc5af4 -->

# Guest journey

The path a guest takes from opening the app to being served, and the state their visit is in at each
step. Language selection lives in the app bar on every visit; a first-time visitor also sees
`GuestLanguageHero`, a one-time introduction in `GuestView` that `RootStore.chooseLanguage` retires
on their first choice from either picker, backed by the root's shared `TranslationStore`. That first
choice also offers the guided tour (`GuestTourStore`), which points at whatever the home screen is
showing and tells the market-day steps it cannot show; the app bar menu replays it. The tour and its
menu item exist only while the `guest-tour` LaunchDarkly flag is on, which it is not by default. The registration form, status
screen, and countdown are in
[`src/components/guest-view/GuestView.tsx`](../src/components/guest-view/GuestView.tsx) (route `/`),
with the identity-only sign-up screen in its own
[`src/components/routes/SignupView.tsx`](../src/components/routes/SignupView.tsx) (route `/signup`),
and the screen a worker's QR code opens in
[`src/components/routes/ClaimView.tsx`](../src/components/routes/ClaimView.tsx) (route `/claim`).
Both read the current market session from the shared
[`src/stores/root.store.ts`](../src/stores/root.store.ts) — every store it composes
(`src/stores/*.store.ts`) lives for the app's lifetime, not any one component's mount. The root's
[`MarketSessionStore`](../src/stores/market-session.store.ts) polls `/api/market` (is registration
open?). Guest responses share a deploy-scoped Netlify Blobs snapshot for up to five seconds,
with expiry shortened at session deadlines. Authenticated staff use the live
`/api/admin/market/overview` endpoint. The root's [`GuestStore`](../src/stores/guest.store.ts)
owns the device credential
used by `/api/lottery-registration` (register for a session), `/api/guest-information` (identity
only, no session), and
`/api/notification-status` (retrieve consent) and `/api/sms-subscription` (grant or revoke SMS
consent). The routes render dedicated zero-prop forms—`GuestCombinedForm` for market registration
and `GuestSignupForm` for identity-only signup—which share the same visual form shell and read the
in-progress fields through the root's [`RegistrationStore`](../src/stores/registration.store.ts).
The optional pronunciation of the guest's name is sent only when the guest changed it on this
phone: a worker can correct it from the queue screen, and the phone never reads that back, so
resending the saved one would undo the correction.
`/api/visit` (check status, cancel) is
called through [`src/services/guestVisitApi.ts`](../src/services/guestVisitApi.ts), with the root's
[`VisitStore`](../src/stores/visit.store.ts) owning the stored visit token, the current visit, and its
refresh polling — it keeps polling in the background even while the guest is elsewhere in the app
(e.g. `/admin` on the same device), stopping only when the root store itself is disposed.

The diagram is written in [Mermaid](https://mermaid.js.org/), a plain-text diagram format GitHub
renders automatically when viewing this file on github.com. It is maintained by hand — see
[keeping the diagrams honest](data-model.md#keeping-the-diagrams-honest).

Companion diagrams: [`session-lifecycle.md`](session-lifecycle.md) for what the admin is doing
meanwhile, and [`data-model.md`](data-model.md) for where all of this is stored.

```mermaid
flowchart TD
    open([Guest opens the app]) --> seen{Been here before?}
    seen -- no --> pick[Choose a language]
    seen -- yes --> saved[Opens in the saved language]
    pick --> tourFlag{guest-tour<br/>flag on?}
    tourFlag -- no --> saved
    tourFlag -- yes --> tour[Guided tour of the home screen<br/>and the market day; skip anytime.<br/>Finishing or skipping retires it]
    tour --> saved
    saved -. "Take the tour" in top nav menu .-> tour

    saved --> hasIdentity{Saved device token<br/>and local profile?}
    hasIdentity -- no device token --> activeSession
    hasIdentity -- token only --> activeSession
    hasIdentity -- yes --> identityShown[Show locally saved<br/>name and phone]
    identityShown -. menu .-> identityActions{Identity actions}
    identityActions -. "Stop Text Updates" .-> revokeSms[DELETE SMS subscription]
    revokeSms --> notificationState
    identityActions -. "Forget Information" .-> confirmForget{Confirm forgetting<br/>saved information?}
    confirmForget -- no --> identityShown
    confirmForget -- yes --> forgetIdentity[Remove local profile,<br/>device token, and saved<br/>household composition;<br/>reset the in-progress form]
    forgetIdentity --> hasIdentity
    saved -. "Device details" in top nav menu .-> showDeviceId[Device details dialog:<br/>install ID, plus the device<br/>token once registered;<br/>copy each]
    saved -. "Appearance" in top nav menu .-> colorMode[Appearance dialog:<br/>match the device, light,<br/>or dark; remembered<br/>on this device]
    saved -. "How it works": app bar ? icon,<br/>menu, or footer .-> helpPage([Help page at /help:<br/>the Saturday steps,<br/>as on the printed flyer])
    saved -. "More Information" on the<br/>closure notice, when Saturdays<br/>ahead are closed .-> closurePage([Closure page at /closed:<br/>closed days, why, next opening,<br/>other places to get food])
    identityShown --> deviceAuth[Authenticate notification status<br/>with the device token]
    deviceAuth --> notificationRequest{Status retrieval}
    notificationRequest -- pending --> notificationLoading[Show loading indicator]
    notificationRequest -- failed --> notificationError[Show notification status error]
    notificationRequest -- succeeded --> notificationState{SMS consent state?}
    notificationState -- yes --> notificationEnabled[Show "Text Updates Are On"]
    notificationState -- prior STOP --> startRequired[Explain that START is required;<br/>show the Twilio sender]
    notificationState -- no --> notifyButton[Show "Click here for text updates"]
    startRequired -. opens .-> smsComposer[Open a prefilled SMS<br/>containing START]
    smsComposer -. returns .-> startRequired
    startRequired -. check again .-> deviceAuth
    notifyButton -. opens .-> offer{Consent dialog:<br/>approve the full SMS terms?}
    offer -- yes --> subscribed[Save consent for the guest;<br/>server texts a welcome, then finds their<br/>current-market visit for any catch-up text]
    offer -- no --> notifyButton
    subscribed --> notificationEnabled
    notificationEnabled --> activeSession{Market session active?}
    startRequired --> activeSession
    notifyButton --> activeSession
    notificationError --> activeSession

    activeSession -- no --> scheduledVisit{Session scheduled, and this<br/>device holds a visit to it? —<br/>a premarket volunteer}
    scheduledVisit -- yes --> status
    scheduledVisit -- no --> inactiveScreen([Market-closed screen:<br/>next registration date,<br/>add to calendar, and the<br/>Saturday timeline])
    activeSession -- yes --> hasVisit{Saved visit token<br/>on this device?}
    hasVisit -- yes --> currentVisit{Visit belongs to this market<br/>and is not cancelled?}
    currentVisit -- yes --> status[Visit status or outcome screen]
    currentVisit -- no --> canRegister
    hasVisit -- no --> canRegister{Registration open?}

    canRegister -- yes --> acknowledged{Has this phone's guest accepted<br/>the current statement within the year?}
    acknowledged -- no --> statement["Before You Enter the Lottery":<br/>the statement and "I Understand",<br/>in place of the form]
    statement --> cachedIdentity
    acknowledged -- yes --> cachedIdentity{Cached local<br/>name and phone?}
    cachedIdentity -- no --> combinedForm[Sign-up fields — name, an offer<br/>to add a pronunciation, phone —<br/>plus lottery-entry fields — age range,<br/>household size, children/seniors —<br/>shown together, one submit; a name<br/>that is only initials is refused]
    cachedIdentity -- "yes, but the name<br/>is only initials" --> combinedForm
    cachedIdentity -- yes --> lotteryOnlyForm[Show saved identity card<br/>and lottery-entry fields:<br/>age range, household size,<br/>children/seniors — or, when this<br/>phone saved them, a summary to<br/>confirm or change]
    canRegister -- no --> phase{Which active phase is<br/>the session in?}
    phase -- registration closed,<br/>lottery pending, or<br/>service underway --> closedScreen([Registration-closed screen:<br/>today's window missed,<br/>next registration date,<br/>and the Saturday timeline])

    signupRoute([Guest visits /signup]) --> alreadyIdentified{Already has a<br/>device token?}
    alreadyIdentified -- yes --> redirectHome[Redirect to /]
    redirectHome --> saved
    alreadyIdentified -- no --> signupOnlyForm[Sign-up form:<br/>name, an offer to add a<br/>pronunciation, and phone only —<br/>no session or household data]
    signupOnlyForm --> signupSubmit["POST /api/guest-information<br/>(creates/updates the guest,<br/>no visit)"]
    signupSubmit --> saveSignupIdentity[Save entered name, phone,<br/>and pronunciation if changed,<br/>and any issued device token]
    saveSignupIdentity --> signupSuccess([Show "Your information is saved"<br/>on /signup])

    workerAdded([A worker adds the guest by hand,<br/>or a manager picks any guest's<br/>Actions menu and confirms who they are]) --> claimRoute["Guest scans the QR code:<br/>/claim#code"]
    claimRoute --> stripCode[Read the code, then remove it<br/>from the address bar]
    stripCode --> hasCode{Code in the link?}
    hasCode -- no --> missingCode([Ask a staff member<br/>to show the QR code again])
    hasCode -- yes --> phoneHasData{Phone already holds an<br/>identity or a visit?}
    phoneHasData -- yes --> replaceWarning[Warn that it will be replaced<br/>and cannot be recovered]
    phoneHasData -- no --> claimTap
    replaceWarning --> claimTap[Guest taps "Set up this phone"]
    claimTap --> claimSubmit["POST /api/guest-claim<br/>(single use, valid 15 minutes)"]
    claimSubmit -- refused --> claimFailed[Expired or already used:<br/>ask a staff member for a new code]
    claimSubmit -- accepted --> adoptIdentity[Save the issued device token,<br/>the returned name, phone,<br/>and pronunciation,<br/>and a fresh visit token if the guest<br/>has a visit in today's session;<br/>a manager's override signs<br/>the old phone out]
    adoptIdentity --> open

    premarketPoster([A volunteer opens /premarket,<br/>from its QR code or a shared link]) --> premarketCheck["GET /api/premarket-status"]
    premarketCheck -- "not market day,<br/>or the session has ended" --> premarketClosed([Not open right now])
    premarketCheck -- open --> premarketForm[Name and phone if this phone<br/>has none saved, plus household;<br/>no session questions]
    premarketForm --> premarketSubmit["POST /api/premarket-registration<br/>(the server picks the<br/>current session)"]
    premarketSubmit --> premarketServed[Visit on the premarket track:<br/>served, no number, outside the draw;<br/>a lottery entry on this phone<br/>is moved, not duplicated]
    premarketServed --> status

    combinedForm --> questions[Answer this session's<br/>registration questions and,<br/>until the guest's record holds<br/>an answer, the optional race<br/>and ethnicity question]
    lotteryOnlyForm --> questions
    questions --> identity{Saved device token?}
    identity -- yes --> submit["POST /api/lottery-registration<br/>with saved token"]
    identity -- no --> firstSubmit["POST /api/lottery-registration<br/>without a device token"]
    firstSubmit --> saveIdentity[Save entered name and phone<br/>in this browser only, whether<br/>race and ethnicity was answered —<br/>never the answer — and the<br/>current acknowledgement]
    submit -. "refused: the server holds no<br/>current acknowledgement<br/>(once ACKNOWLEDGEMENT_ENFORCED)" .-> statement
    submit --> saveIdentity
    saveIdentity --> registered[Visit created: registered]
    registered --> status
    registered -. optional, shared flag targets OS,<br/>supported browser .-> homeScreen[Add to Home Screen:<br/>native install prompt, or Safari instructions]
    homeScreen -. iOS 17.2+ .-> installHandoff[One-hour cookie scoped to /pwa-start:<br/>existing guest and visit only]
    installHandoff --> installedApp[New standalone app restores empty storage<br/>and consumes cookie before stores load]
    installedApp --> status

    status --> regClosed[Registration closes<br/>10-second grace period<br/>push: registration_closed]
    regClosed --> lotteryPending[lottery_pending:<br/>registration pool frozen]
    lotteryPending --> lottery{Lottery}
    lottery -- selected --> waiting[waiting: guest sees their place in line<br/>and how many are ahead<br/>push/sms: lottery_selected]
    lottery -- phone number<br/>already entered --> repeatEntry([not_placed: guest is told an<br/>earlier entry counted, no notification])
    lottery -- not selected --> notPlaced([not_placed<br/>push/sms: lottery_not_selected])

    waiting --> called["Worker calls the guest: called<br/>screen switches to 'it's your turn'<br/>push/sms: called"]
    called --> served([served])
    called --> noShow([no_show])
    noShow -. "worker returns them<br/>to the queue" .-> waiting

    standbyScan([A guest at the market scans the<br/>standby code on an iPad or poster,<br/>once the lottery has drawn]) --> standbyTicket["POST /api/standby-ticket:<br/>a ticket holds the next S number;<br/>the phone keeps it and never asks again"]
    standbyTicket -- "after the statement,<br/>when it is due" --> standbyForm[Name and phone if this phone<br/>has none saved, plus household;<br/>no session questions]
    standbyForm --> standbySubmit["POST /api/standby-registration<br/>spends the ticket; a guest the draw<br/>passed over keeps their visit"]
    standbySubmit --> standby
    standbyAdd([A worker puts a guest on standby<br/>at the queue desk, and they<br/>scan its phone QR code]) --> standby[standby card: their S number,<br/>no 'now calling' row and<br/>no Saturday timeline]
    standby --> standbyAdmitted["Worker admits them: card switches<br/>to 'come to check-in now';<br/>no push or text"]
    standbyAdmitted --> served
    standbyAdmitted -. "worker takes them<br/>off standby" .-> cancelled

    status -. "guest taps cancel while<br/>registered or waiting" .-> confirmCancel{Confirm giving up<br/>their place?}
    confirmCancel -- no --> status
    confirmCancel -- yes --> cancelled[cancelled]
    cancelled --> canRegister
```

The optional [Home Screen installation flow](home-screen-installation.md) preserves an existing
visit when Safari creates a separate storage area. Unsupported browsers keep the QR-code return path.

## Things worth knowing about this path

- **The Saturday timeline separates clock time from visit progress.** On an active market day,
  its moving dot follows the published Pacific-time timetable: registration at 10:30, the draw
  at 10:45, and shopping at 11:30. The dot stops at shopping, never at next week's retry event.
  Only the server's visit result decides which events apply: an unsuccessful draw crosses out
  travel and shopping and adds "Try Again Next Week." Clock time cannot award a number or
  resolve a delayed draw. The journey's transitions remain driven by the server.
- **The visit token authorizes one visit.** Registering stores a token on the device
  (`bay-compassion.visit-token` in local storage); every later status check and the cancel action
  authenticate with it. Clearing browser storage loses access to that visit. The store throws the
  token away only when the server answers 401 (it names no visit) or 410 (its session has ended);
  any other failed check keeps it and polling carries on, since the server keeps only the token's
  hash and cannot hand it out again once registration closes. Each drop is reported to Sentry (see
  "Lost numbers" in `docs/observability.md`).
- **The guest domain owns a weaker, device-local credential.** `GuestStore` reads
  `bay-compassion.guest-device-token` from local storage and sends it on registration. The server
  stores only its hash. With no recognized token, the server creates a new guest, issues a fresh
  token, and the store saves it after registration succeeds—even when the phone number duplicates
  an older record or a record from another device. A recognized token reuses the guest row and
  refreshes all profile fields. After a successful registration, the store also saves the entered
  name and phone number under `bay-compassion.guest-identity`. The identity indicator reads only
  that browser-local copy; it never retrieves a guest profile from the server — with the one
  exception of a worker's QR code, below. A legacy token with no local profile therefore shows no
  indicator until the guest registers again.
- **Each of the guest's own registrations, sign-ups, and claims records the browser it came from.**
  The server adds or updates a `guest_devices` row for the guest and the request's install ID, in
  the same transaction, so a browser that lost its device token and signed up again can be traced
  to both records. Nothing on the guest's screens changes.
- **A worker's QR code puts a guest they added by hand onto the guest's own phone.** An admin-added
  guest has no device credential, and their visit's token was never handed out, so nothing on a
  phone can follow them. After a manual add, the admin feedback line offers "Show QR code for their
  phone" (except for an after-the-fact `served` record), which asks `/api/admin/guest-claims` for a
  single-use code valid for fifteen minutes and shows it as a QR code linking to `/claim#<code>`.
  The code rides in the URL fragment, so it never reaches a server log or link preview, and
  `ClaimView` removes it from the address bar as soon as it has read it. Nothing happens until the
  guest taps "Set up this phone": the code is single-use, and a phone that already holds an identity
  or a visit — possibly someone else's — is warned first, because claiming replaces both and the
  server keeps only hashes, so what was there cannot be recovered. `/api/guest-claim` (rate-limited
  alongside the other public writes) issues the phone a device token, gives the guest's visit in
  the current session a fresh visit token, and returns the name and phone the worker entered. This
  is the one place a guest profile is read back from the server, which is acceptable because the
  code that authorizes it was handed to that guest in person. `GuestClaimStore` saves both
  credentials through `GuestStore.adopt` and `VisitStore.submit`; `adopt` clears the previous
  guest's notification state at once and reloads consent for the guest now on the phone. A worker
  can only issue a code for a guest no phone holds who was added in the last fifteen minutes. A
  manager (`manage:guest-access`) can issue one for any guest from the guest's Actions menu —
  including one already on another phone, after confirming the phone number on file. Scanning that
  override signs the old phone out: its device credential stops matching, the visit is re-keyed, and
  any push subscription on the visit is dropped. Every code records which device credential it may
  replace, so it fails if the guest changed phones after it was issued. See
  [`roles.md`](roles.md#putting-a-guest-on-a-phone) for the security reasoning.
- **`/signup` is its own route (`SignupView.tsx`) for creating a guest identity without a visit.**
  Saving information (name and phone, via `/api/guest-information`) is decoupled from lottery
  registration.
  `SignupView` redirects to `/` as soon as it mounts if the browser already has a device token —
  there's nothing left to ask, so the guest lands back on `GuestView`, which shows whatever its
  normal status resolution decides (lottery form, visit status, or the current session status). A
  browser with no device token instead sees the identity-only form and, on success, an inline
  "your information is saved" message on `/signup` itself. The home screen no longer links to this
  flow; the legacy `/signup` route remains available directly. Guests normally provide their details in the combined lottery registration form.
  `GuestSignupForm` renders only the identity fields (`GuestInformationForm`, submitted through
  `GuestStore.signUp`, no visit created). `GuestCombinedForm` renders the lottery-entry fields
  (`GuestLotteryForm`) plus the identity fields unless the device already has a cached local
  identity. Both are zero-prop store consumers and read and write the in-progress fields through
  the shared `RegistrationStore`.
- **`/help` explains a market Saturday step by step.** `HelpPage` is lazily loaded, like the
  legal pages. It is the escape hatch for a guest the home screen leaves unsure, so it is reachable
  from the app bar's ? icon, the app bar menu, and the footer on every guest screen.
  It carries the same steps as the printed flyers in `public/flyers/`: sign up from anywhere at
  10:30 for 15 minutes, the lottery at 10:45, shopping at 11:30, and bringing the phone used to sign
  up. Its copy is the `help` translation group; change the flyers alongside it.
- **Closed Saturdays are announced on the home screen.** When `/api/market` reports `closures` —
  dates the recurrence pattern skips, from today up to the next opening — `GuestMarketStatus` shows
  `ClosureNoticeCard` above the market status (under a visit on market day): the closed days, the
  reason's one-line notice, and a link to `/closed`. `ClosureDetailsPage`, lazily loaded, tells
  each reason's details, when registration opens next, and the other food markets in
  `other-food-markets.ts`. A reason is a `ClosureReason` with its copy in the `closureNotice`
  translation group, so a new kind of closure is a new reason and its translations, not new UI.
- **Signing up and entering the lottery are visually one screen but two components.**
  `GuestCombinedForm` composes `GuestInformationForm` (name, phone) and `GuestLotteryForm` (age
  range, household size, children/seniors, per-session questions) inside a single `<form>`, while
  `GuestSignupForm` composes only `GuestInformationForm`. Both reuse `GuestForm` for their shared
  heading, submission state, error, button, and privacy treatment. Market registration submits to
  `/api/lottery-registration`; the standalone sign-up path submits to `/api/guest-information` and
  creates no visit. Lottery registration carries the same identity fields and invokes the shared
  guest-information persistence service inside the visit transaction, so both writes succeed or
  fail together.
- **Market status and visit status remain separate.** `VisitStore` keeps its current visit scoped
  to the market being displayed by matching `marketEventId` whenever either side loads, then
  `GuestView` composes that guest-specific state with `MarketSessionStore.currentStatus`. A
  current-market visit can show registration, queue, call,
  or outcome details; a cancelled visit falls back to the market state so the guest can register
  again while registration remains open. A visit from another market cannot override today's
  screen. When there is no visit to present, `registration_closed`, `lottery_pending` and
  `service_started` share one card — each only reaches a guest who never registered, so each
  apologizes for the missed window and says when registration next opens. There is no separate client-side card-state or session-phase
  model beyond those server-owned statuses.
- **Household composition — age range, household size, and how many children/seniors (55+) the
  guest is shopping for — is entered fresh at every visit and lives only on `visits`, not on the
  guest's identity.** `GuestLotteryForm` asks for these details each time a guest enters a session's
  lottery; the browser separately keeps its own last-entered copy in `localStorage`
  (`bay-compassion.guest-household`) purely to prefill that form next time — it's never sent to the
  server as part of identity, and never read back from a server-side guest profile. A prefilled
  household is shown as a summary the guest must confirm ("Yes, still right") before the submit
  bar counts the form as ready. "Change" edits a draft in a dialog: "Update", enabled once
  something changed, puts it in the form and confirms it; "Cancel" returns to the summary. The
  confirmation is per visit and never saved,
  and the bar also waits for every one of the session's questions, optional ones included. Without saved
  counts, household size defaults to 1 and children and seniors each default to 0. Every count must
  be a whole number, and children and seniors together can be no more than the household — the
  guest counts among the seniors when they are 55 or older. Children cannot shop on their own, so
  the children must also be fewer than the household. This is a policy check, not proof: a guest can
  still misreport their household. `HouseholdComposition`
  ([`src/models/household-composition.ts`](../src/models/household-composition.ts)) holds these
  rules for both the form, which shows each problem next to its field, and
  `/api/lottery-registration`, which refuses a submission with a sentence and a code per field. See
  [`data-model.md`](data-model.md) for how this moved off `guests`. Each visit also snapshots the
  normalized phone number so later reconciliation can see earlier values after a guest renews their
  identity.
- **The visit status polls.** The root's `VisitStore` re-checks `/api/visit` on a timer for as long
  as the visit may still change — `registered`, `waiting`, `called`, or `no_show` — so the guest
  sees the lottery result, call, or return to the queue even without notifications, and keeps doing
  so if they wander to another route on the same device. Push is a convenience, never the only
  channel. That schedule is shown, not hidden: while a refresh is pending, the visit card carries a
  countdown to the next update and tells the guest they do not need to reload — a screen that looks
  frozen is what sends someone to the browser's refresh button in the first place. Separately, the
  application-level `MarketSessionStore` re-checks `/api/market` every five seconds while the page
  is visible. It pauses while the page is hidden or suspended, then refreshes immediately when the
  guest returns. Both the guest and admin screens observe that same state, so a guest sitting on
  the closed screen sees registration open without reloading, and the countdown strip receives a
  new `registrationClosesAt` if an admin closes registration early or extends the window. That strip,
  pinned under the app bar above the form or the guest's lottery card, takes its phase from
  `RegistrationClock`: counting down to opening in the last ten minutes before it, "opening…" until
  the server agrees (asked again every second), "Registration is open" for ten seconds, then
  counting down to closing.
- **A standby guest sees a card of their own** (`StandbyVisitStatus`, see
  [standby.md](standby.md)). `/api/visit` sends their `track` and `standby_number`, and no "now
  calling" numbers. The card shows their S number, which the worker reads out with their name, says
  plainly that standby isn't guaranteed, and turns green with "come to check-in now" when they are
  admitted. No text or push is sent, and the Saturday timeline is left off: it is the lottery's path,
  which they have stepped off.
- **A waiting guest is told where they stand.** `/api/visit` returns their number — `queue_position`,
  or `priority_number` (`P1`, …) for a guest a worker put at the front — and how many waiting guests
  are ahead of them, so they can judge whether to stay by the door or sit down. It also returns
  `nowCalling`, the highest main number called so far, which only ever counts up, and `called`
  and `calledPriority`, every number at the entrance now in each series. The guest's own number
  heads their card on a dark board, and the `line-position-indicator` flag picks what sits under
  it: the guests-ahead count with its row of figures (`guests-ahead`), a "now calling" row that is
  the room display in miniature — the main number filled and any `P` numbers as pills
  (`now-calling`, the default) — or nothing (`none`). The room display's "Already Called" numbers,
  the rest of a batch, sit outlined beside the main number only while the
  `guest-earlier-called-numbers` flag is on; it is off by default, since a stakeholder thought they
  would confuse guests. The same number heads the `/kiosk` room
  display (`highestCalledNumber` in `netlify/services/queue-board.mts`), so a guest's phone and
  the screen on the wall never disagree.
  Once called, the whole card is replaced by an "it's your turn" panel rather than a changed status
  word — a guest glancing at their phone from across the room has to catch it. It keeps the
  guest's number on the same board, in green, for the worker at the entrance to check, and the
  same "now calling" row under it — `/api/visit` keeps sending the called numbers once a guest has
  been called. A turn never expires, but for a guest who is late or taking their time, the board
  starts to warm toward yellow three minutes after the call (`calledAt`, the clock the queue desk
  shows) — like the registration countdown — faster with every minute, and at ten minutes the card
  says that others are waiting behind them. A screen reader hears how long ago they were called.
- **An admin can add a guest directly, at any stage of the session.** The worker fills in the same
  identity and household form components a guest uses, inside a dialog, so the two never drift
  apart; those components write to the shared `RegistrationStore`, which the dialog empties each
  time it opens — back to the default household counts — so a worker's own remembered details never
  leak into another guest's record. When the server refuses the guest, the dashboard shows its
  reason, since the dialog has already closed. The
  resulting visits are created with `source: admin` — and can be handed to the guest's phone with a
  QR code, as above — and how far the session has progressed decides what the worker may choose — see `admissionsFor` in
  [`src/services/guestAdmission.ts`](../src/services/guestAdmission.ts):
  - While registration is open or in its grace period, the worker picks between entering the guest
    in the lottery (`registered`, no
    queue position, exactly like a self-registration) and handing them a spot outright (`waiting`,
    at the front of the waiting guests or the end; at the front, with a `P` number of its own). A reserved spot comes out of `capacity`, so it
    is one fewer place for the draw to give away.
  - A guest entered into the lottery can also be given better odds — the worker picks a named tier
    (standard, higher, highest) which maps to a `lottery_weight` multiplier. This shifts the odds
    without guaranteeing anything: a weighted guest can still miss out. Only a worker can set it,
    and only on a guest going into the draw; a self-registration is always weighted 1.
  - Once the grace period ends (`lottery_pending`), the lottery pool is frozen. From then through
    service, a walk-in can only go straight into the line.
  - Once the session has ended, the only thing left to record is `served` — someone who was handed
    food outside the app. That visit never joins a queue.
  - At any time — during a session, or between sessions when there is none and it is the only
    choice — the worker can **just save their details** (`manualAdmissionsFor`). That creates the
    guest with no visit and no device credential, skips the household fields (they belong to a
    visit), and still offers the QR code, so the guest's phone can take the record over and register
    itself next time. The guest database lists guests with no visit — these, and anyone who only
    used `/signup` — with the status "No visit" and no queue actions.
- **Notifications are best-effort.** SMS requires an explicit consent step (separate from just
  having a phone number on file) and Twilio to be configured. Consent belongs to the guest, so it
  applies to future visits until the guest revokes it. `GuestStore` sends the browser-local device
  credential to the authenticated `/api/notification-status` endpoint during initialization,
  which hashes it to identify the guest and restores consent without exposing profile data. The
  same credential authorizes `/api/sms-subscription`; no visit token participates in consent. On a
  new opt-in, the server sends a one-time welcome text confirming that updates are working, then
  looks up the guest's visit in the newest non-ended market event and sends the appropriate
  catch-up text if that visit has a live status. Registration confirmed and registration closed
  are push-only; they never produce a text. If the guest previously sent
  `STOP`, the notification status includes the Twilio sender that received it. The consent dialog
  explains that the guest must send `START`, opens a prefilled text to that sender, and lets the
  guest check again after returning to the app. The identity indicator shows a
  loading indicator while retrieving notification state, a local error if retrieval fails, and a
  single SMS opt-in button before consent that becomes a compact enabled status afterward. The
  identity card's menu lets the guest revoke SMS consent, forget the locally stored identity and
  device credential, or view and copy that credential as their device ID. A guest without a saved
  identity sees no identity card; they provide their details when entering the lottery, or receive
  an identity when a worker adds them. Push notification plumbing remains in place, but push controls are not currently shown to guests.
  Admin broadcasts still reach eligible visits over any subscribed channel whose visit isn't cancelled.
- **Cancelling is only possible before service.** The cancel button appears only while the visit is
  `registered` or `waiting`, and not at all once the session has ended. It asks first, in the
  confirmation sheet `App` mounts for every screen (`ConfirmationDrawer`, driven by the root's
  `ConfirmationStore`) — the same sheet every admin confirmation uses. Nothing is sent to
  `/api/visit` until the guest confirms in it.
- **An ending session resolves anyone left over.** However a session ends — closed, auto-closed,
  or reset — every visit still `registered`, `waiting`, or `called` becomes `cancelled`, so nobody is
  left holding a status that implies service is still coming, and nobody is marked a no-show for a
  session the market ended. See [`session-lifecycle.md`](session-lifecycle.md#the-visit-lifecycle) for the full
  set of visit transitions.

## Dev Mode guest previews

Loading a demo scenario returns credentials only for the fake guests it creates. The Dev Mode
picker opens the selected guest in a separate tab, using the same guest screens and APIs shown
above. That tab stores identity, language, household defaults, and visit credentials in its own
session-storage namespace, leaving the normal browser identity unchanged. Refresh preserves the
preview; exiting clears it. Notification enrollment is disabled in preview tabs. An ended demo
visit expires normally, showing the regular post-session guest experience.
