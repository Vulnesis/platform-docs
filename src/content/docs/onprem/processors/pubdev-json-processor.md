---
title: "pub.dev (Dart and Flutter) malware scanner"
nav: "pub.dev"
description: "Walks pub.dev's recently updated packages, records each one's latest release and publishes malware advisories for Dart packages with malicious code."
order: 408
group: "Package registries"
sources: ["processors.json@20b53560", "https://pub.dev/api/packages"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "5 * * * *"
rawEndpoint: "none"
---
This processor walks pub.dev's package listing newest first, records the latest release of every Dart or Flutter package published since the last run, and scans the release archive for malware. A package with factual malicious evidence gets a `GCVE-110-PUB-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `pubdev-json-processor` |
| Image | `go-processors:pubdev-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `5 * * * *` UTC, hourly at :05 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

pub.dev, run by Google's Dart team, publishes a paged JSON listing of packages and a JSON document per package with its releases and archive URLs. New releases arrive steadily through the day across tens of thousands of packages. See the [packages API](https://pub.dev/api/packages).

Outbound hosts: `pub.dev` (listing, package documents and archives, which may redirect to Google storage), `api.github.com` (upstream repository enrichment) and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). Nothing is cloned.

## Licence and passthrough

pub.dev content is published under the pub.dev terms of service; package code is licensed by its authors. Nothing is passed through as an advisory: advisories, CWEs, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| package `name` | `package`, `containers.cna.affected[].packageName` | `/v2/malware/{ecosystem}/{package}`, `/v2/vuln/{identifier}` |
| `latest.version` | `version` (ecosystem `pub`) | `/v2/packages/search`, `/v2/packages/safety-matrix` |
| `pubspec.yaml`, `lib/`, `bin/` and `hook/` Dart sources | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506, CWE-94, CWE-200) | `/v2/vuln/{identifier}` |
| indicators in that code | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `pubspec.repository`, `pubspec.homepage` | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The listing is walked newest first and stops at the first page with nothing newer than the last run. Repeats within a run are skipped.
- The archive of the latest release is downloaded with a size bound. Build hooks under `hook/` run during `dart run` and builds, so they are the main execution path scanned.
- If `pubspec.repository` is missing, a GitHub `issue_tracker` URL is used to find the upstream repository.
- An advisory needs one piece of evidence, a known-bad owner, or two weaker signals together; reputation alone never publishes. Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-PUB-`), never malware.
- Versions your reviewers cleared as false positives are never flagged again. Declared publishers and emails are never recorded as threat actors; an attribution pass links actors only on a substantive basis.
- With a SystemOne endpoint configured, a decision model may drop a detection only when near-certain it is safe; without one (the on-prem default) every detection is kept.
- Opinion: the saved position is the newest release processed. If a run stops at its time budget, the older releases it did not reach fall behind that position and are skipped until they publish again.
- Opinion: the listing exposes no change serial, only publish times, so a release published with a backdated time would never be seen.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-PUB-*` and `GCVE-110-VULN-PUB-*`, `source` `pubdev`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}` with `pub`.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts (ecosystem `pub`), Safe Harbour data in `/v2/packages/safety-matrix`.

**Raw endpoint:** none: the scanned sources are archived to the object store but not served by the API.

## Scheduling

Keep the published hourly schedule, `5 * * * *`. Hourly volume is small, so runs normally finish well inside their budget and the skip above does not occur. Every run re-scans at least the first listing page, archives included, even when nothing is new, so running more often adds that fixed cost each time. Runs never overlap: a run still going blocks the next. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler.

## Hardware

The published CPU and memory fit. Archives are read with a size bound; `/tmp` use is small and network volume is tens of megabytes per run. The first run walks the listing from the newest package until its time budget ends, so it covers recent releases only. Growth is one package-version record per changed package plus a few advisories.

## Depends on and feeds

- Nothing must run first. The code runs without the GitHub App credentials (enrichment off), but onprem-k3s keeps the task suspended until they exist.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Block malicious Dart and Flutter dependencies: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Check a package before adopting it with `/v2/malware/pub/{package}`.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
