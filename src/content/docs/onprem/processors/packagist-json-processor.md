---
title: "Packagist (Composer) malware scanner"
nav: "Packagist"
description: "Follows the Packagist changes feed, records each changed PHP package's latest version and publishes malware advisories for malicious Composer packages."
order: 407
group: "Package registries"
sources: ["processors.json@20b53560", "https://packagist.org/metadata/changes.json"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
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
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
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
- With a SystemOne endpoint configured, a decision model may drop a detection only when near-certain it is safe; without one (the on-prem default) every detection is kept.
- Opinion: Packagist hosts metadata, not code. The scanned ZIP is whatever the source repository serves for that tag, so a repository rewritten after publication can differ from what users installed earlier.
- Opinion: PHP shell-execution rules have historically over-fired on ordinary calls such as `curl_exec`; the engine now anchors them, but reviewer clearance is still the remedy for residual false positives.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-COMPOSER-*` and `GCVE-110-VULN-COMPOSER-*`, `source` `packagist`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}` with `packagist` or `composer`.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts, Safe Harbour data in `/v2/packages/safety-matrix`.

**Raw endpoint:** none: the scanned sources are archived to the object store but not served by the API.

## Scheduling

Keep the published hourly schedule, `20 * * * *`. The feed is incremental and a run with nothing new ends quickly, so running more often costs little but also gains little. Runs never overlap: a run still going blocks the next. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler.

## Hardware

The published CPU and memory fit. `/tmp` use is small; network volume is metadata plus one ZIP per changed package, tens to hundreds of megabytes per run. The first run starts about a week before the feed head and may take several runs to catch up. Growth is one package-version record per changed package plus a few advisories.

## Depends on and feeds

- Nothing must run first. The code runs without the GitHub App credentials (enrichment off), but onprem-k3s keeps the task suspended until they exist.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Block malicious Composer dependencies: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Check a package before adopting it with `/v2/malware/composer/{package}`, the `vendor/name` URL-encoded.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
