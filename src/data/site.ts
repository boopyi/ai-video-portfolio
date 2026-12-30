import type { ImageMetadata } from 'astro';
import graphitePoster from '../assets/posters/graphite-ix-pro.jpg';
import graphiteUnboxingPoster from '../assets/posters/graphite-unboxing-review.jpg';
import hotelPoster from '../assets/posters/resort-hotel-ad.jpg';
import kaijuPoster from '../assets/posters/big-head-kaiju.jpg';
import contactPoster from '../assets/posters/contact.jpg';
import ogrePoster from '../assets/posters/singing-ogre.jpg';
import bagPoster from '../assets/posters/heavy-bag.jpg';

/* ------------------------------------------------------------------ */
/* People and site-wide facts (from the owner's repo and brief)        */
/* ------------------------------------------------------------------ */

export const PROFILE = {
  name: 'Boop',
  role: 'AI cinematographer & prompt engineer',
  email: 'boopthegreat.heat360@aleeas.com',
  github: 'https://github.com/boopyi',
  site: 'https://boopyi.github.io/ai-video-portfolio/',
  // Everything below is copy authored for this site from the brief and repo facts.
  title: 'Boop, AI cinematographer & prompt engineer',
  description:
    'Portfolio of Boop, an AI cinematographer and prompt engineer making editorial covers, character portraits, paintings and short films with generative models.',
  footerLine: 'Directed by a human. Rendered by machines.',
} as const;

export const NAV = [
  { n: '01', label: 'Work', href: '#work', key: 'work' },
  { n: '02', label: 'Archive', href: 'archive/', key: 'archive' },
  { n: '03', label: 'About', href: '#about', key: 'about' },
  { n: '04', label: 'Contact', href: '#contact', key: 'contact' },
] as const;

export type NavKey = (typeof NAV)[number]['key'] | null;

/* ------------------------------------------------------------------ */
/* Hero copy. The artwork is the house drawing (two hands reaching),   */
/* rendered in ASCII by src/scripts/ascii.ts.                           */
/* ------------------------------------------------------------------ */

export const HERO_COPY = {
  kicker: 'Boop / AI cinematographer & prompt engineer',
  title: ['Every frame', 'starts as', 'text.'],
  blurb:
    'I write the prompt, direct the model and keep shooting until the frame has a pulse. The pictures are what survived. What they came from was a sentence.',
} as const;

/* ------------------------------------------------------------------ */
/* Contact sheet: the home page card pile                              */
/* ------------------------------------------------------------------ */

export const SHEET = {
  kicker: '03 / Contact sheet',
  title: 'The contact',
  titleEm: 'sheet.',
  noteLead: 'Every print in the archive, rolling past.',
  noteMid: 'Hover to pause. Click any print to open the image.',
  noteMidCoarse: 'Tap any print to open the image.',
  noteTail: '',
} as const;

/* ------------------------------------------------------------------ */
/* Manifesto                                                           */
/* ------------------------------------------------------------------ */

export const MANIFESTO = {
  headline: ['Models don’t', 'have taste.', 'I do.'],
  paragraphs: [
    'I’m Boop, an AI cinematographer and prompt engineer. I write prompts the way a director blocks a shot: who is in frame, what the light is doing, what the lens sees, and the one small detail that makes you look twice. Then I run the model until the frame is right.',
    'The tools change every month. The eye is the part that stays.',
  ],
  ticker: ['Prompt engineering', 'ComfyUI', 'Midjourney', 'Wan Video', 'Qwen Image', 'Nano Banana', 'Gen AI'],
} as const;

/* ------------------------------------------------------------------ */
/* Films (case studies)                                                */
/* ------------------------------------------------------------------ */

export interface FilmBeat {
  time: string;
  title: string;
  text: string;
}

export interface CompanionFilm {
  title: string;
  label: string;
  runtime: string;
  aspect: string;
  vertical?: boolean;
  video: string;
  poster: ImageMetadata;
  posterAlt: string;
  blurb: string;
}

