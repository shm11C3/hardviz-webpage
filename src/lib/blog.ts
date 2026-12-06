import type { CollectionEntry } from "astro:content";
import { getCollection } from "astro:content";
import { blogPosts } from "../data/blogPosts";
import { type ReleaseSlug, releaseArticles } from "../data/releases";
import type { ui } from "../i18n/ui";
import { useTranslatedPath, useTranslations } from "../i18n/utils";

export type BlogEntry = CollectionEntry<"blog">;
export type BlogPostSlug = BlogEntry["data"]["post"];

/** Slugs served by the `blog/[post]` routes. */
export const blogPostSlugs: BlogPostSlug[] = ["cpu-temperature-while-gaming"];

export interface BlogListItem {
  /** Set for release articles, which show their version as a badge. */
  version?: string;
  /** ISO date (YYYY-MM-DD), or null for a release that has not shipped. */
  publishedAt: string | null;
  href: string;
  title: string;
  summary: string;
}

/**
 * Returns the blog article for a slug in the given language. Every article is
 * written in both languages, so a missing entry is a build error rather than
 * a silent fallback to the other language.
 */
export async function getBlogEntry(
  lang: keyof typeof ui,
  slug: BlogPostSlug,
): Promise<BlogEntry> {
  const entries = await getCollection(
    "blog",
    ({ data }) => data.lang === lang && data.post === slug,
  );
  const entry = entries[0];
  if (!entry) {
    throw new Error(`Blog content not found: ${lang}/${slug}`);
  }
  return entry;
}

/** ISO date (YYYY-MM-DD) of a frontmatter date. */
export function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Every article on the blog index: the release articles and the articles in
 * the blog collection, newest first. Releases that have not shipped yet have
 * no date and come first, as they are the newest.
 */
export async function getBlogPosts(
  lang: keyof typeof ui,
): Promise<BlogListItem[]> {
  // useTranslations and useTranslatedPath are i18n helpers, not React hooks.
  // biome-ignore lint/correctness/useHookAtTopLevel: not a React hook
  const t = useTranslations(lang);
  // biome-ignore lint/correctness/useHookAtTopLevel: not a React hook
  const { translatePath } = useTranslatedPath(lang);

  const releases: BlogListItem[] = (
    Object.keys(releaseArticles) as ReleaseSlug[]
  ).map((slug) => ({
    version: releaseArticles[slug].version,
    publishedAt: releaseArticles[slug].publishedAt,
    href: translatePath(`/releases/${slug}`),
    title: t(blogPosts[slug].titleKey),
    summary: t(blogPosts[slug].summaryKey),
  }));

  const articles: BlogListItem[] = (
    await getCollection("blog", ({ data }) => data.lang === lang)
  ).map(({ data }) => ({
    publishedAt: toIsoDate(data.publishedAt),
    href: translatePath(`/blog/${data.post}`),
    title: data.title,
    summary: data.metaDescription,
  }));

  return [...releases, ...articles].sort(comparePosts);
}

function comparePosts(a: BlogListItem, b: BlogListItem) {
  if (a.publishedAt !== b.publishedAt) {
    if (a.publishedAt === null) return -1;
    if (b.publishedAt === null) return 1;
    return b.publishedAt.localeCompare(a.publishedAt);
  }
  return (b.version ?? "").localeCompare(a.version ?? "", undefined, {
    numeric: true,
  });
}
