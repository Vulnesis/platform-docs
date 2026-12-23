---
title: "Trend Micro Zero Day Initiative advisories"
nav: "ZDI"
description: "Imports Zero Day Initiative published advisories from ZDI's yearly RSS feeds as per-source vulnerability records with ZDI ids as aliases."
order: 814
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://www.zerodayinitiative.com/advisories/published/"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 */6 * * *"
rawEndpoint: "none"
---
This processor reads the Zero Day Initiative's published-advisory RSS feed for the current year and stores each advisory as a `zdi` record on its CVE, with the `ZDI-YY-NNN` id as an alias, the ZDI CVSS score, the vendor and product, and the advisory text.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `zdi-rss-processor` |
| Image | `go-processors:zdi-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 */6 * * *` UTC, every 6 hours from 00:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[Zero Day Initiative](https://www.zerodayinitiative.com/advisories/published/), run by Trend Micro, buys vulnerability research and publishes an advisory once the vendor patches or the disclosure deadline passes. It publishes in batches several days a week, well over a thousand advisories a year, with archives back to 2005. Each year has an RSS feed at `https://www.zerodayinitiative.com/rss/published/<year>/`; every item has a title, a link, a `ZDI-CAN-` tracking id, a publication date and a free-text description that holds the CVSS score and CVE ids.

Outbound host: `www.zerodayinitiative.com`. No credential and no git clone.

## Licence and passthrough

ZDI publishes no explicit licence for its advisories or feed; check Trend Micro's terms before redistributing. The title, description and link are passed through as published, tagged `source` `zdi`. The vendor and product split, the CVSS version label and the alias links are Vulnesis-derived. If you redistribute API output, treat ZDI text as third-party content without a granted licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| First CVE id in `description` (else the `ZDI-YY-NNN` id from `title`) | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| Further CVE ids and the `ZDI-YY-NNN` id | aliases | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description` | `descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| "The ZDI has assigned a CVSS rating of N" | `metrics[].cvssV3_1.vectorString` (2016 onwards) or `metrics[].cvssV2_0.vectorString` | `/v2/vuln/{identifier}` |
| Vendor and product words from `title` | `affected[].vendor`, `affected[].product` | `/v2/vuln/{identifier}` |
| `link` | `references[].url` (type `advisory`) | `/v2/vuln/{identifier}` |
| `pubDate` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Scheduled runs read the current year's feed, and during January the previous year's too, newest first. The whole feed is hashed; if it has not changed since the last complete read, the year is skipped. Unchanged advisories within a changed feed are also skipped.
- A year is marked as read only when every advisory was reached and none failed, so the next run stores what is missing. A run cut short reports `task.truncated` with the number left.
- Advisories with no CVE id are kept under their `ZDI-YY-NNN` id; they gain the CVE only if ZDI later edits the item and the feed is reprocessed.
- Two ZDI advisories that list the same first CVE share one `zdi` record, so the later one replaces the earlier.
- The attack vector, authentication and user-interaction phrases in the description are recognised but not stored. ZDI publishes a score without a vector.
- Every advisory is archived to the object store when a bucket is configured.
- The ZDI score is stored where the CVSS vector normally sits, so `vectorString` holds a bare number such as `7.8` and `baseScore` is empty. Read the score from `vectorString` for `zdi` records.
- Vendor and product are guessed from the wording of the title, so multi-word vendor and product names can be split wrongly. Treat `affected[]` from `zdi` as a hint, not a product match.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `x_dataSource` `zdi`; `ZDI-YY-NNN` resolves to the CVE through the alias.
- `/v2/vuln/{identifier}/advisories`: the ZDI description among the advisory texts.

**Raw endpoint:** none: upstream records are archived to the object store but not served by the API.

## Scheduling

Every six hours, as published; ZDI publishes in daily batches, and unchanged feeds exit after a single download. Runs never overlap (Kubernetes `Forbid`). Running hourly costs one small download per run. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

Scheduled runs never load earlier years. For history, run the same image once as a one-off job with `--start-year 2005` (add `--force` to reprocess unchanged feeds).

## Hardware

The published CPU and memory fit. Only `/tmp` is used. A current-year feed is a few hundred kilobytes; a full backfill downloads one feed per year since 2005 and stores more than ten thousand advisories. Incremental runs add a few records a day.

## Depends on and feeds

Runs independently and does not need CVE records first. Its records sit beside the ones [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-modified-json-processor/) hold for the same CVE.

## Use cases

- Look up a `ZDI-` id from a vendor bulletin or IPS signature and land on the CVE, with `vulnesis vdb vuln` when `VULNESIS_API_URL` points at your vdb-api.
- See ZDI's own severity next to NVD and CNA scores for the same CVE.
- Read ZDI's description in `vulnesis vdb advisories` output.
