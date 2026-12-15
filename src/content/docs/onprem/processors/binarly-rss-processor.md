---
title: "Binarly firmware security advisories"
nav: "Binarly"
description: "Loads Binarly's UEFI and firmware advisories from its RSS feed, by CVE or, before a CVE exists, by Binarly's own BRLY identifier."
order: 506
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://www.binarly.io/advisories/rss.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 7 * * *"
rawEndpoint: "none"
---
`binarly-rss-processor` reads the Binarly advisory feed and stores each advisory's description and link against every CVE it names, or against its `BRLY-` id when no CVE has been assigned yet. It covers firmware (UEFI, SMM drivers, bootloaders, reference implementations) that few other sources describe.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `binarly-rss-processor` |
| Image | `go-processors:binarly-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 7 * * WED` UTC, weekly on Wednesday at 07:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Binarly's research team publishes firmware vulnerability advisories at [binarly.io/advisories](https://www.binarly.io/advisories), with an RSS 2.0 feed listing every advisory (about 200 items, carrying about 160 distinct CVEs). Advisories often appear in batches, several a month, and frequently weeks or months before a CVE is assigned.

Outbound host: `www.binarly.io` (HTTPS). One request per run. Nothing is cloned.

## Licence and passthrough

The Vulnesis licensing appendix lists Binarly Advisory under vendor terms where redistribution is generally permitted with attribution; no formal licence is stated on the feed, so check the publisher's terms. Content is stored as published and tagged with the source `binarly`. The only Vulnesis-issued value is the GCVE record (`GCVE-110-BRLY-...`) created for advisories without a CVE.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids in `<description>` | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| Last segment of `<link>`, upper-cased (`BRLY-2026-042`), when no CVE | `cveMetadata.cveId` | `/v2/vuln/{identifier}`, `/v2/gcve/{year}/{month}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `<description>` | `descriptions` | `/v2/vuln/{identifier}/advisories` |
| `<link>` (else `<guid>`) | `references` (type advisory) | `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- An advisory that names one or more CVEs produces one record per CVE, each with the full advisory text. CVEs listed together are not treated as aliases of each other; they share the advisory link.
- An advisory with no CVE is stored under its `BRLY-` id and given a GCVE issuance. An advisory with neither a CVE nor a recognisable `BRLY-` id is skipped.
- Advisories are skipped when their link was already stored. Because of this, when Binarly later adds a CVE to an advisory first stored under its `BRLY-` id, the CVE is not picked up on a normal run; the record stays under the `BRLY-` id.
- The severity word at the start of the description (Critical, High, Medium, Low) is kept only in the stored raw record. No CVSS metric, CWE or affected-product rows are written: the feed carries no structured scoring or vendor list.
- If storing one CVE of an advisory fails, the advisory is still marked done and is not retried on the next run.
- Opinion: firmware bugs reach many OEM products through shared code, but the feed names no affected vendors or versions, so these records answer "what is this bug" rather than "am I affected".

## API endpoints

- `/v2/vuln/{identifier}`, `/v2/info/{identifier}`: per-source record `binarly`, by CVE or `BRLY-` id.
- `/v2/vuln/{identifier}/advisories`: the advisory text and link.
- `/v2/gcve` and `/v2/gcve/{year}/{month}`: issuances for `BRLY-` records.
- `/v2/search/vulns`: search by `BRLY-` id or title text.

**Raw endpoint:** none: each feed item is archived to the object store as JSON but not served by the API.

## Scheduling

Recommended: `0 7 * * *` (daily, 07:00 UTC). One feed request per run, and advisories already stored are skipped, so daily runs cost almost nothing and shorten the delay for batches Binarly publishes mid-week. The published schedule (weekly, Wednesday) is safe but slower.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are far more than needed. No scratch disk beyond writable `/tmp`. Network volume is under a megabyte per run. Database growth is a few hundred records in total.

## Depends on and feeds

No prerequisites. Records merge at query time with the same CVE from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/), which supply the scores and affected products Binarly's feed lacks.

## Use cases

- Read Binarly's technical write-up for a firmware CVE, or for a finding that has no CVE yet, with `vulnesis vdb vuln` or `vulnesis vdb advisories` against your vdb-api (`VULNESIS_API_URL`).
- Track new firmware research by `BRLY-` id through `/v2/gcve/{year}/{month}`.
