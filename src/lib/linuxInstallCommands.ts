import type { ReleaseData } from "../funcs/fetchReleaseData";

/**
 * The short address of the Linux install script. `public/_redirects` sends it
 * to the `install.sh` asset of the latest GitHub release.
 */
export const INSTALL_SCRIPT_URL = "https://hardviz.com/install.sh";

const HARDVIZ_RELEASE_REPO = "shm11C3/HardwareVisualizer";

/**
 * A package file of the latest release: the file name the shell commands use
 * and the command that downloads it into the current directory.
 */
export interface LinuxPackageCommands {
  file: string;
  download: string;
}

export interface LinuxInstallCommands {
  /** Present only when the latest release ships `install.sh`. */
  installScript: {
    oneLiner: string;
    /** Downloads the script and opens it for reading; runs nothing. */
    inspect: string;
    /** Checks the script's build provenance with the GitHub CLI. */
    verify: string;
    /** Runs the downloaded script, after it was read and verified. */
    run: string;
  } | null;
  deb: LinuxPackageCommands;
  rpm: LinuxPackageCommands;
  appImage: LinuxPackageCommands;
  /** The Arch Linux package recipe, built with `makepkg`. */
  pkgbuild: LinuxPackageCommands;
}

/**
 * Downloads with `-f` so that an HTTP error stops the command instead of
 * saving the error page under the package's name, and `-L` because GitHub
 * answers release downloads with a redirect.
 */
function downloadCommand(url: string): string {
  return `curl -fLO ${url}`;
}

function packageCommands(
  asset: { name: string; browser_download_url: string } | null | undefined,
  fallbackFile: string,
): LinuxPackageCommands {
  if (!asset) {
    // Without release data the guide cannot name the file, so it falls back
    // to a glob that matches whatever the user downloaded from this page.
    return {
      file: fallbackFile,
      download: `# Download ${fallbackFile} from https://github.com/${HARDVIZ_RELEASE_REPO}/releases/latest`,
    };
  }

  return {
    file: asset.name,
    download: downloadCommand(asset.browser_download_url),
  };
}

/**
 * Builds the copy-pasteable Linux commands of the installation guide from the
 * latest release, so they carry the real file names and download URLs.
 */
export function createLinuxInstallCommands(
  release: ReleaseData,
): LinuxInstallCommands {
  const script = release.install_script;

  return {
    installScript: script
      ? {
          oneLiner: `curl -fsSL ${INSTALL_SCRIPT_URL} | sh`,
          inspect: [
            downloadCommand(script.browser_download_url),
            `less ${script.name}`,
          ].join("\n"),
          verify: `gh attestation verify ./${script.name} -R ${HARDVIZ_RELEASE_REPO}`,
          run: `sh ${script.name}`,
        }
      : null,
    deb: packageCommands(
      release.platforms.linuxDeb,
      "HardwareVisualizer_*_amd64.deb",
    ),
    rpm: packageCommands(
      release.platforms.linuxRPM,
      "HardwareVisualizer-*.x86_64.rpm",
    ),
    appImage: packageCommands(
      release.platforms.linuxAppImage,
      "HardwareVisualizer_*_amd64.AppImage",
    ),
    pkgbuild: packageCommands(release.pkgbuild, "PKGBUILD"),
  };
}
