---
title: "CRAN registry (R)"
nav: "CRAN"
description: "Tracks new R package releases on CRAN, records each package's latest version and files malware or weakness advisories from static analysis of the source."
order: 402
group: "Package registries"
sources: ["processors.json@20b53560", "https://crandb.r-pkg.org/-/pkgreleases"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "10 * * * *"
rawEndpoint: "none"
---
`cran-json-processor` follows new releases on CRAN, the R package archive, records each released package's latest version, and scans its install scripts and R source for malicious behaviour. It supplies R package versions and Vulnesis-authored CRAN malware advisories.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cran-json-processor` |
| Image | `go-processors:cran-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `10 * * * *` UTC, hourly at :10 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

CRAN publishes source tarballs and accepts new releases every day, well under 200 an hour. Metadata is read through [crandb](https://crandb.r-pkg.org/-/pkgreleases), a JSON mirror of CRAN `DESCRIPTION` files: each run takes the 200 most recent release events, each package's `DESCRIPTION`, and the tarball from `cran.r-project.org/src/contrib`. If the release feed fails, it falls back to crandb's latest-versions list.

Outbound hosts: `crandb.r-pkg.org`, `cran.r-project.org`, `api.github.com`, `raw.githubusercontent.com` (a third-party known-bad indicator feed), and your decision endpoint if configured.

`GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY` let it read the GitHub repository named in `URL` or `BugReports`, and attribute malware records. The code runs without them (skipping that enrichment), but the manifest marks them required, so onprem-k3s applies the task suspended until both are in its secrets.

## Licence and passthrough

Each package is under its own `License` and is scanned, not served. crandb states no terms for its mirror; check the publisher's terms. The API serves factual metadata (name, version) and Vulnesis-written advisories: titles, descriptions, CWE and verdicts are Vulnesis-derived, so redistributing them falls under your Vulnesis agreement.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `Package` | `packageName` | `/v2/{ecosystem}/{package}/versions` (`ecosystem=cran`) |
| `Version` | `versions[].version` | `/v2/{package}/versions`, `/v2/packages/safety-matrix` |
| `Package` | `packageName`, `product` of the affected entry | `/v2/vuln/{identifier}` |
| CRAN page, `URL`, `BugReports` | `references` | `/v2/vuln/{identifier}` |
| (Vulnesis detection) | `cveId` `GCVE-110-CRAN-<year>-<n>`, `title`, descriptions, CWE-506 plus specific CWEs | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Only the latest version of each released package is recorded. A package whose tarball CRAN has archived is recorded from metadata without a scan.
- Scanning covers `configure`, `configure.win`, `cleanup`, `src/Makevars` (run at install time), `DESCRIPTION`, `NAMESPACE` and `.R` files, bounded in size, plus a known-bad domain, IP and URL match.
- A malware advisory needs factual evidence; weak signals alone never file one. A dual-use capability without evidence becomes a weakness advisory (`GCVE-110-VULN-CRAN-...`), unless OpenSSF lists that release as malicious.
- A configured, switched-on decision endpoint may clear a detection it is nearly certain is benign; without one every detection is kept. Reviewer-cleared and Vulnesis-published versions are never filed. The declared `Maintainer`, author and emails are never recorded as threat actors.
- The resume point is the newest release date seen. A run cut short, or more than 200 releases between runs (after downtime, say), leaves older releases unprocessed for good. History before the first run is not backfilled.
- Opinion: R packages with compiled code legitimately call `system()` in `configure`, so this ecosystem is prone to false positives. Use a decision endpoint or review new `GCVE-110-CRAN` records.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record with `source` `cran`.
- `/v2/{ecosystem}/{package}/versions`, `/v2/{package}/versions`, `/v2/packages/search`, `/v2/packages/safety-matrix`: CRAN versions.
- `/v2/cli.sca`: the malware flag on R dependencies.
- `/v2/malware/{ecosystem}/{package}` does not accept `cran`.

**Raw endpoint:** none: the scanned source text is archived to the object store but not served by the API.

## Scheduling

Hourly keeps each run well inside the 200-release window; the published schedule is right. Do not run less often than every few hours. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (there is no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, in your scheduler. Runs never overlap, and a run with nothing new makes one feed request and exits.

## Hardware

The published CPU and memory fit; sources are held in memory with a size bound. Writable `/tmp` caches the indicator feed. Network is a few megabytes of tarballs per run. Growth is one version record per release.

## Depends on and feeds

- [oss-malware-git-processor](/onprem/processors/oss-malware-git-processor/): OpenSSF listings for the weakness cross-check.
- [osv-json-processor](/onprem/processors/osv-json-processor/): R vulnerability ranges the Safe Harbour matrix applies to these versions.
- [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) publishes the IOCs recorded here.

## Use cases

- Flag malicious R packages in `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) through `cli.sca`; fail builds with `--block-malware`.
- Give the Safe Harbour matrix current CRAN versions to choose from.
- In Vulnesis's hosted Resolve Platform, the same data appears on dependency pages.
