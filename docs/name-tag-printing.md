# Printing name tags

The volunteer queue screen (`/queue`) shows a name tag on every open ticket: the guest's first name
and last initial (with how to say it, when someone wrote that down), their number in a large block
down the right edge, the language they registered in, the date, and a reference code. **Print name
tag** under it sends that tag to the print station, a computer at the market with the label printer
plugged into it, which prints it with no dialog.

The reference code (`Ref 7F3A`) is the last four characters of the visit's id. It is there to tell
a genuine tag from one reused from an earlier session: every visit gets its own id, so a sticker
kept from another market day carries a code that matches none of today's visits, even for the same
guest. To check a sticker, find the guest on the queue desk's list at `/queue` or the dashboard's
Queue tab, where each guest shows the code their tag carries, and compare. Four hex characters
aren't unique on their own, but among one day's visits they narrow a sticker to one.

On a market day the station is **Compassion Food Market**, a desktop app on the check-in iMac
(`packages/check-in-app`). Its one window is the queue desk with the print station in a panel down
its right side, so opening it and signing in once is the whole of starting the station. The
dashboard's Checklist screen walks a volunteer through that, as part B of its **Check-In** station:
whether a station is checking in right now, which account signs in, and the market-day steps. A two-page printed version of the setup, for team leaders, is
[`/support/setup.html`](../public/support/setup.html), listed with the other staff printouts at `/support`.