export interface Film {
  slug: string;
  index: string;
  title: string;
  logline: string;
  type: string;
  aspect: string;
  runtime: string;
  sourceNote?: string;
  vertical?: boolean;
  video: string;
  poster: ImageMetadata;
  posterAlt: string;
  cardBlurb: string;
  brief: string[];
  approach: string[];
  beats: FilmBeat[];
  companionFilm?: CompanionFilm;
  companionStills?: { file: string; caption: string }[];
  credits: { label: string; value: string }[];
  note: string;
  next: string;
}

export const FILMS: Film[] = [
  {
    slug: 'graphite-ix-pro',
    index: '01',
    title: 'Graphite IX Pro',
    logline: 'A fake ad for an expensive pen.',
    type: 'Spec film',
    aspect: '16:9',
    runtime: '00:54',
    video: 'media/graphite-ix-pro.mp4',
    poster: graphitePoster,
    posterAlt: 'Macro close-up of a sharpened graphite pen tip against a pale background.',
    cardBlurb:
      'The full flagship launch playbook, spent on a pen that costs $9,999.99.',
    brief: [
      'What if a pencil-sharpener case study got the flagship gadget treatment? Graphite IX Pro is a 54-second spec spot that borrows every move from the luxury tech launch film, then spends it on a pen that costs $9,999.99.',
      'Nothing in the film winks at the camera. The macro shots are clean, the room tone is dead serious and the spec cards read like they were pulled from a keynote.',
    ],
    approach: [
      'The joke only works if the craft holds. The film opens tight on dark graphite, cuts to white-gloved hands lifting the casing, sends the pen into orbit past a galaxy, and lands on a suited hand signing its name like a treaty.',
      'Each beat is built to sell the wrong thing with total conviction: aeronautical-grade materials, a micro-toleranced chassis, the frictionless flow of ink. The price arrives last, centered, with no apology.',
    ],
    beats: [
      { time: '00:00', title: 'The tip', text: 'A macro of sharpened graphite, lit like jewelry.' },
      { time: '00:08', title: 'White gloves', text: 'The casing is lifted into the light, one dark box at a time.' },
      { time: '00:16', title: 'The orbit shot', text: 'The pen drifts across the Milky Way to prove it belongs in space.' },
      { time: '00:24', title: 'The signature', text: 'A suited hand puts the nib to paper while caption cards tick past.' },
      { time: '00:30', title: 'The price', text: '“The Price of Purpose.” Then: 9,999.99.' },
    ],
    companionFilm: {
      title: 'Graphite IX Pro: Unboxing Review',
      label: 'Companion / Influencer unboxing',
      runtime: '00:27',
      aspect: '9:16 vertical',
      vertical: true,
      video: 'media/graphite-unboxing-review.mp4',
      poster: graphiteUnboxingPoster,
      posterAlt: 'Vertical influencer-style unboxing review of the Graphite IX Pro pen.',
      blurb:
        'A vertical influencer-style unboxing review made as a companion to the launch film. Same deadpan luxury energy, shot for a phone feed.',
    },
    credits: [
      { label: 'Role', value: 'Concept, prompt direction, generation, edit' },
      { label: 'Format', value: '16:9, 00:54, stereo audio' },
      { label: 'Type', value: 'Self-initiated spec film' },
    ],
    note: 'Self-initiated spec film. The product, brand and price are fictional.',
    next: 'resort-hotel-ad',
  },
  {
    slug: 'resort-hotel-ad',
    index: '02',
    title: 'Resort Hotel Ad',
    logline: 'A five-second luxury travel spot, generated end to end.',
    type: 'Spec film',
    aspect: '9:16 vertical',
    runtime: '00:05',
    sourceNote: 'Source file: hotel_00003 + audio',
    vertical: true,
    video: 'media/resort-hotel-ad.mp4',
    poster: hotelPoster,
    posterAlt:
      'First-person view from a sun lounger: legs stretched toward a palm-framed turquoise resort pool.',
    cardBlurb:
      'Five seconds on a sun lounger, with every ray, ripple and reflection invented by a model.',
    brief: [
      'A resort ad with no resort, no crew and no flight budget. The demonstration is simple: photoreal scenery and clean object insertion for a luxury travel brand, generated end to end.',
      'The spot never leaves the lounger. It is one first-person breath on a pool deck, which gives the illusion nowhere to hide.',
    ],
    approach: [
      'Sun loungers, a palm, a white facade, turquoise water and a pair of legs in the foreground. The scenery is the easy part; the foreground body is the test. It has to sit in the same sunlight, hold the same focus and share the same shimmer on the water as everything behind it.',
      'Across the five seconds the camera drifts, the fronds sway and the highlight on the pool keeps moving. No cuts, no product shot, no voice over. Just somewhere you would rather be.',
    ],
    beats: [
      { time: '00:00', title: 'The lounger', text: 'Knees up, palms overhead, pool straight ahead.' },
      { time: '00:02', title: 'The drift', text: 'A small handheld sway keeps the frame breathing.' },
      { time: '00:04', title: 'The hold', text: 'Light stays on the water. Nothing breaks the spell.' },
    ],
    companionStills: [
      { file: 'renders/forest-cabins.jpg', caption: 'Companion still: forest cabins' },
      { file: 'renders/pavilion-pool.jpg', caption: 'Companion still: the pavilion' },
    ],
    credits: [
      { label: 'Role', value: 'Concept, prompt direction, generation, edit' },
      { label: 'Format', value: '9:16 vertical, 00:05, audio' },
      { label: 'Type', value: 'Self-initiated spec film' },
    ],
    note: 'Self-initiated spec film. The resort and brand are fictional. Working source clip: hotel_00003.',
    next: 'big-head-kaiju',
  },
  {
    slug: 'big-head-kaiju',
    index: '03',
    title: 'Big Head Kaiju',
    logline: 'A character study, scaled to forty stories.',
    type: 'Spec trailer',
    aspect: '16:9',
    runtime: '00:30',
    video: 'media/big-head-kaiju.mp4',
    poster: kaijuPoster,
    posterAlt:
      'A giant figure in a striped knit sweater roaring over a Manhattan rooftop water tower while military helicopters circle past the Empire State Building.',
    cardBlurb:
      'The striped-knit character from the archive, dropped straight into a 30-second disaster blockbuster tearing through Midtown.',
    brief: [
      'Take one deadpan editorial character from the archive (Big Head, Striped Knit) and keep his face, proportions and rainbow sweater consistent across six full-scale disaster-movie setups.',
      'The comedy lives in the contrast: blockbuster helicopter tracking shots, collapsing concrete and golden-hour smoke, all built around a giant in denim shorts.',
    ],
    approach: [
      'Each shot was blocked like a summer monster-movie trailer: a low-angle ocean emergence beside the skyline, a street-level stomp between yellow cabs, a drone hover between glass towers, a rooftop roar and a wide aftermath hold.',
      'Character consistency across radical scale changes is where generative video usually drifts. Anchoring the face, hairline and striped knit pattern kept the same person intact from river spray to smoking skyline.',
    ],
    beats: [
      { time: '00:00', title: 'Landfall', text: 'Erupting out of the Hudson in a wall of white water beside Manhattan.' },
      { time: '00:06', title: 'Street level', text: 'Denim shorts and black boots stomping between yellow cabs and dust.' },
      { time: '00:12', title: 'Between the towers', text: 'Looming deadpan between glass skyscrapers as a military drone hovers.' },
      { time: '00:18', title: 'Impact', text: 'Black smoke and debris rolling across his profile in bright daylight.' },
      { time: '00:22', title: 'The roar', text: 'Mid-roar over a rooftop water tower with helicopters circling the Empire State.' },
      { time: '00:27', title: 'Aftermath', text: 'Standing calmly in the smoking skyline at golden hour.' },
    ],
    companionStills: [
      { file: 'editorial/big-head-knit.jpg', caption: 'Origin still: Big Head, Striped Knit' },
    ],
    credits: [
      { label: 'Role', value: 'Concept, prompt direction, generation, edit' },
      { label: 'Format', value: '16:9, 00:30, stereo audio' },
      { label: 'Type', value: 'Self-initiated spec trailer' },
    ],
    note: 'Self-initiated spec trailer starring the Big Head, Striped Knit archive character.',
    next: 'graphite-ix-pro',
  },
];

