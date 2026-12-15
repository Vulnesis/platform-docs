---
title: "NCSC-FI vulnerability summaries, alerts and notices (Finland)"
nav: "NCSC-FI"
description: "Imports Finnish NCSC vulnerability summaries per CVE, and its alerts and notices in Finnish and English under minted CERTFI ids."
order: 617
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://www.kyberturvallisuuskeskus.fi/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6,18 * * *"
rawEndpoint: "none"
---
`ncsc-fi-rss-processor` reads five RSS feeds from the Finnish National Cyber Security Centre (Kyberturvallisuuskeskus, part of Traficom): its vulnerability summaries become `ncsc-fi` records per CVE, and its alerts and notices become records under Vulnesis-minted `CERTFI-YYYY-NNNN` ids.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ncsc-fi-rss-processor` |
| Image | `go-processors:ncsc-fi-rss-processor-<commit>` from your registry |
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

NCSC-FI publishes three kinds of content as RSS 2.0, see [kyberturvallisuuskeskus.fi](https://www.kyberturvallisuuskeskus.fi/):

- Vulnerability summaries (`vulns.xml`, English): a few items at a time, each a semi-structured text block with classification, CVE list, per-CVE CVSS vectors and CWE, and an "Affected Products" list.
- Alerts (feed 401) and notices (feed 400), each in a Finnish and an English edition: about a dozen and about 25 recent items, narrative text.

New items appear most working days. Outbound host: `www.kyberturvallisuuskeskus.fi` (HTTPS). Nothing is cloned.

## Licence and passthrough

The Vulnesis licensing appendix lists NCSC-FI under vendor terms where redistribution is generally permitted with attribution; check the publisher's terms for your use. Text, CVSS vectors, CWE and product names are served as published, tagged `ncsc-fi`. Vulnesis-derived content: the `CERTFI-...` and `GCVE-110-CERTFI-...` ids, vendor names guessed from product strings, severities computed from scores, and a CVSS v4.0 vector derived from the description by fixed rules. If you redistribute API output, attribute NCSC-FI.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `CVEs:` header and CVE ids in the body (`vulns.xml`) | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| Alert or notice `link` | `cveMetadata.cveId` `CERTFI-YYYY-NNNN` | `/v2/vuln/{identifier}`, `/v2/gcve/{year}/{month}` |
| CVE ids in an alert or notice | `aliases` | `/v2/info/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description` (Finnish and English editions merged) | `descriptions[]` with `lang` `en`, `fi` | `/v2/vuln/{identifier}/advisories` |
| Per-CVE `CVSS:x.y/...` vector and Base Score | `metrics[].cvssV4_0`, `cvssV3_1`, `cvssV3_0`, `cvssV2_0` | `/v2/vuln/{identifier}` |
| Per-CVE `CWE-n` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/cwe-guidance` |
| "Affected Products" lines | `affected[].vendor`, `product`, `versions[].lessThanOrEqual` | `/v2/vuln/{identifier}/affected` |
| `link` | `references[].url` | `/v2/vuln/{identifier}/advisories` |
| `pubDate` | `datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Summaries without a CVE are skipped. A summary naming several CVEs creates one record per CVE, aliased to the others; CVSS and CWE are attached to the CVE whose detail block they appear in.
- Alerts and notices always get a minted id, one per article URL, reused on later runs. Finnish and English editions are paired by URL; an English item with no Finnish partner becomes its own record.
- An item is reprocessed only when its content hash changes.
- Affected versions are cut from text such as "(Version 10.1.85 and earlier)" and stored as an upper bound including any trailing words, so the bound is often not a clean version string. Vendor names come from a short keyword list (Cisco, Fortinet, Ubiquiti and others) or, failing that, the first word of the product string.
- Only the items currently in each feed are read; there is no back-catalogue fetch.
- Sequence numbers for minted ids are continued for the current and previous year only.
- No AI calls are made, although the manifest passes AI settings to the task.
- Opinion: the summaries are free text in a stable layout; a layout change on the NCSC-FI side drops CVSS, CWE or products without any error.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `containers.adp[].x_dataSource` `ncsc-fi`; `CERTFI-...` ids work as `{identifier}`.
- `/v2/info/{identifier}`: `sources[].name` includes `ncsc-fi`.
- `/v2/vuln/{identifier}/advisories`: English and Finnish `descriptions` and the NCSC-FI `references`.
- `/v2/vuln/{identifier}/affected`: product rows from the summaries.
- `/v2/vuln/{identifier}/cwe-guidance`: uses the CWE from the summaries.
- `/v2/gcve/{year}/{month}`: minted `GCVE-110-CERTFI-...` issuances.

**Raw endpoint:** none: each item as parsed is archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6,18 * * *` (UTC). The summary feed is short and rolls daily, so two runs a day keep items from scrolling out unseen; the published daily schedule usually suffices. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap. Unchanged items are skipped after five small downloads, so extra runs cost little.

## Hardware

The published CPU and memory are far more than needed. No scratch disk beyond a writable `/tmp`. Each run downloads five small feeds. The database gains a few records a day.

## Depends on and feeds

No other processor has to run first. CVE records from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and the NVD processors sit beside these under the same CVE id. No other processor consumes this output.

## Use cases

- Follow Finnish national alerts and notices, including ones without a CVE, by their `CERTFI-...` ids.
- Use NCSC-FI's per-CVE CVSS and CWE as a second opinion: `vulnesis vdb vuln <CVE>` and `vulnesis vdb cwe guidance <CVE>` with `VULNESIS_API_URL` set to your vdb-api.
- In Vulnesis's hosted Resolve Platform, these records appear in Lookup search and the advisories view.
