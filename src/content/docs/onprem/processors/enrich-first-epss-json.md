---
title: "FIRST EPSS scores (API gap fill)"
nav: "EPSS gap fill"
description: "Looks up FIRST EPSS exploit probability scores for recently published CVEs that have no EPSS score in the VDB yet."
order: 901
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@7c297161", "https://api.first.org/data/v1/epss"]
checked: ["vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "17 Dec 2026"
recommendedSchedule: "0 * * * *"
rawEndpoint: "none"
---
This processor gives newly published CVEs a first EPSS score between the daily full snapshot imports. It asks the FIRST EPSS API about CVEs the VDB holds without any score and stores the answer.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `enrich-first-epss-json` |
| Image | `go-processors:enrich-first-epss-json-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 * * * *` UTC, hourly at :00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 3 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `7c297161a726`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

FIRST (Forum of Incident Response and Security Teams) publishes the Exploit Prediction Scoring System: a daily model estimate of the probability that a CVE is exploited in the next 30 days, with a percentile against all scored CVEs. The [EPSS API](https://api.first.org/data/v1/epss) is a JSON API with no key. FIRST rescores every published CVE once a day, so a CVE published today normally has no score until the next model run.

Outbound host: `api.first.org` (HTTPS). The processor makes at most two small requests per run (25 CVE ids per request). It clones nothing and writes nothing to the scratch volume.

## Licence and passthrough

FIRST offers EPSS free of charge and asks users to cite it; check FIRST's EPSS usage terms before you redistribute scores. The score, percentile, scoring date and model version are stored as FIRST published them, tagged as EPSS. If you pass API output on to others, keep the EPSS attribution with the scores.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cve` | record identifier | `/v2/vuln/{identifier}` |
| `epss` | `x_epss.score` in the Vulnesis ADP container | `/v2/vuln/{identifier}` |
| `percentile` | `x_epss.percentile` | `/v2/vuln/{identifier}` |
| `date` | `x_epss.date` | `/v2/vuln/{identifier}` |
| `model_version` | `x_epss.modelVersion` | `/v2/vuln/{identifier}` |
| `epss`, `percentile` | `epssScore`, `epssPercentile` | `/v2/vuln/{identifier}/timeline`, `/v2/vuln/{identifier}/remediation-plan` |

## Processing conditions and source shortcomings

- Only ids of the form `CVE-YYYY-NNNN` with a publication date are considered, and only those with no EPSS score at all. A CVE that already has any score is never asked about again by this processor; ongoing daily scores come from [epss-csv-backfill](/onprem/processors/epss-csv-backfill/).
- Each run takes the 50 most recently published unscored CVEs. CVEs FIRST has not scored yet are skipped and stay at the head of the queue, so on a day with more than 50 new CVEs most runs score nothing until FIRST's next model run.
- A score or percentile that does not parse as a number is skipped. When FIRST omits the date, the run date is used.
- A run exits immediately when another run started less than 8 minutes earlier.
- The search for unscored CVEs has a 60-second deadline of its own, which `QUERY_TIMEOUT_SCALE` does not change. It takes about 2 seconds in normal load; while many runs saturate a slow data disk it can pass the deadline, the run fails, and the next hourly run retries.
- EPSS covers CVE ids only. Advisories without a CVE (GHSA-only, distribution-only ids) never get a score, so `x_epss` is absent for them, not zero.
- A new CVE's first score lags publication by up to a day because FIRST scores in a daily batch; this processor cannot close that gap, it only avoids waiting for the next snapshot import.

## API endpoints

- `/v2/vuln/{identifier}`: `x_epss` in each source record's Vulnesis ADP container, with `epss` in `x_dataCollected`.
- `/v2/vuln/{identifier}/timeline`: EPSS score points (`epssScore`, `epssPercentile`).
- `/v2/vuln/{identifier}/remediation-plan`, `/v2/triage` (sort and filter by EPSS), `/v2/cli.sca` (an `epss` rating per vulnerability), `/v2/exploits`, `/v2/crit/lookup` and `/v2/summary`. See the [endpoint reference](/vdb-api/reference/endpoints/).

**Raw endpoint:** none: the processor does not archive the API responses.

## Scheduling

Recommended: `0 * * * *` (hourly). FIRST publishes new scores once a day, so more frequent runs only repeat the same lookup; the published schedule is already right. If you run [epss-csv-backfill](/onprem/processors/epss-csv-backfill/) daily, this processor is optional.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. A run with nothing to score exits after one database query, so extra runs cost very little.

## Hardware

The published CPU and memory are ample; a run is a database query and two HTTP requests. No scratch disk is used beyond the writable `/tmp` every task gets. Network volume is a few kilobytes per run. Database growth is at most 50 score rows per run. The first run and later runs cost the same.

## Depends on and feeds

- Needs CVE records first, from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) or the NVD processors such as [nist-nvd-recent-json-processor](/onprem/processors/nist-nvd-recent-json-processor/).
- Works alongside [epss-csv-backfill](/onprem/processors/epss-csv-backfill/), which imports the full daily snapshot and score history.

## Use cases

- Prioritise newly published CVEs by exploit probability before the next daily snapshot lands.
- `vulnesis scan` pointed at your vdb-api with `VULNESIS_API_URL` returns EPSS as a rating on each finding through `/v2/cli.sca`; `vulnesis vdb triage` and `vulnesis vdb remediation plan` use it for ordering.
- In Vulnesis's hosted Resolve Platform, the same scores appear on vulnerability pages and in the Remediation Planner.