export const filmBySlug = (slug: string): Film => {
  const film = FILMS.find((f) => f.slug === slug);
  if (!film) throw new Error(`Unknown film: ${slug}`);
  return film;
};

/* ------------------------------------------------------------------ */
/* Motion Lab                                                          */
/* ------------------------------------------------------------------ */

export interface Experiment {
  id: string;
  n: string;
  title: string;
  meta: string;
  line: string;
  video: string;
  poster: ImageMetadata;
  posterAlt: string;
  orientation: 'landscape' | 'portrait';
}

export const EXPERIMENTS: Experiment[] = [
  {
    id: 'singing-ogre',
    n: '01',
    title: 'Singing Ogre',
    meta: '00:06 / 736 × 384 / working title',
    line: 'Six seconds of an ogre mid-ballad, shot like a karaoke tape found in a swamp.',
    video: 'media/singing-ogre.mp4',
    poster: ogrePoster,
    posterAlt: 'A green ogre singing with his mouth wide open, caught mid-note in warm light.',
    orientation: 'landscape',
  },
  {
    id: 'heavy-bag',
    n: '02',
    title: 'Heavy Bag',
    meta: '00:10 / 9:16 / working title',
    line: 'Ten seconds inside a first-person boxing round. The bag hits back.',
    video: 'media/heavy-bag.mp4',
    poster: bagPoster,
    posterAlt: 'First-person view of a boxing gym, taped fists raised toward a heavy bag.',
    orientation: 'portrait',
  },
  {
    id: 'contact',
    n: '03',
    title: 'Contact',
    meta: '00:11 / 16:9 / working title',
    line: 'Two mannequins, one red corner and one blue corner, working out a grudge.',
    video: 'media/contact.mp4',
    poster: contactPoster,
    posterAlt: 'A red mannequin and a blue mannequin squaring up to fight in a dark studio.',
    orientation: 'landscape',
  },
];

