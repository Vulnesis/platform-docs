---
title: "CERT-UA alerts and campaign reports (Ukraine)"
nav: "CERT-UA"
description: "Imports CERT-UA articles from its RSS feed, as Ukrainian-language records per CVE, or under a minted CERTUA id for reports without a CVE."
order: 612
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://cert.gov.ua/api/articles/rss"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 8,20 * * *"
rawEndpoint: "none"
---
`cert-ua-rss-processor` reads the CERT-UA article feed and stores each article as a `cert-ua` record: one per CVE it mentions, or one under a Vulnesis-minted `CERTUA-YYYY-<article>` id when it mentions none.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-ua-rss-processor` |
| Image | `go-processors:cert-ua-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 8 * * *` UTC, daily at 08:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

CERT-UA, Ukraine's government computer emergency response team, publishes vulnerability alerts and reports on attack campaigns (many attributed to state actors) in Ukrainian. The feed at [cert.gov.ua/api/articles/rss](https://cert.gov.ua/api/articles/rss) is RSS 2.0 and holds only about the ten most recent articles. CERT-UA publishes several articles a week. The text is narrative prose: CVE ids and CVSS vectors appear inside sentences, not in structured fields.

Outbound host: `cert.gov.ua` (HTTPS). Nothing is cloned.

## Licence and passthrough

The Vulnesis licensing appendix lists CERT-UA under CC-BY 4.0: redistribution is allowed with attribution to CERT-UA. Article text, titles and links are served as published, tagged `cert-ua`. Vulnesis-derived content: the `CERTUA-...` and `GCVE-110-CERTUA-...` ids, the CVE ids and CVSS vectors extracted from the prose, and a CVSS v4.0 vector derived from the description by fixed rules. If you redistribute API output containing these records, credit CERT-UA as CC-BY 4.0 requires.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids found in `description` | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| Article number in `link` (no CVE) | `cveMetadata.cveId` `CERTUA-YYYY-<number>` | `/v2/vuln/{identifier}`, `/v2/gcve/{year}/{month}` |
| Other CVEs in the same article | `aliases` | `/v2/info/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description` (HTML stripped) | `descriptions[]` with `lang` `uk` | `/v2/vuln/{identifier}/advisories` |
| CVSS v3.x and v2 vectors found in the text | `metrics[].cvssV3_1`, `cvssV3_0`, `cvssV2_0` | `/v2/vuln/{identifier}` |
| `link`, URLs in the text | `references[].url` | `/v2/vuln/{identifier}/advisories` |
| `pubDate` | `datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- CVE ids are matched by pattern anywhere in the article. An article that cites a CVE only as background still creates a `cert-ua` record for it.
- An article naming several CVEs creates one record per CVE, each aliased to the others, and every vector found in the article is attached to every one of those records.
- An article with no CVE gets a minted id from its numeric article number and publication year, and a matching GCVE issuance. Articles whose link has no numeric id are skipped.
- An article is reprocessed only when its text changes; the processor records a hash of each article it has stored.
- Only the feed's current items are read. If more articles are published between two runs than the feed holds, the older ones are missed for good; there is no back-catalogue fetch.
- Descriptions are stored in Ukrainian only. No affected products or CWE are written: the feed has no structured product data.
- No AI calls are made, although the manifest passes AI settings to the task.
- Opinion: the CVE-to-article link is only as good as a text match, so treat `cert-ua` presence on a CVE as "mentioned by CERT-UA", not "assessed by CERT-UA".

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `containers.adp[].x_dataSource` `cert-ua`; `CERTUA-...` ids work as `{identifier}`.
- `/v2/info/{identifier}`: `sources[].name` includes `cert-ua`.
- `/v2/vuln/{identifier}/advisories`: the Ukrainian `descriptions` and the article `references`.
- `/v2/gcve/{year}/{month}`: minted `GCVE-110-CERTUA-...` issuances.

**Raw endpoint:** none: each article as parsed is archived to the object store but not served by the API.

## Scheduling

Recommended: `0 8,20 * * *` (UTC), twice a day. The feed holds only about ten items, so a busy day could push articles out before a once-daily run sees them; the published daily schedule is usually enough but leaves that gap. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap. Unchanged articles are skipped after one feed download, so extra runs cost almost nothing.

## Hardware

The published CPU and memory are far more than needed. No scratch disk beyond a writable `/tmp`. Each run downloads one small feed. The database gains a few records a week.

## Depends on and feeds

No other processor has to run first. CVE records from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and the NVD processors supply the English description and structured data for the same CVEs. No other processor consumes this output.

## Use cases

- See whether CERT-UA has reported a CVE as used in campaigns against Ukraine, alongside KEV status: `vulnesis vdb advisories <CVE>` and `vulnesis vdb kev get <CVE>` with `VULNESIS_API_URL` set to your vdb-api.
- Keep campaign reports without a CVE queryable by their `CERTUA-...` id for threat-intelligence work.
- In Vulnesis's hosted Resolve Platform, these records appear in Lookup search and the advisories view.
