import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Live site: https://boopyi.github.io/ai-video-portfolio/
export default defineConfig({
  site: 'https://boopyi.github.io',
  base: '/ai-video-portfolio',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  integrations: [sitemap()],
  prefetch: false,
  devToolbar: { enabled: false },
});