Chrome is the backup, for when the app won't start. The dashboard's **Help** screen holds the
backup plans (handwritten name tags, when printing fails), what to do when the station misbehaves; **Start Printing by Hand**, with the
[Chrome launch command](#the-chrome-backup) to copy and how to run it in Terminal; and the one-time
setup below. Sign in to the dashboard on the station's computer and open it from there — not from
a phone: whatever device has the page open becomes the station and takes the tags.

## The printer

Built for a **Dymo LabelWriter 450 Twin Turbo** with **Dymo 30857** name badge labels (4 × 2¼ in,
white, self-adhesive):

- It connects over **USB only**: no Wi-Fi, AirPrint, or Mopria. A phone can't print to it, so tags
  always go through the print station below. While no station is online, **Print name tag** is
  disabled and says so.
- While a station is online, a called guest's ticket prints the tag as part of serving them: **Print,
  serve, and call next**, or **Print and mark served** when nobody is to be called. The arrow beside
  it serves without printing. If the tag can't be sent, the guest isn't served and the ticket stays
  open. Once the tag has been sent from that phone, or with no station online, the ticket goes back
  to the plain **Serve and call next** and **Mark served**.
- It's a thermal printer: no ink or toner, just labels. It prints at most 56 mm (2.2 in) across, so
  the 30857's 57 mm (2¼ in) side is the one that goes through the printer, and the text runs along
  the 4 in length.
- It holds two rolls. Load 30857 badges in both, or in the one the station prints to (see below).

The label size lives in one place, `NameTag.label` in
[`src/models/name-tag.ts`](../src/models/name-tag.ts). The on-screen tag is drawn at the same
proportions, so changing labels means changing that one value.

## QR code cards

The same printer prints QR codes on the same 30857 labels, stood upright (57 × 102 mm) rather than
across. Admins and team leaders send them from the Today screen's **Printing Station** section,
under **QR Code Cards**: pick a card and a language, and set how many copies, up to 25.

- **Market Flyer** is a pocket version of the paper flyer, for when those run out. It has only what
  a guest needs: the market's name and address, the code to sign up with, the Saturday times, and
  the reminder to bring the same phone. Apart from the address (`src/services/market-address.ts`),
  its words come from the guest app's _How it works_ page in the chosen language, so it says
  nothing that page doesn't. That means nothing about standby, which is never advertised in print.
- **Premarket Code** is the volunteers' check-in code, the same every week. It prints in English.
- **Standby Code** is the current session's code, with the day printed on it, since a code works for
  one session only. With no session running there is no code, and nothing prints.

A name tag sent while cards are waiting prints first, since its guest is standing at the desk.
The server puts the standby code on the job, because the station's account can't read it. The
station builds each address from its own origin, as the posters do. The card layouts live in
`src/components/print-station/qr-cards/`, and the upright size is `QrCard.label` in
[`src/models/qr-card.ts`](../src/models/qr-card.ts). The desktop app prints any label taller than
it is wide in portrait, so it needed no change. Storybook's **Staff/Print Station/QR Code Card**
shows each card in every language at its real size.

## Setting it up

1. Install Dymo's software for the LabelWriter 450 on the station's computer (it includes the
   printer driver), and plug the printer in over USB.
2. Load 30857 labels.
3. Make the LabelWriter the computer's default printer. The app prints to the default printer
   unless its `printer` setting names another (see the
   [app's README](../packages/check-in-app/README.md#configuration)).
4. Install Compassion Food Market from the latest
   [release](https://github.com/bay-compassion/food-market-app/releases/latest): unzip it, move it
   to Applications, and keep it in the Dock. The first time, macOS blocks it, since it is signed
   with the team's own certificate rather than an Apple Developer ID: choose **Open Anyway** under
   **System Settings → Privacy & Security**. It updates itself after that.
5. Sign in with the shared check-in account's email and password — not **Continue with Google**,
   which Google refuses inside an embedded browser — and save the password when the app offers.
   It fills it in whenever Auth0 asks (see [`roles.md`](roles.md#the-print-station)).
6. Send a tag from a phone. It prints with no dialog and appears in the app's print station panel.

That is all the app needs. To keep the [Chrome backup](#the-chrome-backup) ready too, quit the app
and Chrome, then:

7. Start the print station's Chrome with the backup command, but leave out `--kiosk-printing` (the
   Checklist's first-time command already does), and print one tag through the dialog (send one
   from a phone). In that dialog, choose the LabelWriter, pick the 30857 paper size, set the margins
   to none and the scale to 100%, and, if the dialog shows the printer's own options, choose the
   roll the labels are on. Chrome saves these in the station's own profile. When it signs in with
   the shared check-in account, let Chrome save the password.
8. Quit that browser, open the iMac's everyday Chrome at `/queue`, sign in with the same account, and
   save the password there too. The two profiles keep separate copies.
9. Quit Chrome and open Compassion Food Market again.

## The Check-In Launcher

**Compassion Food Market replaces it.** Don't run it alongside the app: it starts a second print
station, and every tag would print twice. It stays here until the app has proven itself at a market.

Before the app, the check-in computer needed two Chrome windows: the print station, and the queue desk
(`/queue`) in the iMac's everyday Chrome. **Check-In Launcher** is an Automator application that opens
both, with no Terminal window. Double-click it, then sign in to each window if asked, with the shared
check-in account; Chrome fills in its saved password (see [`roles.md`](roles.md#the-print-station)).
The password is never part of the app: `build.sh` copies `launch.sh` into it as plain text.

- **It only opens production** (`app.thebaycompassion.org`). On a preview deploy, use the command below
  and open `/queue` by hand. To point it elsewhere, change `site` in
  [`check-in-launcher/launch.sh`](check-in-launcher/launch.sh) and rebuild.
- **Clicking it again restarts the station.** It quits any running station Chrome and starts a fresh
  one, so it fixes a station that went offline, closed its window, or was left over from first-time
  setup. Phones see it offline for a few seconds, and a tag sent meanwhile prints when it's back. It
  also opens the queue desk in another tab.

It opens the queue desk with `open -na`, not `open -a`. With only the station running, `open -a` could
hand the address to that instance, and the next click, which restarts the station, would close the
queue desk with it. `open -na` with no `--user-data-dir` goes to the everyday profile, starting it if
needed.

### Building it

The source is in [`check-in-launcher/`](check-in-launcher/): `launch.sh` is the script and
`document.wflow` is the Automator workflow it goes into. On the check-in computer, from a checkout of
this repo, run:

```bash
docs/check-in-launcher/build.sh
```

That puts `Check-In Launcher.app` on the Desktop. It needs nothing but macOS, and Automator can open the
result if you want to look inside.

Its icon is The Bay Compassion logo, from `icon.icns`. That file is generated and committed, so the
build needs no developer tools. After the logo changes, run `docs/check-in-launcher/make-icon.sh` on a
Mac with the Xcode command line tools, commit the new `icon.icns`, and rebuild. Recent macOS shows the
round logo on a gray rounded square.

Build it on the computer that will run it. The app is signed ad hoc, not with an Apple Developer ID, so
a copy downloaded or sent from elsewhere is blocked by Gatekeeper the first time: after the warning, go
to **System Settings → Privacy & Security** and choose **Open Anyway**.

## Printing without a dialog: the print station

The computer the LabelWriter is plugged into prints every tag with no dialog at all. It runs
`/printing-station`, signed in as the shared check-in account (see
[`roles.md`](roles.md#the-print-station)). While that page is open and checking in, **Print name
tag** on a volunteer's phone sends the tag there, and says so under the button ("Prints at the
print station"). If the station goes quiet, phones see it as offline within a few seconds and
disable the button until it's back.

In Compassion Food Market, the page asks the app to print (`window.checkInApp`), and the app prints
one label at the page's size, with no margins and no dialog, to the default printer. Nothing has to
be set up in a dialog first, and the app keeps the station running while its window is hidden or
covered. Closing the window only hides it; quitting the app stops the station. See the
[app's README](../packages/check-in-app/README.md#how-it-works).

### The Chrome backup

In a browser, the page prints with `window.print()`, so Chrome has to be started for it. On a Mac
(the page and the Checklist show this command too):

```bash
open -na "Google Chrome" --args --kiosk-printing --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --user-data-dir="$HOME/chrome-print-station" https://<your site>/printing-station
```

- `--kiosk-printing` prints to the default printer with no dialog, using the settings from the last
  print through the dialog in this profile — which is why step 7 above prints one tag the normal
  way first.
- The three `--disable-…` flags keep the page checking in while another window — the `/kiosk` room
  display, say — covers it. Without them Chrome slows a hidden page's timers to about once a minute,
  and phones would see the station as offline.
- `--user-data-dir` gives it a profile of its own, so silent printing never applies to anyone's
  everyday browsing.

How it works: a phone sends the visit (`POST /api/admin/print-jobs`); the server builds the tag
from the database and keeps it in a Netlify Blobs store for this deploy. The station collects
waiting tags every 2 seconds (`GET /api/admin/print-jobs`), which also tells phones it is online,
prints them one at a time, and removes each after printing it. A tag nobody prints within five
minutes is dropped, so a station that comes back online doesn't print a backlog for guests who have
left. One station per market: two stations would each print every tag.

Each visit's History panel keeps the record the station's "printed recently" list doesn't: a
`tag_sent` entry naming the volunteer who sent the tag, and a `tag_printed` entry, with the number
the tag showed, when the station removes it. A tag sent but never printed — dropped after five
minutes — shows only the first. The printer test tag records nothing.

## What to check on the real printer

- The station puts the tag on a page the label's size with no margins, and print-only CSS hides
  everything else on it (`LabelPrint`). So each print is exactly one label.
- Only tested by printing to PDF from Chromium (one 101.6 × 57.15 mm page). **Check it on the
  LabelWriter before relying on it at a market:** that the tag runs along the label rather than
  being rotated or shrunk onto it, that one tag uses one label rather than two, and that nothing is
  cut off at the label's edges.
- If the tag prints small, leaving a white border, the driver's paper is likely set portrait while
  the page is landscape, and the page is scaled down to fit. In the Chrome backup, choose the 30857
  paper in landscape, or with the scale at 100%, in the dialog print of step 7. The app sets the
  page size itself, so a small tag there means the labels or the driver are wrong.
- QR code cards print upright, on a page taller than it is wide. Check that one card uses one
  label, that its top and bottom lines (the market's name, and the reminder or date at its foot)
  aren't cut off at the ends of the label, and that a phone scans each card's code. Check the
  Chrome backup prints them upright too, at 100%.
- The number prints white on a solid black block. Chrome prints that background (the card sets
  `print-color-adjust: exact`), but check the block comes out solid rather than streaked.
