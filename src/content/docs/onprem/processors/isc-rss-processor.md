---
title: "ISC security advisories (BIND, Kea, DHCP, Stork)"
nav: "ISC"
description: "Imports Internet Systems Consortium security advisories for BIND, Kea, ISC DHCP and Stork from the ISC knowledge-base RSS feed."
order: 619
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://kb.isc.org/v1/rss/en"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 11 * * *"
rawEndpoint: "none"
---
`isc-rss-processor` reads the Internet Systems Consortium knowledge-base feed and stores each security advisory for BIND, Kea, ISC DHCP or Stork as an `isc` record under a Vulnesis-minted `ISC-YYYY-NNNN` id, with the CVEs it names as aliases.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `isc-rss-processor` |
| Image | `go-processors:isc-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `30 11 * * *` UTC, daily at 11:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

ISC (Internet Systems Consortium, not the SANS Internet Storm Center) maintains BIND 9, Kea, ISC DHCP and Stork, and publishes a security advisory in its knowledge base for each CVE it fixes. The feed at [kb.isc.org/v1/rss/en](https://kb.isc.org/v1/rss/en) is RSS 2.0 and mixes advisories with general articles. ISC releases advisories a few times a year, usually in batches alongside BIND maintenance releases.

Outbound host: `kb.isc.org` (HTTPS). Nothing is cloned.

## Licence and passthrough

The Vulnesis licensing appendix lists ISC advisories under vendor terms where redistribution is generally permitted with attribution; check the publisher's terms for your use. Titles, descriptions and links are served as published, tagged `isc`. Vulnesis-derived content: the `ISC-YYYY-NNNN` and `GCVE-110-ISC-...` ids and the product name taken from the article category. If you redistribute API output, attribute ISC.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Number at the end of `link`, year of `pubDate` | `cveMetadata.cveId` `ISC-YYYY-NNNN` | `/v2/vuln/{identifier}`, `/v2/gcve/{year}/{month}` |
| CVE ids in `title` and `description` | `aliases` | `/v2/info/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description` | `descriptions[]` with `lang` `en` | `/v2/vuln/{identifier}/advisories` |
| `category` (BIND, Kea, Stork, DHCP) | `affected[].vendor` `ISC`, `affected[].product` | `/v2/vuln/{identifier}/affected` |
| `link` | `references[].url` | `/v2/vuln/{identifier}/advisories` |
| `pubDate` | `datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Feed items that mention no CVE id are treated as general articles and skipped.
- One record is stored per advisory, under the minted id; the CVEs are aliases, so a CVE lookup reaches the ISC record through the alias. The minted id is also recorded as a GCVE issuance with aliases to the CVEs and to ISC's own article id.
- The number in the minted id is the trailing number of the article URL. URLs that end in a word rather than a number produce sequence `0000`, so two such articles in the same year share an id and the later one overwrites the earlier.
- An advisory is reprocessed only when its content hash changes.
- The product is recognised from the category text only for BIND, Kea, Stork and DHCP; other categories store no affected row. No affected or fixed versions are stored, though the advisories state them in prose.
- No CVSS metrics are stored, even where the advisory prints a score, and no derived CVSS v4.0 vector is added for this source.
- Only items in the current feed are read; there is no back-catalogue fetch.
- No AI calls are made, although the manifest passes AI settings to the task.
- Opinion: ISC's own CVE records (ISC is a CNA) reach the database through [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) with structured versions and CVSS; this source adds the advisory text and link, not structured data.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `containers.adp[].x_dataSource` `isc`; `ISC-...` ids work as `{identifier}`, and CVE ids resolve through the alias.
- `/v2/info/{identifier}`: `sources[].name` includes `isc`.
- `/v2/vuln/{identifier}/advisories`: the advisory `descriptions` and `references`.
- `/v2/vuln/{identifier}/affected`: an `ISC` vendor row with the product name, no versions.
- `/v2/gcve/{year}/{month}`: minted `GCVE-110-ISC-...` issuances.

**Raw endpoint:** none: each advisory as parsed is archived to the object store but not served by the API.

## Scheduling

Recommended: `30 11 * * *` (UTC). ISC publishes a few times a year, so daily is ample; the published schedule is already right. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap. Unchanged advisories are skipped after one feed download, so extra runs cost almost nothing.

## Hardware

The published CPU and memory are far more than needed. No scratch disk beyond a writable `/tmp`. Each run downloads one small feed. The database gains a handful of records a year.

## Depends on and feeds

No other processor has to run first. The CVE aliases tie these records to the CVE records from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and the NVD processors. No other processor consumes this output.

## Use cases

- Find ISC's own advisory text and workaround notes for a BIND or Kea CVE: `vulnesis vdb advisories <CVE>` with `VULNESIS_API_URL` set to your vdb-api.
- List BIND, Kea and DHCP advisories by their `ISC-...` ids for DNS and DHCP infrastructure reviews.
- In Vulnesis's hosted Resolve Platform, these records appear in Lookup search and the advisories view.
