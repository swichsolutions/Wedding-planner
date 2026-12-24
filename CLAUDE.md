# CLAUDE.md — Georgian Wedding Platform ("Georgian Knot")

> Project handover / working brief. Read this first in any Claude Code session.
> Owner: Beka (Swich Solutions, Tbilisi). Stack: Angular + .NET 8 + PostgreSQL.

---

## 1. What we're building (one paragraph)

A Georgian-language wedding-planning destination for couples in Georgia (Tbilisi first),
modelled on **The Knot / Zola / WeddingWire** mostly Knot. Couples come to discover, compare, and
shortlist every vendor they need for a wedding — photographer, videographer, decorator,
venue/restaurant, makeup, hair, florist, DJ/band, cake, dress, suit, rings, transport(car rental). Vendors get rich, photo-heavy profiles. The product's center of gravity is
**content + discovery for couples**, with a vendor directory attached — NOT a directory
with content bolted on. That ordering is deliberate (see §3).

## 2. Why this idea (context for future-me)

- Proven model globally (The Knot since 1996, 200k+ vendors; Zola; WeddingWire).
- All global players are US-centric, English, USD, US wedding norms. **None localize for
  Georgia** and almost certainly never will (small market). That's the opening.
- No clear Georgian-language, mass-market, self-serve wedding vendor *marketplace* exists
  yet. Local competition is mostly full-service *agencies* — a different business, mostly
  chasing foreign/destination couples — plus a couple of platform-shaped players to watch.
- Fits Beka's stack (Angular/.NET/Postgres), design sensibility, and local-language edge.
- Avoids the walls that killed prior projects: no NBG/bank regulatory gate (if payments
  stay out — see §4), no Meta/platform gatekeeper.

## 3. The core strategic truth (do not forget this)

**This business lives or dies on COUPLE TRAFFIC, not on the software.**

The Knot started as *content for couples* (planning guides, "Weddings for the Real World"),
built the couple audience first, and monetized vendors only afterwards. Couple traffic is
the whole game. The hard, slow, unglamorous work of the first 6–18 months is **SEO +
Georgian-language content + Instagram**, not coding. The platform is almost secondary at the
start. If couples don't come, no monetization model works — commission, listings, or ads.

Known risks to respect (all real, none fatal but all slow):
- **Cold-start:** no couples without vendors, no vendor value without couples. Seed vendors
  free first; build their profiles for them from their Instagram.
- **Delayed payoff:** couples book 6–18 months ahead and never return (one-and-done). Work
  done in January may not show a wedding/review/revenue until autumn. Plan emotionally for a
  long dead zone before the first proof point.
