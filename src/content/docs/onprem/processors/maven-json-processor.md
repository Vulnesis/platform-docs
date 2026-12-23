---
title: "Maven Central registry (Java)"
nav: "Maven Central"
description: "Tracks newly published Maven Central artifacts, records their versions and files malware or weakness advisories from static analysis of POMs and JAR scripts."
order: 404
group: "Package registries"
sources: ["processors.json@7c297161", "https://search.maven.org/solrsearch/select"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "5,25,45 * * * *"
rawEndpoint: "none"
---
`maven-json-processor` follows newly published artifacts on Maven Central, records each artifact's newest version, and scans its POM (and, for risky builds, its JAR) for malicious behaviour. It is the source of Maven package versions and Vulnesis-authored Maven malware advisories in your VDB. Read the shortcomings below before relying on it.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `maven-json-processor` |
| Image | `go-processors:maven-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `25 * * * *` UTC, hourly at :25 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->


## Source

Maven Central (Sonatype) is the main JVM repository and publishes continuously at high volume. The processor pages the [search.maven.org](https://search.maven.org) index for `group:artifact:version` coordinates by publish `timestamp`, newest first, 200 a page, and downloads each new artifact's POM from `repo1.maven.org`. Only when the POM declares a script-running build plugin (such as `exec-maven-plugin`, `gmavenplus-plugin` or `maven-antrun-plugin`) does it download the JAR, up to 16 MiB.

Outbound hosts: `search.maven.org`, `repo1.maven.org`, `api.github.com`, `raw.githubusercontent.com` (a third-party known-bad indicator feed), and your decision endpoint if configured.

`GITHUB_APP_ID` and `APP_PRIVATE_KEY` let it read the GitHub repository named in the POM `scm` or `url`, and attribute malware records. Both are optional: without them the task runs and skips that enrichment.

## Licence and passthrough

Maven Central content is under Sonatype's repository terms, which discourage heavy automated crawling; check the publisher's terms. Artifacts are under their own POM `licenses` and are scanned, not served. The API serves factual metadata (coordinates, versions) and Vulnesis-written advisories: titles, descriptions, CWE and verdicts are Vulnesis-derived, so redistributing them falls under your Vulnesis agreement.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `g`, `a` | `packageName` as `group:artifact` | `/v2/{package}/versions`, `/v2/packages/search` |
| `v` | `versions[].version` | `/v2/{package}/versions`, `/v2/packages/safety-matrix` |
| `g:a` | `packageName`, `product` of the affected entry | `/v2/vuln/{identifier}` |
| Maven artifact page, POM `url`, `scm` | `references` | `/v2/vuln/{identifier}` |
| (Vulnesis detection) | `cveId` `GCVE-110-MAVEN-<year>-<n>`, `title`, descriptions, CWE-506 plus specific CWEs | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- A run reads at most 5 pages (1,000 coordinates) and resumes from the newest timestamp seen, so coordinates beyond the cap are never processed. A run cut short keeps its position at the first coordinate it did not reach and reports the run as truncated; the next run continues from there. Within a run only the newest version of each `group:artifact` is handled; nothing before the first run is backfilled.
- JAR bytecode is not analysed: only the POM and, for script-running builds, scripts, manifests and configuration files in the JAR.
- A malware advisory needs factual evidence; weak signals alone never file one. A dual-use capability without evidence becomes a weakness advisory (`GCVE-110-VULN-MAVEN-...`), unless OpenSSF lists that release as malicious.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- Reviewer-cleared and Vulnesis-published versions are never filed. Declared publishers are never recorded as threat actors.
- `search.maven.org` is Sonatype's legacy search index, and Vulnesis observed it stop receiving new artifacts in mid-2026. When it is stale, runs record nothing; check that runs report a non-zero `scanned` count.
- `/v2/malware/maven/{package}` returns these advisories.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record with `source` `maven`.
- `/v2/{package}/versions`, `/v2/packages/search`, `/v2/packages/safety-matrix`: Maven versions.
- `/v2/cli.sca`: the malware flag on Maven dependencies.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/maven-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

The published hourly schedule cannot keep up with a busy Maven Central under the 1,000-coordinate cap; every 20 minutes loses less, and since runs never overlap, a run still going only delays the next. A run with nothing new makes one request and exits. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit; JARs (16 MiB cap) and scanned text (512 KiB cap) are held in memory. Writable `/tmp` caches the indicator feed. Network is up to 1,000 POMs plus occasional JARs per run, tens of megabytes. Growth is up to 1,000 version records per run.

## Depends on and feeds

- [oss-malware-git-processor](/onprem/processors/oss-malware-git-processor/): OpenSSF listings for the weakness cross-check.
- [ghsa-git-processor](/onprem/processors/ghsa-git-processor/), [osv-json-processor](/onprem/processors/osv-json-processor/): Maven vulnerability ranges the Safe Harbour matrix applies to these versions.
- [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) publishes the IOCs recorded here.

## Use cases

- Flag malicious Maven artifacts in `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) through `cli.sca`; fail builds with `--block-malware`.
- Give the Safe Harbour matrix recent Maven versions to choose from.
- In Vulnesis's hosted Resolve Platform, the same data appears on dependency pages.
