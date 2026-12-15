---
title: "crates.io registry (Rust)"
nav: "crates.io"
description: "Tracks new and updated crates on crates.io, records their newest versions and files malware or weakness advisories from static analysis of the crate source."
order: 401
group: "Package registries"
sources: ["processors.json@20b53560", "https://crates.io/api/v1/crates"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "45 * * * *"
rawEndpoint: "none"
---
`cargo-json-processor` follows crates.io, records the newest version of every crate that changes, and scans the crate source for malicious behaviour. It supplies Rust package versions and Vulnesis-authored Rust malware advisories.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cargo-json-processor` |
| Image | `go-processors:cargo-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `45 * * * *` UTC, hourly at :45 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[crates.io](https://crates.io), the Rust registry, publishes a JSON API and changes continuously. The processor reads the recent-updates listing (newest first), each changed crate's detail document, and the newest version's `.crate` archive. It keeps to crates.io's limit of about one request a second, so a run handles roughly 15 crates a minute.

Outbound hosts: `crates.io`, `static.crates.io`, `api.github.com`, `raw.githubusercontent.com` (a third-party known-bad indicator feed), and your decision endpoint if configured.

`GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY` let it read the crate's GitHub repository, contributors and licence, and attribute malware records. The code runs without them (skipping that enrichment), but the manifest marks them required, so onprem-k3s applies the task suspended until both are in its secrets.

## Licence and passthrough

Metadata comes under the crates.io terms of use and data access policy (identifying User-Agent, one request a second), which the processor follows. Crate source is under each crate's own licence and is scanned, not served. The API serves factual metadata (name, version) and Vulnesis-written advisories: titles, descriptions, CWE and verdicts are Vulnesis-derived, so redistributing them falls under your Vulnesis agreement.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `name` | `packageName` | `/v2/{ecosystem}/{package}/versions` (`ecosystem=cargo`) |
| `newest_version` (else `max_version`) | `versions[].version` | `/v2/{package}/versions`, `/v2/packages/safety-matrix` |
| `name` | `packageName`, `product` of the affected entry | `/v2/vuln/{identifier}`, `/v2/malware/cargo/{package}` |
| crates.io page, `homepage`, `repository` | `references` | `/v2/vuln/{identifier}` |
| (Vulnesis detection) | `cveId` `GCVE-110-CARGO-<year>-<n>`, `title`, descriptions, CWE-506 plus specific CWEs | `/v2/vuln/{identifier}`, `/v2/malware/cargo/{package}` |

## Processing conditions and source shortcomings

- Only the newest version of each changed crate is recorded and scanned. Yanked or missing crates are skipped.
- Scanning covers `Cargo.toml`, `build.rs` (run at build time) and `src` Rust files, plus a match against known-bad domains, IPs and URLs.
- A malware advisory needs factual evidence (for example `build.rs` running commands or downloading and executing code); weak signals alone never file one. Advisories mark all versions affected and carry no derived CVSS.
- A dual-use capability without evidence becomes a non-malicious weakness advisory (`GCVE-110-VULN-CARGO-...`), unless OpenSSF lists that release as malicious.
- A configured, switched-on decision endpoint may clear a detection it is nearly certain is benign; without one every detection is kept. Reviewer-cleared and Vulnesis-published versions are never filed. Declared authors are never recorded as threat actors.
- Opinion: the processor does not compare publishers across versions, so detection rests on source content, and native-library build scripts that legitimately run commands cause false positives. Treat `GCVE-110-CARGO` records as automated verdicts.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record with `source` `cargo`.
- `/v2/malware/cargo/{package}` (or `crates`): `isMalicious`, `advisories`, threat actors, IOCs.
- `/v2/{ecosystem}/{package}/versions`, `/v2/{package}/versions`, `/v2/packages/search`, `/v2/packages/safety-matrix`: crate versions.
- `/v2/cli.sca`: the malware flag on Rust dependencies.

**Raw endpoint:** none: the scanned source text is archived to the object store but not served by the API.

## Scheduling

Hourly suits a continuously changing registry; the published schedule is right. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (there is no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, in your scheduler.

Runs never overlap. Each run stops shortly before its expected duration and records the update-time ranges it did not reach; the next run takes new crates first, then those gaps, so nothing is lost and running more often only reduces lag. On an empty database the first runs walk the whole registry, which takes days of hourly runs at the rate limit.

## Hardware

The published CPU and memory fit; sources are read into memory with a size bound. Writable `/tmp` caches the indicator feed. Network is tens of megabytes of crate archives per run. Growth is one version record per changed crate plus rare advisories.

## Depends on and feeds

- [oss-malware-git-processor](/onprem/processors/oss-malware-git-processor/): OpenSSF listings for the weakness cross-check.
- [rustsec-git-processor](/onprem/processors/rustsec-git-processor/), [ghsa-git-processor](/onprem/processors/ghsa-git-processor/), [osv-json-processor](/onprem/processors/osv-json-processor/): vulnerability ranges the Safe Harbour matrix applies to these versions.
- [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) publishes the IOCs recorded here.

## Use cases

- Fail CI on malicious crates: `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) flags them through `cli.sca`; `--block-malware` breaks the build.
- Check a crate with `/v2/malware/cargo/{package}` before adopting it.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
