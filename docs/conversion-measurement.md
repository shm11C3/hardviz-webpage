# ウェブサイトのコンバージョン計測

状態: 本番で稼働中（2026-12-09、#478）。全数カウンターは本番の D1 に件数を保存している。GA の管理画面の設定は「デプロイ手順」を参照。
2026-12-12 に、GA を同意の前に読み込む地域を広げた（EEA・英国・スイス以外はバナーなしで読み込み、停止できる）。「GA を読み込む条件」を参照。

hardviz.com から HardwareVisualizer を入手してもらうまでの流れを、何で、どこまで測るかを決める。
アプリ内の Product Analytics（`analytics.hardviz.com`）とは別物で、この文書はウェブサイトの計測だけを扱う。

## 実装前の状態（2026-12-09 に確認）

- GA4 プロパティ `hardviz`（測定 ID `G-0KB9XD0DMY`）を、Cookie バナーで同意した訪問者にだけ、
  Partytown 経由で読み込んでいた。
- #472（2026-12-06）から、ホームとダウンロードページのインストーラーボタンで `installer_download` を
  送っていた。GA には同日にキーイベント `installer_download` が登録されている。
- それでも GA の 2026-11-09〜12-08 のキーイベントは 0 件だった。原因は確かめていない。データの反映待ちか、
  Partytown の Worker 経由で送信が届いていなかった可能性がある。
- `/~partytown/partytown-sandbox-sw` が page_view として記録されていた（同期間に 20 PV）。
  `_headers` に COOP/COEP がないため Partytown は Service Worker と sandbox iframe の方式で動いており、
  その URL を gtag が拾っていたと考えられる。
- GA に届くのは同意した訪問者の分だけなので、サイト経由のダウンロードの全数は分からなかった。

## 段階と測り方

| 段階 | 中身 | 測る手段 |
|---|---|---|
| L0 訪問 | page_view | GA（自動） |
| L1 ダウンロード意図 | CTA から `/download/` に来た、またはホームでインストーラーボタンを押した | GA `landing_download_click` |
| **L2 インストーラー取得** | インストーラーボタンのクリック | **全数カウンター**（件数）と GA `installer_download`（**キーイベント**、内訳） |
| L3 起動・利用 | インストール後に起動された | サイトでは測らない。`latest.json` の取得数と Product Analytics の集計で見る |

L2 は「クリックした」ことを表す。ダウンロードが完了したか、インストールされたかは表さない。

## 決定事項

1. **コンバージョンは `installer_download` だけにする。** L1 は途中経過の指標で、キーイベントにしない。
2. **GitHub の Releases ページへのクリックはコンバージョンに含めない。**
   `github_release_click` として記録するが、キーイベントにはしない。その先で実際にダウンロードしたかは
   分からないため。
3. **GitHub の `download_count` はコンバージョンとして扱わず、「配布量」として扱う。**
   この数には、サイトからの直接ダウンロード、GitHub の Releases ページ、README や外部記事、WinGet、
   アプリの自動アップデート（インストーラーと同じファイルを取りに行くもの）、ボット、再ダウンロードが
   区別なく入る。引き続きダウンロードダッシュボードで見る。リリース直後の増加はアップデートの影響が
   大きいので、新規ユーザーの増加とは読まない。
4. **Partytown をやめ、gtag.js を普通に読み込む。** 詳細は「GA の読み込み方式」。
5. 次のリンクは L2 に含めない: `.sig`（署名ファイル）、検証ページ、Releases ページ。
6. **サイト経由のダウンロードは、全数カウンター（`/dl/`）で同意と関係なく全数を数える。**
   GA は経路と割合を見るために使い、件数の基準はカウンターにする。

指標の役割:

| 指標 | 意味 | 出どころ |
|---|---|---|
| 配布量 | 全チャネルの合計（アップデート込み） | GitHub `download_count`（ダウンロードダッシュボード） |
| サイト経由のダウンロード数 | hardviz.com で押されたインストーラーボタンの全数 | 全数カウンター（`source = internal`、`agent = browser`） |
| サイト外の取得（目安） | GitHub 直接、WinGet、アップデートなど | 配布量 − サイト経由 |
| 経路の内訳 | CTA、言語、流入元ごとの割合 | GA `installer_download`（GA を読み込んだ訪問者だけ。「GA を読み込む条件」） |

## GA のイベント

すべて `src/components/LandingDownloadAnalytics.astro` が送る。`Layout` がバナーの直後に 1 回だけ読み込むので、
全ページで動く。GA を読み込んでいない訪問者（バナーで同意していない EEA などの訪問者、停止した訪問者）には何も送らない。

### `installer_download`（キーイベント）

インストーラーボタン（`a[data-direct-download]`、リンク先は `/dl/...`）のクリック。

| パラメータ | 値 | 出どころ |
|---|---|---|
| `cta_location` | ホームでは `download_section` など、ダウンロードページでは `download_page` | ボタンの位置 |
| `page_language` | `en` / `ja` | `document.documentElement.lang` |
| `download_target` | `windows` / `macOSAppleSilicon` / `macOSIntel` / `linuxAppImage` / `linuxDeb` / `linuxRPM` | `data-direct-download`（`Platform` 型の値） |
| `app_version` | 例 `1.13.0` | `data-download-version` |
| `entry_cta` | `/download/` に来る前に押した CTA（`hero`、`header` など）。なければ `none` | sessionStorage `download-entry-cta` |

`cta_location`、`page_language`、`download_target` は #472 からの名前を変えずに残し、それまでの記録と
続けて比べられるようにしている。

### `landing_download_click`（L1）

- ホーム以外のページなどから `/download/` へのリンクを押すと、CTA の位置を sessionStorage に保存し、
  `/download/` を開いたときに送る。そのとき、同じ値を `download-entry-cta` に残す。
- ホームのインストーラーボタンでは、行き先のダウンロードページがないので、その場で
  `download_target` 付きで送る（#472 からの動き）。

### `github_release_click`（キーイベントにしない）

`https://github.com/shm11C3/HardwareVisualizer/releases`、`/releases/latest`、`/releases/tag/<tag>` への
リンクのクリック。パラメータは `cta_location` と `page_language`。アセットへの直接リンク
（`/releases/download/...`）は対象外。

## GA を読み込む条件

2026-12-12 に決定。それまでは全員に同意を求め、同意した訪問者だけに GA を読み込んでいた。
流入元からダウンロードまでの経路を GA で見るには、同意した一部の訪問者だけでは標本が小さく偏るため、
法律上の同意が要る地域に絞った。

| 状態 | 動き |
|---|---|
| `localStorage` の `analytics-consent` が `granted` | 読み込む |
| `analytics-consent` が `denied` | 読み込まない（地域に関係なく、以前の選択を守る） |
| 選択なし、EEA・英国・スイス、または地域が分からない | バナーを出し、同意するまで何も読み込まない |
| 選択なし、それ以外の地域 | バナーを出さずに読み込む |

- 地域は Pages Function `functions/consent-region.ts`（`GET /consent-region`）が `request.cf.country` から
  判定し、`{ "consentRequired": boolean }` だけを返す。国そのものは返さず、何も保存しない。
  国の一覧は `src/lib/consentRegion.ts`。EU 加盟国、アイスランド、リヒテンシュタイン、ノルウェー、英国、
  スイスに加えて、Cloudflare が別の国コードで返す EU の地域（オーランド、フランスの海外県、サン・マルタン）
  と、英国に準じた法律を持つジブラルタルと王室属領を含む。国コードがない、`XX`、`T1`（Tor）は同意が要る側。
- ブラウザは応答をタブの間だけ `sessionStorage`（`analytics-consent-region`）に持ち、ページごとには
  問い合わせない。応答が 3 秒以内に来ない、失敗した、形がおかしいときは、同意が要る側に倒す。