/* ------------------------------------------------------------------ */
/* About and kit                                                        */
/* ------------------------------------------------------------------ */

export const ABOUT = {
  title: ['A director', 'who works', 'in prompts.'],
  paragraphs: [
    'I direct with prompts. The work runs from editorial covers and character portraits to paintings, product renders and short films, all made with generative models and framed by hand.',
    'The job is part writing, part casting, part lighting and a lot of patience. A prompt is a shot list folded into a paragraph. You learn what a model responds to, where it drifts, and when to stop asking and reshoot.',
    'The tools change every month. The job is still deciding what is worth looking at.',
  ],
  quote: 'The model draws the picture. The prompt decides what kind of picture it’s allowed to draw.',
  kit: [
    { name: 'Prompt engineering', note: 'writing the shot in plain language' },
    { name: 'ComfyUI', note: 'wiring models together, node by node' },
    { name: 'Midjourney', note: 'look development and editorial frames' },
    { name: 'Wan Video', note: 'turning stills into motion' },
    { name: 'Qwen Image', note: 'image generation and edits' },
    { name: 'Nano Banana', note: 'fast remixes and character turns' },
    { name: 'Gen AI', note: 'the whole moving toolkit' },
  ],
} as const;

/* ------------------------------------------------------------------ */
/* Contact, archive page, 404                                          */
/* ------------------------------------------------------------------ */

export const CONTACT = {
  title: 'Got a shot in mind?',
  sub: 'Let’s bring it to life.',
  note: 'Tell me what you want to make. I’ll tell you if a model can shoot it.',
} as const;

export const ARCHIVE_PAGE = {
  title: 'Archive',
  description:
    'Curated stills by Boop: editorial covers, faces, paintings, flash experiments, scanline transmissions and product renders.',
  intro:
    'Covers, faces, paintings, sign-offs and product renders. Every frame was generated with AI tools, then chosen and directed by hand.',
  footnote:
    'Titles are descriptive. Most of these frames never had a name until this page needed one.',
} as const;

export const NOT_FOUND = {
  kicker: '404 / Lost character',
  title: 'This frame doesn’t exist. Yet.',
  titleEm: 'Yet.',
  body: 'The page you wanted is off set. Head back to the opening shot or wander through the archive instead.',
  note: 'ASCII 404 / move the cursor through the glyphs to scatter them.',
} as const;
