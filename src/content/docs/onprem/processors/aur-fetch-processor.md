---
title: "Arch User Repository malware scanner"
nav: "AUR"
description: "Walks recently modified AUR packages, records each one's version and publishes malware advisories for PKGBUILDs and install scripts with malicious behaviour."
order: 411
group: "Package registries"
sources: ["processors.json@7c297161", "https://aur.archlinux.org/packages"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "50 * * * *"
rawEndpoint: "none"
---
This processor walks the Arch User Repository newest-modified first, records every package changed since the last run, and scans its build recipe and git history for malware. A package with factual malicious evidence gets a `GCVE-110-AUR-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `aur-fetch-processor` |
| Image | `go-processors:aur-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `50 * * * *` UTC, hourly at :50 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The AUR, run by Arch Linux, hosts user-submitted build recipes (`PKGBUILD`, `.SRCINFO`, `*.install` scripts) for about a hundred thousand packages, each in its own git repository, with an HTML package listing and an RPC v5 JSON API. Packages change continuously. See [aur.archlinux.org](https://aur.archlinux.org/packages).

Outbound hosts: `aur.archlinux.org` (listing pages, RPC and git over HTTPS), `api.github.com` (upstream repository enrichment) and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). Each changed package's repository is cloned at run time into a scratch directory under `/tmp`.

## Licence and passthrough

AUR recipes are user submissions under the terms Arch Linux sets for the AUR; check the AUR submission guidelines. Nothing is passed through as an advisory: advisories, CWEs, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `PackageBase` / `Name` | `containers.cna.affected[].packageName`, `package` | `/v2/vuln/{identifier}`, `/v2/malware/{ecosystem}/{package}` |
| `Version` | `version` (ecosystem `aur`) | `/v2/packages/search` |
| `PKGBUILD`, `*.install`, latest commit diff | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506, CWE-522, CWE-200, CWE-94, CWE-400) | `/v2/vuln/{identifier}` |
| webhooks, IPs, wallets, emails, install commands, file hashes in that code | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `URL` (upstream) | `containers.cna.references`, `impersonationTrap` | `/v2/vuln/{identifier}`, `/v2/malware/{ecosystem}/{package}` |

## Processing conditions and source shortcomings

- The listing is walked 250 packages a page until the saved position. That position never moves past the oldest package that failed or was deferred by a database lock, so those are retried next run.
- An advisory needs one piece of evidence (download-and-execute, reverse shell, credential theft, obfuscated payloads, GTFOBins abuse, typosquatting, a malicious diff, a known-bad file hash), a known-bad owner, or two weaker signals together, such as a high-entropy payload plus an orphan takeover. Votes, popularity and package age are context only. Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-AUR-`).
- File hashes from a detection become known-bad for later runs and for package checks.
- Versions your reviewers cleared as false positives are never flagged again. The maintainer, submitter, commit authors and emails found in the package are never recorded as threat actors; an attribution pass links actors only on a substantive basis. A declared GitHub upstream is recorded as the impersonated project.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- Reporting verdicts to OpenSourceMalware is off, and the published task gives it no credential, so nothing leaves your network that way.
- AUR recipes are unreviewed and usually fetch binaries or sources from elsewhere. The scan sees the recipe, not what it downloads, so a payload hosted upstream is caught only through its URL or hash.
- The AUR has no version ranges; every advisory affects all versions of the package.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-AUR-*` and `GCVE-110-VULN-AUR-*`, `source` `aur`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}`: `aur` is not one of the route's documented ecosystems, so the lookup matches the package name across every ecosystem.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search` and `/v2/ecosystems` counts.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/aur-fetch-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Keep the published hourly schedule, `50 * * * *`. A run stops at the first page older than its saved position, so a quiet hour costs one listing page. Runs never overlap: a run still going blocks the next. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. Clones are small but there is one per changed package, so keep `/tmp` writable with a few hundred megabytes free. Network volume is tens of megabytes per run. The first run walks the listing from the newest package until its time budget ends. Growth is one package-version record per changed package plus a few advisories.

## Depends on and feeds

- Nothing must run first. Without the GitHub App credentials the task runs and skips GitHub enrichment.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Check AUR packages before installing them on build hosts: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Investigate a flagged package and its indicators with `vulnesis vdb vuln` on the advisory id.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
