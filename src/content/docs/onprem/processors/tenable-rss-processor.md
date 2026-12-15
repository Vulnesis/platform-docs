---
title: "Tenable CVE feeds"
nav: "Tenable"
description: "Tenable's CVE pages from its newest and updated RSS feeds, stored as TNCVE- records with Tenable's severity and linked to the original CVE."
order: 532
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://www.tenable.com/cve/feeds?sort=updated"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 */6 * * *"
rawEndpoint: "none"
---
`tenable-rss-processor` reads Tenable's two CVE RSS feeds and keeps Tenable's view of each CVE as a separate `TNCVE-` record, linked to the CVE so the two can be compared.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `tenable-rss-processor` |
| Image | `go-processors:tenable-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 7 * * *` UTC, daily at 07:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Tenable publishes a page per CVE on tenable.com with its own severity rating, and two RSS feeds over those pages: [newest](https://www.tenable.com/cve/feeds?sort=newest) (just published) and [updated](https://www.tenable.com/cve/feeds?sort=updated) (revised). Each feed is a rolling window of the most recent items, and both move every day with the volume of new CVEs. Item titles carry the CVE id; the description carries Tenable's severity label and the CVE text.

Outbound host: `www.tenable.com`. Two requests per run. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists Tenable under commercial or membership terms. The feeds are free to read, but Tenable's website terms govern reuse of its content: check the publisher's terms before redistributing. Content is served as published, tagged `tenable`. Nothing is Vulnesis-derived except the record title, which is the first 200 characters of the description.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE id in `<title>`, prefix replaced | `cveMetadata.cveId` (`TNCVE-YYYY-NNNNN`) | `/v2/vuln/{identifier}` |
| CVE id in `<title>` | `x_aliases` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| description text | `containers.cna.descriptions[].value`, `containers.cna.title` (truncated) | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| severity label in the description | `containers.cna.metrics[]` of type `other`, `tenable-severity` content | `/v2/vuln/{identifier}` |
| `<guid>`, else `<link>` | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Items whose title has no CVE id are skipped.
- An item is rewritten only when its link, date or description changes, so a CVE revised by Tenable is updated in place.
- The two feeds are walked in turn; a feed that fails to download is recorded as an error and the other is still processed.
- Only a severity label (critical, high, medium, low) is stored. No CVSS vector or score is stored for this source.
- Opinion: the feeds are rolling windows, not a catalogue. Anything that enters and leaves a window between two runs is never seen, and there is no way to backfill older Tenable pages. The description is largely the CVE text itself, so the useful signal is Tenable's severity where it differs from the CNA's.

## API endpoints

- `/v2/vuln/{identifier}` with `TNCVE-YYYY-NNNNN` returns Tenable's record (`x_dataSource` `tenable`); the CVE's record lists it in `x_aliases` when the CVE is in your database.
- `/v2/identifiers` with `prefix=TNCVE-` and `/v2/gcve` with `source=tenable` list records.

**Raw endpoint:** none: parsed items are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 */6 * * *`. The feeds are short rolling windows over a high-volume stream, so the daily published schedule risks missing items; a run is two requests and unchanged items are skipped, so four runs a day cost little. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is two XML files. No writes to `/tmp` or `/data`. Records accumulate over time; a long-running install reaches tens of thousands of `TNCVE-` records. Each run takes seconds to a few minutes.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) or the [NVD processors](/onprem/processors/nist-nvd-recent-json-processor/) first: the alias to the CVE is written only when the CVE record already exists.
- No other processor consumes this output.

## Use cases

- Compare Tenable's severity with the CNA's for a CVE using `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Cross-reference findings from Tenable scanners with the CVE they name.
- In Vulnesis's hosted Resolve Platform, the records are found through Lookup search.
