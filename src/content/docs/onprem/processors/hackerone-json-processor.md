---
title: "HackerOne Hacktivity disclosed reports"
nav: "HackerOne"
description: "Imports publicly disclosed HackerOne bug bounty reports as H1- records, bug bounty entries and exploit evidence linked to any CVE they name."
order: 812
group: "Exploits and detection content"
sources: ["processors.json@20b53560", "https://hackerone.com/hacktivity"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "15 * * * *"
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
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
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

- The first run has no date filter and walks the full history; HackerOne errors at about 5,000 results deep, so the processor restarts below the oldest disclosure it has seen. Later runs ask only for reports disclosed since the previous run.
- Every report is stored whatever its `substate`, including `informative`, `not-applicable` and `duplicate`. The `substate` is shown, not used as a filter.
- A CVSS vector is built only when all eight components are present; otherwise only the rating and score are stored.
- Each CVE id in `cve_ids` gets a minimal placeholder record if it is not yet in your VDB.
- Every upstream record is archived to the object store when a bucket is configured.
- A run that hits its time budget, or a page that fails twice, ends the run normally and the next run starts after that run's end time, so reports between are skipped until a full re-run.
- Opinion: most disclosed reports carry no CVE id, no vector and no body, so the `H1-` records are thin: a title, a programme and a rating.
- Bug bounty entries are matched to a CVE by text, so a lookup for `CVE-2024-1234` can also return reports that name `CVE-2024-12345`.
- Opinion: the freshness check waits 24 hours from the end of the previous run, so a once-a-day schedule actually runs every second day.

## API endpoints

- `/v2/vuln/{identifier}`: `H1-<id>` resolves to the report record (`x_dataSource` `hackerone`); a CVE it names lists `H1-<id>` among its aliases.
- `/v2/exploits/{identifier}`: `type` `bugbounty` entries with the `bugBounty` object, and `source` `hackerone` exploit entries.
- `/v2/exploit-trends`: bug bounty disclosures count in the trend tiers once [summaries](/onprem/processors/summary-processor/) run.

**Raw endpoint:** none: upstream records are archived to the object store but not served by the API.

## Scheduling

Hourly at minute 15. Because of the 24-hour freshness check, an hourly schedule gives one real run roughly every 25 hours, and the other runs exit after one query. The published daily schedule fetches only every second day. Runs never overlap (Kubernetes `Forbid`). To change the schedule, edit it where your onprem-k3s fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or in your own scheduler.

## Hardware

The published CPU and memory fit. Only `/tmp` is used. Incremental runs fetch a few pages, well under a megabyte. The first run walks the whole history in a few hundred pages and may need more than one run. Database growth is one vulnerability record, one bug bounty entry and one exploit record per report.

## Depends on and feeds

Runs independently. Feeds [exploit embeddings](/onprem/processors/enrich-exploit-embed/) and exploit trends in [summaries](/onprem/processors/summary-processor/). CVE placeholders are completed by [MITRE CVE](/onprem/processors/mitre-cve-json-processor/).

## Use cases

- See whether a CVE was found through a bug bounty, which programme paid, and the reported severity, with `vulnesis vdb exploits` when `VULNESIS_API_URL` points at your vdb-api.
- Track disclosures against vendors you depend on by programme handle.
- Treat a disclosed, paid report as evidence that a vulnerability has been reproduced when you prioritise fixes.