- **Cultural headwind (open question):** Georgian wedding sourcing may be word-of-mouth /
  Facebook-group / Instagram-DM driven. Validate that couples will actually *use a directory*
  before over-investing. (Scout the FB groups + IG hashtags where couples ask "ვინ მირჩევთ
  ფოტოგრაფს?")

## 4. Monetization & payments — UNDECIDED, build payment-agnostic for now

Beka is **not yet committed** on money. Build so this can be decided later without rework.

What we reasoned through (record so we don't re-litigate):
- **Commission on bookings = fragile.** High-value, low-frequency, both sides want to avoid
  a middleman fee, Georgian culture is phone/relationship-driven → heavy disintermediation
  ("platform leakage"). Don't anchor the business on commission.
- **Featured/VIP listings (TNET / myauto.ge model) = the likely model, but timing matters.**
  Charging "pay to exist" on day one fails (no traffic = no vendor value). Correct sequence:
  listings FREE first → generate couple traffic → THEN sell visibility ("you got 40 views &
  8 contacts free last month; featured gets 3x — 150 GEL/month"). Sell *more of a proven
  result*, not a promise.
- **Caveat on the listings model:** Beka's payer pool is small/fixed (~max a couple thousand
  vendors), unlike myauto's huge pool. Cheap-per-payer pricing won't generate much. Either
  charge more per vendor (justified by real bookings delivered) or treat the directory as a
  modest side-income, not a big business.
- **Lead/advertising model warning:** The Knot got sued (2025) over "fake brides" — vendors
  paying for leads that don't convert feel cheated. If we ever do paid leads, design for
  lead quality/proof.

**Build directive:** No payment processing in MVP. No escrow, no deposits, no commission
tracking. Couples and vendors handle money between themselves. This keeps us OUT of fintech
/ NBG territory entirely (the thing that killed PayTaxi). A "Featured" flag on vendor records
is enough plumbing to switch on paid placement later via a single TBC/BOG e-commerce
integration when/if we decide to monetize.

## 5. MVP scope (build this, nothing more)

A **content + directory** product. No payments, no real-time booking, no calendar sync.

### Couple-facing (the priority — this is what brings traffic)
- Browse vendors by category, city, price range, style/aesthetic tags.
- Vendor profile pages: photo-heavy portfolio, starting price + range, areas served,
  contact (phone, Instagram, message form). Real-wedding galleries > styled shots.
- Search & filter (category, location, price, style).
- Wishlist / saved vendors.
- **Wedding budget planner** (couple enters total budget → suggested allocation across
  categories using Georgian wedding norms). SEO gold + great first-visit hook.
- **Content/SEO surface:** planning guides, checklists, real Georgian wedding features.
  This is a first-class part of the product, not an afterthought.
- Bilingual/trilingual: **Georgian primary**, English secondary.

### Vendor-facing
- Self-serve profile creation (name, category, photos w/ reordering, pricing, areas, contact).
- Inbox for couple messages.
- Basic analytics: profile views, contact/message counts. **This analytics data is the future
  sales tool** for selling featured placement — track it from day one even though it's free.

### Admin
- Vendor approval / moderation, content management, a "Featured" toggle (dormant until
  monetization is decided).

### Explicitly OUT of MVP
Payments, escrow, deposits, commission, real-time calendars, booking confirmation flows,
dispute resolution, multi-tenant architecture (single tenant — it's one platform, ours).

## 6. Tech stack & conventions

- **Frontend:** Angular + TypeScript. Visual-heavy, mobile-first (couples browse on phones).
## Design skills — use by role, never all at once

Building UI is one job; don't invoke multiple design skills simultaneously (causes
conflicting guidance). Use each for its specific role:

- BUILD with `frontend-design` only. It's the default UI builder for every surface.
- GENERATE the design system once, at project start, with `ui-ux-pro-max`
  (palette, spacing, and Georgian-script-friendly fonts). Save output to a tokens
  file and then stop invoking it.
- REVIEW after a surface is built, as a separate pass: `web-design-guidelines`
  for accessibility, and `impeccable` anti-slop detectors to catch generic/templated
  look. Do not run reviewers while building.
- Do NOT invoke `design-taste-frontend` and `frontend-design` together — they're
  both builders and will conflict. Pick frontend-design.

Aesthetic target (concrete): clean, editorial, photo-forward, card-based browsing,
generous whitespace, mobile-first. Vendor portfolios are the showcase — invest design effort there.

### Brand palette & type (decided 2026-10-12 by Beka + Taso, the designer; supersedes the PDF brandbook)
Tokens live in `frontend/src/styles/_tokens.scss`, and the theme lives in `_brand.scss`.
The theme is applied with the `.theme-brand` class. Since C2 (2026-10-29) every page is on it: App
puts it on `<body>` (so overlays and drag previews get it too) everywhere except a couple's
invitation at `/w/…`, which keeps its own design. New pages follow the same rules:
- **Large backgrounds:** plain white `#FFF` everywhere (Beka, 2026-11-03; the earlier ivory
  `#FAF7F2` read as a "warm" page). Ivory-deep `#f0ece6` stays for small fills and sunken panels.
  The home final call is white too (no large peach section any more). Exceptions from the
  2026-11-12 review: the home day-schedule section sits on ivory-deep so it reads apart from the
  white organizer above it, and the account steps (`/signup`, `/register`, `/planning/start`)
  are ivory `#FAF7F2` pages with a photo beside the white card.
- **Buttons:** every `.btn` is a pill (Beka, 2026-11-03); the one exception is the catalog's
  search button (`.btn--square`). Every carousel has one "next" control in its far right corner
  (`components/carousel-arrow`, host class `.car-arrow`): the gold ring, which fills while the
  carousel waits to move on its own, with a thin arrow inside. No "previous" arrow.
- **Small movements (2026-12-10, from a reel Beka sent; branch `feat/micro-motion`):** the design
  stays as it is and only how things move changes. Timings are tokens (`--dur-press`,
  `--dur-spring`, `--dur-slide`, `--ease-spring`, `--ease-press` in `_tokens.scss`); "reduce
  motion" switches all of it off (`_base.scss`, and the count-up checks it itself). No library.
  - Whatever is drawn as a button gives way while pressed and springs back a little past its
    size: every `.btn`, the catalog's chips, the home page's own pills (`.pill-cta`,
    `.hero__cta`, `.start__card-sub`), the organizer banner's button and the guest-count chips.
    One rule, the `press` mixin in `styles/_motion.scss`, and one depth, `--press-scale` (0.94
    since 2026-12-11; 0.97 at first, and Beka asked for more after trying it on his phone:
    under a finger the press is hidden, what is seen is the way back, 2.4% past its size).
    A new control shaped like a button takes the mixin; cards, plain words, and the halves of a
    switch or a tab row don't (those have the sliding highlight).
    The press moves the `scale` property, never `transform`: an entrance animation that keeps
    hold of `transform` after it ends, or a hover that lifts the control, cancels a press
    written as a transform without a word. That is how, at first, only the green buttons gave
    way (the hero's white button and the final call's dark one stood still). App adds an
    empty `touchstart` listener, without which iPhones don't show a pressed state at all.
  - A switch or tab row has ONE highlight that slides to the chosen child, not a background that
    jumps: put `appSlideIndicator` on the row (`core/slide-indicator.directive.ts`, it only
    measures) and draw the shape with the `slide-indicator` mixin (`styles/_motion.scss`). On
    the sign-up switch, the budget's two views, the guest list's filter and the dashboard's
    tabs. The sign-up switch's halves are two pages: `indicatorKey` carries the highlight over.
    Not on the admin's tabs or the budget's category chips yet.
  - A sum that changes counts to its new value: `[appCountUp]="n" [countFormat]="fn"` on an
    EMPTY element (`core/count-up.directive.ts`; the directive writes the text, the server's
    HTML included). `[countFromZero]` only for figures that load after the page (dashboard,
    organizer overview). Inside an `aria-live` region it holds the region busy while counting.
  - A heart pops only on the tap that saved it (`.heart-pop` in `_components.scss`, set by
    `justSaved` in the card and the profile), never for a heart that arrives saved.
  - A refused form is felt (2026-12-10, second reel): `focusFirstInvalid` (`core/forms.ts`, every
    form's failed submit) shakes each wrong field once; a tick box shakes by its row. An error
    line (`.auth__error`, `.cform__error`) shakes as it appears. After a wrong password the
    cursor returns to the password with its text selected. The same movement lives twice (the
    `refuse` keyframes in `_components.scss` and `REFUSE` in `forms.ts`): change them together.
  - Rows used often move in under 300 ms: `--dur-slide` is 260 ms (340 at first).
  - A profile's full-screen photo opens out of the photo that was tapped and closes back into
    it (2026-12-11, third reel: "expand the same element"). `core/photo-flight.ts` draws the
    opened picture over the page's photo and lets it come home (and the other way on closing);
    the page's photo is hidden while its copy is in the air. The dark and the buttons come and
    go in `vendor-profile.scss` on the tokens the flight reads (`--dur-slow` in, `--dur-base`
    out, `--ease-out`). Script that reads a time token goes through `cssTimeMs`: the live
    build writes `420ms` as `.42s`, and the first release flew for 0.42 ms because the local
    site does not (so try a movement on the built site, `wrangler dev`, before it goes out).
    The view shows the page's own 1600px copy first and the stored file
    once it has loaded (`lightboxSrc`): the copy is there at once, so it is what flies, and
    the view no longer opens on a black screen. It works because both places show the whole
    photo; a cropped photo (a card) cannot fly this way as it is. With "reduce motion", or
    when the page's photo is not loaded or not on the screen, it opens and closes at once.
    From the same reel, kept for a later place at Beka's word: icons that melt into each
    other (copy → ✓) instead of a hard swap.
  - A save that went through is seen on its button (2026-12-11, the same reel's "pulse to
    confirm"). Beka asked first whether it would fight the press: it does not, the press moves
    `scale` and the ring is an outline (the focus ring, a box-shadow, is untouched too).
    `[appSavePulse]="saved()"` (`core/save-pulse.directive.ts`) on the save button: when the
    save comes back, a ring leaves the button's edge (700 ms; it spreads on `--ease-out` and
    fades on ease-in, because on one curve it was gone in 150 ms) and the „შენახულია" note
    draws its tick (`.saved-note`; it must share a parent with the button). Only for the save
    that just went through: not for a note that comes back with its tab, never after a failure
    (that has the shake). On the dashboard's two save buttons, the plan's settings and the
    password on `/account`. A new save button with a "saved" note beside it takes both; a save
    that a toast confirms does not. A ticked task does not pulse: under the list's default
    filter („დარჩენილი") the task leaves the list the moment it is ticked.
  - The sign-up card turns over with its switch (2026-12-12, a fourth reel: a card that turns
    like a book page when its two-way switch is pressed). On „ქორწილს ვგეგმავ | ბიზნესი მაქვს"
    the form's card turns away on its upright axis and comes round as the other form (150 ms
    out, 280 in, a few degrees past flat and back); the way back turns the other way. The
    photo beside it only fades into the other page's photo, for as long as the card takes. It
    turned too in the first trial and Beka chose „card only, photo fades": a picture that wide
    swinging round is too much for a calm site. So a card may turn here; a large photo does not.
    - The two forms are two pages (`/signup`, `/register`), so the browser's view transition
      carries it, started by hand for this one page change (`go` in `components/signup-role`;
      the router's own `withViewTransitions` is NOT on: it would wrap every page change of the
      site, the list's kept place and the back arrow included). The switch's links are plain
      hrefs with a click handler for that reason, not `routerLink`. The other page's code is
      fetched before the transition starts, so the frozen page never waits for a download.
    - The movement is `html.role-flip` in `_components.scss`: the class is on `<html>` only
      while the transition runs, and the names (`role-card`, `role-photo`, `role-bar`) exist
      only under it, so no other page change is touched. The header has a name only to be drawn
      above the card, whose near edge grows out of its frame on the way round.
    - "Reduce motion", or a browser without view transitions, changes the page plainly.
    - Not on `/login`: it has no switch. Offered for the links between sign-in and sign-up and
      not taken up.
  Skipped on purpose (desktop-only or wrong for a calm site): buttons leaning to the mouse, a
  light following the mouse, labels that appear on hover. Next groups, not built: undo in the
  toast, steps sliding by direction, rows that move when their order changes.
- **Warm charcoal `#302B2D`:** text, cards and dark surfaces (footer, scrims). Secondary
  text `#585454`, muted text `#6d6868`, small fills `#f0ece6`.
- **Evergreen `#29483F`:** buttons ONLY (hover `#1D352E`), through `--color-action`.
- **Mint `#DCECE4`:** only inside photos, never a UI colour.
- **Peach `#F2CEBB`:** small fills and status chips only. No peach pill labels above headings
  (removed everywhere on 2026-11-12: reviewers took them for buttons). A pill shape is for
  things that can be clicked.
- **Gold `#B69A68`:** decorative only (fine lines, the rings). Never text.
- **Type (2026-11-17/18, Beka, after trials on the home page):** headings and large text
  (`--font-display`) are **Geo Bauhaus**; small text is **FiraGO** (he did not like Noto Sans
  Georgian for it; GF Aisi was not readable at text sizes, 2026-11-03). Noto stays as the
  fallback behind both, and on a couple's invitation.
  - Geo Bauhaus is a 1995 font with one light weight: `public/fonts/GeoBauhausNusx-Unicode.woff2`
    is our copy with the Georgian letters moved to their Unicode places (the original has them on
    Latin keys). It has no Latin letters, „ “, long dashes or ₾: inside a heading those come
    from `'Heading Latin'` (FiraGO's regular weight served for every weight, 2026-11-20), so a
    Latin vendor name is as light as the Georgian letters beside it. English headings
    (`:root:lang(en)`) are 'Heading Latin' alone. Something that must be bold Latin (the
    header's wordmark) uses the text face, not `--font-display`.
  - It is hard to read small, so its letter spacing follows the size: every rule that sets
    `--font-display` also sets `letter-spacing: var(--tracking-display)` (about 1px at 18–20px,
    nothing from 40px up). Do the same in a new rule. The bare `h1`–`h5` rule does not, because
    many headings switch to the text face in their component.
  - FiraGO (OFL): four weights in `public/fonts`, cut down to Georgian, Latin, digits,
    punctuation, arrows, ≤ ≥ and ₾ (★ ✓ ✕ are not in FiraGO at all; 29 kB each; `firago-subset.py` was a one-off, the full files are in
    github.com/bBoxType/FiraGO). A character outside that set falls back to Noto.
  - Tried and not taken: ALK Rounded, Noto Serif Georgian, Geo Bauhaus for all text.
  The GF Aisi `@font-face` rules stay in `_base.scss` for the invitation designs only.
- **Reaching a business (Beka, 2026-12-10):** on a profile the call button and the message
  button are always side by side, as on myauto.ge / mymarket.ge, which everyone here knows.
  - The call button carries the number itself, not the word „დარეკვა" (`core/phone.ts`:
    `phoneText` shows a Georgian number in groups however it was typed, `phoneHref` dials the
    full +995 one; a shape it does not know is shown as typed). The message button is an icon
    and „მიწერე" (his word for this button, over „მისწერე"). There is no separate phone line
    any more. Writing is the evergreen one: it is the lead that goes through the site.
  - The pair is one template (`#reach` in `vendor-profile.html`), drawn twice: at the top of
    the info block, and under 1024px in a bar that sticks to the bottom of the screen (`.cbar`:
    sticky, so it rests above the footer at the page's end; it steps aside while the block's
    own pair is in view). Toasts come up above the bar (`_components.scss`, which repeats the
    bar's 73px).
  - Computers hide the number's last four digits behind „ნომრის ნახვა" („599 12 ** **",
    `phoneMasked`; Beka, the same day, after myauto.ge). The first click shows the number, dials
    nothing and is the contact we count: a number read off a screen and dialled from a phone
    left no trace, and that count is what featured placement will be sold with. Phones show the
    whole number: there a tap already calls and is already counted. "Computer" is a device with
    a mouse (`(hover: hover) and (pointer: fine)`, written in `vendor-profile.scss` and in
    `callClick`: change them together), and CSS makes the choice, since the server cannot know
    the device. This is for counting, not protection: the whole number stays in the page's code
    and in the call button's spoken name. A number `phone.ts` does not reshape is never hidden.
  - **Writing needs a couple's account; calling does not (Beka, 2026-12-11).** Open to everyone,
    the form let any script or passer-by write, and what a business gets must be a real lead
    (messages are also the count featured placement will be sold with). It is the myauto.ge
    way: the number is for everybody, writing is for an account.
    - The account is asked for last, not first (`components/contact-form`). A visitor writes
      and presses „გაგრძელება"; only then comes „ბოლო ნაბიჯი" with „რეგისტრაცია" and „შესვლა".
      Signing in happens in the window over the form, and the message goes the moment they are
      in. Signing up leaves the page: the text waits in this tab (`MessageService.rememberDraft`,
      an hour, like the remembered save), and when they come back as a couple the profile opens
      the form again and sends it (not counted as a second contact). The text starts waiting
      only when one of the two buttons is pressed, and closing the form drops it
      (`closeContact`): nothing is ever sent later for someone who read "an account is needed"
      and turned back. One short line at the top of the form says so from the start
      („გასაგზავნად საჭიროა ავტორიზაცია."; a four-line explanation was there first and Beka
      found it too much): nobody is surprised at the end.
    - Only couples write. A business account or the admin is told so and gets no form (a
      business writing to businesses is an offer, not a lead). A signed-in couple's form
      starts with the account's e-mail, which they can clear; „ტელეფონი ან ელფოსტა" is still
      the rule for what the business gets. So nothing on the way to a message offers
      „ბიზნესი მაქვს" (Beka noticed it at the end of the sign-in window): opened from the
      form, the window has one „რეგისტრაცია" under „არ გაქვს ანგარიში?"
      (`AuthModalService.open({ coupleOnly: true })`), and the sign-up page hides its
      couple/business switch while a message waits (`MessageService.hasDraft`). Everywhere
      else both stay, as decided on 2026-11-28.
    - The API enforces it (`MessagesController`: the Couple role; the message keeps the plan it
      came from in `CoupleId`; messages from before have none). One plan sends at most 30 a
      day, on top of the per-address limit. E-mail confirmation is NOT asked for here (the
      light kind stays light): an account made with an invented address can still write, so
      this stops casual junk and scripts aimed at an open form, not someone determined.
    - When this goes live, the site goes first and the API second: the old site posts without
      a token, and the new API would refuse it.
    - **The business is told by e-mail (Beka, the same day):** `Email/NewMessageEmail.cs`, sent
      from `MessagesController` after the message is saved (a mail that fails never loses the
      message). It is a notice and a button to the inbox (`/dashboard?tab=messages`), never the
      text, the writer's name or the phone: his choice, so the business comes to the site to
      read. Because it shows a stranger nothing, it goes to an unconfirmed address too. It goes
      to the account that manages the profile (`AppUser.VendorId`); `Vendor.MessageEmail` is
      used by nothing. Georgian with one English line (whoever pressed "send" is the couple, so
      the page's language says nothing about the reader). It says „თქვენ" to the business
      („ახალი შეტყობინება მოგივიდათ", his wording), the one text that does: the site and its
      other mails say „შენ". A message that comes while an earlier
      one of the last 30 minutes is still unread brings no mail of its own (`QuietAfterUnread`):
      the first notice already leads to the same inbox, and the mail provider's daily allowance
      is shared with password resets. A service mail: it does not look at the news consent
      (`account.newsHint` has said so since the consent was built).
  - A label on a photo („რეალური ქორწილი", which a business ticks per photo in its dashboard,
    and the photo counter) is a small dark rectangle, never a pill or green: it can't be clicked.
- **The profile's arrow (Beka, 2026-12-11):** the arrow above a profile's photos goes back when
  the visitor came from a page of this site: a button, „უკან", which returns to that page as it
  was left (its filters, the place in the list). He had opened a profile from a list, pressed the
  arrow and landed on the category's city page. With nothing of ours behind (a search result, a
  shared link) it is the link it always was („საქორწილო დარბაზები თბილისში" → `/darbazi/tbilisi`),
  and that is what the server draws, so search engines still find the city page from every profile.
  - `core/page-behind.service.ts` (`PageBehind.canReturn`, `.back()`): every entry of the tab's
    history carries a note of the page behind it (in its state, `wpBehind`), which survives back,
    forward and reload. App starts the service. It never leads back into a step of an account
    (`/signup`, `/login`, …): after one of those the arrow is the link. Another page that wants
    a back arrow uses this, not a link that guesses where the visitor came from.
  - The place in the list survives a reload too (`core/place-kept.service.ts`, started by App
    beside `PageBehind`; found in the tests of the same day: profile opened from a list,
    reloaded, then back, by the arrow or the browser's own, landed at the list's top). The
    router remembers places in memory, under numbers that start again with every load, so after
    a reload it hands back another page's place, not "none". Each history entry therefore keeps
    its own place (`wpPlace`, written when a link leaves the page) and the load it was last
    shown in (`wpLoad`); an entry from before the reload gets its kept place once the page is
    tall enough (a list arrives before its cards), unless the visitor has moved meanwhile.
    Entries of the current load are left to the router. Not covered: reloading the list itself
    still opens it at the top.
  - A business types its city itself. One typed in Latin ("Tbilisi") is shown in Georgian where
    we know the town (`cityKa` in `core/city-name.ts`, applied once, in `VendorService`); a town
    we don't know keeps its Latin letters and takes „-ში" after a hyphen. The town list follows
    `CatalogRules.CityRegions` in the API.
  - **A saved edit shows to the first visitor after it (Beka, the same day).** The Worker keeps a
    rendered page for up to a day, and the first visitor after an edit used to get the page as
    it was („ფლორისტები Tbilisiში" was a copy from before that florist's city was corrected).
    Now the API keeps a list of the pages whose data changed (`Search/PageChanges.cs`,
    `GET /api/changes`), the Worker asks for it before it serves a stored copy (`changeMarks`
    in `server.edge.ts`: one question per 5 s, 1 s to answer), and a copy older than its page's
    last change is rendered again while the visitor waits.
    - The list is fed by `IndexNowQueue`: whatever writes something a public page shows calls
      `_indexNow.Vendor / Content / Paths` after it is saved, or that page stays as it was
      until its copy ages out. A page a business has left (an old city, a category unticked
      under „ასევე სთავაზობს") is named by hand there, as `UpdateMe` and `DeleteVendor` do.
    - The list lives in the API's memory, for ONE API instance: after a restart every page is
      rendered once more on its next visit, and two instances would give different answers
      and no stored copy would be served at all. While the API does not answer, pages are
      served by age as before (5 minutes fresh, then the old copy and a new render behind it).
    - Still worth checking before looking for a bug in a wrong word on a live page: compare the
      page with the API's answer and read `x-edge-cache` (HIT / STALE / MISS).
- **Catalog filters (2026-12-10):** the filters are one row of chips, not a box of the browser's
  grey dropdowns. Each is `components/filter-chip` (`app-filter-chip`): it says the filter's
  name until something is chosen, then the value (with the name before it where the value says
  nothing alone, `[prefixed]`), and opens a list. A chip in use has the dark edge and heavier
  words; nothing in the row is filled, so it never competes with the chosen category above.
  - With a mouse the list is ours (arrows, Enter, Escape, Home/End; the keyboard stays on the
    chip; the page moves up when the window has no room under it). Under a finger
    (`pointer: coarse`) the chip is covered by a real `<select>` nobody sees, so the phone opens
    its own list. CSS picks one of the two; use the chip for any new filter instead of a bare
    `<select>`.
  - On/off features are chips without a list, ticked while on (`.cat__toggle`). „მეტი ფილტრი"
    and „ფილტრების გასუფთავება" are plain words in the same row, as tall as the chips
    (`.cat__quiet`). The order of the list is the same chip with arrows drawn in it, at the
    row's right end.
  - Under 768px the chips wait behind one „ფილტრები" button that counts the filters in use
    (stacked, they pushed the first card a whole screen down); the order chip stays beside the
    button and says a short word once an order is chosen (`vendors.sortShort`), so the two share
    a row down to 320px.
  - Both rows of categories carry `appChosenInView` (`core/chosen-in-view.directive.ts`): a row
    that scrolls sideways brings its chosen child into view, without moving the page.
  - A control drawn under an invisible one (the chip's drawing under its button) must not sit
    above it when it shrinks on a press: give the control its own `z-index`, or the press ends
    on the drawing and never becomes a click.
  - There is no „სტილი" filter (Beka, 2026-12-13). Photo/video and decor had one, with a „სტილი"
    line on the profile and boxes in the dashboard; he took all three off. `STYLE_GROUPS` in
    `core/catalog.ts` is empty for that reason. What businesses ticked stays stored, so naming
    the groups there again brings all three back. Don't write "choose a style" in a catalog text.
- **The catalog's groups are picture tiles (Beka, 2026-12-13).** Above the list the ten groups
  were ten plain words that broke onto a second row; he sent alta.ge, The Knot, Zola and
  dressup.ge as what he would rather have. Now they are one row of tiles (`.cat__groups` in
  `vendor-browse`): the group's own picture from the home carousel in an arch, its name under it.
  - The pictures are the carousel's, at 300px (`public/media/cat/<name>-300.webp`, 6–18 kB each;
    `GROUP_PICS` in `vendor-browse.ts` names the two whose file is called otherwise). A new group
    needs its picture in both sizes' places: the carousel's and this one. Their alt is empty: the
    name beside each says it. „ყველა კატეგორია" is the first tile, four of the pictures small.
  - The chosen tile has a thin charcoal ring and heavier letters (not gold: a state has to be
    seen). A tile is a card, so it does not take the button press; a mouse over it zooms the
    picture a little.
  - All eleven share the row from about 1350px (a 1366px laptop) and grow with the window up to
    140px. A tile is never narrower than its name's longest word needs („მომსახურებები"; a name
    may use half of the gap at each side), so a name never breaks inside a word. Narrower than
    that the row scrolls sideways and runs off the screen's edge: a finger swipes it, and a mouse
    gets the carousels' "next" ring in the page's right margin (`app-car-arrow`, no fill, named
    „მეტი კატეგორია"; from the row's end it goes back to the start). The ring is drawn only
    after the browser has measured the row (`groupsScroll`), never by the server, and it never
    stands past the window's edge (in a window under 1000px it would widen the whole page).
  - The keyboard's focus ring goes round the arch, in the chosen ring's place, not round the
    tile and its name.
  - A custom property inside the row must not be called `--ring`: that is the site's focus ring
    (`box-shadow: var(--ring)`), and a variable of that name there switched the ring off.
  - From 1024px the search stands beside the lead text, not on a row of its own: the tiles are
    about 100px taller than the words were, and this gives most of it back. The pills of the
    group's categories and the filter chips under the tiles are as they were.
  - Not taken: a left column with the category tree (alta.ge, dressup.ge). The filters are a row
    of chips, and a column would need a second design for phones.
- **What a venue also offers (Beka, 2026-12-11):** a profile's „ასევე სთავაზობს" row is two lists
  drawn as one. First the categories the business ticked (`Vendor.AlsoOffers`, which
  also lists it on that category's page); catering reads „კვება და ქეითერინგი" there (`offerKey`
  in `core/catalog.ts`), while the category, its page and its address stay „ქეითერინგი". Catering
  is the one offer that is a line on the profile only (his choice the same day): a restaurant
  serves food in its own hall and is not a caterer, so `/keiteringi` lists caterers alone
  (`CatalogRules.ProfileOnlyOffers`, read in `VendorsController.List`). He chose it knowing that
  the live page's four listings were all venues: it stays empty until a caterer signs up, and
  that is not a bug. Then a
  venue's services: „მომსახურე პერსონალი", „განათება", „ხმა", „ღონისძიების კოორდინატორი" (my
  word for the last one; he was unsure between that and „წამყვანი", which is the MC and already a
  category). They are kept with the features (`SERVICE_FEATURES`; `CatalogRules.Features` in the
  API must list them too) and are not catalog filters. Parking and rooms stay under „დამატებით".
  When this goes live the API goes first: the old one drops a service it does not know on save.
- **„ასევე სთავაზობ" crosses groups (Beka, 2026-12-24).** Until then a business could tick only
  the categories of its own group, and a decorator that also decorates cars, or rents them, had no
  way to be found on the cars' pages (the alternative, two accounts, is still what fits two truly
  separate businesses with their own photos and prices; several profiles under one account is not
  built, and waits for a business that asks for it). Now the API takes any category but the
  business's own (`ApplyCatalogFieldsAsync`); catering is the one that stays with the venues
  (`CatalogRules.ProfileOnlyOffers`, mirrored by `PROFILE_ONLY_OFFERS` in `core/catalog.ts`). In
  the dashboard the group's own boxes stay as they were, and the other groups' categories wait
  behind a folded „სხვა ჯგუფის კატეგორიები" row (`.dash__more`), open when one is ticked, with one
  line of warning: the profile is listed there with its main photo and price. A group's page
  lists such a business too (`CatalogRules.ListedCategoriesOf`, in `VendorsController.List`), and
  `IndexNowPaths.ForAlsoOffered` names the other group's page. The extras of a ticked category
  follow it as before (a decorator that rents cars is asked about the driver). The card on the
  other page still says the business's own category („დეკორატორი · თბილისი"): that is honest, and
  one profile has one photo pool and one price. Deploy order: the API first (the old one drops
  a category of another group on save).
- **Sound and lighting are not a category (Beka, 2026-12-11).** He asked whether they need one or
  belong in „სხვა მომსახურებები". Neither: The Knot (25 categories) and Zola (12) have none, and
  WeddingWire's "Lighting & Decor" is decorators with a few audio firms, its smallest category.
  There a venue, a DJ or a rental company brings them. So two categories tick „განათება" and „ხმა"
  under „ასევე სთავაზობ", the way a venue does: „ავეჯისა და ინვენტარის გაქირავება" (`inventari`)
  and „ბენდი და DJ" (`musika`). A business that does only sound and lighting registers as a rental.
  A band or DJ has a third box, „აპარატურა" (`equipment`; his word, the same day: it comes with
  its own gear), and nobody else is asked for it. On a profile the three read in one order:
  „განათება, ხმა, აპარატურა" (`SERVICE_FEATURES` is that order for every business).
  The list is per category, not per group (`CATEGORY_SERVICES` and `featuresFor` in
  `core/catalog.ts`; `CatalogRules.CategoryServices` and `AllowedFor` in the API, which must
  match): a decorator or a tamada is not asked. Not catalog filters. If the sales calls bring
  several businesses that do only this, make „ხმა და განათება" a category under „მუსიკა და
  გართობა" then; an empty category page now would cost more than a missing one. Same deploy
  order: the API first.
- **A car's driver (Beka, 2026-12-14):** a car rental (`transporti`) ticks „მძღოლით", „მძღოლის
  გარეშე" or both: two boxes, not one, because a box left empty must mean "not offered", never "the
  other one". They are extras, not services: under „დამატებით" on the profile („მძღოლით" first
  whichever was ticked first) and in the dashboard. Asked per category (`CATEGORY_EXTRAS` and
  `extrasFor` in `core/catalog.ts`; `CatalogRules.CategoryExtras` and `AllowedFor` in the API, which
  must match): car decoration is not asked, unless it ticks „მანქანა" under „ასევე სთავაზობ" (then it
  is listed on the cars' page, so it is asked too).
  - In the catalog the pair is ONE chip, „მძღოლი", with the two as its choices, on `/transporti` and
    the group's page, not on car decoration's. Not two toggles: the list's `?features=` must all be
    ticked, so two toggles on would find only the rentals that offer both. A rental with both is
    found under either. A driver carried to car decoration by the category links stays in the
    address but does not narrow the list there (no chip to show it).
  - No car business was live when it was built. When it goes live the API goes first (the old one
    drops a feature it does not know on save).
- **Tap targets (2026-12-10):** whatever a finger taps answers on 44px. A link that is one line
  of text keeps its look and gets an invisible edge instead: `@include touch.hit-area(8px)`
  (`styles/_touch.scss`, uses `::after`); keep the edge inside the gap to the next control, and
  share that gap when two such links are stacked (the mixin's third value). On phones the sign-up boxes are 44px rows and the language buttons 44px. The
  card's heart is drawn 40px and answers on 44. The dashboard's tick boxes (`.dash__check`) are
  44px rows under a finger since 2026-12-11 (32px before, found when the sound and lighting
  boxes were tested on a phone). Left as they are: the home page's carousel dots
  (24×28, set in the scans of 2026-11-12/20), the category chips (38px) and a few one-line
  links of 32–36px. When
  measuring in a browser, scroll with `behavior: 'instant'` first: the page scrolls smoothly, and
  a measure taken mid-scroll is cut at the screen's edge.
- **Width:** pages fill wide screens (decided 2026-10-29). Use `.container` (up to
  `--container-max`, 1920px, with `--gutter` at the sides); don't cap a whole page at a narrow
  max-width. Only running text keeps a readable line length (~46rem); on wide screens put
  side-by-side columns next to it rather than empty space. Short pages still end with the footer at
  the bottom of the window (App is a flex column).
- **One screen:** the account pages (`/signup`, `/register`, `/login`, forgot / reset password)
  and `/contact` fit one desktop screen without scrolling (Beka, 2026-11-12). Their spacing,
  title and field sizes follow the window's height (`section.auth` and `.static-page--fit` in
  `styles/_components.scss`, `inquiry-form.scss`). Keep that when adding fields or text to them.
- **Sign-up boxes (2026-11-26):** every sign-up form (couple, vendor, vendor with a code) shows
  `components/signup-consent`, two boxes above the button, both unticked:
  1. „ვეთანხმები წესებს და კონფიდენციალურობის პოლიტიკას": **required** (Beka wanted a box
     people tick, not a sentence); the date is kept in `AppUser.TermsAcceptedAt`.
  2. „მინდა მივიღო სიახლეები და შეთავაზებები ელფოსტით": **optional, never pre-ticked, never
     joined with the first**; kept in `AppUser.NewsConsentAt` (null = no). `/account` has the
     same choice as a switch.
  The admin's „ელფოსტები" tab downloads the addresses of those who agreed to news as a .csv for
  a mailing tool; the site itself sends no marketing mail, and marketing goes only to that list.
  A new way to create an account must offer both boxes. Google sign-in has neither: such an
  account has no recorded acceptance and no news consent (it can switch news on in `/account`).
- **E-mail confirmation (2026-12-02, the light kind, Beka's choice over a wall):** a password
  sign-up works at once and is mailed a link (`/confirm-email?uid=&token=`, 7 days;
  `Auth/EmailConfirmation.cs`). Until it is opened the account is "pending"
  (`AppUser.MustConfirmEmail` and not `EmailConfirmed`), and that matters in two places only: its
  address is left out of the admin's news .csv, and publishing its business profile asks the admin
  first ("publish anyway" exists: the admin may know the business, or our mail sits in spam).
  `components/email-reminder` shows on `/planning`, `/dashboard` and `/account`, never on `/`.
  Accounts from before were never asked and are never pending; Google sign-ins are confirmed by
  Google. A new way to create a password account sets `MustConfirmEmail` and sends the mail.
  Don't make it a wall without asking: sign-ups are still being won one phone call at a time.
- **Video links (2026-12-02):** a business pastes up to six links to its own **YouTube or
  Instagram** videos in the dashboard's „ფოტო / ვიდეო" tab; we store no video. Vimeo was read at
  first and removed the same day (Beka: nobody here uses it). Links are stored canonical
  (`Vendor.VideoLinks`), and the player's address is built from the id alone. The reading rules
  live twice and must change together: `Api/VideoLinks.cs` and `core/video-links.ts`. A new
  YouTube link is asked about at YouTube's oEmbed when saved (`VideoLinkProbe.cs`; deleted, private
  or "no embedding" is refused; any unclear answer lets it through; off with
  `Videos:CheckLinks=false`). Instagram can't be asked without an app key, so the dashboard says the
  video must be public. On the profile a video is a picture and a play button until pressed
  (`components/video-player`), one plays at a time, and a plain „გახსენი YouTube-ზე" link sits
  under each in case the video dies later. An Instagram reel is different (2026-12-03): Instagram's
  own frame shows at once (lazy, sized by the height it posts to the page), because Instagram
  decides per reel whether other sites may play it, and many come with only a picture and „Watch
  on Instagram" (Kvarteti Unisoni's did). We can't make those play here; YouTube always plays.
- **Putting a page on the theme:** add `host: { class: 'theme-brand' }` to the page component
  (see `pages/home/home.ts`). Style it with the v2 tokens the theme re-points: `--paper`,
  `--paper-deep`, `--ink`, `--spruce`, `--color-action`, `--font-display`, `--font-body`. The
  legacy v1 names (`--color-brand-*`, `--color-sage-*`, `--color-gold-*`, …) are NOT themed.
  They keep the old colours, so convert them when restyling a page. `design-system/MASTER.md`
  still lists the older "Program on Paper" palette; its colours and fonts are superseded.

### Site structure (information architecture)
Source of truth: the Georgian guide `Wedding Planner Guide final.docx` (Taso, 2026-10-15, not in
the repo; it replaces the earlier sitemap docx). Its plan, the decisions taken on it (2026-10-21)
and progress live in `design-system/BUILD-PLAN.md`; the approved detail (categories, filters,
schedules, tasks, URLs) in `design-system/PROPOSALS.md`. `REDESIGN-PLAN.md` is the older
condensation — where it disagrees, BUILD-PLAN wins. Check new pages and nav changes against these.
- `/` is the public landing page and is the **same for everyone**, signed in or not. It is
  server-rendered, and the server can't see who is signed in. Never branch it on auth.
  Its sections, in order (2026-11-12 review): hero → "საიდან დავიწყო?" (three steps) →
  categories → organizer → day schedules → FAQ → final call. The first two share one stage:
  on the first scroll the hero photo fades into the second section's photo (the bride under
  a parasol in the park since 2026-12-13; the black-and-white couple in the car, first until
  then, is the middle step's photo now, between two in colour), the hero's words give way to "საიდან დავიწყო?" with its button and step pills,
  and the box in the middle of the hero becomes the first step's card
  (`core/scroll-stage.directive.ts`; pinned from 1024px, two plain blocks below). The box is
  see-through on every step. On phones the steps' cards are a screen lower, so the hero there
  draws its own copy of the first step's box round the arch in the photo (`.hero__frame`,
  Beka, 2026-12-13: without it the phone's first screen looked empty). It is a picture of
  the card, not a link (a tap that scrolled to the steps was tried and dropped the same
  day: the box does nothing on a computer either). On a phone it stands under the words,
  placed and sized from the screen's height; in a wide window that is not pinned (a
  computer's window under 1024px, from 768px) it is the pinned box at rest, the same place,
  size and letters, so narrowing a window does not move it. Not drawn on a screen under
  620px tall. Tried and rejected by Beka on 2026-11-12: the hero photo
  shrinking into the box and staying there as the first step's picture (a small photo over a
  different background, while the other steps' boxes were see-through).
- Header (2026-11-12 review): the three menus start right after the logo, and every dropdown
  opens to the right from its own title.
- The couple's organizer ("ჩემი ქორწილი", sitemap §06) lives at **`/planning`**. It is the
  overview (`pages/planning/couple-overview`, B7): the personal banner, the next step, and one block
  per tool, tasks and payments included.
  Dashboard and organizer work goes there. Budget/guests/seating are its sub-tools, and so is
  the invitation (`/planning/invitation`; guests open it at `/w/<slug>`).
- Header: logo, three section menus, sign in, and a CTA ("რეგისტრაცია" since the texts of
  2026-11-12, which becomes "ჩემი გეგმა" after sign-in and opens `/planning`). No "ჩემი ქორწილი" group in the header:
  the organizer has its own inner menu. "დაგეგმე ქორწილი" opens `/` (there is no `/plan` page);
  its dropdown is დღის განრიგები · მოსაწვევები. Couples who sign in on `/` land on
  `/planning`. Anywhere else they stay on the page they were on.
- **Where a vendor signs up (2026-11-28).** A tester told to "register as a vendor" could not
  find it: the header's one „რეგისტრაცია" button opens the couple's form, and the vendor's was a
  small last line there and in the sign-in window. Now the choice is made where sign-up starts:
  - both sign-up cards open with a switch „ქორწილს ვგეგმავ | ბიზნესი მაქვს"
    (`components/signup-role`; `/signup` and `/register`), and the sign-in window ends with the
    same two as buttons under „არ გაქვს ანგარიში?";
  - every catalog list ends with „საქორწილო ბიზნესი გაქვს?" and the button „დაამატე შენი ბიზნესი"
    (`components/vendor-invite`), and a category without vendors says so instead of "change the
    filters";
  - the phone menu has a row for vendors.
  The desktop bar has no vendor link: between 1280 and 1500px there is no room for one (107px
  free at 1280), and the plan keeps the bar short. Don't add one without checking those widths.
- "რჩევები და იდეები" stays, at `/rchevebi` since 2026-11-13. Its mock articles get replaced with real content.
  While only one of its sections has articles (the blog), the header shows it as a plain link
  with no dropdown (review of 2026-11-17; `navGroups` in `app.ts`).
- **Addresses are transliterated Georgian (Beka, 2026-11-13)**, in the style of
  `/fotografi/tbilisi/<vendor>`, and no page links to an address with query parameters:
  a catalog category is `/<slug>` (`/fotografi`), a catalog group is its Georgian name
  (`/sivrtseebi-da-kveba`, `/foto-da-video`; map in `core/catalog.ts` and the API's
  `SiteAddresses.cs`, which must match), guides are `/rchevebi/blogi|shtagoneba|realuri-qortsilebi`,
  day schedules `/ganrigebi/<khelis-motsera|jvristsera|mkholod-tsveuleba>`. `/vendors` stays the
  catalog root (he was not sure about renaming it); the tool pages (`/budget`, `/guests`,
  `/seating`, `/invitations`, `/planning`) were not renamed. Filters stay query parameters.
  Every old address answers 301 (`core/old-addresses.ts`, used by the Worker, Express and the
  router). New pages follow this: a Georgian path, never a parameter, for anything that should
  be found in search.
- **The Georgian word for a vendor (Beka, 2026-11-28): never „მომწოდებელი".** Georgians rarely
  say it for a wedding business (it means a supplier of goods) and he expected it to confuse.
  Two everyday words do its work, and the whole site was reworded by hand that day:
  - to couples the catalog offers **„მომსახურებები"** („შენახული მომსახურებები", „დაამატე
    მომსახურება"), as the menu („სივრცეები და მომსახურებები") and his own articles already said;
  - whoever offers them is a **„ბიზნესი"** („ბიზნესი მაქვს", „ბიზნესისთვის", „ბიზნესის ანგარიში";
    the admin panel's tab is „ბიზნესები");
  - a business's page is its **„პროფილი"**; a count is „შედეგი" (the list) or „ვარიანტი" (running
    text); where a person is meant, the sentence does without a noun („მისწერე", „მათთან").
  Not „პარტნიორი": that is the couple's other half on this site. Not „ვენდორი", „პროფესიონალი" or
  „კომპანია" either (he was offered them). English keeps "vendor". The API's Georgian texts
  follow the same rule (the starter tasks in `StarterTasks.cs`, where a reworded title keeps its
  old one in `Former`; the terms and privacy seed texts).
- Site copy: the texts of the public pages follow `Homepage texts.docx` (2026-11-12, not in the
  repo): header, the seven home sections, sign-up, vendor sign-up, about, contact, for-vendors,
  the catalog and guides intros. The three example days (`core/day-schedules.ts`) carry that
  file's names and moments; their times are ours. Still to do with Beka, as that file says: the
  schedules page (`/ganrigebi`; options per moment, music rows), the guides' blog / ideas split, and the
  texts inside the account.

- **Backend:** .NET 8.
- **DB:** PostgreSQL.
- **i18n:** wire up Georgian/English from the start; Georgian is default. Don't
  retrofit localization later.
## SEO (product requirement, not a nice-to-have)
- SSR: server sends fully-rendered HTML; JS hydrates after. Couples and Google both
  get a complete page without waiting on client-side rendering.
- Clean URLs per vendor and per category×city (e.g. /fotografi/tbilisi/<vendor-slug>), and
  per category and group (see "Addresses are transliterated Georgian" above).
- The sitemap is generated by the API and served at `weddingplanner.ge/sitemap.xml` by the
  Worker (robots.txt points there). Deploy the frontend before the API when addresses change.
- AI use (Beka, 2026-11-13): search and AI answers are allowed, training is not
  (`Content-Signal` line in robots.txt).
- IndexNow (2026-11-13): the API tells Bing & co. which public pages changed (`Search/IndexNow.cs`;
  hooks on vendor approve/edit/delete, reviews, content create/edit/delete). On only when
  `Site:PublicOrigin` is https. `IndexNow:Key` (appsettings.json) must equal the file
  `frontend/public/<key>.txt`; a new public page type needs its own hook there.
- **Titles (2026-12-08):** Georgian letters are wide (~15.5 px each in Google's results; a Latin
  one ~9.5), so a title holds about 37 Georgian letters before Google cuts it. Every public page's
  title goes through `seoTitle()` in `core/page-title.ts`, which appends " | WeddingPlanner" only
  where the whole stays under 580 px; `fitTitle()` picks the richest of several candidates that
  fits (city pages, profiles). Articles and catalog pages can carry a short `SeoTitleKa` for
  search results; the heading stays the headline. `node scripts/seo-check.mjs <origin>` reads the
  sitemap and reports title widths, H1s, word counts, repeated first paragraphs, empty alts,
  JSON-LD types and links into robots-blocked paths (run it on `npm run preview:cf` before a
  release, and on the live site after one, slowly).
- **Catalog texts (2026-12-08):** a catalog page's intro, FAQ, search title and description are
  written in the admin panel's „კატალოგის ტექსტები" tab (`CatalogText`: scope group / category /
  category-city, key = the page's address segment(s); `api/catalog/text`, `api/admin/catalog-text`).
  The page asks for it beside its list (4 s limit on the server; null → the built-in lead: the
  group's own line, `catalog.groupLeads`, or the category's `categoryTag`). The FAQ is rendered as
  `<details>` and as FAQPage data. An article can name its category (`ContentPage.CategorySlug`):
  the category page then lists it and the article leads to the category. A category×city page
  with one business is noindex and out of the sitemap until a second arrives or it has an intro.
  Vendor profiles open „შესახებ" with one fact sentence from the data (name, category, city,
  regions, price, capacity); „მთელი საქართველო" replaces a list of every region.
- Content comes from REAL DATA, not generated filler. A vendor page's SEO substance is
  the vendor's actual bio, pricing, portfolio (with descriptive alt text), reviews, and
  areas served. Do NOT pad pages with boilerplate marketing copy.
- No duplicate/templated text across similar pages. Category×city pages must differ by
  more than a swapped city name — real vendor lists + genuinely distinct intro content.
- Avoid thin pages (a profile with no text won't rank) AND avoid bloated repetitive copy.
  Aim for enough unique, substantive, data-driven content per page.
- Per-page unique <title> + meta description generated from the page's actual data.
- Semantic HTML + schema.org structured data (LocalBusiness / Service) on vendor pages.
- Keep components lean, lazy-load routes, small initial bundle — page speed is a ranking
  factor. Don't ship monolithic heavy components.
- Single-tenant. Keep it simple.

## 7. Suggested data model (starting point, not final)

- `Vendor` (id, name, category, city, areas_served, price_min, price_range, bio,
  instagram, phone, message_email, is_featured, is_approved, created_at)
- `VendorPhoto` (id, vendor_id, url, sort_order, is_real_wedding)
- `Category` (id, name_ka, name_en, slug)
- `StyleTag` (rustic, modern, traditional, minimalist, …) + `VendorStyleTag`
- `Couple` (id, name, email, wedding_date, guest_count, total_budget)
- `SavedVendor` (couple_id, vendor_id)
- `Message` (id, couple_id, vendor_id, body, created_at)
- `VendorStat` (vendor_id, date, profile_views, contact_clicks, messages) ← future $$ proof
- `Availability` (vendor_id, date, status) ← manual, optional
- `ContentPage` (slug, title_ka/en, body, type=guide|checklist|real_wedding) ← SEO

## 8. First build steps (in order)

1. Project scaffold: Angular front + .NET 8 API + Postgres, i18n wired (ka/en).
2. Vendor model + admin CRUD + profile pages (couple-facing, photo-heavy, SEO URLs).
3. Browse/search/filter by category + city + price + style.
4. Budget planner tool (standalone, SEO-targeted, works before directory is full).
5. Content/SEO pages scaffold (guides, real weddings).
6. Couple accounts: wishlist + message form. Vendor inbox. Stat tracking (silent).
7. Seed 30–50 real vendor profiles by hand (from Instagram) to make the directory look full.

## 9. Code health status (updated 2026-08-24 — don't re-audit without new evidence)

Three full adversarial review passes were completed and ALL findings fixed (commits
2afba7a..e35d79c): a 29-item review, a ~30-finding whole-app sweep, and a verification
sweep of the fixes themselves. Details live in the session memory file
(security-review-status.md). Deliberately accepted, with reasons: no vendors-list
pagination (MVP scale; reviews capped at 200), Identity lockout undercount under truly
parallel failures + login timing enumeration (both bounded by per-IP rate limits),
browse has no city select (never existed; city filter works via URL).

## 10. DEPLOYMENT CHECKLIST (production) — things that WILL break if forgotten

The app is deliberately config-driven; a bare deploy fails in specific known ways:

1. **Proxy `/api`, `/uploads` AND `/sitemap.xml` to the .NET API in front of the SSR
   Node server.** The Angular prod build uses a relative `apiBaseUrl` (`''`); without
   the reverse-proxy route, SSR fetches hit the Express catch-all and get HTML instead
   of JSON. One origin, e.g. nginx/Caddy: those three paths → Kestrel (5119),
   everything else → SSR server. Also set **`Site:PublicOrigin`** (e.g.
   `https://ourdomain.ge`) so the generated sitemap emits public URLs instead of the
   proxy-internal host.
2. **`Jwt:Key`** (≥32 chars) must be set in production config/env — the API refuses to
   start without it (deliberate fail-fast; the dev key lives only in the untracked
   appsettings.Development.json). Since 2026-11-12 the same goes for **`Jwt:Issuer`** and
   **`Jwt:Audience`** (`render.yaml` sets both).
3. **`ForwardedHeaders:TrustedProxies`** (array of proxy IPs) must be set behind any
   reverse proxy — otherwise every client shares the proxy's IP and the per-IP rate
   limits (auth 10/min, messages 5/min and 30 a day per couple's plan, the contact form 3 per 10 min, tracking/search 60/min)
   become site-wide.
4. **Migrations do NOT auto-apply outside Development.** Run them explicitly on deploy
   (e.g. `dotnet ef database update` from WeddingPlanner.Infrastructure, or a migration bundle).
   Roles (Couple/Vendor/Admin) DO seed automatically on every startup, and so does the vendor
   category list (`CategoryCatalog` — 10 groups, 28 categories; it needs the `CatalogAttributes`
   migration applied first). **Back up the database before `SharedPlan`:** it moves every
   couple's organizer data from the user onto a shared plan and can't be rolled back (its
   `Down` refuses; restore the backup instead).
5. **Admin account:** set `Seed:AdminEmail` + `Seed:AdminPassword` (no fallback exists,
   deliberately) or create the admin manually.
6. **Cloudinary** (`Cloudinary:CloudName/ApiKey/ApiSecret`) for photo storage — without
   it the API falls back to local-disk uploads (then set `LocalUploads:PublicBase` to
   the public URL and persist the uploads folder).
   Photos are made smaller in the browser before they are sent (2026-11-30, `core/photo-file.ts`:
   businesses send 25–30 MB camera files, and the API and Cloudinary's free plan refuse them):
   anything over 2560px on the long side or over 8 MB becomes a 2560px JPEG; a photo that fits
   goes up untouched. A new place that uploads a photo calls `preparePhoto` first. The API's 8 MB
   check stays as the safety net. Business photos are shown through `sizedImage` (card 800,
   profile 1600, thumbnails 320); only the full-screen view takes the stored file.
   Venue floor plans (B5) arrive as PDFs, photos or screenshots; a PDF's first page is drawn to
   a PNG in the browser (`core/floor-plan-file.ts`, pdf.js lazy-loaded; its worker is an
   angular.json asset served at `/pdfjs/`), so storage only ever holds images. A couple's
   seating chart takes its own copy of the venue's plan (`IPhotoStorage.CopyAsync`).
7. **`Cors:AllowedOrigins`** = the production origin; **`Google:ClientId`** in BOTH
   backend config and the frontend environment for Google sign-in (omitting it just
   hides the button — password auth still works).
8. **Email (`Email:Smtp:Host/Port/Username/Password` + `Email:From`)** for "forgot
   password", the "confirm your e-mail" mail every password sign-up gets, the notice a business gets when a couple writes to it, and the `/contact` inquiry form — without it the API delivers nothing (it only
   logs a warning), and the contact form tells the visitor it could not send. Inquiries are
   mailed to `Email:ContactTo` (default `info@weddingplanner.ge`) and stored nowhere, so that
   mailbox must exist and be read. Any SMTP
   provider on port 587. Reset links point at `Site:PublicOrigin`, so set that too. The
   link-signing keys live in the `DataProtectionKeys` table (migration
   `AddDataProtectionKeys`), so links survive restarts.

## Deployment (live site)

`weddingplanner.ge` = Cloudflare Workers (Angular SSR, `frontend/wrangler.jsonc`, entry
`frontend/src/server.cloudflare.ts`, build `npm run build:live` = configurations
`production,cloudflare,live`); `api.weddingplanner.ge` = Render (`render.yaml`, Starter, Production env,
`Database__MigrateOnStartup=true`); DB Neon; photos Cloudinary; mail via SMTP (Resend). Runbook and
the one-time dashboard steps: `docs/DEPLOY.md`. The Express `src/server.ts` + `frontend/Dockerfile`
remain for the old Render demo. Local Workers check: `npm run preview:cf` → http://localhost:8787.