- `pnpm preview` と `pnpm dev` は関数を実行しないので、`/consent-region` は 404 になり、バナーが出る。
- 全ページのフッターに「アクセス解析の設定」（`[data-consent-settings]`）を置き、どの地域でもバナーを
  開き直せる。拒否すると、`window['ga-disable-G-0KB9XD0DMY'] = true`（GA の公式な停止方法）で以後の送信を
  止め、`window.__analyticsLoaded` を false にしてサイト独自のイベントも止め、`_ga` と `_ga_*` の Cookie を
  消す。同じページで同意し直せば再開する。
- プライバシーポリシー（`src/content/privacy/{en,ja}/index.mdx`）に、地域ごとの扱い、停止の方法、
  Cloudflare Web Analytics を書いた。

この変更の後、GA の `installer_download` ÷ 全数カウンターの比は「同意率」ではなくなる。EEA などの
訪問者の同意率と、広告ブロッカーなどで GA が動かない割合をまとめた「GA の捕捉率」として読む。

### Cloudflare Web Analytics

hardviz.com ゾーンでは、2026-03-24 から Cloudflare Web Analytics の自動挿入（RUM）が有効になっている。
ブラウザでのページ遷移に Cloudflare がビーコンを挿入するので、ビルドの成果物にもコードにも現れない。
Cookie も識別子も使わず、同意と関係なく動く。2026-12-12 まではプライバシーポリシーに書かれていなかったので、
この改定で追記した。データは `cf sql query` の `events.rumPageloadEvents` で読めるが、標本化されていない
生データは直近 8 日ほどしか残らない。

## GA の読み込み方式

`src/components/ConsentBanner.astro`:

1. 読み込んでよい訪問者がページを開いたとき（上の表）: `window.dataLayer` と `gtag` をすぐに定義し、
   `js` と `config` を積む。他のスクリプトはこの時点からイベントを送れて、gtag.js が届くまでキューに溜まる。
   gtag.js の `<script async>` は、`load` イベントの後、`requestIdleCallback`（未対応のブラウザでは
   `setTimeout`）で挿入する。
2. バナーで同意したとき: その操作の直後に gtag.js を挿入する（アイドルを待たない）。
   地域の判定を待つ場合（選択なしで同意が要らない地域）は、応答の後に 1 と同じくアイドルを待って挿入する。
3. `@astrojs/partytown` は外した。Plausible の任意の読み込みは今のまま。

Partytown をやめた理由:

- 拡張計測が Worker から確実に動く保証がない。ページ遷移の直前に転送したイベントが失われることがある。
- sandbox の URL が page_view として記録されていた。
- `forward` の設定、sandbox、Service Worker と動く部品が多く、壊れても気づきにくい。
- 同意していない訪問者にも、読み込み用のスニペット（約 3.4KB）が全ページで配られていた。
- GA を読み込むのは同意した訪問者だけで、ページの読み込みが終わった後なので、Partytown で減らせる負荷は小さい。

以前の訪問者のブラウザには Partytown の Service Worker（スコープ `/~partytown/`）が残っている場合があるが、
サイトのページには影響しない。

### Cloudflare の Google Tag Gateway はオフのままにする

hardviz.com ゾーンでは、2026-03-21 から Cloudflare の Google Tag Gateway が有効になっていた
（GTM コンテナ `GTM-KTNMPQ98`、エンドポイント `/analytics`）。有効なあいだは、Cloudflare がブラウザからの
ページ遷移に対して、全ページの `<head>` の先頭に GTM のスニペットを挿入する。ビルドの成果物にも、普通の
`curl` の応答にも現れない。

このタグは同意バナーとは無関係に動いた。

- 同意を拒否した訪問者にも `_ga` Cookie を作り、page_view を送っていた。同意した後にだけ読み込むという
  プライバシーポリシーに反する。
