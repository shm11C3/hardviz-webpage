# How the articles that worked were written

Collected from drafting and reviewing the published articles. The Japanese examples come from
`src/content/blog/ja/cpu-temperature-while-gaming.mdx`, which went through several drafts; read
the published version beside this list. It is the reference for prose, as the `#cooling` section
of `CoolingRelease.astro` is for pairing one feature with its screen.

## Order

- **Name the reader's worry, then answer it at once.** The lead of the CPU temperature article:
  「80°Cを超えていて、不安になって調べている方も多いと思います。結論から言うと、それだけで心配する必要は
  あまりありません。」 The reader has the answer before the first heading.
- **The product comes after the answer.** That article explains the numbers first and brings in
  HardwareVisualizer as one way to check them. In a release article the feature comes sooner, but
  still after the question it answers: 「CPUが熱くなったとき、単に処理が増えたのかもしれません。」
  and only then what Cooling Insight compares.
- **Say what the app does not do**, next to the claim it limits: no in-game overlay, not a
  diagnosis of a fault. Name another tool where it fits the reader better.
- **A long article may open with a summary.** In Japanese it is 「3行まとめ」 with exactly three
  lines (a four-line 「要点」 was cut down to it). Its style exists only on `.doc` pages, not in
  release articles.

## Japanese and English are two articles

- Write each language from the question its readers ask. The first Japanese draft was a
  translation of the English one and was rewritten from the start. Openings, tables, and section
  order may differ; facts, numbers, and limits may not.
- Do not translate terms word by word. Use the word Japanese PC users or engineers already use:
  クリーンビルド, not フレッシュビルド. If a term has to stay, explain it where it first appears:
  「これをサーマルスロットリングと言います。」

## Prose, lists, and tables

- **Prose** when each value needs a condition or a reason. A table of temperature bands was turned
  back into paragraphs, because "80°C台" means little without the case, the cooler, and the season.
- **Table** for looking something up by row: manufacturer, where to find the limit, typical value.
- **Bullets** for three or so parallel things to check, **numbers** for steps in the app.
- Do not write findings as a list of bold labels with a sentence each. Use short paragraphs.

## Sentences

| Draft | Published | Why |
| --- | --- | --- |
| 一瞬の90°Cより、プレイ中ずっと何度だったか | 一瞬の高温よりもプレイ中の平均温度が重要 | The heading states the point, without the 「XX、YY」 split |
| 国内のPCメーカーや販売店の解説では…このサイトでもおおむね同じ考え方です | CPUやクーラー、ケース、室温によって変わります。そのうえで…ひとつの目安です | Explains the number instead of citing unnamed sources |
| CPU温度の取得に必要なものも一緒に用意されます | CPU温度の取得に必要なドライバも同時にインストールされます | Names the thing and what happens to it |
| HardwareVisualizerは後者のためのアプリです | HardwareVisualizerはそのためのアプリです | The reader does not have to look back |

- Link a claim about someone else's product to that company's own page, and word it no more
  strongly than the page does.
- A caption says what to notice in the image, not only the screen's name:
  「負荷がかかると52°C前後から70°C台半ばまで上がり、負荷が下がると戻ります。」

## Leave the work out of the article

The reader came for the result and what it means, not for a record of how it was made.

- No "tests passed", "checked against the source", "not measured again", or lists of what was not
  verified. Put a condition that matters to the reader into the sentence it affects.
- No bare PR or issue numbers. Say in words what the change did.
- No measurement procedure beyond the one sentence needed to read the number.

## Traits of a machine draft

Look for these in the finished text and rewrite them:

- slogans, three-beat phrases, and headings split in two by a comma
- 「AではなくB」 again and again; usually B alone is enough
- the same convenient word everywhere, such as 「効く」; say 「影響する」 or 「原因は」 as meant
- sentences that stop at a noun, and です・ます mixed with である
- a noun with three modifiers in front of it; make it two sentences
