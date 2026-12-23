---
title: "NuGet malware scanner"
nav: "NuGet"
description: "Follows the NuGet v3 catalog, records each changed package's latest version and publishes malware advisories for packages with malicious install or build code."
order: 406
group: "Package registries"
sources: ["processors.json@7c297161", "https://api.nuget.org/v3/catalog0/index.json"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "35 * * * *"
rawEndpoint: "none"
---
This processor follows the NuGet.org catalog, records the latest version of every .NET package that changed, and scans the package's install and build code for malware. A package with factual malicious evidence gets a `GCVE-110-NUGET-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `nuget-json-processor` |
| Image | `go-processors:nuget-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `35 * * * *` UTC, hourly at :35 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

NuGet.org, run by Microsoft, publishes the v3 catalog: an append-only log of package publish and delete events, grouped into pages of up to a few thousand entries, each with a commit timestamp. Activity is continuous. See the [catalog index](https://api.nuget.org/v3/catalog0/index.json).

Outbound hosts: `api.nuget.org` (catalog, package details and `.nupkg` downloads), `www.nuget.org`, `api.github.com` (upstream repository enrichment) and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). Nothing is cloned.

## Licence and passthrough

Catalog metadata is published under the NuGet.org terms of use; package contents are licensed by their authors. Nothing is passed through as an advisory: advisories, CWEs, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| package `id` | `package`, `containers.cna.affected[].packageName` | `/v2/malware/{ecosystem}/{package}`, `/v2/vuln/{identifier}` |
| `version` | `version` | `/v2/packages/search`, `/v2/packages/safety-matrix` |
| `install.ps1`, `init.ps1`, MSBuild `.targets` / `.props`, `.nuspec`, sampled `.cs` | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506, CWE-94, CWE-200) | `/v2/vuln/{identifier}` |
| indicators in that code | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `projectUrl`, `repository.url` | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Delete events are skipped. Within a run each package is scanned once, at its latest version.
- Evidence rules for .NET include PowerShell download-and-execute, `Invoke-Expression` of decoded payloads, `-EncodedCommand`, MSBuild inline tasks that run code, and credential or environment exfiltration. An advisory needs one piece of evidence, a known-bad owner, or two weaker signals together; reputation alone never publishes.
- Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-NUGET-`), never malware.
- Versions your reviewers cleared as false positives are never flagged again. The package's declared authors and emails are never recorded as threat actors; an attribution pass links actors only on a substantive basis.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- A catalog page that fails to download stops the run rather than being skipped, and the position only moves past a commit once every entry in it is handled, so nothing is lost when a run stops early.
- NuGet `authors` is free text, not an account, so it says little about who published a package; attribution relies on the separate pass.
- Modern SDK-style packages rarely ship PowerShell hooks, so most detections come from MSBuild files and source samples, which are bounded; a payload deep in a large package can be missed.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-NUGET-*` and `GCVE-110-VULN-NUGET-*`, `source` `nuget`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}` with `nuget`.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts, Safe Harbour data in `/v2/packages/safety-matrix`.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/nuget-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Keep the published hourly schedule, `35 * * * *`. Catalog volume is steady and a run resumes at the exact entry where the previous one stopped, so a higher frequency only helps after a backlog. Runs never overlap: a run still going blocks the next. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. Packages are downloaded with a size bound; `/tmp` use is small. Network volume is tens to hundreds of megabytes per run. The first run walks only the three most recent catalog pages, so it does not replay the history. Growth is one package-version record per changed package plus a few advisories.

## Depends on and feeds

- Nothing must run first. The GitHub App credentials are optional: without them the task runs and skips GitHub enrichment.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Block malicious .NET dependencies: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Look up a package's malware history, indicators and actors with `/v2/malware/nuget/{package}`.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
