import type { ImageMetadata } from 'astro';

// Drop any image (.jpg, .jpeg, .png, .webp, .avif) into src/assets/archive/<category>/
// and it will automatically appear in the Archive and the Home Contact Sheet.
// Creating a new subfolder automatically creates a new category filter.
// Optional side-by-side diptych: name two files <name>__left.<ext> and <name>__right.<ext>.
const files = import.meta.glob<ImageMetadata>('../assets/archive/**/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  import: 'default',
});

const BASE_CATEGORIES = [
  { id: 'editorial', label: 'Editorial' },
  { id: 'faces', label: 'Faces' },
  { id: 'paint', label: 'Paint' },
  { id: 'flash', label: 'Flash' },
  { id: 'signal', label: 'Signal' },
  { id: 'renders', label: 'Renders' },
] as const;

export type CategoryId = string;

export interface Category {
  id: CategoryId;
  label: string;
}

const titleCase = (slug: string): string =>
  slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export interface ArchiveItem {
  n: number;
  title: string;
  category: CategoryId;
  file: string;
  /** Optional left-side companion image rendered flush side-by-side (diptych). */
  pairFile?: string;
  pairImage?: ImageMetadata;
  alt: string;
  image: ImageMetadata;
  width: number;
  height: number;
  landscape?: boolean;
}

type Raw = Omit<ArchiveItem, 'n' | 'image' | 'pairImage' | 'width' | 'height' | 'landscape'>;

