# Bay Compassion contributor guide

## Product priorities

- Before writing project introductions, portfolio copy, or presentation summaries, read
  `docs/project-purpose.md`. It explains the market’s mission and the aims of the app in the
  organization’s voice. Ground the story in the market’s purpose and the signup barriers guests
  face. The app has been in use since October 2026: cite measured outcomes with the period they
  cover and how they are counted, and present unmeasured benefits and the still-undecided
  allocation policy as aims rather than results. Don't describe the app as unlaunched. Guest
  instructions need a separate policy and localization review.

- This is primarily a mobile app. Design and implement for the mobile experience first; desktop responsiveness is not a requirement unless a task explicitly asks for it.
- Write expert-level code: use the abstractions, tooling, modularity, and dependencies a senior engineer would reach for when they are the right tool for the job. This project is maintained largely through agentic coding tools rather than read and hand-edited line-by-line by novice contributors, so simplifying implementations for a beginner reader is a false economy — optimize for correctness, maintainability, and idiomatic use of the ecosystem instead.
- Make the smallest change that fully solves the request. "Smallest" refers to behavior and blast radius, not to the number of files: splitting an oversized file into focused pieces is not scope creep, and neither is extracting a component you had to read in full in order to edit safely. Reuse the existing React, TypeScript, and project patterns before introducing a new pattern or library.

## Storybook

