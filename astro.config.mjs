import fs from "node:fs";
import path from "node:path";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import partytown from "@astrojs/partytown";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import { loadDefaultJapaneseParser } from "budoux";

const budouxJapaneseParser = loadDefaultJapaneseParser();
const budouxJapaneseTextPattern = /[ぁ-んァ-ヶ一-龠々]/u;
const budouxZeroWidthSpace = "\u200B";
const budouxIgnoredTags = new Set([
  "code",
  "kbd",
  "pre",
  "samp",
  "script",
  "style",
  "textarea",
]);

function addBudouxLineBreaks(text) {
  if (!budouxJapaneseTextPattern.test(text)) {
    return text;
  }

  return budouxJapaneseParser
    .parse(text.replaceAll(budouxZeroWidthSpace, ""))
    .join(budouxZeroWidthSpace);
}

function applyBudouxToHast(node, ignored = false) {
  if (!node || typeof node !== "object") {
    return;
  }

  const nextIgnored =
    ignored || (node.type === "element" && budouxIgnoredTags.has(node.tagName));

  if (!nextIgnored && node.type === "text" && typeof node.value === "string") {
    node.value = addBudouxLineBreaks(node.value);
    return;
  }

  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      applyBudouxToHast(child, nextIgnored);
    }
  }
}

function rehypeBudouxJapanese() {
  return (tree, file) => {
    const sourcePath = file?.path || file?.history?.[0] || "";
    if (!/(^|[\\/])ja[\\/]/.test(sourcePath)) {
      return;
    }

    applyBudouxToHast(tree);
  };
}

/** Build a map of changelog URL paths → lastmod dates from MDX frontmatter */
function buildChangelogLastmodMap() {
  const dir = path.resolve("src/content/changelog/en");
  const map = new Map();
  let latest = new Date(0);
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".mdx"))) {
    const content = fs.readFileSync(path.join(dir, file), "utf-8");
    const versionMatch = content.match(/^version:\s*(.+)$/m);
    const dateMatch = content.match(/^date:\s*(.+)$/m);
    if (versionMatch && dateMatch) {
      const version = versionMatch[1].trim();
      const date = new Date(dateMatch[1].trim());
      map.set(`/changelog/${version}/`, date);
      map.set(`/ja/changelog/${version}/`, date);
      if (date > latest) latest = date;
    }
  }
  // Index pages use the latest entry date
  map.set("/changelog/", latest);
  map.set("/ja/changelog/", latest);
  return map;
}

/**
 * Release article and blog index lastmod from src/data/releases.ts; the index
 * takes the newest article's date. The file is TypeScript,
 * so read each entry's slug and publishedAt with a regex (as the changelog map
 * does for MDX) instead of importing it. Entries with publishedAt: null are
 * skipped.
 */
function addReleaseLastmod(map) {
  const source = fs.readFileSync(path.resolve("src/data/releases.ts"), "utf-8");
  const entry = /^\s*"([^"]+)":\s*\{[^}]*?publishedAt:\s*"([^"]+)"/gms;
  let newest = new Date(0);
  for (const [, slug, publishedAt] of source.matchAll(entry)) {
    const date = new Date(publishedAt);
    if (date > newest) newest = date;
    map.set(`/releases/${slug}/`, date);
    map.set(`/ja/releases/${slug}/`, date);
  }
  if (newest.getTime() > 0) {
    map.set("/blog/", newest);
    map.set("/ja/blog/", newest);
  }
  return map;
}

/**
 * Lastmod for the articles in src/content/blog from their `updated`
 * frontmatter, read with a regex as the changelog map does. The blog index
 * also moves forward when an article was published after the newest release.
 */
function addBlogLastmod(map) {
  const dir = path.resolve("src/content/blog/en");
  let newestPublished = map.get("/blog/") ?? new Date(0);
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".mdx"))) {
    const content = fs.readFileSync(path.join(dir, file), "utf-8");
    const post = content.match(/^post:\s*(.+)$/m);
    const published = content.match(/^publishedAt:\s*(.+)$/m);
    const updated = content.match(/^updated:\s*(.+)$/m);
    if (!post || !published || !updated) continue;
    const slug = post[1].trim();
    const date = new Date(updated[1].trim());
    map.set(`/blog/${slug}/`, date);
    map.set(`/ja/blog/${slug}/`, date);
    const publishedDate = new Date(published[1].trim());
    if (publishedDate > newestPublished) newestPublished = publishedDate;
  }
  if (newestPublished.getTime() > 0) {
    map.set("/blog/", newestPublished);
    map.set("/ja/blog/", newestPublished);
  }
  return map;
}

const changelogLastmod = addBlogLastmod(
  addReleaseLastmod(buildChangelogLastmodMap()),
);

/** Post-build: inject <lastmod> into sitemap-index.xml */
function sitemapIndexLastmod() {
  return {
    name: "sitemap-index-lastmod",
    hooks: {
      "astro:build:done": ({ dir }) => {
        const filePath = new URL("sitemap-index.xml", dir);
        const xml = fs.readFileSync(filePath, "utf-8");
        const latest = [...changelogLastmod.values()].reduce(
          (a, b) => (a > b ? a : b),
          new Date(0),
        );
        const lastmod = `<lastmod>${latest.toISOString()}</lastmod>`;
        const patched = xml.replace(/<\/loc>/g, `</loc>${lastmod}`);
        fs.writeFileSync(filePath, patched);
      },
    },
  };
}

console.log("[BUILD INFO] PRODUCTION:", process.env.PRODUCTION);
console.log("[BUILD INFO] NODE_ENV:", process.env.NODE_ENV);

// https://astro.build/config
export default defineConfig({
  compressHTML: true,
  prefetch: true,
  trailingSlash: "always",
  vite: {
    plugins: [tailwindcss()],
  },
  site: "https://hardviz.com",
  integrations: [
    react(),
    sitemap({
      serialize(item) {
        const url = new URL(item.url);
        const lastmod = changelogLastmod.get(url.pathname);
        if (lastmod) {
          item.lastmod = lastmod.toISOString();
        }
        return item;
      },
      namespaces: { news: false, image: false, video: false },
      i18n: {
        defaultLocale: "en",
        locales: { en: "en-US", ja: "ja-JP" },
      },
    }),
    partytown({
      config: { forward: ["dataLayer.push", "gtag"] },
    }),
    mdx({
      processor: unified({ rehypePlugins: [rehypeBudouxJapanese] }),
    }),
    sitemapIndexLastmod(),
  ],
  output: "static",
  // Noto Sans JP for both languages, so the two share one typeface. Every
  // page loads its Latin subset; Japanese pages add the Japanese glyphs, which
  // Google Fonts splits into unicode-range slices so a page fetches only the
  // slices it uses. The files are downloaded at build time and self-hosted.
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Noto Sans JP",
      cssVariable: "--font-noto",
      weights: [400, 500, 700],
      styles: ["normal"],
      subsets: ["latin"],
    },
    {
      provider: fontProviders.google(),
      name: "Noto Sans JP",
      cssVariable: "--font-noto-jp",
      // One variable file per slice covers every weight in this range.
      weights: ["400 700"],
      styles: ["normal"],
      subsets: ["japanese"],
    },
  ],
});