// Curated order: portrait and landscape alternate so the masonry wall stays balanced.
const RAW: Raw[] = [
  { category: 'editorial', title: 'New Power', file: 'editorial/new-power.jpg', alt: 'Magazine cover portrait of a model in a hot pink skirt suit and wide-brimmed hat against a pale blue studio backdrop.' },
  { category: 'flash', title: 'Gold Rush', file: 'flash/gold-rush.webp', alt: 'A man in a tuxedo raising a glass at a bar, drowned in gold bokeh and camera flash.' },
  { category: 'faces', title: 'Blue Patches', file: 'faces/blue-patches.webp', alt: 'Close-up of a heavy-set man with a blue-dyed patch of hair and a suspicious squint against a pale studio backdrop.' },
  { category: 'paint', title: 'Smoke and Sunset', file: 'paint/smoke-and-sunset.webp', alt: 'Painted portrait of a woman in dark sunglasses with a cigarette, a plume of smoke curling up against a sunset sky.' },
  { category: 'renders', title: 'Apex', file: 'renders/apex.jpg', alt: 'A smartphone with an edge-to-edge screen standing on a dark pedestal under studio lighting.' },
  { category: 'editorial', title: 'Easy Money', file: 'editorial/easy-money.webp', alt: 'A green ogre in a mint suit stepping out of a white stretch limousine while models and banknotes swirl around him.' },
  { category: 'paint', title: 'Cat with Cigar', file: 'paint/cat-with-cigar.webp', alt: 'A blue cat in flame-reflecting sunglasses with a lit cigar clamped in its teeth, against blocks of red and orange.' },
  { category: 'flash', title: 'Night Skate I', file: 'flash/night-skate-1.webp', alt: 'A man in a royal blue suit riding a skateboard through a city night full of sparks and camera flashes.' },
  { category: 'editorial', title: 'The Elder', file: 'editorial/the-elder.webp', alt: 'Magazine cover portrait of an elderly man with swept white hair and a beard, wearing a pale pink suit.' },
  { category: 'renders', title: 'Forest Cabins', file: 'renders/forest-cabins.jpg', alt: 'Two angular cabins glowing warm orange in a dense, misty forest at dusk.' },
  { category: 'signal', title: 'Transmission I', file: 'signal/transmission-astronaut.webp', alt: 'Black-and-white scanline image of an astronaut standing on a bright ridge, a long shadow falling toward the viewer.' },
  { category: 'editorial', title: 'Velvet Hour I', file: 'editorial/velvet-hour-1.jpg', alt: 'A woman in a sheer white top lounging on a hot pink velvet sofa against a magenta backdrop.' },
  { category: 'editorial', title: 'Ogre in Bloom', file: 'editorial/ogre-in-bloom.webp', alt: 'A green ogre in a voluminous blue gown standing in a forest of giant red flowers.' },
  { category: 'paint', title: 'Fallen / Angel Knight', file: 'paint/angel-knight.webp', pairFile: 'paint/fallen-knight.webp', alt: 'Side-by-side diptych of a silver armored knight split down the center: tattered red-and-black demon wing against cobalt blue on the left, white feathered angel wing against crimson red on the right.' },
  { category: 'editorial', title: 'Big Head, Striped Knit', file: 'editorial/big-head-knit.jpg', alt: 'Editorial portrait of a man with a hugely exaggerated head wearing a striped knit sweater against a green backdrop.' },
  { category: 'renders', title: 'Night Runner', file: 'renders/night-runner.jpg', alt: 'A chrome-faced cyborg in a leather jacket running down a wet, neon-lit street with a briefcase.' },
  { category: 'faces', title: 'Tangerine', file: 'faces/tangerine.webp', alt: 'Close-up of a heavy-set man with a bright orange-red mohawk and a puzzled frown against a pale studio backdrop.' },
  { category: 'renders', title: 'Cold One', file: 'renders/cold-one.jpg', alt: 'Macro shot of an iced amber drink in a condensation-beaded glass on a dark bar.' },
  { category: 'signal', title: 'Transmission II', file: 'signal/transmission-sailboat.webp', alt: 'Black-and-white scanline seascape with a lone sailboat silhouetted against a pale horizon.' },
  { category: 'editorial', title: 'Velvet Hour II', file: 'editorial/velvet-hour-2.jpg', alt: 'A man in a pale pink hoodie, yellow trousers and blue cap sitting on a hot pink sofa with a mug in hand.' },
  { category: 'paint', title: 'Halo', file: 'paint/halo.webp', alt: 'A dark silhouette with arms crossed, ringed by a glowing pink and blue halo.' },
  { category: 'renders', title: 'Clay Day', file: 'renders/clay-day.jpg', alt: 'Two clay-covered hands shaping a wet pot on a spinning potter’s wheel.' },
  { category: 'faces', title: 'Green Braids', file: 'faces/green-braids.webp', alt: 'Close-up of a heavy-set man in a dark suit with green braided pigtails and a matching beard, pale studio backdrop.' },
  { category: 'editorial', title: 'Ogre Couture', file: 'editorial/ogre-couture.jpg', alt: 'A green ogre in a black and gold designer tracksuit and sunglasses, posing like a streetwear campaign.' },
  { category: 'flash', title: 'Here Comes the Wave', file: 'flash/bride-wipeout.webp', alt: 'A woman in a white wedding dress and veil surfing a breaking ocean wave.' },
  { category: 'renders', title: 'Departure', file: 'renders/departure.jpg', alt: 'Hands holding up a navy passport in front of the Eiffel Tower, out of focus in the background.' },
  { category: 'signal', title: 'Transmission III', file: 'signal/transmission-black-sun.webp', alt: 'Black-and-white scanline seascape: a bright sun hanging low over dark water, a headland on the right.' },
  { category: 'faces', title: 'Bowl Cut', file: 'faces/bowl-cut.webp', alt: 'Close-up of a heavy-set man with a glossy black bowl cut and a blank stare against a pale studio backdrop.' },
  { category: 'paint', title: 'Violet Figure', file: 'paint/violet-figure.webp', alt: 'A violet figure standing beneath a canopy of dark leaves, painted in electric purples and pinks.' },
  { category: 'renders', title: 'Block Coat', file: 'renders/block-coat.jpg', alt: 'A woman in sunglasses, trench coat and black jeans standing against orange, teal and yellow color blocks.' },
  { category: 'editorial', title: 'Velvet Hour III', file: 'editorial/velvet-hour-3.jpg', alt: 'A man in a teal crop top, baggy jeans and blue cap caught mid-step on a hot pink sofa.' },
  { category: 'flash', title: 'Night Skate II', file: 'flash/night-skate-2.webp', alt: 'A man in a royal blue suit smoking on a skateboard while embers and sparks streak past him in the dark.' },
  { category: 'renders', title: 'Crumb', file: 'renders/crumb.jpg', alt: 'Macro shot of a golden fried chicken nugget lifted from a pile of crumbs.' },
  { category: 'faces', title: 'The Fringe', file: 'faces/the-fringe.webp', alt: 'Close-up of a heavy-set man with a black fringe, thick mustache and grumpy squint against a pale blue backdrop.' },
  { category: 'renders', title: 'Stretch', file: 'renders/stretch.jpg', alt: 'A muscular woman in black activewear stretching both arms overhead beside a bright window.' },
  { category: 'editorial', title: 'Velvet Hour IV', file: 'editorial/velvet-hour-4.jpg', alt: 'A woman in a pink puffer jacket, green crop top and matching pink trousers standing in front of a hot pink sofa.' },
  { category: 'paint', title: 'Blue Suit, Red Leaves', file: 'paint/blue-suit-red-leaves.webp', alt: 'Stylized portrait of a young man in a blue suit holding a cigarette, red leaves crowding the frame.' },
  { category: 'renders', title: 'Pavilion Pool', file: 'renders/pavilion-pool.jpg', alt: 'Two people sitting under a white timber pavilion above a turquoise infinity pool on a sunny hillside.' },
  { category: 'editorial', title: 'Off Duty', file: 'editorial/off-duty.jpg', alt: 'A woman in a pale pink bralette and grey trousers posing against a bare studio wall.' },
  { category: 'renders', title: 'White Arch', file: 'renders/white-arch.jpg', alt: 'A single black chair standing before a tall arched doorway filled with blinding white light.' },
];

