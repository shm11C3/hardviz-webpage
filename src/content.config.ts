import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const changelog = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "src/content/changelog" }),
  schema: z.object({
    lang: z.enum(["en", "ja"]),
    version: z.string().min(1),
    date: z.coerce.date(),
    title: z.string().min(1),
    summary: z.string().optional(),
    highlights: z.array(z.string().trim().min(1)).default([]),
    tags: z.array(z.string()).default([]),
    links: z
      .array(
        z.object({
          label: z.string().min(1),
          url: z.url(),
        }),
      )
      .default([]),
  }),
});

const downloadGuide = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "src/content/download-guide" }),
  schema: z.object({
    lang: z.enum(["en", "ja"]),
    section: z.enum(["source-check", "installation", "verification"]),
    title: z.string().min(1),
  }),
});

const about = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "src/content/about" }),
  schema: z.object({
    lang: z.enum(["en", "ja"]),
    metaTitle: z.string().min(1),
    metaDescription: z.string().min(1),
    tagline: z.string().min(1),
  }),
});

const privacy = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "src/content/privacy" }),
  schema: z.object({
    lang: z.enum(["en", "ja"]),
    metaTitle: z.string().min(1),
    metaDescription: z.string().min(1),
    tagline: z.string().min(1),
  }),
});

/**
 * Long-form pages written as prose: the guide, the security and data page,
 * the Cooling Insight explainer, and the comparison. `basedOn` names the
 * application release the page describes.
 */
const pages = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "src/content/pages" }),
  schema: z.object({
    lang: z.enum(["en", "ja"]),
    // Named `page`, not `slug`: the loader reserves `slug` for the entry id,
    // which would make the two languages collide.
    page: z.enum(["guide", "security", "cooling-insight", "compare"]),
    title: z.string().min(1),
    metaTitle: z.string().min(1),
    metaDescription: z.string().min(1),
    lead: z.string().min(1),
    basedOn: z.string().min(1),
    updated: z.coerce.date(),
  }),
});

function titlePartsMatch(data: { title: string; titleParts?: string[] }) {
  return !data.titleParts || data.titleParts.join("") === data.title;
}

/**
 * Blog articles that are not tied to a release, such as how-to guides. Each
 * one is served at /blog/<post>/ and listed on the blog index beside the
 * release articles. `publishedAt` orders the index.
 */
const blog = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "src/content/blog" }),
  schema: z
    .object({
      lang: z.enum(["en", "ja"]),
      post: z.enum(["cpu-temperature-while-gaming"]),
      title: z.string().min(1),
      // Where a long Japanese title should break, as the title cut into
      // pieces. On a wide screen each piece stays on one line, and lines
      // break only between pieces. Joined, the pieces must equal `title`.
      titleParts: z.array(z.string().min(1)).optional(),
      metaTitle: z.string().min(1),
      metaDescription: z.string().min(1),
      lead: z.string().min(1),
      publishedAt: z.coerce.date(),
      updated: z.coerce.date(),
    })
    .refine(titlePartsMatch, {
      message: "titleParts must join to the title",
      path: ["titleParts"],
    }),
});

export const collections = {
  pages,
  blog,
  changelog,
  downloadGuide,
  about,
  privacy,
};
