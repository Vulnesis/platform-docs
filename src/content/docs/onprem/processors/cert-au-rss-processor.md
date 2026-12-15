---
title: "AUSCERT security bulletins"
nav: "AUSCERT"
description: "AUSCERT External Security Bulletins (ESB-YYYY.NNNN) redistributing vendor advisories, with CVE links, CVSS vector, product and original bulletin."
order: 603
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://portal.auscert.org.au/rss/bulletins/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6,18 * * *"
rawEndpoint: "none"
---
`cert-au-rss-processor` reads AUSCERT's bulletin feed and stores each External Security Bulletin as an `ESB-` record, linked to every CVE it lists and to the vendor advisory it redistributes.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-au-rss-processor` |
| Image | `go-processors:cert-au-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 6 * * *` UTC, daily at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

AUSCERT, the Australian CERT run from the University of Queensland, republishes vendor advisories (Red Hat, Ubuntu, SUSE, Debian, Cisco, Microsoft and many others) as External Security Bulletins with a standard summary: product, publisher, operating system, resolution, CVE names, original bulletin link, and the highest CVSS and EPSS among the CVEs. The [RSS feed](https://portal.auscert.org.au/rss/bulletins/) carries the 100 most recent bulletins as preformatted text. AUSCERT issues dozens of bulletins a day, so the window covers only a few days.

Outbound host: `portal.auscert.org.au`. One request per run. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists AUSCERT as membership-based. The bulletin feed read here is public, but AUSCERT's bulletins carry its own terms: check the publisher's terms before redistributing bulletin text. Content is served as published, tagged `cert-au`. Vulnesis-derived parts: the severity band computed from the score, and a CVSS v4.0 vector computed from the bulletin text. Each bulletin's original vendor advisory is kept as a reference so you can cite the vendor directly.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `ESB-YYYY.NNNN` from the header | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| bulletin text | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `CVE Names` | `x_aliases` | `/v2/vuln/{identifier}` |
| `CVSS (Max)` score and vector | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `Product`, `Publisher` | `containers.cna.affected[].product`, `vendor` | `/v2/vuln/{identifier}/affected` |
| bulletin `<link>`, `Original Bulletin` URL | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Bulletins that list no CVE, or have no ESB id, are skipped.
- A bulletin is reprocessed only when its guid, title or date changes.
- Every listed CVE is written as an alias, but only to CVEs that already have a record from another source.
- `EPSS (Max)` and the CVSS source name are kept only in the archived bulletin, not as API fields.
- Opinion: the CVSS vector belongs to the single highest-scoring CVE, yet it sits on a bulletin that may list hundreds of CVEs; read it as the bulletin's worst case. Large redistribution bulletins (some list over a thousand CVEs) add a matching number of alias links, which makes these CVEs' `x_aliases` long. The window is short enough that a day of downtime can lose bulletins for good.

## API endpoints

- `/v2/vuln/{identifier}` with `ESB-YYYY.NNNN` returns the bulletin (`x_dataSource` `cert-au`); each CVE's record lists the ESBs covering it in `x_aliases`.
- `/v2/vuln/{identifier}/affected` with the ESB id lists the product and publisher.
- `/v2/identifiers` with `prefix=ESB-` and `/v2/gcve` with `source=cert-au` list bulletins.

**Raw endpoint:** none: parsed bulletins are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6,18 * * *`. At dozens of bulletins a day, a 100-item window spans only two to four days, so a second daily run protects against a missed run or a busy day; a run is one request and stored bulletins are skipped. The published once-daily schedule works while nothing fails. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit. Network per run is one feed of a few megabytes. No writes to `/tmp` or `/data`. The source grows by thousands of records a year, and its alias links grow much faster: expect it to be one of the larger contributors to alias data.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) or the [NVD processors](/onprem/processors/nist-nvd-recent-json-processor/) first: CVE links are only written to existing CVE records, and this processor does not revisit a bulletin to add them later.
- No other processor consumes this output.

## Use cases

- Trace a CVE to every distribution or vendor advisory AUSCERT has redistributed for it, with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Follow the `Original Bulletin` reference to the vendor's own fix.
- In Vulnesis's hosted Resolve Platform, the bulletins are found through Lookup search.
