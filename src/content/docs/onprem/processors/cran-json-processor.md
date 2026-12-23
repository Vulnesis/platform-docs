---
title: "CRAN registry (R)"
nav: "CRAN"
description: "Tracks new R package releases on CRAN, records each package's latest version and files malware or weakness advisories from static analysis of the source."
order: 402
group: "Package registries"
sources: ["processors.json@7c297161", "https://crandb.r-pkg.org/-/pkgreleases"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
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
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

CRAN publishes source tarballs and accepts new releases every day, well under 200 an hour. Metadata is read through [crandb](https://crandb.r-pkg.org/-/pkgreleases), a JSON mirror of CRAN `DESCRIPTION` files: each run takes the 200 most recent release events, each package's `DESCRIPTION`, and the tarball from `cran.r-project.org/src/contrib`. If the release feed fails, it falls back to crandb's latest-versions list.

Outbound hosts: `crandb.r-pkg.org`, `cran.r-project.org`, `api.github.com`, `raw.githubusercontent.com` (a third-party known-bad indicator feed), and your decision endpoint if configured.

`GITHUB_APP_ID` and `APP_PRIVATE_KEY` let it read the GitHub repository named in `URL` or `BugReports`, and attribute malware records. Both are optional: without them the task runs and skips that enrichment.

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
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- Reviewer-cleared and Vulnesis-published versions are never filed. The declared `Maintainer`, author and emails are never recorded as threat actors.
- A run cut short keeps its position at the first release it did not reach and reports the run as truncated; the next run continues from there. More than 200 releases between runs (after downtime, say) leaves the older releases unprocessed. History before the first run is not backfilled.
- R packages with compiled code legitimately call `system()` in `configure`, so detections resting on such text patterns are held for review unless the decision model confirms them. Review held versions and new `GCVE-110-CRAN` records.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record with `source` `cran`.
- `/v2/{ecosystem}/{package}/versions`, `/v2/{package}/versions`, `/v2/packages/search`, `/v2/packages/safety-matrix`: CRAN versions.
- `/v2/cli.sca`: the malware flag on R dependencies.
- `/v2/malware/{ecosystem}/{package}` does not accept `cran`.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/cran-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Hourly keeps each run well inside the 200-release window; the published schedule is right. Do not run less often than every few hours. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap, and a run with nothing new makes one feed request and exits.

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
