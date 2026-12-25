import { cp, readdir } from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pluginCallstackTheme } from '@callstack/rspress-theme/plugin';
import { defineConfig, type RouteMeta, type RspressPlugin } from '@rspress/core';
import { pluginOpenGraph } from 'rsbuild-plugin-open-graph';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const outDir = 'build';
// `callstack.github.io/reassure` redirects here.
const siteOrigin = 'https://oss.callstack.com';
const base = '/reassure/';
const title = 'Reassure';
const description = 'Performance testing companion for React and React Native.';

function getPageUrl(route: RouteMeta) {
  return `${siteOrigin}${base}${route.routePath.replace(/^\//, '')}`;
}

/**
 * GitHub Pages serves `docs/api.html` for `/docs/api`, but not for `/docs/api/`. The previous Docusaurus site used
 * the trailing slash URLs, so also emit `docs/api/index.html` to keep existing links and search results working.
 */
function pluginTrailingSlashPages(): RspressPlugin {
  return {
    name: 'trailing-slash-pages',
    async afterBuild(_config, isProd) {
      if (!isProd) return;

      const docsDir = path.join(rootDir, outDir, 'docs');
      const pages = (await readdir(docsDir)).filter((file) => file.endsWith('.html'));
      await Promise.all(
        pages.map((file) => cp(path.join(docsDir, file), path.join(docsDir, path.parse(file).name, 'index.html')))
      );
    },
  };
}

export default defineConfig({
  root: 'docs',
  siteOrigin,
  base,
  title,
  description,
  icon: '/img/favicon.ico',
  logo: {
    light: '/img/logo-light.png',
    dark: '/img/logo-dark.png',
  },
  outDir,
  globalStyles: path.join(rootDir, 'docs/styles/index.css'),
  route: {
    cleanUrls: true,
  },
  llms: true,
  head: [
    (route) => ['meta', { property: 'og:url', content: getPageUrl(route) }],
    // Each docs page is served with and without a trailing slash, see `pluginTrailingSlashPages`.
    (route) => ['link', { rel: 'canonical', href: getPageUrl(route) }],
  ],
  themeConfig: {
    enableContentAnimation: true,
    enableScrollToTop: true,
    footer: {
      message: `Copyright © ${new Date().getFullYear()} Callstack Open Source`,
    },
    socialLinks: [
      {
        icon: 'github',
        mode: 'link',
        content: 'https://github.com/callstack/reassure',
      },
    ],
    nav: [
      { text: 'Docs', link: '/docs/introduction', activeMatch: '^/docs/(?!api)' },
      { text: 'API', link: '/docs/api', activeMatch: '^/docs/api' },
      { text: 'Examples', link: 'https://github.com/callstack/reassure-examples' },
    ],
    sidebar: {
      '/docs/': [
        {
          text: 'Getting started',
          items: [
            { text: 'Why Reassure?', link: '/docs/introduction' },
            { text: 'Installation and setup', link: '/docs/installation' },
            { text: 'Examples', link: '/docs/examples' },
          ],
        },
        {
          text: 'Reference',
          items: [
            { text: 'API', link: '/docs/api' },
            { text: 'Methodology', link: '/docs/methodology' },
          ],
        },
        {
          text: 'Guides',
          items: [
            { text: 'Troubleshooting', link: '/docs/troubleshooting' },
            { text: 'Migration to v1.x', link: '/docs/migration-v1' },
          ],
        },
      ],
    },
  },
  builderConfig: {
    plugins: [
      pluginOpenGraph({
        title,
        type: 'website',
        description,
      }),
    ],
  },
  plugins: [pluginCallstackTheme(), pluginTrailingSlashPages()],
});