- `pnpm run storybook` opens the component workshop on port 6006. Use it to build and review a component on its own — it is the practical way to see states that are hard to reach in the running app, such as every visit status on `GuestVisitStatus`.
- Storybook configuration lives in `.storybook/`. Stories sit next to the component they cover (`src/components/AppButton.stories.tsx`); the design system documentation pages are Storybook-only content and live in `.storybook/docs/` rather than in `src/`.
- The sidebar is organized by who sees a screen and where, not by source folder, and every entry has a plain name in title case ("Visit/Line Position Dots", not "QueuePositionDots"). The top-level groups are `Design System`; `Primitives` (shared UI building blocks); `Guest Review` (the review document's MDX pages only); `Guest`, grouped by the part of the guest's journey (`Market Page`, `First Visit`, `Registration`, `Visit`, `Identity`, `Text Messages`, `Other Pages`); `Staff` (the kiosk board and queue desk, outside the dashboard); `Steward` (the `/steward` area); and `Admin`, grouped by dashboard view. Give a new story a `title` in the group where a person meets that screen, and add a new group to the preview's `storySort`.
- A story must declare which page shell it renders inside, with `parameters: { shell: 'guest' | 'admin' | 'bare' }`. This is not cosmetic: every rule in `admin.css` is prefixed `.admin-dashboard`, so an admin component rendered without its shell is unstyled. A guest component has no equivalent shared stylesheet; the `guest` shell instead supplies the `.guest-layout` container's width and padding, matching the real page.
- Every story is wrapped in a fresh `RootStore` and a memory router, so a component can call `useRootStore()`, `useTranslation()`, or `useNavigate()` without the story arranging anything. The store is built once per story, and the toolbar's locale picker sets its language — which is what re-renders the shell with `dir="rtl"` for Arabic and Farsi. A story that needs seeded state (a submitting form, a failed request) nests its own `RootStoreProvider` inside, which wins. The decorator also mounts `ConfirmationDrawer` and `NotificationToasts`, as `App` does, so a component that awaits `confirmation.ask()` or raises `notifications.error()` shows its sheet or toast in a story without arranging one — a `play` function reaches it through `within(document.body).findByRole('alertdialog')`, since it renders in a portal. A story that nests its own provider must nest a `ConfirmationDrawer` (and `NotificationToasts`, if it raises one) too (see `SeededVisitStatus.fixture.tsx`): the decorator's copies read the decorator's store, so against a seeded one the sheet never opens and the `ask()` is left waiting. Match text in a `play` function against the entry in `locales.ts` rather than a literal string.
- **Stories share a window on a docs page.** An MDX page renders every story it embeds in one document, so a story that changes something global — `window.fetch`, `localStorage`, `document` — changes it for all of them, and whichever rendered last wins. A visit store refreshes itself every fifteen seconds, so a fake `fetch` made every card on a docs page turn into the last story's status. Hand the fake to the store instead: `RootStore` takes per-store options (`visit: { lookupCurrentVisit, cancelVisit, storage }`), which is what `SeededVisitStatus.fixture.tsx` does. Build a store once per set of args with `useState`, keyed on the args, rather than in the render body.
- The toolbar's **App frame** global (`appFrame`) puts a `shell: 'guest'` story inside the real app bar and footer, in a phone-wide column. It is off by default; the review document turns it on for every story on its pages, so a story never has to say so.
- An MDX docs page joins the review document by tagging itself: `<Meta title="Guest Review/Forms" tags={['review']} />` for a numbered section, `tags={['review-front']}` for the title page. Its place in the document is its place in the sidebar, which is the `Guest Review` list in the preview's `storySort`. Every word in the document is written in MDX; the stories on a page are its figures, and `<Screenshot id="…" />` embeds a screenshot of the running app for a screen a story cannot show (a dialog, a failure, a form just submitted). `pnpm run capture:screenshots` takes the screenshots and prints the pages (see `docs/screenshots.md`).
- A store is constructed by the preview's decorator, which wraps a story's own decorators — so anything a store reads in its constructor (`localStorage` device and visit tokens) has to be seeded at module scope in the story file, not inside a decorator.
- Design tokens live in `src/styles/base.css` and the design system pages read their values from it live. Change a token there, never in a documentation page.
- The color, radius, and type specimens are components (`.storybook/docs/TokenTable.tsx`, `TypeScale.tsx`) exposed as stories in `DesignTokens.stories.tsx` and pulled into the MDX prose with `<Story of={...} />`. Those stories are tagged `!dev` so they stay out of the sidebar while still being covered by `pnpm run test:storybook`. Add a specimen the same way rather than writing JSX inline in an MDX file.
- `pnpm run test:storybook` renders every story in headless Chromium and runs its `play` function. It needs `pnpm exec playwright install chromium` once. It is kept out of `pnpm run checks` on purpose so a fresh clone does not need browser binaries, but CI runs it on every pull request — run it locally when you have changed a component or a story. The same run is available from the testing panel at the bottom of Storybook's sidebar. Story tests are configured in `vitest.config.ts`, where the Vitest addon looks for them, and unit tests in `vitest.unit.config.ts`; the two are never loaded together, because loading Storybook copies `.env` into `process.env` (see the note in `vitest.config.ts`).

## End-to-end tests

- `pnpm run test:e2e` runs Playwright specs from `e2e/` against `pnpm run dev`, driving a real browser through the running app. Like `pnpm run test:storybook`, it needs `pnpm exec playwright install chromium` once and is kept out of `pnpm run checks` on purpose so a fresh clone does not need browser binaries.
- These specs run against the Vite dev server only — no Netlify Functions, database, or Auth0 — so they're limited to guest-facing behavior that works without a backend. See `e2e/README.md` for what that covers and why.
- `playwright.config.ts` emulates a phone by default, matching this app's mobile-first priority.
- Every Playwright test carries a size tag — `@small`, `@medium`, or `@large` — passed as `test('…', { tag: '@small' }, …)`. CI runs everything but `@large` on each pull request; `@large` (the full-stack queue rig in `e2e-queue/`) runs only from the manual **Large E2E** workflow. Tag a new test by what it costs to run, and see `e2e/README.md` for the definitions.

## Presentations

- `packages/presentations` builds the narrated guides published to GitHub Pages. The guest guide's phone runs the real guest app — `GuestHome`, `GuestMarketStatus`, `HelpPage` and the app's stores — so a change to a guest screen, store, or stylesheet changes the guide. After one, run `node packages/presentations/build.ts guest-guide` and `node packages/presentations/verify.ts` (it needs `pnpm exec playwright install chromium` once). See `packages/presentations/README.md`.
- The market dashboard guide's and the team leader guide's phones run the real `AdminDashboard` the same way, so a change to an admin screen changes both guides too. After one, run `node packages/presentations/build.ts admin-guide` and `build.ts team-leader-guide`, `publish.ts` and `verify.ts --admin-only`, which fails by name when a control the narration points at is gone, and look over the stills it writes to `out/<video>/review/`.

## Localization

- All user-facing text must be localized: labels, headings, buttons, validation and error messages, empty states, success messages, placeholders, and accessibility text.
- Text related to the admin dashboard does not need to be localized.
- When adding or changing user-facing text, add or update its translation for **every** language listed in `src/locales.ts` in the same change.
- Use the translation system in `src/locales.ts`; do not leave hard-coded fallback text in components. Keep the `Translation` interface and every locale dictionary in sync.
- `Translation` is being migrated incrementally from one flat set of keys into nested groups per feature area, e.g. `guestView: GuestViewTranslations` for components under `src/components/guest-view/`. When adding or touching translations for a feature area, put them under that area's nested `<Area>Translations` group (named after its `src/components/<area>/` folder) instead of adding another flat top-level key. Convert an existing flat cluster into a nested group opportunistically when you're already working in that area — don't do it as a drive-by unrelated change. `src/adminLocales.ts` predates this convention and is a separate top-level dictionary, not a nested group inside `Translation`; leave that split as-is.
- Preserve culturally appropriate scripts and writing direction for translated content. Do not translate proper names such as `The Bay Compassion` unless the product direction explicitly calls for it.
- After touching either locale file, run `pnpm run check:translations` (`scripts/check-translations.js`). TypeScript already guarantees every language has every key; this instead flags values still identical to English — a likely missed translation. It's advisory, not a hard gate: review each flagged value rather than assuming it's wrong.

## React and MobX

- The app is React throughout — components, routing (`react-router`), and auth (`@auth0/auth0-react`).
  There is no Vue left; anything in the history that mentions `.vue` files, `fromMobx`, or
  `src/react-bridge/` describes a codebase that no longer exists.
- **Stores are MobX observables, so a component that reads one must be wrapped in `observer()`**
  from `mobx-react-lite`. Without it the component renders once against the store and then goes
  stale — silently, with no error.
- `useRootStore()` (`src/stores/react/store-context.tsx`) is how a component reaches the store, and
  `useTranslation()` is the thin hook over it for guest-facing copy. `useRootStore()` throws when
  no provider is present rather than falling back to a fresh store: a per-call fallback hands each
  component its own instance, so two components in one tree quietly stop agreeing.
- Store methods are actions, but only synchronously. Any write after an `await` — including in a
  `catch` or `finally` — needs `runInAction`, or MobX warns and the write escapes batching.
- **A domain class is constructed _from_ state, never the owner of it.** If a store holds one
  long-lived instance, that instance's getters are invisible to MobX and every `observer()`
  component reading them goes stale — silently, the same failure mode as a missing `observer()`.
  Expose it as a `computed` that builds a fresh value object each time the state changes:

  ```ts
  get rules(): SessionRules {
  	return new SessionRules(this._status, this._event);
  }
  ```

  This also keeps the class free of any MobX import, which is what lets the server use it.

- Transient outcomes — an action that failed or finished — are toasts: call
  `rootStore.notifications.error()` / `.success()` from a component or store, never notistack
  directly (its `enqueueSnackbar` is undefined until the provider mounts, which breaks store tests).
  Anything the person needs in order to fix a form stays inline, next to the field.
- Components use Emotion (`@emotion/styled`) for their own styles. Emotion is MUI's own styling
  engine, so MUI can land later without a second styling migration. The design tokens in
  `src/styles/base.css` are plain CSS custom properties and keep working unchanged; shared
  stylesheets in `src/styles/` are still plain CSS, imported once from `src/main.tsx`.
- Guest-facing screens are in the initial chunk and everything else is lazily routed. A guest
  registers on a phone inside a fifteen-minute window, so the admin dashboard and the legal documents
  must not be in the download that stands between them and the queue.

## Style Conventions

- Prefer title case for English page titles, headings, subheadings, navigation items, tabs, and
  short UI labels across the app, project site, README, documentation, and presentations. Capitalize
  the first and last words and major words; keep articles, coordinating conjunctions, and short
  prepositions lowercase unless they begin or end the title (e.g. "Time to Register" and
  "The Need Beyond a Full Queue"). Use sentence case for prose, full-sentence instructions,
  validation messages, and other sentence-length copy. Preserve proper names and follow each
  language's capitalization conventions rather than imposing English title case on translations.
- Use kebab-case for file names except for components (where the casing matters).
- Use the Arrange-Act-Assert (AAA) pattern for unit tests.

## Code and verification

- Use TypeScript and React's existing conventions.
- Keep components small and single-purpose. A component file should do one recognizable job — one screen, one card, one form, one row. Treat roughly 250 lines as the point at which a component should be split _before_ anything more is added to it, and treat the second copy of a piece of markup as the signal to extract it rather than duplicate it. Splitting an existing oversized component while you are working in it is expected, not optional.
- Compose components so that domain state is **read, not threaded**. A component that needs app-lifetime state reads it from the root store (`useRootStore()`, or a thin hook like `useTranslation()`) and is wrapped in `observer()` — see `GuestView.tsx`, `GuestCombinedForm.tsx`, `GuestIdentityCard.tsx`, and `GuestVisitStatus.tsx`. Keep props and callbacks for what a parent genuinely computes for one child, for one-off presentational configuration, and for anything a child should not be able to reach on its own. A long prop list is the symptom to watch for: `AdminDashboard.tsx` handing `SessionView` 25 props is precisely what this rule exists to prevent, and most of those props are values a store getter should expose directly. Do not add a state-management library for this.
- "Avoid premature generalization" means don't invent abstractions for cases that don't exist yet. It does not mean leaving duplicated markup in place, and it does not mean keeping a component large — extracting something that already has two call sites is not premature.
- Business logic belongs in a class, not in a component and not in a loose function. For derived state prefer a MobX `computed` on the relevant store; for a domain action, a store method. A special case bolted into a component to handle a state transition is always a signal that the transition belongs in a domain class or store instead. Domain classes live in `src/models/` (see below).
- **The first-parameter test.** A function whose first parameter carries the domain state is already a method with an explicit receiver, written C-style rather than C++-style. `admissionsFor(status)`, `canRunSessionCommand(status, command)`, and `automaticSessionStatus(session, now)` are `this.admissions`, `this.canRun(command)`, and `this.statusAt(now)` with the `this` passed by hand. Convert those to classes with getters — the type they take (`SessionTiming`, `SessionSettings`) is usually already declared and simply has no methods yet. Converting them is not adding a layer; it is deleting an argument, which is also what removes the derived props a container would otherwise have to thread down.
- Loose functions remain the right call for genuine utilities: type guards over `unknown` (`isVisitStatus`, `isSessionStatus`) and pure formatters and parsers (`toCsv`, `formatUsPhone`, `toLocalDateTimeInput`). These take a primitive, not an instance, so there is no receiver being smuggled. Lookups keyed by an enum (`visitCommandTarget`, `admissionVisitStatus`) belong as `static` members or plain const maps.
- Follow the repository formatter: tabs, single quotes, semicolons, and a 100-character print width. Run `pnpm run format` after edits when needed.
- The app lives in `src/`; static assets live in `public/`; database schema code is in `db/`; and Netlify functions are in `netlify/functions/`.
- Netlify deploys every file in `netlify/functions/` as a function, and function names may only contain alphanumeric characters, hyphens, or underscores. Keep tests for those handlers in `netlify/test/functions/`; a colocated `name.test.ts` fails the deploy. Tests elsewhere, including `netlify/lib/` and `netlify/services/`, stay colocated.
- Within `src/`: shared components sit directly in `src/components/`, and components belonging to one feature go in a subfolder named for it (for example `src/components/admin/`). Model classes — domain classes built from state, such as `SessionTimeline` and `RecurrencePattern` — go in `src/models/`; other business logic, API clients, state-machine lookup maps, and utilities go in `src/services/`. Existing classes in `src/services/` move to `src/models/` when you are already reworking them, not as a drive-by. CSS shared across components, rather than owned by one of them, belongs in `src/styles/` and is imported once from `src/main.tsx`.
- **`src/services/` and `src/models/` are not frontend-only.** Files under `netlify/`, plus `db/schema.mts`, import from both — they are the shared layer between browser and server. Anything placed there must therefore stay free of MobX, React, and DOM APIs, which is the practical reason domain classes are plain TypeScript rather than stores. Server code imports them with a real runtime extension (`../../src/services/reports.js`, `../../src/models/session-timeline.js`), as NodeNext resolution requires. A model the guest's first screen reads must also stay free of heavy dependencies: `SessionTimeline` uses plain `Date` arithmetic, while `MarketLocation` and `RecurrencePattern` use Luxon and are imported only by the server and lazily loaded admin code.
- This is currently a Netlify-targeted application. Keep deployment configuration and server-side work compatible with the Netlify setup in `netlify.toml` and `netlify/`.
- Before creating or editing anything under `netlify/database/migrations/`, read `docs/migrations.md` and complete its pre-merge checklist. Migrations apply automatically to production on the next build — never merge or deploy a migration yourself; a human must review and merge it.
- TypeScript configuration is split by environment: `tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.vitest.json`, `tsconfig.storybook.json`, and `tsconfig.netlify.json` are referenced from `tsconfig.json`. `tsconfig.netlify.json` covers `netlify/`, `db/`, and the server-side database scripts at the app's strictness. Without it those files belong to no project at all, and oxlint's type-aware pass silently falls back to default compiler options there — `strict` still applies, but `noUncheckedIndexedAccess` does not, so an unchecked `list[0]` is an error in `src/` and passes on the server.
- `oxlint` uses type-aware checks; treat warnings as worth resolving when they affect changed code.
- The Mermaid diagrams in `docs/data-model.md`, `docs/session-lifecycle.md`, and `docs/user-journey.md` are maintained by hand and fingerprint the source files they describe. `pnpm run check:diagrams` fails when one of those files changed; update the affected diagram if the change made it wrong, then run `pnpm run check:diagrams --update` to re-stamp. Re-stamping without looking at the diagram defeats the check.
- The project uses Node 26 (see `.nvmrc`). Netlify runs functions on Node 24 when it does not support
  the build's version, so server code must not use anything newer. `tsconfig.netlify.json` leaves
  newer JavaScript built-ins such as `Temporal` out of its `lib`, but `@types/node` describes Node 26,
  so the type check does not catch a `node:*` API that Node 24 lacks.
- The oldest browser a guest brings is Safari 15.4 (iOS 15, the last release for the iPhone 6s and
  7), and the app ships no polyfills. `lib` in `tsconfig.app.json` (ES2022) and `build.target` in
  `vite.config.ts` hold that floor; don't raise either to make a newer API compile — check the
  browser versions in Sentry first. DOM types don't track browser versions, so feature-detect a
  newer DOM API (as `use-language-choice.ts` does for `startViewTransition`).
- Before handing off a change, run the relevant checks. For web-app changes, prefer:

  ```bash
  pnpm run lint
  pnpm run format:check
  pnpm run check:diagrams
  pnpm run test:unit --run
  pnpm run build
  ```

  Or run all five at once with `pnpm run checks` (`scripts/checks.js`), which then also confirms
  the steward area stayed in its own chunk, and prints a clear pass/fail summary for each one. This is a plain script, not a Claude-specific command — it works
  the same for any agent, in CI, or run by hand.

- Do not modify unrelated files or overwrite existing user changes.