- GTM と gtag.js が同じ GA の ID を二重に読み込み、サイトの `installer_download` が GA に送られなかった。
  クリック時に送られていたのは GTM の `link-click`（パラメータなし）だけだった。

2026-12-12 にゲートウェイをオフにした（`enabled: false`、`setUpTag: false`）。`setUpTag` を false に
するだけでは挿入は止まらず、`enabled` を false にした直後に止まった。オフにした後、本番で次のことを確かめた。

- 同意を拒否すると、GTM も gtag.js も読み込まれず、Cookie も GA への送信もない。
- 同意してインストーラーを押すと、`installer_download` が `cta_location`、`download_target`、
  `app_version` 付きで送られる。

GA のページビューは、この日から同意した訪問者の分だけになり、大きく減る。オフにする前と後の数字は
比べられない。

GA を GTM やゲートウェイ経由で読み込み直すなら、先に同意バナーと連動させ、訪問者が同意するまで GA の
タグを一切読み込まず、何も送らないようにすること（同意したときだけ発火するトリガーか、基本モードの
Consent Mode）。Consent Mode の詳細モード（advanced）は、同意がなくても Cookie なしの計測を送るので
使わない。状態は次のコマンドで確かめられる。

```bash
cf google-tag-gateway config get --zone hardviz.com
```

## 全数カウンター

インストーラーボタンのリンク先を `/dl/` にし、Pages Function が件数を +1 してから GitHub のアセットへ
302 でリダイレクトする。同意、広告ブロッカー、JavaScript の有無に関係なく数えられる。

```
[ダウンロード] → https://hardviz.com/dl/1.13.0/windows/?from=download_page
                   │ ① 件数を +1（応答の後に waitUntil で書き込む）
                   │ ② 302 → GitHub のアセット URL
                   ▼
                 https://github.com/shm11C3/HardwareVisualizer/releases/download/v1.13.0/...msi
```

| ファイル | 役割 |
|---|---|
| `src/lib/downloadCounter.ts` | URL の組み立てと解釈、分類、日付、転送先、SQL。サイトと関数で共有する |
| `functions/dl/[[path]].ts` | `/dl/*` の Pages Function |
| `src/pages/dl-manifest.json.ts` | ビルド時に `/dl-manifest.json`（version → platform → アセット URL）を書き出す |
| `migrations/0001_create_site_download_clicks.sql` | D1 のスキーマ |
| `src/lib/platformDownloads.ts` | `createPlatformDownloads(release, "home" \| "download_page")` で `/dl/` のリンクを作る。引数なし（検証ページ）なら GitHub のアセット URL のまま |
| `public/robots.txt` | `Disallow: /dl/` |

### URL

`/dl/<version>/<platform>/?from=<home|download_page>`

- `version` はページが表示しているリリースのバージョン。新しいリリースのデプロイ前に開かれたページから
  押されても、そのページが表示していたバージョンとして数える。
- `from` が決まった値でなければ `other` として数える。

### 転送先

- `/dl-manifest.json` に該当する組み合わせがあり、URL が `https://github.com/` で始まれば、そのアセットへ転送する
  （`resolved = asset`）。
- なければ、その版の Releases ページ（`.../releases/tag/v<version>`）へ転送する（`resolved = release_page`）。
  開発ビルドのモックデータはアセット URL が `example.com` なので、ローカルでは常にこちらになる。
- `version` や `platform` の形がおかしいものは、数えずに `/download/` へ転送する。

### 保存するもの

```sql
CREATE TABLE site_download_clicks (
  day TEXT NOT NULL,       -- Asia/Tokyo の日付 YYYY-MM-DD
  version TEXT NOT NULL,
  platform TEXT NOT NULL,
  link_from TEXT NOT NULL, -- home / download_page / other
  source TEXT NOT NULL,    -- internal / external / none（Referer の出どころ。値そのものは保存しない）
  agent TEXT NOT NULL,     -- browser / bot（User-Agent で判定。値そのものは保存しない）
  resolved TEXT NOT NULL,  -- asset / release_page
  count INTEGER NOT NULL CHECK (count > 0),
  PRIMARY KEY (day, version, platform, link_from, source, agent, resolved)
) WITHOUT ROWID;
```

