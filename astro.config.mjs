// @ts-check
// Copyright (c) 2026 Ali Mussa Imran — https://kaleem.dev
// All rights reserved. See LICENSE in the project root.
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import rehypeYouTube from "./src/lib/rehype-youtube.mjs";
import rehypeLazyImages from "./src/lib/rehype-lazy-images.mjs";
import rehypeResponsiveImages from "./src/lib/rehype-responsive-images.mjs";
import { remarkLocalizeLinks } from "./src/lib/remark-localize-links.mjs";
import { remarkAutoAlt } from "./src/lib/remark-auto-alt.mjs";
import { serializeWithLastmod } from "./src/lib/sitemap-lastmod.mjs";

// https://astro.build/config
// Development only: the live test at demovlanding.kaleem.dev goes through Cloudflare, which tells phones to keep styles and
// pictures for 4 hours unless they are "no-store". An address without its last slash is answered too, as the real site does.
const alwaysFresh = {
  name: 'always-fresh', apply: 'serve', enforce: 'pre',
  configureServer(server) {
    // before Astro's own check, which answers 404 without the slash
    server.httpServer?.prependListener('request', (req) => { req.url = req.url.replace(/^((?:\/en)?\/bear-demo)(?=\?|$)/, '$1/'); });
    server.middlewares.use((req, res, next) => {
      const path = req.url.split('?')[0];
      const writeHead = res.writeHead;
      res.writeHead = function (code, ...rest) {
        const headers = rest.find((one) => one && typeof one === 'object');
        if (headers && !Array.isArray(headers)) for (const name of Object.keys(headers)) if (name.toLowerCase() === 'cache-control') delete headers[name];
        res.setHeader('Cache-Control', 'no-store');
        // what a phone kept before this is dropped when it opens the page
        if (/^(\/en)?\/bear-demo\/$/.test(path)) res.setHeader('Clear-Site-Data', '"cache"');
        return writeHead.call(this, code, ...rest);
      };
      next();
    });
  },
};

export default defineConfig({
  site: "https://kaleem.dev/",
  i18n: {
    defaultLocale: "en",
    locales: ["en", "ar"],
    routing: {
      prefixDefaultLocale: false,  // Manual routing: EN at /en/, AR at /ar/
    },
  },
  // Trailing slash is enforced so /en → /en/ (301, via _redirects) matches the
  // slug used everywhere else in the codebase.
  trailingSlash: "always",
  integrations: [
    sitemap({
      // `/` is a 301 to /en/ at the edge; redirects don't belong in a sitemap.
      // /bear-demo/ stays out while it is tried (its pages say noindex too).
      // /admin/ (CMS) and /{locale}/dev-blocks/ (widget preview) are internal.
      filter: (page) => {
        const path = new URL(page).pathname;
        return path !== "/" && !path.startsWith("/admin/") && !path.includes("/bear-demo/") && !/^\/(en|ar)\/dev-blocks\//.test(path);
      },
      // Per-URL <lastmod> based on the source file's last git commit.
      // See src/lib/sitemap-lastmod.mjs.
      serialize: serializeWithLastmod,
    }),
    react({ include: ["**/bear-demo/**", "**/web-ui/**"] }),
  ],
  // The Bear's landing page (/bear-demo/): the clinic app's shadcn parts and stylesheet (src/web-ui, copied as they are)
  // on Tailwind 4; `@/` is their folder. Development only: the page tried on a phone through its own address.
  devToolbar: { enabled: false },
  server: { allowedHosts: ["demovlanding.kaleem.dev"] },
  vite: {
    plugins: [alwaysFresh, tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src/web-ui", import.meta.url)),
        // Cloudflare's runtime has no MessageChannel, which React's browser build of the server renderer needs as it
        // loads: the Worker would not start. Its edge build does without. Not in development (Node).
        ...(process.argv.includes("build") ? { "react-dom/server": "react-dom/server.edge" } : {}),
      },
    },
  },
  adapter: cloudflare({
    platformProxy: {
      enabled: true,
      // Development only: a leads database on this machine, and sales told in the log
      configPath: "wrangler.dev.json",
    },
  }),
  markdown: {
    remarkPlugins: [remarkAutoAlt, remarkLocalizeLinks],
    // Order matters: rehypeResponsiveImages upgrades <img src> to WebP
    // srcset first; rehypeLazyImages then flips loading=eager on the LCP.
    // rehypeYouTube runs last since it replaces whole <p>s and doesn't
    // interact with images.
    rehypePlugins: [rehypeResponsiveImages, rehypeLazyImages, rehypeYouTube],
  },
});
