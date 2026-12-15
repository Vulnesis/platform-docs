---
title: "Homebrew formulae, casks and taps malware scanner"
nav: "Homebrew"
description: "Records Homebrew formulae, casks and third-party taps, and publishes malware advisories for formula or cask code with malicious install behaviour."
order: 412
group: "Package registries"
sources: ["processors.json@20b53560", "https://formulae.brew.sh/api/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 10 * * *"
rawEndpoint: "none"
---
This processor records every Homebrew formula and cask, plus formulae found in third-party taps on GitHub, and scans their Ruby source for malware. An item with factual malicious evidence gets a `GCVE-110-BREW-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `homebrew-fetch-processor` |
| Image | `go-processors:homebrew-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 10 * * *` UTC, daily at 10:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Homebrew publishes JSON indexes of homebrew-core formulae and homebrew-cask casks (several thousand each) at formulae.brew.sh, with 30-day install analytics; the Ruby sources live in the Homebrew GitHub repositories. Core and cask change many times a day through reviewed pull requests. Third-party taps are any GitHub repository named `homebrew-*` and are not reviewed by Homebrew. See the [formulae API](https://formulae.brew.sh/api/).

Outbound hosts: `formulae.brew.sh`, `raw.githubusercontent.com` (Ruby sources and the public TweetFeed known-bad indicator list), and `api.github.com` (tap discovery, upstream repositories and commit history). Nothing is cloned.

## Licence and passthrough

The homebrew-core and homebrew-cask repositories are published under the BSD 2-Clause licence; third-party taps carry their owners' licences. Nothing is passed through as an advisory: advisories, CWEs, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| formula or cask `name`, `token` | `containers.cna.affected[].packageName`, `package` | `/v2/vuln/{identifier}`, `/v2/malware/{ecosystem}/{package}` |
| `versions.stable`, `version` | `version` (ecosystem `homebrew` or `homebrew-cask`) | `/v2/packages/search` |
| Ruby source (`install`, `system`, `shell_output`, cask `installer script`, `postflight`) | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506 and specifics) | `/v2/vuln/{identifier}` |
| indicators in that source | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `homepage`, `urls.stable.url` | `containers.cna.references`, `impersonationTrap` | `/v2/vuln/{identifier}`, `/v2/malware/{ecosystem}/{package}` |

## Processing conditions and source shortcomings

- Core and cask items whose `ruby_source_checksum` is unchanged since the last scan are skipped.
- Taps are found by GitHub repository search, newest push first, down to the saved position; the position never moves past a tap that failed, so it is retried. Without GitHub App credentials, tap discovery is off.
- The whole Ruby class body is scanned, since install logic can sit anywhere. Install counts are context; a list of popular formulae drives typosquat checks.
- An advisory needs one piece of evidence, a known-bad owner, or two weaker signals together; reputation alone never publishes. Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-BREW-`).
- A re-flagged item reuses its existing advisory id instead of minting another.
- Items your reviewers cleared as false positives are never flagged again. Tap owners, commit authors and embedded emails are never recorded as threat actors by the scan; an attribution pass links actors only on a substantive basis.
- With a SystemOne endpoint configured, a decision model may drop a detection only when near-certain it is safe; without one (the on-prem default) every detection is kept.
- Opinion: core and cask are curated, so real detections concentrate in third-party taps, which depend on GitHub search. Search returns a limited number of results per query, so a busy day can push taps out of reach.
- Opinion: casks mostly download vendor binaries; the scan sees the cask's Ruby, not the binary.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-BREW-*` and `GCVE-110-VULN-BREW-*`, `source` `homebrew`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}`: `homebrew` is not one of the route's documented ecosystems, so the lookup matches the name across every ecosystem.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search` and `/v2/ecosystems` counts (`homebrew`, `homebrew-cask`).

**Raw endpoint:** none: the scanned sources are archived to the object store but not served by the API.

## Scheduling

Keep the published daily schedule, `0 10 * * *`; add a second daily run if you depend on third-party taps. Unchanged items are skipped by checksum, so extra runs mostly cost index downloads and tap searches. Runs never overlap: a run still going blocks the next. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler.

## Hardware

The published CPU and memory fit. `/tmp` use is small. The first run fetches the Ruby source of every core formula and cask, thousands of requests, and will not finish in one run's budget; later runs continue from what is already recorded and then touch only changed items. Growth is one package-version record per formula or cask plus a few advisories.

## Depends on and feeds

- Nothing must run first. Tap discovery and enrichment need the GitHub App credentials; onprem-k3s keeps the task suspended until they exist.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Vet developer workstation tooling: a `vulnesis scan --block-malware` run, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Investigate a flagged tap with `vulnesis vdb vuln` on the advisory id.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
