---
title: "FIRST EPSS daily score snapshots"
nav: "EPSS snapshots"
description: "Imports FIRST's daily EPSS score file for every scored CVE, keeping current exploit probability scores and their history in the VDB."
order: 902
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@20b53560", "https://www.first.org/epss/data_stats"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "10 4 * * *"
rawEndpoint: "none"
---
This processor is the main source of EPSS scores in your VDB. Each run downloads the last few daily EPSS snapshot files and imports any day not yet fully present, so every CVE carries a current score and a day-by-day history.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `epss-csv-backfill` |
| Image | `go-processors:epss-csv-backfill-<commit>` from your registry |
| Acquisition | csv |
| Published schedule | `10 4 * * *` UTC, daily at 04:10 |
| CPU and memory | 0.5 vCPU, 2 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

FIRST publishes the Exploit Prediction Scoring System (EPSS) once a day as a gzipped CSV covering every published CVE it scores (roughly 300,000 rows per day): CVE id, probability of exploitation in the next 30 days, and percentile, with a header comment naming the model version and score date. See [FIRST's EPSS data page](https://www.first.org/epss/data_stats). The daily files are served from `epss.empiricalsecurity.com` (the former `epss.cyentia.com` host redirects there).

Outbound host: `epss.empiricalsecurity.com` (HTTPS). The published task passes `--fetch-days=3`, so each run requests three dated files (today and the two days before). Files go to a temporary directory under `/tmp` and are deleted at the end of the run.

## Licence and passthrough

FIRST offers EPSS free of charge and asks users to cite it; Vulnesis has not yet had redistribution confirmed by FIRST, so check FIRST's EPSS usage terms before you redistribute scores. Scores, percentiles and model versions are stored as published, tagged as EPSS. For the oldest file format, which has no percentile and no model version, the processor stores a percentile of 0 and a model version of `v` plus the file date. If you pass API output on, keep the EPSS attribution.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cve` | record identifier | `/v2/vuln/{identifier}` |
| `epss` | `x_epss.score` (latest day) | `/v2/vuln/{identifier}` |
| `percentile` | `x_epss.percentile` | `/v2/vuln/{identifier}` |
| `score_date` (file date) | `x_epss.date` | `/v2/vuln/{identifier}` |
| `model_version` | `x_epss.modelVersion` | `/v2/vuln/{identifier}` |
| `epss`, `percentile` per day | `epssScore`, `epssPercentile` history points | `/v2/vuln/{identifier}/timeline` |

## Processing conditions and source shortcomings

- A day is skipped only when it already holds a complete snapshot (100,000 rows or more). Days holding only the few scores written by [enrich-first-epss-json](/onprem/processors/enrich-first-epss-json/) are imported in full.
- A dated file that is not published yet (HTTP 404) is skipped; the run fails only if none of the requested days could be downloaded, which points to a changed upstream host or URL.
- Rows whose id does not start with `CVE-` or whose score is not a number are dropped. There is one score per CVE per day; re-importing a day overwrites it.
- A file that fails to parse or store is copied to a quarantine area in the object store and the run exits non-zero after processing the remaining files.
- No retention runs by default: every imported day stays in the database.
- Opinion: EPSS is per CVE only, so advisories with no CVE id never receive a score. The model is retrained from time to time (`modelVersion` changes), and scores before and after a retrain are not directly comparable in the timeline.

## API endpoints

- `/v2/vuln/{identifier}`: latest score as `x_epss` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/timeline`: EPSS history points, sampled by `scoresLimit`.
- `/v2/vuln/{identifier}/remediation-plan`, `/v2/triage` (`epss` sort and EPSS filters), `/v2/cli.sca` (`epss` rating), `/v2/packages/enrichment`, `/v2/exploits`, `/v2/exploit-trends`, `/v2/crit/lookup` and `/v2/summary`. See the [endpoint reference](/vdb-api/reference/endpoints/).

**Raw endpoint:** none: each imported daily file is archived to the object store but not served by the API.

## Scheduling

Recommended: `10 4 * * *` (daily). Upstream publishes one file a day, and the three-day window catches a file that was late on the previous run; the published schedule is already right.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap. Days already complete are skipped after a count query, so a second run on the same day downloads three files and imports nothing.

To load history on a new installation, run the image once with a larger window, for example `--fetch-days=365`, as the container arguments of a one-off job. Each day imported adds about 300,000 rows.

## Hardware

The published memory fits: one daily file is read into memory at a time. Scratch use is three compressed files in `/tmp`, a few megabytes each. Network volume is the same per run. Database growth is the significant cost: about 300,000 rows per day, indefinitely. A multi-year history is hundreds of millions of rows and on the order of 100 GB with indexes, so size the database disk for it or limit how far back you load.

## Depends on and feeds

- Independent of other processors; scores are stored by CVE id and join to records from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) or the NVD processors when those exist.
- Complements [enrich-first-epss-json](/onprem/processors/enrich-first-epss-json/), which fills gaps between snapshots.

## Use cases

- Rank backlog vulnerabilities by current exploit probability and watch how a CVE's probability moved over time.
- `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) carries EPSS on every finding through `/v2/cli.sca`; `vulnesis vdb timeline`, `vulnesis vdb triage` and `vulnesis vdb remediation plan` read the scores and history.
- In Vulnesis's hosted Resolve Platform, the same history drives the vulnerability page timeline.