const prefix = '../assets/archive/';
const curatedFiles = new Set<string>();
for (const item of RAW) {
  curatedFiles.add(item.file);
  if (item.pairFile) curatedFiles.add(item.pairFile);
}

// Auto-discover any newly dropped files not already listed in RAW.
const extraPaths = Object.keys(files)
  .map((k) => k.slice(prefix.length))
  .filter((rel) => !curatedFiles.has(rel))
  .sort();

// Detect optional <name>__left.<ext> + <name>__right.<ext> diptych pairs.
const leftPairs = new Map<string, string>();
const consumed = new Set<string>();
for (const rel of extraPaths) {
  const m = rel.match(/^(.*)__left\.[^.]+$/i);
  if (m) leftPairs.set(m[1], rel);
}

const AUTO_RAW: Raw[] = [];
for (const rel of extraPaths) {
  if (consumed.has(rel)) continue;
  const rightMatch = rel.match(/^(.*)__right\.[^.]+$/i);
  const leftMatch = rel.match(/^(.*)__left\.[^.]+$/i);

  // If this is a __left file that has a matching __right file, wait for the __right entry.
  if (leftMatch && extraPaths.some((p) => p.toLowerCase().startsWith(`${leftMatch[1].toLowerCase()}__right.`))) {
    continue;
  }

  const parts = rel.split('/');
  const category = parts.length > 1 ? parts[0].toLowerCase() : 'editorial';
  const filename = parts[parts.length - 1].replace(/\.[^.]+$/, '');
  const cleanName = filename.replace(/__(left|right)$/i, '');
  const title = titleCase(cleanName) || 'Untitled';
  const pairFile = rightMatch ? leftPairs.get(rightMatch[1]) : undefined;
  if (pairFile) consumed.add(pairFile);

  AUTO_RAW.push({
    category,
    title,
    file: rel,
    pairFile,
    alt: pairFile
      ? `${title}, side-by-side ${titleCase(category).toLowerCase()} diptych.`
      : `${title}, ${titleCase(category).toLowerCase()} still.`,
  });
}

// Build final category list: base categories + any new folder names dropped in.
const seenCats = new Set<string>(BASE_CATEGORIES.map((c) => c.id));
const extraCats: Category[] = [];
for (const item of AUTO_RAW) {
  if (!seenCats.has(item.category)) {
    seenCats.add(item.category);
    extraCats.push({ id: item.category, label: titleCase(item.category) });
  }
}
export const CATEGORIES: Category[] = [...BASE_CATEGORIES, ...extraCats];

// New drop-in images appear right at the top of the archive & contact sheet.
const ALL_RAW: Raw[] = [...AUTO_RAW, ...RAW];

export const ARCHIVE: ArchiveItem[] = ALL_RAW.map((item, i) => {
  const key = `${prefix}${item.file}`;
  const image = files[key];
  if (!image) throw new Error(`Archive image missing from glob: ${item.file}`);
  let pairImage: ImageMetadata | undefined;
  if (item.pairFile) {
    pairImage = files[`${prefix}${item.pairFile}`];
    if (!pairImage) throw new Error(`Archive pair image missing from glob: ${item.pairFile}`);
  }
  const width = pairImage ? image.width * 2 : image.width;
  const height = image.height;
  return {
    ...item,
    n: i + 1,
    image,
    pairImage,
    width,
    height,
    landscape: width > height,
  };
});

export const categoryCount = (id: CategoryId | 'all'): number =>
  id === 'all' ? ARCHIVE.length : ARCHIVE.filter((i) => i.category === id).length;

export const archiveByFile = (file: string): ArchiveItem => {
  const found = ARCHIVE.find((i) => i.file === file);
  if (!found) throw new Error(`Unknown archive image: ${file}`);
  return found;
};
