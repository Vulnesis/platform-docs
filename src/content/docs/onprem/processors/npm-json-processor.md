---
title: "npm registry malware scanner"
nav: "npm"
description: "Follows the npm change feed, records each changed package's latest version and publishes malware advisories for packages with malicious install-time code."
order: 405
group: "Package registries"
sources: ["processors.json@7c297161", "https://replicate.npmjs.com/_changes"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "25 Dec 2026"
recommendedSchedule: "0/30 * * * *"
rawEndpoint: "none"
---
This processor follows the npm registry's change feed, records the latest version of every package that changed, and scans its install-time code for malware. A package with factual malicious evidence gets a `GCVE-110-NPM-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `npm-json-processor` |
| Image | `go-processors:npm-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0/30 * * * *` UTC, every 30 minutes |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY`, `MALWARE_SAMPLE_KEY`, `MALWARE_SAMPLE_KEY_SHA256` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The npm registry (GitHub, npm Inc.) publishes a CouchDB `_changes` feed of every publish and unpublish, plus a JSON document per package. It changes continuously across a few million packages. See [replicate.npmjs.com](https://replicate.npmjs.com/_changes).

Outbound hosts: `replicate.npmjs.com`, `registry.npmjs.org` (documents and tarballs), `api.github.com` (upstream repository enrichment) and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). Nothing is cloned.

## Licence and passthrough

Registry metadata is published under npm's terms of use; package contents are licensed by their authors. Nothing is passed through as an advisory: every advisory, CWE, indicator and threat-actor link is Vulnesis-derived analysis, while package names and versions are factual registry data. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| package `name` | `package`, `containers.cna.affected[].packageName` | `/v2/malware/{ecosystem}/{package}`, `/v2/vuln/{identifier}` |
| `dist-tags.latest` | `version` | `/v2/packages/search`, `/v2/packages/safety-matrix` |
| `scripts.preinstall` / `install` / `postinstall`, tarball JavaScript | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506, CWE-94, CWE-200) | `/v2/vuln/{identifier}` |
| indicators in that code | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| publisher account, via the attribution pass | `threatActors[].identifier`, `attributionBasis`, `confidence` | `/v2/malware/{ecosystem}/{package}` |
| `repository`, `homepage` | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Deleted rows and repeats within a run are skipped; only the latest version is scanned.
- The tarball is downloaded only for packages that declare lifecycle install hooks: the hook files first, then other sources within a size limit.
- An advisory needs one piece of factual evidence (decoded payload passed to `eval`, `child_process` running decoded commands, environment sent to the network), a known-bad owner, or two weaker signals together, such as a high-entropy payload plus an ownership change. Reputation alone never publishes.
- Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-NPM-`), never malware.
- Versions your reviewers cleared as false positives are never flagged again.
- The package's own declared author, maintainers and emails are never recorded as threat actors. An attribution pass (up to 150 new advisories per run) links actors only on a substantive basis.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- A malicious tarball still downloadable is captured, encrypted and kept in your object store as a sample.
- The feed outpaces one run. Runs end at their time budget almost every time and resume from the saved position, so the VDB trails the registry head.
- Build tooling that downloads and runs binaries at install time can match evidence rules; reviewer clearance is the remedy.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-NPM-*` and `GCVE-110-VULN-NPM-*`, `source` `npm`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts, Safe Harbour data in `/v2/packages/safety-matrix`.
- `/v2/malware/{ecosystem}/{package}` with `npm` returns these advisories.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/npm-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Keep the published schedule, `0/30 * * * *`. Each run uses its whole budget, so running more often adds throughput and running less often adds lag. Runs never overlap: a run still going blocks the next. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. `/tmp` use is small; network volume is documents plus tarballs for hook-declaring packages, tens to hundreds of megabytes per run. The first run starts a fixed window before the feed head. Growth is one package-version record per changed package plus a few advisories.

## Depends on and feeds

- Nothing must run first. Without the GitHub App credentials the task runs and skips GitHub enrichment.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Block malicious npm dependencies: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Investigate a flagged package with `vulnesis vdb vuln` on the advisory id.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
