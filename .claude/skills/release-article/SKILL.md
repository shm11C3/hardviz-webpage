---
name: release-article
description: Plan, write, or rewrite a HardwareVisualizer release blog article (/releases/<slug>/) on this website. Use when asked for a "release blog", "release article", "リリースブログ", "紹介記事", or to improve one that is hard to follow. Covers choosing the one feature the article is about, reading earlier articles, and capturing real app screenshots. For the changelog entry, use release-notes instead.
---

# Write a HardwareVisualizer release article

The mechanics (files, translation keys, layout, SEO) are in `docs/release-blog.md`. Follow it.
This skill covers what makes the article worth reading. `writing.md`, next to this file, holds
what was learned from writing the published articles, with before and after examples. Read it
before drafting; it also applies to the articles under `/blog/<post>/`.

The changelog lists every change. The article explains **one feature** to someone who has
never seen it. An article that repeats the changelog in sections has failed.

## 1. Choose one feature

- Pick the feature a user would open the app to try. If the user named it, use that one. If
  two are equally strong, ask before writing.
- The headline, introduction, table of contents, and every section are about that feature.
- Everything else goes in the changelog: other features, supported hardware, platform
  packages, fixes, update notes. Give them one closing line with a link.
- Mention an update note only if it affects using this feature.
- If another feature deserves an article, propose a separate one.
- Rewriting a published article: before cutting anything, check that the changelog entry or the
  guide already says it, in both languages. Move what is missing there first; the changelog may
  link back to the article for it. Update the article's own test in `tests/` with the change.

Test: say what the article is about in one sentence without "and". If you cannot, cut it.

## 2. Read the earlier articles

Read **all** of the articles, not only the latest: the rendered pages, and
`src/components/releases/*.astro` with their copy in `src/i18n/ui.ts`. Note how each one opens,
where its images are, and how it gets from a user's question to the screen.

The `#cooling` section of `CoolingRelease.astro` (v1.11.0) is the reference for explaining one
feature: a question the reader has, the answer, then the real screen at full width. Do not copy
the rest of that article. Its introduction and `#foundation` section cover other changes, and
its comparison and timeline figures are drawn illustrations. Do not take the latest article's
section list and fill it with new text either.

For the prose, read `src/content/blog/{ja,en}/cpu-temperature-while-gaming.mdx`: it answers the
reader's worry first and brings in the app afterwards.

## 3. Get real screenshots before writing

Showing a feature that has a screen without its screen is not finished work. Capture first,
then write around what the image shows.

The app repository has a Playwright harness that renders the real UI with mocked data
(`docs/development/e2e-captures.md`, `hardviz/frontend/src/e2e/`):

1. Find the source of the release. Check the tag on the remote
   (`git ls-remote --tags origin 'v<version>*'`): a local tag can be left over from a release
   that was withdrawn. If the release is not tagged yet, ask the user which commit to use. Note
   the commit SHA. Before publishing, compare it with the final tag and recapture if the screen
   changed.
2. Export that commit to the scratchpad with `git archive <commit>`. Do not edit the user's
   app checkout, and check that a linked `node_modules` is not written to (Vite's cache).
3. Replace the fixture data with a believable day, such as a game in the evening and a build
   in the afternoon. Graphs must agree with the activity shown. Remove names like
   `fixture-game` and `HV Fixture GPU`.
4. Capture Japanese and English, light and dark. The harness is fixed to English and dark, so
   change these together in the exported copy:
   - `language` and `theme` in `hardviz/frontend/src/e2e/fixtures/settings.ts`
   - `locale` and `colorScheme` in `e2e/playwright.config.ts`; if the locale does not match the
     UI language, dates appear in the wrong one
   - the English button and tab names in `e2e/helpers.ts` and the spec, for Japanese
5. Set `deviceScaleFactor` to 2 or more (the harness uses 1), then crop to the part being
   explained. Articles stretch an image to about 1096px, so the cropped file should be at least
   2200px wide. Raise the scale factor for a small crop; do not enlarge the image afterwards.
6. Say in the caption that the data is sample data. Never draw an imitation of the UI.

If capturing is impossible, tell the user which screens are needed and ask for them. Do not
report the article as complete with "no screenshots yet" as a footnote.

## 4. Write for a first-time reader

Write the Japanese and the English article each for its own readers, not one as a translation of
the other. The facts, numbers, and limits must match; the opening and the explanation need not.

Suggested order:

1. A situation the reader knows ("the PC was hot last night; what was running?").
2. What the feature shows, with the main screenshot directly after it.
3. How to read the screen and what to do next, one step per section, each with its image.
4. Conditions and limits, briefly. Fold details into `details`.
5. Where to find it in the app, download, and changelog.

- Lead with what the reader can find out, not thresholds, databases, or data rules.
- Use tables for comparisons, not to fill the second column of a layout.
- Keep the FAQ to real questions the body does not answer.
- Follow the copy rules in `CLAUDE.md`: plain headings, facts only, the app's own labels.
- Keep the work out of the text: no test results, no notes on what was checked, no bare PR
  numbers. Those belong in the pull request.

## 5. Review the rendered page as a reader

Tests, lint, and overflow checks do not show whether an article is clear. Open the page in
both languages, on desktop and mobile, and answer:

- After the headline and first screen, is it clear what the feature does and why to use it?
- Does each image sit beside the text that explains it?
- Is there a section that could be deleted without weakening the feature's story? Delete it.
- Next to the v1.11.0 article and the CPU temperature article, is it as easy to follow?
- Do the text, tables, captions, and screenshots agree on every number and label?
- Is every term either common among PC users or explained where it first appears?
- In Japanese, does any heading, lead, or caption break in the middle of a phrase, on desktop or
  mobile?
- Does any sentence match "Traits of a machine draft" in `writing.md`?

The writer knows what each sentence was meant to say, so unclear wording is easy to miss. Read the
whole text once more from the top as someone who has seen neither the app nor the draft, and list
every place where you have to guess or look back.

Fix every problem this turns up before reporting. In the report, name the feature chosen, the
changes left to the changelog, and where the screenshots came from.
