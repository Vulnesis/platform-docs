---
title: "Maven Central registry (Java)"
nav: "Maven Central"
description: "Tracks newly published Maven Central artifacts, records their versions and files malware or weakness advisories from static analysis of POMs and JAR scripts."
order: 404
group: "Package registries"
sources: ["processors.json@20b53560", "https://search.maven.org/solrsearch/select"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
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
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->


## Source

Maven Central (Sonatype) is the main JVM repository and publishes continuously at high volume. The processor pages the [search.maven.org](https://search.maven.org) index for `group:artifact:version` coordinates by publish `timestamp`, newest first, 200 a page, and downloads each new artifact's POM from `repo1.maven.org`. Only when the POM declares a script-running build plugin (such as `exec-maven-plugin`, `gmavenplus-plugin` or `maven-antrun-plugin`) does it download the JAR, up to 16 MiB.

Outbound hosts: `search.maven.org`, `repo1.maven.org`, `api.github.com`, `raw.githubusercontent.com` (a third-party known-bad indicator feed), and your decision endpoint if configured.

`GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY` let it read the GitHub repository named in the POM `scm` or `url`, and attribute malware records. The code runs without them (skipping that enrichment), but the manifest marks them required, so onprem-k3s applies the task suspended until both are in its secrets.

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

- A run reads at most 5 pages (1,000 coordinates) and resumes from the newest timestamp seen, so coordinates beyond the cap, or past where a run was cut short, are never processed. Within a run only the newest version of each `group:artifact` is handled; nothing before the first run is backfilled.
- JAR bytecode is not analysed: only the POM and, for script-running builds, scripts, manifests and configuration files in the JAR.
- A malware advisory needs factual evidence; weak signals alone never file one. A dual-use capability without evidence becomes a weakness advisory (`GCVE-110-VULN-MAVEN-...`), unless OpenSSF lists that release as malicious.
- A configured, switched-on decision endpoint may clear a detection it is nearly certain is benign; without one every detection is kept. Reviewer-cleared and Vulnesis-published versions are never filed. Declared publishers are never recorded as threat actors.
- Opinion: `search.maven.org` is Sonatype's legacy search index, and Vulnesis observed it stop receiving new artifacts in mid-2026. When it is stale, runs record nothing; check that runs report a non-zero `scanned` count.
- Opinion: `/v2/malware/maven/{package}` matches a different repository URL from the one this processor records, so these advisories do not appear there; use the advisory id or `cli.sca`.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record with `source` `maven`.
- `/v2/{package}/versions`, `/v2/packages/search`, `/v2/packages/safety-matrix`: Maven versions.
- `/v2/cli.sca`: the malware flag on Maven dependencies.

**Raw endpoint:** none: the scanned POM and script text is archived to the object store but not served by the API.

## Scheduling

The published hourly schedule cannot keep up with a busy Maven Central under the 1,000-coordinate cap; every 20 minutes loses less, and since runs never overlap, a run still going only delays the next. A run with nothing new makes one request and exits. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (there is no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, in your scheduler.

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
