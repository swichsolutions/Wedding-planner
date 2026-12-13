# Local media assets

Served as-is at `/media/...`.

- `videografi.mp4` — muted looping clip covering the home-page videographers
  tile (`home.html` references `/media/videografi.mp4` in a `<video>`). Swap
  the file to change the clip. Aim for < 2–3 MB (it loads on the home page) —
  e.g. a stock site's "small"/540p variant, or a clip from a seeded
  videographer. A CSS crossfade montage of three stills runs underneath as the
  fallback while it loads and for reduced-motion users.
- `organizer.mp4` — the home page's organizer section (`organizer-hero`): a silent 18 s loop of the
  planning tool, 692×1536 to fit the phone's screen, H.264, ~1.3 MB. Made in `video/` (see its
  README), with the interface in Georgian whatever the site's language. Fetched only when the
  section nears the screen and paused once it has left.
- `organizer-poster.jpg` — its poster (frame 52), shown until it plays and under reduced motion.
- `invitation.mp4`, `invitation-poster.jpg` — the same for the invitations page: an invitation being made in
  the builder, a silent 28 s loop, 692×1536, H.264, made in `video/` at 10% slower than the organizer clip.
- `organizer-poster.webp`, `invitation-poster.webp` — the two posters as WebP (q80, same size; 40 and
  60 kB against 74 and 107), which is what the pages show (2026-11-13). The JPGs are the sources:
  re-encode the WebP when a clip and its poster change.
- `gold-ring.webm` — a gold wedding band turning slowly, 5 s loop, 1920×1080, VP9 with a
  transparent background, no sound (provided 2026-10-27, Downloads/Gold_Ring_Web.webm). Shown by
  `components/gold-ring` in the home page's final section (above „დაიწყე შენი ქორწილის დაგეგმვა“,
  replacing the drawn rings), on the welcome form after sign-up and on the partner-invitation
  page. ~3.6 MB, so the video is fetched only when the ring comes near the screen; the poster
  shows until then.
- `gold-ring-turn.webp` — the same turn as an animated image, for browsers that can't show
  transparent video (Safari, iOS, Firefox). Made from `gold-ring.webm`: 400×400, 12 fps, transparent
  (webp q70), starting on the poster's frame. ~0.85 MB, fetched the same way.
- `gold-ring.webp` — its poster: the centre 1080×1080 of the frame at 3.6 s, 720 px, transparent
  (webp q86). Shown first, and on its own under reduced motion.
