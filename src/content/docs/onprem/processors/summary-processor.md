---
title: "Database summary statistics"
nav: "Summary statistics"
description: "Precomputes the whole-database statistics, trend series and vendor archive indexes that vdb-api serves, so no request aggregates the corpus."
order: 952
group: "Derived and organisation data"
sources: ["processors.json@de8b4e39"]
checked: ["vdb-manager@de8b4e39", "vdb-api@eb3f16f"]
updated: "16 Dec 2026"
recommendedSchedule: "0 10 * * *"
rawEndpoint: "none"
---
This processor fetches nothing. Once a day it counts and aggregates what the other processors have stored (totals, score coverage, KEV and exploit rollups, package and malware statistics, vendor trends, vendor archive indexes) and saves each result, so vdb-api can answer the statistics routes from one stored row. Several routes return `503` until it has run at least once.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `summary-processor` |
| Image | `go-processors:summary-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `0 10 * * *` UTC, daily at 10:00 |
| CPU and memory | 0.25 vCPU, 2 GiB (request and limit) |
| Run time | about 180 min expected; stopped after 720 min |
| Required credentials | none |
| Optional credentials | `AI_GATEWAY_TOKEN` |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `de8b4e39a968`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The input is your own database. Statistics cover vulnerability records, references, affected packages, CVSS, EPSS, KEV, CWE, CAPEC, SSVC, exploits, Snort rules, package versions, malware advisories, threat actors and IOCs. The AI-research outcomes cover a fixed list of CVEs built into the image.

Outbound hosts: none. Only the database.

## Licence and passthrough

No upstream content is added. The figures are Vulnesis-derived counts over data whose terms belong to each source. If you redistribute API output, the counts are yours to publish, but the record lists inside vendor archives and top-N lists point at source records with their own terms.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Record, CVE, GHSA and non-CVE totals | `database` | `/v2/summary` |
| CVSS v2, v3, v4 and EPSS counts; CPE and purl enrichment | `coverage`, `enrichment` | `/v2/summary` |
| Base severity distribution | `severity` | `/v2/summary` |
| Most frequent CWEs and vendors | `topCWEs`, `topVendors` | `/v2/summary` |
| Advisories per vendor per month and year, split CVE, GHSA, other | vendor trend periods | `/v2/vendor-trends` |
| Exploit, bounty, sighting and KEV signals by severity tier | exploit trend buckets, totals, top CVEs | `/v2/exploit-trends` |
| Malware advisories, packages, IOCs and actors per ecosystem and month | malware trend series | `/v2/malware-trends`, `/v2/malware-campaigns` |
| Package and version totals, ecosystem counts, 12-month publish histogram, malware IOC counts | package statistics | `/v2/packages/stats` |
| Months (or MSRC release days) with advisory, CVE and exploited counts per vendor | archive period list | `/v2/{vendor}/archives`, `/v2/msrc/patch-tuesdays` |
| KEV, exploit and EPSS state of the built-in AI-discovered CVE list | outcomes per CVE | `/v2/ai-discovered-vulns-outcomes`, `/v2/ai-assisted-exploits-outcomes` |

## Processing conditions and source shortcomings

- Every statistic for one UTC day is saved under that day. A second run on the same day computes only what is missing (failed, skipped or cut off by the deadline), so re-running after a failure is cheap.
- Each statistic is independent and retried once. One that fails or times out is skipped and the API keeps serving the previous day's value with no error shown. Partial staleness, not a failed run, is the usual symptom.
- Runs stop starting new statistics at the expected-duration deadline; the rest are filled by a rerun that day or by the next day's run.
- Vendor archive snapshots keep only the current day; older days are pruned. Other statistics keep one row per day, which is the history behind the trend charts.
- Shortcoming: on a large database several aggregates take minutes; `READ_STATEMENT_TIMEOUT` is raised in the published environment for that reason. Lowering it makes those statistics silently stale.
- Shortcoming: a statistic that stops advancing usually means its source processor stopped, not this one; check the source's freshness first.

## API endpoints

- `/v2/summary` (and `/v1/summary`).
- `/v2/vendor-trends`, `/v2/exploit-trends`, `/v2/malware-trends`, `/v2/malware-campaigns`: `503` before the first run. In onprem-k3s, `just proc apply` starts that first run when the task has never succeeded, including after a database ingest; the routes answer once it finishes.
- `/v2/packages/stats`.
- `/v2/{vendor}/archives` for every vendor archive, and `/v2/msrc/patch-tuesdays`: `503` before the first run. `/v2/redhat/archive/{month}` and `/v2/google/archive/{month}` also read the snapshot, and Broadcom's partly.
- `/v2/ai-discovered-vulns-outcomes`, `/v2/ai-assisted-exploits-outcomes`.

**Raw endpoint:** none: this processor archives nothing.

## Scheduling

Recommended `0 10 * * *`, the published schedule: daily, after the overnight ingest. Statistics are daily by design; running more often within one UTC day only fills gaps. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. In your own orchestration, run it once after a fresh install or restore so the routes above stop answering `503`.

## Hardware

The published CPU is low on purpose: the work happens in the database. Memory holds the largest result sets (vendor archives, trend series); the published amount fits. No scratch disk. The load is on Postgres: many full-table aggregates in sequence, best kept away from peak API traffic and heavy ingest. Database growth is a few hundred small rows a day plus the current vendor archive snapshot.

## Depends on and feeds

- Reads the output of every ingest processor; run it after them. [NVD deep dive](/onprem/processors/nvd-deepdive-processor/) computes `/v2/nvd-deep-dive` separately.
- No processor depends on it, but the routes above do.

## Use cases

- Show database coverage and trends on an internal dashboard through `/v2/summary` and the trend routes; `vulnesis vdb trends` reads them with `VULNESIS_API_URL` pointing at your vdb-api.
- Browse vendor advisories month by month through the archive routes, and Patch Tuesdays with `vulnesis vdb msrc`.
- In Vulnesis's hosted Resolve Platform, the same statistics drive the public trend articles and the Exploit Database trends panel.
