// Base-aware URL helpers. Every internal link and public asset goes through these
// so the site works at https://boopyi.github.io/ai-video-portfolio/ and at any other subpath.

const raw = import.meta.env.BASE_URL || '/';
const BASE = raw.endsWith('/') ? raw : `${raw}/`;

/** Site-absolute path for an internal route, e.g. href('archive/') or href('') for home. */
export const href = (path = ''): string => BASE + String(path).replace(/^\/+/, '');

/** Site-absolute path for a file in /public, e.g. asset('media/contact.mp4'). */
export const asset = (path: string): string => BASE + path.replace(/^\/+/, '');

export { BASE };
