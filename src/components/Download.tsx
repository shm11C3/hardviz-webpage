import {
  Check,
  ChevronRight,
  Copy as CopyIcon,
  ScrollText,
} from "lucide-react";
import { type JSX, memo, useEffect, useState } from "react";
import { FaApple, FaGithub, FaLinux, FaWindows } from "react-icons/fa";
import { writeClipboard } from "../lib/clipboard";
import { isDirectDownloadHref } from "../lib/downloadCounter";
import type { LatestReleaseDetails } from "../lib/latestRelease";
import { cn } from "../lib/utils";
import type { PlatformDownload } from "../types/platform";

const platformToIcon: Record<PlatformDownload["platform"], JSX.Element> = {
  Windows: <FaWindows aria-hidden="true" />,
  Linux: <FaLinux aria-hidden="true" />,
  macOS: <FaApple aria-hidden="true" />,
};

interface DownloadChecksumTranslations {
  sha256: string;
  copySha256: string;
  copied: string;
  checksumUnavailable: string;
}

interface DownloadTranslations extends Partial<DownloadChecksumTranslations> {
  button: string;
  noDownloads: string;
  title?: string;
  description?: string;
  currentVersion?: string;
  otherVersions?: string;
  changelogLink?: string;
  githubDownloadButton?: string;
  installationLink?: string;
  verificationLink?: string;
  releaseDate?: string;
  latestChanges?: string;
  latestChangesLink?: string;
  installCommandOr?: string;
  copyCommand?: string;
  /** Shown on a copy button for a moment when copying fails. */
  copyFailed?: string;
}

const getChecksumTranslations = (
  translations: DownloadTranslations,
): DownloadChecksumTranslations | null => {
  const { sha256, copySha256, copied, checksumUnavailable } = translations;

  if (!sha256 || !copySha256 || !copied || !checksumUnavailable) {
    return null;
  }

  return {
    sha256,
    copySha256,
    copied,
    checksumUnavailable,
  };
};

