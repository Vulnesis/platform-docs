---
title: "pub.dev (Dart and Flutter) malware scanner"
nav: "pub.dev"
description: "Walks pub.dev's recently updated packages, records each one's latest release and publishes malware advisories for Dart packages with malicious code."
order: 408
group: "Package registries"
sources: ["processors.json@7c297161", "https://pub.dev/api/packages"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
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
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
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
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- A run that stops at its time budget keeps its position at the first release it did not reach and reports the run as truncated; the next run continues from there.
- The listing exposes no change serial, only publish times, so a release published with a backdated time would never be seen.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-PUB-*` and `GCVE-110-VULN-PUB-*`, `source` `pubdev`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}` with `pub`.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts (ecosystem `pub`), Safe Harbour data in `/v2/packages/safety-matrix`.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/pubdev-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Keep the published hourly schedule, `5 * * * *`. Hourly volume is small, so runs normally finish well inside their budget. Every run re-scans at least the first listing page, archives included, even when nothing is new, so running more often adds that fixed cost each time. Runs never overlap: a run still going blocks the next. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. Archives are read with a size bound; `/tmp` use is small and network volume is tens of megabytes per run. The first run walks the listing from the newest package until its time budget ends, so it covers recent releases only. Growth is one package-version record per changed package plus a few advisories.

## Depends on and feeds

- Nothing must run first. Without the GitHub App credentials the task runs and skips GitHub enrichment.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Block malicious Dart and Flutter dependencies: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Check a package before adopting it with `/v2/malware/pub/{package}`.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
