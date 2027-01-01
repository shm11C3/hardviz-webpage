import type { APIRoute } from "astro";

const getLlmsTxt = (site?: URL) => {
  const url = (path: string) => new URL(path, site).href;

  return `# HardwareVisualizer

> HardwareVisualizer is a free, open-source desktop hardware monitor for Windows 10/11, with macOS and Linux versions. It shows CPU, GPU, temperature, and memory live, and keeps a local history so you can look back after gaming, rendering, or other heavy workloads to see when load peaked, how temperatures changed, and which processes were active.

The main idea is "live monitoring with history": you do not need to watch a graph while you work or play.

## Key features

- Insights: review CPU, memory, CPU temperature, and per-GPU usage, temperature, and memory history (average, maximum, minimum) for up to 1 year, plus up to 30 days of sampled process history showing which processes used CPU and memory, and GPU on DuckDB databases. From v1.13.0, a Storage tab charts each drive's health records and, on DuckDB databases, how the used space of each volume changed. From v1.14.0, on DuckDB databases, an Activity tab shows when each app kept the CPU or GPU busy over up to 30 days, with the PC's temperature and power at the time.
- GPU clocks (v1.14.0): core and memory clocks of NVIDIA and AMD GPUs on Windows and Linux, live and in history.
- Cooling Insight (v1.11.0, Windows): compares CPU temperature with its own baseline at similar CPU load (idle, low, medium, high), for up to one year. A shared timeline shows CPU temperature, load, package power, fan speed, and ambient temperature, to help tell whether cooling is getting worse or the room just got warmer. From v1.13.0, on DuckDB databases, the days hardware was changed can be recorded and are marked on the timeline; a history still in SQLite has to be converted first, which v1.15.0 requires when the app opens. From v1.14.0, a recorded change starts a new baseline, and the days before and after it can be compared per load band. It displays and compares readings; it does not control fans or diagnose hardware faults.
- Windows sensor service (v1.12.0): the MSI installs a service that reads CPU temperature and power, and motherboard sensors through the optional PawnIO driver, without running the app as administrator. The .exe installer does not install it.
- Live performance views: CPU, GPU, and memory gauges and graphs, per-core usage, running processes, motherboard sensors, fans, power draw, and network link speed. On Linux, selected USB coolers and power supplies have their own panel (v1.13.0), as does the NZXT Kraken 2023 Elite on Windows while another program polls it (v1.14.0, experimental).
- System specifications: CPU, GPU, memory, storage, motherboard/BIOS, and network details, with SMART-based Storage Health.
- Tray widget and customization: tray/menu bar readouts, color themes, graph styles, and local background images.
- Lightweight: built with Tauri and Rust.

## Privacy and trust

- History is stored on your computer. No account, and no usage data is sent without consent.
- Open source under GPL-3.0-or-later.
- The Windows installer is Authenticode-signed. Releases include SHA-256 checksums and GitHub Artifact Attestations.
- Official downloads come only from hardviz.com and GitHub Releases (or \`winget install shm11C3.HardwareVisualizer\`). Listings on other download sites, including a SourceForge project named "Hardware Visualizer", are not affiliated with the project.

## Pages

- [Home](${url("/")}): overview, screenshots, and downloads
- [Download](${url("/download/")}): installers for Windows (MSI/EXE), macOS (Apple Silicon/Intel), and Linux (DEB/RPM/AppImage, and a PKGBUILD for Arch Linux)
- [Installer verification](${url("/verification/")}): official sources, SHA-256 checksums, GitHub Artifact Attestations, and code signing status
- [Setup guide](${url("/guide/")}): installation, sensors, and history
- [Security and data](${url("/security/")}): official sources, network use, and permissions
- [Comparison](${url("/compare/")}): sourced comparison with other hardware monitors
- [v1.14.0 release](${url("/releases/activity-history/")}): how to use the Activity tab, which shows when each app kept the CPU or GPU busy
- [v1.12.0 release](${url("/releases/windows-sensor-service/")}): sensor service, 1-year Insights, and more sensors
- [Cooling Insight](${url("/cooling-insight/")}): how Cooling Insight compares CPU temperature with load and past readings
- [Compatibility notes](${url("/specs/")}): supported OS, which sensors are available on each platform, and optional components such as PawnIO
- [FAQ](${url("/faq/")}): common questions about the app
- [Changelog](${url("/changelog/")}): release notes for each version
- [Blog](${url("/blog/")}): articles on the main features in each release, and on PC hardware
- [CPU temperature while gaming](${url("/blog/cpu-temperature-while-gaming/")}): what CPU temperature is normal in games and how to record a gaming session
- [About](${url("/about/")}): why the project exists, tech stack, and developer

## Optional

- [Japanese site](${url("/ja/")}): the same pages in Japanese
- [GitHub repository](https://github.com/shm11C3/HardwareVisualizer): source code, README, and issues
- [GitHub Releases](https://github.com/shm11C3/HardwareVisualizer/releases): all release builds
`;
};

export const GET: APIRoute = ({ site }) => {
  return new Response(getLlmsTxt(site));
};