- `plan-define-4.webp` — background of the first "საიდან დავიწყო?" slide
  ("განსაზღვრე მთავარი დეტალები") since 2026-12-13, referenced from `startSlides` in
  `home.ts`, and what the hero photo (`hero-wide` / `hero-tall`) fades into on the first
  scroll. A bride under a paper parasol in a park at dusk, string lights behind her, guests
  passing in a blur; colour, landscape (Beka's own photo, OneDrive Desktop/wed 2.JPG),
  1482×988 at source and kept at that size (Pillow, webp q80, 171 kB). Crop anchored at
  `center top`: on wide screens the bottom third is lost, her face sits in the top of the
  step's box and the heading's text stays over the dark trees, clear of the parasol; tall
  screens show the middle third of its width, which is her.
- `plan-define-3.webp` — not used: the first photo tried for that slide the same day, before
  "wed 2". Bride and groom by a red convertible under tall trees, in colour, portrait
  (Beka's own photo, OneDrive Desktop/wed.JPG), only 659×988 at source. Filling a wide
  screen left a third of its height ("it's cropped", Beka), so this file is a 2880×1200
  picture made with Pillow (webp q84, 111 kB): the WHOLE photo at full height in the middle
  (800 px wide), and to each side the photo mirrored at its own edge, so the scene carries
  on, going out of focus within about 230 px (blur 14, then 95: nearer than that a second
  couple could be made out) and a little darker. To change the photo, build the file the
  same way; a larger original would also be sharper.
- `plan-define-3-tall.webp` — not used either: the same photo alone, for screens taller than
  they are wide (a slide's `tall` in `home.ts`): 60 px cut from its left so the groom stays whole on a
  phone, then twice the size (1198×1976, Lanczos, webp q84, 155 kB).
- `plan-details-3.webp` — not used since 2026-12-13, kept for now; before that the
  background of the third "საიდან დავიწყო?" slide. The decorated hall with a vaulted
  ceiling, Beka's own
  photo (OneDrive Desktop/9411badc3c9c0017093c677b8c55a4cb.jpg), portrait, only
  1067×1534 at source so kept at that size (webp q82). Its crop was anchored at
  `center 55%` on wide screens.
- `plan-details-2.webp` — the photo panel of the plan-setup page (`/planning/start`,
  `pages/planning/plan-start.html`, since 2026-11-12): the glass-conservatory aisle, with
  the page title over it. First tried as the third slide (OneDrive
  Desktop/dae9be358096f0a0760c85a0d7aeed18.jpg).
- `plan-details.webp` — the previous third-slide photo, kept for now. Beach
  ceremony aisle (Pexels, asadphoto 169189), 2400 px wide.
- `plan-define-2.webp` — background of the second "საიდან დავიწყო?" slide
  ("შეარჩიე სასურველი სერვისები") since 2026-12-13, referenced from `startSlides` in
  `home.ts`: Beka wanted the one black-and-white photo in the middle, between two in colour.
  Until then it was the first slide's photo, and from 2026-11-12 what the hero photo faded
  into on the first scroll. The second slide's earlier photo (Unsplash, a couple kissing
  under thrown petals) is the third slide's now.
- `plan-define-2-1200.webp` — the same photo at 1200 px wide (Pillow, webp q82, ~178 kB
  against 855 kB): what phones load, through the slide's `srcset` in `home.ts`.
  Black-and-white couple in a convertible under cypresses, portrait
  (Beka's own photo `156.jpg`, 7728×5152 source), EXIF-rotated and resized to
  2400 px wide with Pillow (webp q82). The slide anchors the crop at
  `center 78%` so the couple stays in frame on wide screens.
- `venue.webp` — the photo beside the vendor sign-up form (see below); also used by the blog
  seed (`BlogArticlesSeeder.cs`). Until 2026-11-12 the left card of the home hero's
  three-card stage, which is gone. Bright hall with an arched
  ceiling, hanging florals and set tables (Pexels 14716282), resized to 1000 px
  wide (webp q82). Replaced an Unsplash table-setting close-up, then a
  chandelier ballroom (Pexels 29624022) Beka passed on.
- `organizer.webp` — used by the blog seed (`BlogArticlesSeeder.cs`) only since 2026-11-12;
  before that the right card of the home hero's three-card stage. Phone calendar
  with the wedding date circled, rings and white flowers (Pexels 25002851),
  resized to 1000 px wide (webp q82). The card used to be a white text sheet with
  a four-item list; it is now a photo card like the other two.
- `plan-define.webp` — the photo in the hero of `/for-vendors` (since 2026-11-12; before
  that the first slide's photo). Black-and-white couple with a classic car (Pexels, Caleb
  Minear 34364053), 2400 px wide.
- `plan-define-1200.webp` — the same photo at 1200 px wide (Pillow, webp q82, ~77 kB): what
  phones and ordinary laptops load there (`srcset` in `for-vendors.html`).
- The vendor sign-up (`/register`) shows `venue.webp` beside its form
  (`section.auth--vendor::before` in `src/styles/_components.scss`).
- `cat/*.webp` — the category cards of the home carousel (`categoryGroups` in
  `home.ts`). Beka's own renders on a warm-charcoal backdrop with a floor
  reflection, Revolut-style (2026-10-12, the brand's card colour; Downloads/
  "Photos for wedding", 1086×1448): "ChatGPT Image Oct 12, 2026, 03_41_15 PM-1"
  … "-8" = `attire` (dress), `photo` (camera), `transport` (car), `music` (DJ
  deck), `cake`, `rings`, `beauty` (makeup), `decor` (bouquet), and `venues` =
  "Luxurious Candlelit Wedding Table.png". Each PNG had a bevelled rounded
  "card" frame baked in; it was painted out by extending the backdrop outward
  from just inside the frame. `transport`, `music`, `attire` and `decor` got
  extra backdrop at the sides (their subjects ran to the card edge) and `cake`
  extra at the top (its topper met the card name). Saved twice: `name.webp`
  720×960 (q84) and `name-1086.webp` 1086×1448 (q80) for the `srcset`. Earlier
  sets (dark navy, then peach) are no longer in the repo.
  2026-11-18: Beka replaced all nine with the same pictures on a cooler backdrop, close
  to the palette's warm charcoal `#302B2D` (the reviewer disliked the brown one). His
  1086×1448 webp files are used as they came for `name-1086.webp`; `name.webp` is the
  720×960 copy made from them (q84).
  Later the same day he replaced them again with an ivory set (Downloads/`ivory-cards.zip`,
  nine 1086×1448 PNGs: the objects cut out on ivory `#FAF7F2`, darker at the foot). They are
  flattened on ivory and saved as `name-1086.webp` (q82) and `name.webp` 720×960 (q84); the
  cards became ivory with charcoal words (`.orbit` in `home.scss`). Known flaws in the
  cut-outs: dark floor left under the table's chair legs and under the car's wheels.
  2026-11-19: second ivory set (Downloads/`ivory-cards-v2.zip`). Seven cards are its
  re-cut PNGs. `venues` and `rings` are the two generated pictures in the same zip (whole
  scenes on their own backdrop, 896×1200 JPG, enlarged to the cards' size): cropped to 3:4,
  the rounded dark frame at the foot of the rings picture painted out, and each backdrop
  brought to the other cards' ivory with a gain that changes from top to foot.
  2026-12-10: `other` (the „სხვა მომსახურებები“ card) got its own picture: a gift box with a gold
  bow, a lantern, a pearl clutch and a perfume bottle on ivory. It had shared `transport` since the
  cars took transport on 2026-12-02. The source was a 1086×1448 WebP with transparent rounded
  corners; flattened on ivory `#FBF8F2` and saved as `other-1086.webp` (q82) and `other.webp`
  720×960 (q84).
  2026-12-13: a third size, `name-300.webp` (300×400, q82, 6–18 kB), made from each
  `name-1086.webp` with Pillow: the catalog's row of group tiles (`vendor-browse`). A picture
  that is replaced needs all three files again.
