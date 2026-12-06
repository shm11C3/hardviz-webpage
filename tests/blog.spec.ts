import { expect, test } from "@playwright/test";
import { releaseArticles } from "../src/data/releases";

/** Articles in src/content/blog, by slug and publication date. */
const guides = [
  { slug: "cpu-temperature-while-gaming", publishedAt: "2026-12-06" },
] as const;

/** The label that marks a blog article which is not a release. */
const columnLabel = { en: "Explainer", ja: "コラム" } as const;

interface Article {
  path: string;
  version?: string;
  publishedAt: string | null;
}

const allArticles: Article[] = [
  ...Object.entries(releaseArticles).map(([slug, article]) => ({
    path: `/releases/${slug}/`,
    version: article.version,
    publishedAt: article.publishedAt as string | null,
  })),
  ...guides.map(({ slug, publishedAt }) => ({
    path: `/blog/${slug}/`,
    publishedAt,
  })),
];

// Newest first: unreleased articles, then by date, then by version.
const articles = allArticles.sort((a, b) => {
  if (a.publishedAt !== b.publishedAt) {
    if (a.publishedAt === null) return -1;
    if (b.publishedAt === null) return 1;
    return b.publishedAt.localeCompare(a.publishedAt);
  }
  return (b.version ?? "").localeCompare(a.version ?? "", undefined, {
    numeric: true,
  });
});

for (const lang of ["en", "ja"] as const) {
  const prefix = lang === "ja" ? "/ja" : "";
  const route = `${prefix}/blog/`;

  test(`${lang}: blog lists every article, newest first`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("main h1")).toHaveText(
      lang === "ja" ? "ブログ" : "Blog",
    );
    const items = page.getByTestId("blog-posts").locator("li");
    await expect(items).toHaveCount(articles.length);
    for (const [index, article] of articles.entries()) {
      const item = items.nth(index);
      await expect(item.locator(".badge")).toHaveText(
        article.version ? `v${article.version}` : columnLabel[lang],
      );
      await expect(item.locator("h2 a")).toHaveAttribute(
        "href",
        `${prefix}${article.path}`,
      );
      await expect(item.locator("h2 a")).toHaveText(/\S/);
      await expect(item.locator("p")).toHaveText(/\S/);
      if (article.publishedAt) {
        await expect(item.locator("time")).toHaveAttribute(
          "datetime",
          article.publishedAt,
        );
      } else {
        await expect(item.locator("time")).toHaveCount(0);
      }
    }
  });

  test(`${lang}: blog metadata and structured data`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://hardviz.com${route}`,
    );
    await expect(page.locator('link[hreflang="ja"]')).toHaveAttribute(
      "href",
      "https://hardviz.com/ja/blog/",
    );
    const nodes = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll('script[type="application/ld+json"]'),
      ).map((script) => JSON.parse(script.textContent || "{}")),
    );
    const collection = nodes.find((node) => node["@type"] === "CollectionPage");
    expect(collection.url).toBe(`https://hardviz.com${route}`);
    expect(
      collection.mainEntity.itemListElement.map(
        (entry: { item: { url: string } }) => entry.item.url,
      ),
    ).toEqual(
      articles.map(({ path }) => `https://hardviz.com${prefix}${path}`),
    );
  });

  test(`${lang}: every article is reachable from the footer and links back`, async ({
    page,
  }) => {
    for (const { path } of articles) {
      await page.goto(`${prefix}/`);
      await page.locator(`footer a[href="${route}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${route}$`));
      await page
        .getByTestId("blog-posts")
        .locator(`a[href="${prefix}${path}"]`)
        .click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(
        page.locator(`.breadcrumb a[href="${route}"]`),
      ).toBeVisible();
    }
  });

  test(`${lang}: footer links to the blog, not to an article`, async ({
    page,
  }) => {
    for (const path of [`${prefix}/`, route]) {
      await page.goto(path);
      await expect(page.locator(`footer a[href="${route}"]`)).toHaveCount(1);
      await expect(
        page.locator(`footer a[href^="${prefix}/releases/"]`),
      ).toHaveCount(0);
    }
  });

  test(`${lang}: blog and breadcrumb fit a 320px screen`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of [
      route,
      ...articles.map((article) => `${prefix}${article.path}`),
    ]) {
      await page.goto(path);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  });
}

for (const { slug } of guides) {
  test(`${slug} blog article loads in English and Japanese`, async ({
    page,
  }) => {
    await page.goto(`/blog/${slug}/`);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/\S/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /\S/,
    );
    await expect(page.locator("main")).toContainText(/Last updated \w+/);
    await expect(page.locator("main header")).not.toContainText("(v");
    await expect(page.locator("main header .badge").first()).toHaveText(
      columnLabel.en,
    );
    await expect(page.getByTestId("back-to-blog")).toHaveAttribute(
      "href",
      "/blog/",
    );
    await expect(
      page.locator(`#langDropdown a[href="/ja/blog/${slug}/"]`),
    ).toHaveCount(1);

    await page.goto(`/ja/blog/${slug}/`);
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/\S/);
    // Japanese pages carry zero-width spaces at phrase boundaries.
    const japaneseText = (await page.locator("main").innerText()).replaceAll(
      "\u200B",
      "",
    );
    expect(japaneseText).toMatch(/最終更新：\d{4}年/);
    expect(japaneseText).not.toMatch(/最終更新：[^\n]*（v\d/);
    await expect(page.locator("main header .badge").first()).toHaveText(
      columnLabel.ja,
    );
    await expect(page.getByTestId("back-to-blog")).toHaveAttribute(
      "href",
      "/ja/blog/",
    );
    await expect(
      page.locator(`#langDropdown a[href="/blog/${slug}/"]`),
    ).toHaveCount(1);
  });

  test(`${slug} blog article lists its sections`, async ({ page }) => {
    await page.goto(`/blog/${slug}/`);
    const toc = page.locator('main nav[aria-label="On this page"] a');
    expect(await toc.count()).toBeGreaterThan(2);
    for (const link of await toc.all()) {
      const href = await link.getAttribute("href");
      expect(href).toMatch(/^#.+/);
      await expect(
        page.locator(`[id="${decodeURIComponent((href ?? "").slice(1))}"]`),
      ).toHaveCount(1);
    }
  });

  test(`${slug} blog article metadata and structured data`, async ({
    page,
  }) => {
    for (const prefix of ["", "/ja"]) {
      const url = `https://hardviz.com${prefix}/blog/${slug}/`;
      await page.goto(`${prefix}/blog/${slug}/`);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        url,
      );
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
        "content",
        "article",
      );
      const nodes = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll('script[type="application/ld+json"]'),
        ).flatMap((script) => JSON.parse(script.textContent || "{}")),
      );
      const article = nodes.find((node) => node["@type"] === "BlogPosting");
      expect(article.url).toBe(url);
      expect(article.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const breadcrumb = nodes.find(
        (node) => node["@type"] === "BreadcrumbList",
      );
      expect(breadcrumb.itemListElement[1].item).toBe(
        `https://hardviz.com${prefix}/blog/`,
      );
    }
  });
}
