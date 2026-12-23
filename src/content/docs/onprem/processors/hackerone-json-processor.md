---
title: "HackerOne Hacktivity disclosed reports"
nav: "HackerOne"
description: "Imports publicly disclosed HackerOne bug bounty reports as H1- records, bug bounty entries and exploit evidence linked to any CVE they name."
order: 812
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://hackerone.com/hacktivity"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "15 6 * * *"
rawEndpoint: "none"
---
This processor imports every publicly disclosed HackerOne report: one `H1-<reportId>` vulnerability record each, a bug bounty entry, and an exploit record linked to the report and to any CVE ids the report carries.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `hackerone-json-processor` |
| Image | `go-processors:hackerone-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `15 6 * * *` UTC, daily at 06:15 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[HackerOne Hacktivity](https://hackerone.com/hacktivity) is the public list of reports that programmes and researchers chose to disclose. The processor reads it from HackerOne's unauthenticated GraphQL endpoint, 100 reports a page, newest disclosure first. New disclosures arrive continuously, typically tens a day; the history is in the thousands of reports. Unauthenticated access does not include the report body (`vulnerability_information` is always empty), so only metadata is available.

Outbound host: `hackerone.com`. No credential and no git clone.

## Licence and passthrough

Report content belongs to the reporting researcher under HackerOne's Finder terms. The public GraphQL data carries no stated redistribution licence; HackerOne's authenticated API terms are non-sublicensable. Check HackerOne's terms before redistributing. Fields are passed through as published, tagged `source` `hackerone`; the `H1-` identifier, the CVSS vector string and the exploit classification are Vulnesis-derived. If you redistribute API output, treat these records as third-party content without a granted licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `url` (report id) | `cveMetadata.cveId` (`H1-<id>`), `bugBounty.reportId`, `bugBounty.reportUrl` | `/v2/vuln/{identifier}`, `/v2/exploits/{identifier}` |
| `title` | `containers.cna.title`, `descriptions[].value`, `title` | `/v2/vuln/{identifier}`, `/v2/exploits/{identifier}` |
| `cve_ids` | aliases of the `H1-` record, `bugBounty.cveIds` | `/v2/vuln/{identifier}`, `/v2/exploits/{identifier}` |
| `disclosed_at` | `cveMetadata.datePublished`, `poc.datePublished` | `/v2/vuln/{identifier}` |
| `severity.rating`, `severity.score`, CVSS components | `metrics[].cvssV3_1` (`baseSeverity`, `baseScore`, `vectorString`), `bugBounty.severityRating` | `/v2/vuln/{identifier}` |
| `weakness.external_id`, `weakness.name` | `problemTypes[]` CWE, `bugBounty.weaknessCweId` | `/v2/vuln/{identifier}` |
| `team.handle`, `team.name` | `bugBounty.teamHandle`, `bugBounty.teamName`, `poc.affectedProducts` (vendor, product) | `/v2/exploits/{identifier}` |
| `reporter.username`, `bounties` | `poc.author`, `bugBounty.bountyAmount`, `bugBounty.bonusAmount` | `/v2/exploits/{identifier}` |
| `structured_scope` | `bugBounty.assetIdentifier`, `bugBounty.assetType` | `/v2/exploits/{identifier}` |
| `substate` | `bugBounty.substate` | `/v2/exploits/{identifier}` |

## Processing conditions and source shortcomings

- Each run first reads every report disclosed since 24 hours before the last run that read all recent reports (30 days back on the first run). With the time left it reads the whole history backwards by disclosure time, saving its place after each page, and starts the history again 30 days after finishing it, because old reports are edited. HackerOne errors at about 5,000 results deep, so the walk starts a new query at the oldest disclosure time it has seen.
- Every report is stored whatever its `substate`, including `informative`, `not-applicable` and `duplicate`. The `substate` is shown, not used as a filter.
- A CVSS vector is built only when all eight components are present; otherwise only the rating and score are stored.
- Each CVE id in `cve_ids` gets a minimal placeholder record if it is not in your VDB.
- Every upstream record is archived to the object store when a bucket is configured.
- A run that reaches its time limit reports `task.truncated`. Recent reports are marked as read only when their end was reached, and the history walk continues from its saved place. An error at the start of a query fails the run and leaves recent reports unmarked; the history walk passes over that day so it cannot block older reports.
- Most disclosed reports carry no CVE id, no vector and no body, so the `H1-` records are thin: a title, a programme and a rating.
- Bug bounty entries are matched to a CVE by text, so a lookup for `CVE-2024-1234` can also return reports that name `CVE-2024-12345`.

## API endpoints

- `/v2/vuln/{identifier}`: `H1-<id>` resolves to the report record (`x_dataSource` `hackerone`); a CVE it names lists `H1-<id>` among its aliases.
- `/v2/exploits/{identifier}`: `type` `bugbounty` entries with the `bugBounty` object, and `source` `hackerone` exploit entries.
- `/v2/exploit-trends`: bug bounty disclosures count in the trend tiers once [summaries](/onprem/processors/summary-processor/) run.

**Raw endpoint:** none: upstream records are archived to the object store but not served by the API.

## Scheduling

Recommended `15 6 * * *` (UTC), the published schedule: disclosures arrive at tens a day, and each run reads the reports disclosed since the last complete read before it continues the history. Runs never overlap (Kubernetes `Forbid`). To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. Only `/tmp` is used. Recent reports are a few pages, well under a megabyte. The history is a few hundred pages, read across runs and again every 30 days. Database growth is one vulnerability record, one bug bounty entry and one exploit record per report.

## Depends on and feeds

Runs independently. Feeds [exploit embeddings](/onprem/processors/enrich-exploit-embed/) and exploit trends in [summaries](/onprem/processors/summary-processor/). CVE placeholders are completed by [MITRE CVE](/onprem/processors/mitre-cve-json-processor/).

## Use cases

- See whether a CVE was found through a bug bounty, which programme paid, and the reported severity, with `vulnesis vdb exploits` when `VULNESIS_API_URL` points at your vdb-api.
- Track disclosures against vendors you depend on by programme handle.
- Treat a disclosed, paid report as evidence that a vulnerability has been reproduced when you prioritise fixes.
