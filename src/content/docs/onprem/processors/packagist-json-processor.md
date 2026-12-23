---
title: "Packagist (Composer) malware scanner"
nav: "Packagist"
description: "Follows the Packagist changes feed, records each changed PHP package's latest version and publishes malware advisories for malicious Composer packages."
order: 407
group: "Package registries"
sources: ["processors.json@7c297161", "https://packagist.org/metadata/changes.json"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "20 * * * *"
rawEndpoint: "none"
---
This processor follows Packagist's changes feed, records the latest stable version of every PHP package that changed, and scans its Composer scripts and PHP sources for malware. A package with factual malicious evidence gets a `GCVE-110-COMPOSER-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `packagist-json-processor` |
| Image | `go-processors:packagist-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `20 * * * *` UTC, hourly at :20 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Packagist, the default Composer repository run by Private Packagist, publishes a changes feed keyed by a microsecond cursor and a metadata document per package. It updates continuously across several hundred thousand packages. See the [changes feed](https://packagist.org/metadata/changes.json).

Outbound hosts: `packagist.org`, `repo.packagist.org` (package metadata), the dist ZIP hosts the metadata points to (mostly GitHub: `api.github.com`, `codeload.github.com`), `api.github.com` for upstream repository enrichment, and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). Nothing is cloned.

## Licence and passthrough

Packagist metadata is published under Packagist's terms; package code is licensed by its authors. Nothing is passed through as an advisory: advisories, CWEs, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| package `name` (`vendor/name`) | `package`, `containers.cna.affected[].packageName` | `/v2/malware/{ecosystem}/{package}`, `/v2/vuln/{identifier}` |
| newest non-dev `version` | `version` | `/v2/packages/search`, `/v2/packages/safety-matrix` |
| `composer.json` `scripts`, dist PHP sources | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506, CWE-94, CWE-200) | `/v2/vuln/{identifier}` |
| indicators in that code | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `source.url`, `homepage` | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- `delete` actions and repeats within a run are skipped. The newest version whose name does not contain `dev` is scanned; if there is none, the newest version.
- The dist ZIP is downloaded with a size bound; `composer.json` and `.php` files are read. Lifecycle scripts such as `post-install-cmd` go to the install-script rules.
- PHP evidence rules include `eval(base64_decode(...))`, shell execution of a variable, `gzinflate` and `str_rot13` obfuscation chains, and install hooks piping `curl` or `wget` to a shell. An advisory needs one piece of evidence, a known-bad owner, or two weaker signals together; reputation alone never publishes.
- Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-COMPOSER-`), never malware.
- Versions your reviewers cleared as false positives are never flagged again. Declared authors and emails are never recorded as threat actors; an attribution pass links actors only on a substantive basis.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- Packagist hosts metadata, not code. The scanned ZIP is whatever the source repository serves for that tag, so a repository rewritten after publication can differ from what users installed earlier.
- The PHP shell-execution rules are anchored so that ordinary calls such as `curl_exec` do not match; reviewer clearance is the remedy for residual false positives.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-COMPOSER-*` and `GCVE-110-VULN-COMPOSER-*`, `source` `packagist`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}` with `packagist` or `composer`.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts, Safe Harbour data in `/v2/packages/safety-matrix`.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/packagist-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Keep the published hourly schedule, `20 * * * *`. The feed is incremental and a run with nothing new ends quickly, so running more often costs little but also gains little. Runs never overlap: a run still going blocks the next. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. `/tmp` use is small; network volume is metadata plus one ZIP per changed package, tens to hundreds of megabytes per run. The first run starts about a week before the feed head and may take several runs to catch up. Growth is one package-version record per changed package plus a few advisories.

## Depends on and feeds

- Nothing must run first. Without the GitHub App credentials the task runs and skips GitHub enrichment.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Block malicious Composer dependencies: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Check a package before adopting it with `/v2/malware/composer/{package}`, the `vendor/name` URL-encoded.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
