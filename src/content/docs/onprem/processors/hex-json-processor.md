---
title: "Hex.pm registry (Elixir and Erlang)"
nav: "Hex.pm"
description: "Tracks updated Elixir and Erlang packages on Hex.pm, records their latest stable versions and files malware or weakness advisories from static source analysis."
order: 403
group: "Package registries"
sources: ["processors.json@7c297161", "https://hex.pm/api/packages"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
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
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->


## Source

[Hex.pm](https://hex.pm) publishes a JSON API; the registry is small (tens of thousands of packages) and changes continuously at a modest rate. The processor pages the package list sorted by `updated_at`, newest first, and for each changed package downloads the release tarball from `repo.hex.pm` (manifest plus compressed source tree).

Outbound hosts: `hex.pm`, `repo.hex.pm`, `api.github.com`, `raw.githubusercontent.com` (a third-party known-bad indicator feed), and your decision endpoint if configured.

`GITHUB_APP_ID` and `APP_PRIVATE_KEY` let it read the package's linked GitHub repository, contributors and licence, and attribute malware records. Both are optional: without them the task runs and skips that enrichment.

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
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- Reviewer-cleared and Vulnesis-published versions are never filed. Declared maintainers are never recorded as threat actors.
- A run cut short keeps its position at the first package it did not reach and reports the run as truncated; the next run continues from there.
- Elixir builds legitimately run commands from `mix.exs` (native compilers, asset builds), so detections resting on such text patterns are held for review unless the decision model confirms them.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record with `source` `hex`.
- `/v2/malware/hex/{package}`: `isMalicious`, `advisories`, threat actors, IOCs.
- `/v2/{ecosystem}/{package}/versions`, `/v2/{package}/versions`, `/v2/packages/search`, `/v2/packages/safety-matrix`: Hex versions.
- `/v2/cli.sca`: the malware flag on Hex dependencies.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/hex-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Hourly suits a registry this size; the published schedule is right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap, and a run stops at the first page with nothing new, so a quiet hour costs one request and more frequent runs are cheap.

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