- 1 クリックごとに `INSERT ... ON CONFLICT DO UPDATE SET count = count + 1`。
- 日付は Asia/Tokyo で区切る。ダウンロードダッシュボード（JST 00:10 収集）と GA プロパティ（Asia/Tokyo）に合わせるため。
- IP、User-Agent、Referer、Cookie、ID は保存しない。関数はリクエストの中身をログに出さない。
- `DB` のバインディングがなければ、数えずに転送だけする。
- Workers Analytics Engine ではなく D1 にしたのは、件数が 1 日数百程度で書き込みが軽いことと、
  Analytics Engine は保持期間が限られ長期の推移を残せないため。

### 数え間違いの対策

| 原因 | 対策 |
|---|---|
| ホバー時のプリフェッチ | `/dl/` のリンクに `data-astro-prefetch` を付けない（`Download.tsx` は `isDirectDownloadHref` で判定する）。サーバーでも `Sec-Purpose` / `Purpose` が `prefetch` / `prerender` のリクエストは数えない |
| クローラー | `robots.txt` の `Disallow: /dl/`、リンクの `rel="nofollow noopener"`。UA が空のものや bot / crawler / curl などを含むものは `agent = bot` として分けて数える |
| 外部に貼られた `/dl/` のリンク | `source = external` として分ける。リンクに `noreferrer` を付けないのは、サイト内のクリックを Referer で見分けるため |
| ブラウザのキャッシュ | 302 に `Cache-Control: no-store` を付ける |
| GET 以外 | 数えずに転送だけする |
| 意図的な水増し | 当面は対策しない。異常な増え方を見つけたら Cloudflare のレート制限ルールを足す |

### 配信基盤（2026-12-09 に `cf` で確認）

hardviz.com は **Cloudflare Pages** のプロジェクト `hardviz-webpage` が配信している。

- Pages プロジェクトのドメインは `hardviz-webpage.pages.dev` と `hardviz.com`。GitHub の
  `shm11C3/hardviz-webpage` に連携し、本番ブランチは `master`。プレビューは全ブランチで作られる。
- 同名の Worker `hardviz-webpage` には、カスタムドメインが付いていない。最終デプロイは 2026-03-14 で、
  `workers.dev` では今も古いビルドを返している。hardviz.com の配信には関わっていない。
- リポジトリの `wrangler.jsonc` は Workers の静的アセットの形式で、Pages には読まれていない。
- Pages プロジェクトには、ダッシュボードで設定した環境変数（`PRODUCTION`、`NODE_VERSION`、本番の
  `GITHUB_TOKEN`）がある。

**D1 のバインディングは `wrangler.jsonc` ではなく、Pages プロジェクトの設定で行う。** `wrangler.jsonc` を
Pages の形式（`pages_build_output_dir`）に変えると、そのファイルがプロジェクト設定の正になり、
ダッシュボードの環境変数の扱いが変わるおそれがある。`PRODUCTION` が効かなくなると本番がモックデータで
ビルドされるため、この変更では触らない。

## デプロイ手順

コードは D1 がなくても動く（転送だけ行う）。件数の保存は次の手順で 2026-12-09 に有効にした。

| 環境 | D1 データベース | ID |
|---|---|---|
| 本番 | `hardviz-site-downloads` | `aedd31ef-d0ca-4b2e-8147-f50ce647bc10` |
| プレビュー | `hardviz-site-downloads-preview` | `9ebe7dc5-4b84-4edd-b959-f5c96cb4032f` |

