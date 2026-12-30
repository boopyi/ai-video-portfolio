# Boop, AI video portfolio

A static portfolio for Boop, AI cinematographer and prompt engineer. The concept is **Character Studies**: every frame starts as text. The house drawing, a robot hand and a human hand reaching for each other, is rendered live as ASCII art in electric blue and signal red on warm paper and near-black ink, and the real work (three films, three experiments, and an expandable archive of stills) is laid out around it as paper prints, a scrolling blue contact sheet and a monochrome type system.

Live site: <https://boopyi.github.io/ai-video-portfolio/>

## Pages

| Route | What it holds |
| --- | --- |
| `/` | ASCII two-hands hero with scroll-to-touch convergence and smooth cursor ripples, manifesto, tool ticker, 3 films (with live hover previews), scrolling blue contact sheet with direct lightbox, Motion Lab (3 experiments), about, contact, ASCII footer band |
| `/work/graphite-ix-pro/` | Case 01: the 54 s Graphite IX Pro spec film + companion vertical influencer unboxing review |
| `/work/resort-hotel-ad/` | Case 02: the 5 s vertical Resort Hotel Ad in a dark screening room with interactive cue sheet and companion stills |
| `/work/big-head-kaiju/` | Case 03: the 30 s Big Head Kaiju spec trailer + origin character still |
| `/archive/` | All archive stills (auto-discovered from `src/assets/archive/<category>/`) with category filters, side-by-side diptych support, `?c=<category>` deep links and a full-screen `<dialog>` lightbox |
| `/404` | Designed off-set page: "This frame doesn't exist. Yet." with a scatterable ASCII `404` and a static footer band |

## Stack

- **Astro 7** static build (`site: https://boopyi.github.io`, `base: /ai-video-portfolio`, `build.format: 'directory'`)
- **GSAP + ScrollTrigger** and **Lenis** for smooth scroll, reveals, the contact-sheet scatter and the intro, all driven from one `gsap.ticker` clock and switched off under `prefers-reduced-motion`
- **Vanilla canvas 2D** for the ASCII engine in `src/scripts/ascii.ts` (no WebGL, no third-party runtime)
- **Vanilla CSS** with custom properties, no framework
- **Fonts** bundled locally (`src/assets/fonts`): Archivo variable, JetBrains Mono variable, Bodoni Moda italic; nothing is fetched from a font CDN
- **Playwright + axe-core** for the QA passes behind the numbers in `DESIGN.md`
- No analytics, no tracker, no third-party script

## Run it

Requires Node 22 or newer.

```bash
npm install
npm run dev       # local dev server
npm run build     # static production build into dist/
npm run preview   # serves dist/ at http://127.0.0.1:4400/ai-video-portfolio/
```

`npm run check` is wired to `astro check`, which is not installed; use `npm run build` as the gate. The production build takes about one second.

### Base path

Every internal link and public asset goes through two helpers in `src/lib/url.ts`:

- `href('archive/')` -> `/ai-video-portfolio/archive/`
- `asset('media/contact.mp4')` -> `/ai-video-portfolio/media/contact.mp4`

Do not hard-code the prefix in components. Moving the site to another repo name is a one-line change in `astro.config.mjs` (`base`).

## Deploy

`.github/workflows/deploy.yml` builds on every push to `main` (and on manual dispatch) with Node 22, runs `npm ci && npm run build`, uploads `dist/` with `actions/upload-pages-artifact` and publishes with `actions/deploy-pages`.

One-time GitHub setup: **Settings -> Pages -> Build and deployment -> Source: GitHub Actions**. Nothing is pushed from this workspace; commit and push when you are ready.

`.nojekyll`, `robots.txt` and `sitemap-index.xml` are emitted into `dist/` under the base path.

## Project layout

```
src/
  data/
    site.ts              copy, films, experiments, about, contact, 404, sheet copy
    archive.ts           all 42 archive items, categories, titles, lightbox metadata
    ascii-fallback.json  pre-rendered <pre> ASCII for no-JS / slow-image states
  lib/url.ts             base-prefix helpers
  layouts/Base.astro     head meta, JSON-LD, font preloads, header, footer, loader head script
  components/            Header, Footer, Hero, Star, VideoDialog
  motion/hero.ts         home loader, intro, contact-sheet scatter/parallax, reveals
  scripts/ascii.ts       ASCII canvas engine: sampling, wave, ripples, scatter, static
  scripts/core.ts        Lenis + ScrollTrigger + GSAP ticker, scroll lock, sound toggle, keyclick()
  scripts/reveal.ts      scroll reveals, drift, text scramble
  styles/                base.css, home.css, pages.css
  pages/                 index.astro, work/[slug].astro, archive.astro, 404.astro
  assets/
    hero/hands.webp      the single ASCII artwork (1200 x 400 transparent WebP)
    fonts, posters, archive stills, logos
public/
  media/                 the five MP4 files (copied as-is)
  og.jpg, favicon*, apple-touch-icon.png, robots.txt, .nojekyll
scripts/
  make-brand-assets.mjs  favicon PNGs + og.jpg share card (hero copy + two-hands ASCII)
  prepare-cutouts.mjs, sheet.mjs, _*.mjs  original source-repo helpers kept for reference
.qa/                     QA probes and generators (make-ascii.mjs, ripple-probe.mjs, lb-probe2.mjs, ...)
.jury/                   jury evidence: screenshots, reports, audit, score cards
DESIGN.md                design record, assumptions, QA and critic results
```

## The ASCII artwork

