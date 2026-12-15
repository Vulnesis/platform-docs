---
title: "NVD deep dive (enrichment gap statistics)"
nav: "NVD deep dive"
description: "Counts NVD-sourced CVE records missing CVSS, CPE, fix versions and other fields, all-time, per year and per month, for /v2/nvd-deep-dive."
order: 117
group: "Vulnerability records"
sources: ["processors.json@20b53560", "https://nvd.nist.gov/developers/vulnerabilities"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 */4 * * *"
rawEndpoint: "none"
---
This processor fetches nothing from the internet. It reads the NVD records already in your database and computes how many of them lack each kind of enrichment, which `GET /v2/nvd-deep-dive` then serves.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `nvd-deepdive-processor` |
| Image | `go-processors:nvd-deepdive-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `0 11 * * *` UTC, daily at 11:00 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The input is your own database: published CVE records stored with source `nist-nvd` by [NVD recent](/onprem/processors/nist-nvd-recent-json-processor/) and [NVD modified](/onprem/processors/nist-nvd-modified-json-processor/), with their metrics, affected products and version ranges. Upstream, that data comes from the [NVD CVE API 2.0](https://nvd.nist.gov/developers/vulnerabilities).

No outbound hosts are needed apart from the database. Nothing is written to the object store.

## Licence and passthrough

The output is a Vulnesis-derived statistic about NVD records, not NVD content. No upstream licence applies to the counts themselves; NVD data is a US government work in any case.

## Data mapping

Each bucket counts NVD's own copy of a CVE only. A score, CPE or version contributed by another source does not count.

| Measured in the NVD record | API field | Route |
|---|---|---|
| Published CVE records | `totalRecords` | `/v2/nvd-deep-dive` |
| No CVSS base score | `missingCvss` | `/v2/nvd-deep-dive` |
| No `configurations` block | `missingCpe` | `/v2/nvd-deep-dive` |
| No CISA ADP container | `missingCisaAdp` | `/v2/nvd-deep-dive` |
| Versions listed, none unaffected | `onlyAffectedVersions` | `/v2/nvd-deep-dive` |
| No affected versions | `noAffectedVersions` | `/v2/nvd-deep-dive` |
| No package name, program target, repository or platforms | `noPackageName`, `noProgramTarget`, `noRepo`, `noPlatforms` | `/v2/nvd-deep-dive` |
| No upper bound or unaffected version | `noFixVersion` | `/v2/nvd-deep-dive` |
| No fix bound and no configurations, workarounds or solutions | `noRemediation` | `/v2/nvd-deep-dive` |
| No CPE and no package name | `cannotMatch` | `/v2/nvd-deep-dive` |

The response holds `generatedAt`, an `allTime` bucket, `yearly` buckets and the most recent 36 `monthly` buckets, each with a `period` (`YYYY` or `YYYY-MM`, by NVD publication date).

## Processing conditions and source shortcomings

- Only records in state PUBLISHED with a `CVE-` id are counted.
- A run is skipped if the previous successful run finished less than 24 hours earlier. With a once-a-day schedule this skips every other day, because each run finishes after it started; see Scheduling.
- The query has a 30-minute limit; on timeout the run fails and the previous figures stay in place.
- `missingCisaAdp`, `noPackageName`, `noProgramTarget`, `noRepo` and `noPlatforms` read close to 100% by construction: NVD records do not carry those CVE JSON 5 fields, and the NVD processors store no CISA ADP container for them.
- No AI inference runs.
- Opinion: the figures describe your database, so on a fresh install without a seeded history they cover only the NVD records fetched since the processors started, and the yearly series is not comparable with the hosted figures.

## API endpoints

- `/v2/nvd-deep-dive`: the payload of the latest run, passed through unchanged and cached by vdb-api.

**Raw endpoint:** none; the processor reads only the database and archives nothing.

## Scheduling

Recommended: `0 */4 * * *`. The 24-hour freshness check makes the published daily schedule refresh the figures only every other day. Running every four hours costs a quick no-op check on most runs and refreshes the figures about once every 24 to 28 hours. If you keep a daily schedule, expect a 48-hour refresh. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap.

## Hardware

The work happens in PostgreSQL: the query scans the NVD rows of the metrics, affected products and affected versions data, which on a full database means hundreds of millions of version rows. Give the database the I/O and working memory for that; the processor container itself needs little. The statement timeout is set by `READ_STATEMENT_TIMEOUT`. No scratch disk, no network beyond the database. Each run adds one small summary row.

## Depends on and feeds

Needs [NVD recent](/onprem/processors/nist-nvd-recent-json-processor/) and [NVD modified](/onprem/processors/nist-nvd-modified-json-processor/) to have stored records first. Nothing else consumes its output apart from the API route.

## Use cases

- Measure how much of NVD's data in your VDB lacks scores, CPEs or fix versions, to judge how far to rely on NVD alone.
- Read the series with `vulnesis vdb trends` or call `/v2/nvd-deep-dive` directly against your vdb-api (`VULNESIS_API_URL`).
- In Vulnesis's hosted Resolve Platform, the same figures back a public article on NVD enrichment gaps.