const Download = ({
  downloads: initialDownloads,
  latestVersion,
  latestReleaseDetails,
  releaseNotesDetails,
  translations,
  changelogHref,
  releaseNotesHref,
  githubLatestReleaseHref,
  installationHref,
  verificationHref,
  embedded = false,
  showHeader = true,
  showLatestChanges = true,
  showFooterLinks = true,
}: {
  downloads: PlatformDownload[];
  latestVersion: string | null;
  latestReleaseDetails: LatestReleaseDetails;
  releaseNotesDetails?: LatestReleaseDetails;
  translations: DownloadTranslations;
  changelogHref?: string;
  releaseNotesHref?: string;
  githubLatestReleaseHref?: string;
  installationHref?: string;
  verificationHref?: string;
  embedded?: boolean;
  showHeader?: boolean;
  showLatestChanges?: boolean;
  showFooterLinks?: boolean;
}) => {
  const [detectedPlatform, setDetectedPlatform] = useState<
    PlatformDownload["platform"] | null
  >(null);
  // The copy button that last finished copying, and whether it succeeded.
  const [copyResult, setCopyResult] = useState<{
    key: string;
    copied: boolean;
  } | null>(null);
  const checksumLabels = getChecksumTranslations(translations);

  useEffect(() => {
    const ua = navigator.userAgent;
    if (/Macintosh|Mac OS X/.test(ua)) {
      setDetectedPlatform("macOS");
    } else if (/Linux/.test(ua)) {
      setDetectedPlatform("Linux");
    } else {
      setDetectedPlatform("Windows");
    }
  }, []);

  /**
   * Copies `text` and, for a moment, marks the button `key` as copied, or as
   * failed when neither the Clipboard API nor the fallback could copy.
   */
  const copyText = async (key: string, text: string) => {
    let copied = false;
    try {
      copied = await writeClipboard(text);
    } catch {
      copied = false;
    }
    const result = { key, copied };
    setCopyResult(result);
    window.setTimeout(() => {
      setCopyResult((current) => (current === result ? null : current));
    }, 1800);
  };

  const isCopied = (key: string) =>
    copyResult?.key === key && copyResult.copied;

  /** The button's label: `idle`, or the result of its last copy. */
  const copyButtonLabel = (key: string, idle: string | undefined) => {
    if (copyResult?.key !== key) return idle;
    return copyResult.copied
      ? translations.copied
      : (translations.copyFailed ?? idle);
  };

  const showInstallCommand = (platform: PlatformDownload) =>
    Boolean(
      platform.installCommand &&
        translations.installCommandOr &&
        translations.copyCommand &&
        translations.copied,
    );

  const downloads = initialDownloads.map((platform) => ({
    ...platform,
    primary:
      detectedPlatform !== null && platform.platform === detectedPlatform,
  }));
  const currentVersionLabel = translations.currentVersion ?? "";
  const displayedReleaseDetails = releaseNotesDetails ?? latestReleaseDetails;
  const displayedReleaseHref = releaseNotesHref ?? changelogHref;

  const copyLabel = (artifact: string) =>
    copyButtonLabel(artifact, checksumLabels?.copySha256);

  const header = showHeader ? (
    <p className="mt-4 flex flex-wrap justify-center gap-2">
      <span className="badge">
        {currentVersionLabel} {latestVersion ? `v${latestVersion}` : "-"}
      </span>
      {latestReleaseDetails.publishedAt ? (
        <span className="badge">
          {translations.releaseDate} {latestReleaseDetails.publishedAt}
        </span>
      ) : null}
    </p>
  ) : null;

  const content = (
    <>
      <div
        className={cn(
          "grid min-w-0 grid-cols-1 gap-5 text-left md:grid-cols-3",
          showHeader && "mt-[clamp(2rem,4vw,3rem)]",
        )}
      >
        {downloads.map((platform) => (
          <div key={platform.platform} className="panel">
            <h3 className="panel-label">
              {platformToIcon[platform.platform]}
              {platform.platform}
            </h3>
            {showInstallCommand(platform) && platform.installCommand ? (
              <>
                <div
                  className="border-border bg-muted mt-4 rounded-xl border p-3"
                  data-install-command={platform.platform}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {/* One line; a narrow card scrolls it sideways. */}
                    <code className="text-foreground min-w-0 flex-1 [scrollbar-width:thin] overflow-x-auto py-1 font-mono text-[0.8125rem] whitespace-nowrap">
                      {platform.installCommand}
                    </code>
                    <button
                      type="button"
                      className="group/copy text-muted-foreground hover:text-foreground relative inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--muted-hover)]"
                      aria-label={copyButtonLabel(
                        `command:${platform.platform}`,
                        translations.copyCommand,
                      )}
                      title={copyButtonLabel(
                        `command:${platform.platform}`,
                        translations.copyCommand,
                      )}
                      onClick={() => {
                        void copyText(
                          `command:${platform.platform}`,
                          platform.installCommand ?? "",
                        );
                      }}
                    >
                      {isCopied(`command:${platform.platform}`) ? (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <CopyIcon className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <p className="text-muted-foreground mt-4 text-xs">
                  {translations.installCommandOr}
                </p>
              </>
            ) : null}
            <div className="mt-2">
              {platform.versions.map((version) => (
                <div
                  key={version.name}
                  className="border-border border-b py-3 last:border-b-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-foreground text-[0.9375rem] break-words">
                        {version.name}
                      </p>
                      <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                        {version.size}
                      </p>
                    </div>
                    {version.url ? (
                      <a
                        href={version.url}
                        className={cn(
                          "btn btn-sm shrink-0",
                          platform.primary && !showInstallCommand(platform)
                            ? "btn-primary"
                            : "btn-outline",
                        )}
                        {...(isDirectDownloadHref(version.url)
                          ? {
                              target: "_blank",
                              // No noreferrer: the /dl/ counter tells clicks
                              // on this site from links elsewhere by the
                              // Referer. No prefetch either: it would count.
                              rel: "nofollow noopener",
                              // Lets LandingDownloadAnalytics report the click.
                              "data-direct-download": version.type,
                              "data-download-version": latestVersion ?? "",
                            }
                          : { "data-astro-prefetch": "hover" })}
                      >
                        {translations.button}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline shrink-0 cursor-not-allowed opacity-60"
                        disabled
                      >
                        {translations.button}
                      </button>
                    )}
                  </div>
                  {checksumLabels && version.url ? (
                    <details
                      className="group/checksum border-input relative z-20 mt-3 overflow-visible rounded-xl border border-dashed text-sm"
                      data-download-checksum={version.type}
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-1.5 [&::-webkit-details-marker]:hidden">
                        <span className="flex min-w-0 items-center gap-2">
                          <ChevronRight
                            className="text-muted-foreground h-4 w-4 shrink-0 transition-transform group-open/checksum:rotate-90"
                            aria-hidden="true"
                          />
                          <span className="text-muted-foreground text-xs font-medium">
                            {checksumLabels.sha256}
                          </span>
                        </span>
                        {version.sha256 ? (
                          <button
                            type="button"
                            className="group/copy text-muted-foreground hover:bg-muted hover:text-foreground relative inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md"
                            aria-label={copyLabel(
                              version.artifactName ?? version.type,
                            )}
                            title={copyLabel(
                              version.artifactName ?? version.type,
                            )}
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              void copyText(
                                version.artifactName ?? version.type,
                                version.sha256 ?? "",
                              );
                            }}
                          >
                            {isCopied(version.artifactName ?? version.type) ? (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <CopyIcon
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            )}
                            <span
                              className="bg-primary text-primary-foreground pointer-events-none absolute right-0 bottom-full z-50 mb-2 hidden rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap shadow-lg group-hover/copy:block group-focus-visible/copy:block"
                              aria-hidden="true"
                              data-copy-tooltip
                            >
                              {copyLabel(version.artifactName ?? version.type)}
                            </span>
                          </button>
                        ) : null}
                      </summary>
                      <div className="border-input border-t border-dashed p-3">
                        {version.sha256 ? (
                          <code className="text-foreground block overflow-x-auto font-mono text-xs break-all">
                            {version.sha256}
                          </code>
                        ) : (
                          <div
                            className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100"
                            data-checksum-warning
                          >
                            {checksumLabels.checksumUnavailable}
                          </div>
                        )}
                      </div>
                    </details>
                  ) : null}
                </div>
              ))}
              {platform.versions.length === 0 && (
                <p className="text-muted-foreground py-3 text-sm">
                  {translations.noDownloads.replace(
                    "{platform}",
                    platform.platform,
                  )}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {installationHref && translations.installationLink ? (
        <p className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
          <a
            href={installationHref}
            className="link"
            data-astro-prefetch="hover"
          >
            {translations.installationLink}
          </a>
          {verificationHref && translations.verificationLink ? (
            <a
              href={verificationHref}
              className="link"
              data-astro-prefetch="hover"
            >
              {translations.verificationLink}
            </a>
          ) : null}
        </p>
      ) : null}

      {showLatestChanges &&
      (displayedReleaseDetails.changesSummary ||
        displayedReleaseDetails.highlights.length ||
        displayedReleaseDetails.tags.length) ? (
        <article
          className="panel mt-5 text-left"
          data-release-notes=""
          data-release-notes-version={displayedReleaseDetails.version}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <p className="panel-label">
              <ScrollText aria-hidden="true" />
              {translations.latestChanges}
            </p>
            {displayedReleaseHref && translations.latestChangesLink ? (
              <a
                href={displayedReleaseHref}
                className="link text-sm"
                data-astro-prefetch="hover"
              >
                {translations.latestChangesLink}
              </a>
            ) : null}
          </div>
          {displayedReleaseDetails.highlights.length ? (
            <ul
              className="budoux-ja text-foreground marker:text-muted-foreground mt-3 list-disc space-y-1.5 pl-5 text-[0.9375rem]"
              data-release-notes-highlights=""
            >
              {displayedReleaseDetails.highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          ) : displayedReleaseDetails.changesSummary ? (
            <p
              className="budoux-ja text-foreground mt-3 text-[0.9375rem]"
              data-release-notes-summary=""
            >
              {displayedReleaseDetails.changesSummary}
            </p>
          ) : null}

          {displayedReleaseDetails.tags.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {displayedReleaseDetails.tags.map((tag) => (
                <span key={tag} className="badge" data-release-notes-tag="">
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </article>
      ) : null}

      {showFooterLinks ? (
        <div className="mt-8 text-center">
          <p className="text-muted-foreground">{translations.otherVersions}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            {githubLatestReleaseHref && translations.githubDownloadButton ? (
              <a
                href={githubLatestReleaseHref}
                className="btn btn-outline"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FaGithub className="h-[18px] w-[18px]" aria-hidden="true" />
                {translations.githubDownloadButton}
              </a>
            ) : null}

            {changelogHref && translations.changelogLink ? (
              <a
                href={changelogHref}
                className="btn btn-outline"
                data-astro-prefetch="hover"
              >
                {translations.changelogLink}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );

  if (embedded) {
    return content;
  }

  return (
    <section
      className="section"
      id="download"
      aria-labelledby="download-heading"
    >
      <div className="shell">
        <div className="section-head">
          <h2 id="download-heading" className="section-title">
            {translations.title}
          </h2>
          {header}
        </div>
        {content}
      </div>
    </section>
  );
};

export default memo(Download);