- The owner supplied the two-hands illustration; it lives at `src/assets/hero/hands.webp`. It is the only picture rendered as ASCII: the hero stage, the footer band on every page and the 404's footer band. The 404 panel's `404` is built from text, not an image.
- `src/scripts/ascii.ts` samples it with alpha-weighted coverage: transparent pixels are skipped so the paper or ink shows through; the human hand (warm pixels) stays red, the robot hand (neutral pixels) stays blue with ink accents on paper and paper / lavender accents on ink. Counts: hero 172 x 40 at 1440 px (58 x 18 on phones), footer 161 x 37 (58 x 18 on phones).
- `wave` mode (hero and footer) combines a slow sine drift, a soft swirled wake under the cursor and radial ripple rings. Moving the pointer drops a ring every 34 px / 70 ms; a click or tap drops a stronger one; each ring travels outward, displaces glyphs and thickens or thins them for 1.15 s. Touch drags and taps drive the same wave.
- `scatter` mode (404) pushes glyphs away from the pointer and settles back, then stops drawing. `static` mode (404 footer) paints one frame and registers no ticker.
- Reduced motion draws one still frame with no ticker and no pointer listeners. Static `<pre>` fallbacks generated by `node .qa/make-ascii.mjs` sit behind every canvas for no-JS states.

## Content and data

- **Films and experiments** are the real files and durations from the source repository. Working titles and every other authored assumption are listed in `DESIGN.md` under **Assumptions and placeholders**.
- **Archive** items live in `src/data/archive.ts`. Astro's `<Image>` and `getImage` produce the grid (320 / 480 / 640 px, quality 54) and lightbox (up to 1100 px) WebP variants at build time.
- **Contact sheet** cards are nine archive prints positioned in `sheetCards` in `src/pages/index.astro`.
- **Cutout** stills keep their measured anchors in `src/data/cutouts.json` (original helper scripts remain in `scripts/`).

## Media weight

The source repository is heavy: `public/media` is 17.4 MB (Graphite IX Pro alone is 10.6 MB). The build copies the five MP4s as they are and re-encodes every still to WebP, so:

- the archive grid loads only what is near the viewport (native lazy loading) in 320 / 480 / 640 px WebP; the heaviest page is the archive at about 2.19 MB
- the first two archive prints are eager with the first at high priority so mobile LCP stays under 1 s on the throttled profile
- the case pages show a 720 / 1280 px WebP poster, preload the hero poster and set `preload="none"` on the `<video>`, so the film downloads only after pressing play
- the footer ASCII artwork is fetched only when the band comes within 600 px of the viewport
- the home loader runs about once per session (skipped under reduced motion and when arriving from another page), for about 1.1 s

If the repository needs to get lighter, the Graphite IX Pro MP4 is the first file to re-encode (H.264 CRF 23, 720p would land around 3 MB with no visible loss at its display width).

## Motion, ASCII and sound

- One clock: `gsap.ticker`. Lenis scroll, ScrollTrigger, the intro, the contact-sheet parallax and the ASCII canvases all run from it; there are no raw `requestAnimationFrame` loops or scroll listeners. GSAP animates transforms, opacity, clip-path and filters only.
- **Sound is off by default.** The `Sound off / Sound on` toggle in the header enables a short synthesised click (`keyclick()`, Web Audio, no audio file) on the toggle and the film play buttons. The toggle has a visible label, `aria-pressed`, and the preference is kept in `sessionStorage` (`io-sound`).
- **Reduced motion**: no loader, no Lenis, no scrubbed reveals or parallax, no ASCII wave, ripples or scatter, no scramble. All content is rendered visible, the header stays solid over content, the hero and footer show one still frame, and the 404 and footer register no ticker.

## Accessibility

Verified on all five pages with axe-core 4.14 (0 violations) and a scripted keyboard pass: the skip link is the first tab stop, focus is always visible, the lightbox and mobile menu trap and restore focus, Escape closes both, and every control has a 44 px touch target on phones. Body text meets WCAG AA on paper and on ink; red is reserved for large display, graphics, ASCII artwork and focus accents. The ASCII canvases are decorative (`aria-hidden`).

## QA

The site is checked with the jury skill's `shoot.mjs` and `audit.mjs` against a gzipped static host of the production build (base path `/ai-video-portfolio/`):

```bash
node <skill>/scripts/shoot.mjs http://127.0.0.1:4431/ai-video-portfolio/ --crawl --nav --out .jury/127.0.0.1-4431/shots
node <skill>/scripts/shoot.mjs http://127.0.0.1:4431/ai-video-portfolio/work/graphite-ix-pro/ --nav --out .jury/127.0.0.1-4431/shots/case-graphite-ix-pro
node <skill>/scripts/shoot.mjs http://127.0.0.1:4431/ai-video-portfolio/work/resort-hotel-ad/ --nav --out .jury/127.0.0.1-4431/shots/case-resort-hotel-ad
node .qa/extra.mjs && node .qa/jury-combine.mjs
node <skill>/scripts/audit.mjs http://127.0.0.1:4431/ai-video-portfolio/ > .jury/127.0.0.1-4431/audit.txt
```

`audit.mjs` reports two warnings about `robots.txt` and a sitemap because it probes them at the origin root; both files are built under the base path (`/ai-video-portfolio/robots.txt`, `/ai-video-portfolio/sitemap-index.xml`) and return 200.

Results are recorded in `DESIGN.md` under **Quality gate**; the raw evidence is in `.jury/127.0.0.1-4431/`.

## Regenerate assets

```bash
node scripts/make-brand-assets.mjs   # favicon PNGs + og.jpg share card (two-hands ASCII)
node .qa/make-ascii.mjs              # <pre> fallbacks in src/data/ascii-fallback.json
```
