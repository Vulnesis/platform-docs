---
title: "Hex.pm registry (Elixir and Erlang)"
nav: "Hex.pm"
description: "Tracks updated Elixir and Erlang packages on Hex.pm, records their latest stable versions and files malware or weakness advisories from static source analysis."
order: 403
group: "Package registries"
sources: ["processors.json@20b53560", "https://hex.pm/api/packages"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 * * * *"
rawEndpoint: "none"
---
`hex-json-processor` follows Hex.pm, the registry for Elixir, Erlang and other BEAM languages, records the latest stable version of each updated package, and scans the release source for malicious behaviour. It supplies Hex package versions and Vulnesis-authored Hex malware advisories.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `hex-json-processor` |
| Image | `go-processors:hex-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 * * * *` UTC, hourly at :00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->


## Source

[Hex.pm](https://hex.pm) publishes a JSON API; the registry is small (tens of thousands of packages) and changes continuously at a modest rate. The processor pages the package list sorted by `updated_at`, newest first, and for each changed package downloads the release tarball from `repo.hex.pm` (manifest plus compressed source tree).

Outbound hosts: `hex.pm`, `repo.hex.pm`, `api.github.com`, `raw.githubusercontent.com` (a third-party known-bad indicator feed), and your decision endpoint if configured.

`GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY` let it read the package's linked GitHub repository, contributors and licence, and attribute malware records. The code runs without them (skipping that enrichment), but the manifest marks them required, so onprem-k3s applies the task suspended until both are in its secrets.

## Licence and passthrough

Metadata comes from Hex.pm under its terms of service; check the publisher's terms for bulk use. Package source is under each package's own licence (`meta.licenses`) and is scanned, not served. The API serves factual metadata (name, version) and Vulnesis-written advisories: titles, descriptions, CWE and verdicts are Vulnesis-derived, so redistributing them falls under your Vulnesis agreement.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `name` | `packageName` | `/v2/{ecosystem}/{package}/versions` (`ecosystem=hex`) |
| `latest_stable_version` (else `latest_version`) | `versions[].version` | `/v2/{package}/versions`, `/v2/packages/safety-matrix` |
| `name` | `packageName`, `product` of the affected entry | `/v2/vuln/{identifier}`, `/v2/malware/hex/{package}` |
| Hex package page, `meta.links` | `references` | `/v2/vuln/{identifier}` |
| (Vulnesis detection) | `cveId` `GCVE-110-HEX-<year>-<n>`, `title`, descriptions, CWE-506 plus specific CWEs | `/v2/vuln/{identifier}`, `/v2/malware/hex/{package}` |

## Processing conditions and source shortcomings

- One version per changed package is recorded: the latest stable, else the latest. Packages without a version are skipped.
- Scanning covers `mix.exs` (run at compile time) and `.ex`, `.exs` and `.erl` sources, bounded in size, plus a known-bad domain, IP and URL match.
- A malware advisory needs factual evidence (command execution, evaluating decoded data, secret exfiltration); weak signals alone never file one. A dual-use capability without evidence becomes a weakness advisory (`GCVE-110-VULN-HEX-...`), unless OpenSSF lists that release as malicious.
- A configured, switched-on decision endpoint may clear a detection it is nearly certain is benign; without one every detection is kept. Reviewer-cleared and Vulnesis-published versions are never filed. Declared maintainers are never recorded as threat actors.
- The resume point is the newest `updated_at` seen, so a run cut short leaves the older part of its window unprocessed for good. On an empty database the first run walks the package list until its time limit and the rest is never revisited: expect only recently updated packages after a fresh install.
- Opinion: Elixir builds legitimately run commands from `mix.exs` (native compilers, asset builds), so expect false positives without a decision endpoint.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record with `source` `hex`.
- `/v2/malware/hex/{package}`: `isMalicious`, `advisories`, threat actors, IOCs.
- `/v2/{ecosystem}/{package}/versions`, `/v2/{package}/versions`, `/v2/packages/search`, `/v2/packages/safety-matrix`: Hex versions.
- `/v2/cli.sca`: the malware flag on Hex dependencies.

**Raw endpoint:** none: the scanned source text is archived to the object store but not served by the API.

## Scheduling

Hourly suits a registry this size; the published schedule is right. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (there is no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, in your scheduler. Runs never overlap, and a run stops at the first page with nothing new, so a quiet hour costs one request and more frequent runs are cheap.

## Hardware

The published CPU and memory fit; sources are held in memory with a size bound. Writable `/tmp` caches the indicator feed. Network is a few megabytes of tarballs per run. Growth is one version record per updated package.

## Depends on and feeds

- [oss-malware-git-processor](/onprem/processors/oss-malware-git-processor/): OpenSSF listings for the weakness cross-check.
- [ghsa-git-processor](/onprem/processors/ghsa-git-processor/), [osv-json-processor](/onprem/processors/osv-json-processor/): Hex vulnerability ranges the Safe Harbour matrix applies to these versions.
- [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) publishes the IOCs recorded here.

## Use cases

- Flag malicious Hex packages in `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) through `cli.sca`; fail builds with `--block-malware`.
- Check a package with `/v2/malware/hex/{package}` before adopting it.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