1. 上の 2 つを作った（プライマリの場所は `apac`）。プレビューのクリックを本番の件数に混ぜないため、分けている。
2. 両方に `migrations/0001_create_site_download_clicks.sql` を適用した（`cf d1 migrations apply <ID>`）。
3. Pages プロジェクト `hardviz-webpage` の本番環境とプレビュー環境に、それぞれ `DB` として結びつけた
   （`cf pages edit` の `deployment_configs.<env>.d1_databases`）。この PATCH は環境変数を変えない。
   前後で `PRODUCTION`、`NODE_VERSION`、`GITHUB_TOKEN` が残っていることを確かめた。
4. バインディングは新しいデプロイから効くので、本番の最新デプロイをやり直した。
5. `/dl/1.13.1/linuxRPM/` を 1 回開いて、アセットへの転送と D1 への行の追加を確かめ、その確認用の 1 件は消した。

スキーマを変えるときは、`migrations/` にファイルを足し、両方のデータベースに `cf d1 migrations apply` を実行する。

GA の設定（GA の管理画面で行う）:

- カスタムディメンション（イベントスコープ）を登録する: `cta_location`、`page_language`、
  `download_target`、`app_version`、`entry_cta`。
- キーイベント `installer_download` の数え方を「セッションごとに 1 回」にする。件数そのものはイベント数で見る。
- 使っていない既定のキーイベント（`purchase`、`close_convert_lead`、`qualify_lead`）を削除する。
- プレビューデプロイからのヒットを除く。ホスト名 `hardviz.com` 以外を除外するデータフィルタを設定する。

## 検証

- E2E（Playwright）:
  - 同意前は gtag を定義せず、gtag.js も Partytown のスクリプトも読み込まない。
  - 同意済みなら gtag がすぐ使え、gtag.js がページの読み込み後に 1 回だけ挿入される。バナーで同意した
    直後にも挿入される。テストでは Google への通信を遮断し、本番のプロパティにヒットを送らない。
  - インストーラーボタンが `/dl/<version>/<platform>/?from=...` を指し、`rel="nofollow noopener"` で
    プリフェッチ属性を持たない。
  - `installer_download` のパラメータ、`entry_cta` の引き継ぎ、`github_release_click`。
  - 関数: 転送先、プリフェッチと GET 以外を数えないこと、不正な値の扱い、保存する値に UA と Referer が
    入らないこと、`DB` なしでも転送すること。
  - `/dl-manifest.json` と `robots.txt` の中身。
- SQLite で、マイグレーションと upsert が件数を積み上げることを確かめた。
- `wrangler pages dev` で、関数がバンドルされ、ローカルの D1 に期待どおりの行が書かれることを確かめた。
- 2026-12-12 に本番で、同意してインストーラーを押したときに `installer_download` が GA に送られることを
  通信で確かめた（Google Tag Gateway をオフにした後）。
- 定期的に「GA の `installer_download` 件数 ÷ 全数カウンターの件数（`source = internal`、`agent = browser`）」を
  見て、GA で捕捉できている割合を確かめる。2026-12-12 の地域別の読み込みより前は、ほぼ同意率だった。
  急に変わったら、どちらかの計測が壊れたか、地域の判定や同意率が変わったかのどれか。

ローカルで関数を動かすには `pnpm build` の後に
`pnpm exec wrangler pages dev dist --d1 DB=site-downloads-local` を使う。`pnpm dev` と `pnpm preview` は
関数を実行しないので、`/dl/` は 404 になる。

## 未決事項

- GA の捕捉率と「サイト経由」の系列を、ダウンロードダッシュボードで自動的に出すか。ダッシュボードに
  `hardviz-site-downloads` を読み取り用に結びつけ、GitHub の installer 増分と並べる案。別リポジトリの作業。
- 古い Worker `hardviz-webpage` を止めるか（`workers.dev` の無効化、または削除）。
- 2026-03-21 から 2026-12-12 までに、同意なしで GA に集めたデータを、GA のデータ削除リクエストで消すか。

## 範囲外

- アプリ内の Product Analytics。GA のデータと個人や端末の単位で結びつけない。
- WinGet など、サイトを通らない経路の個別の計測。
