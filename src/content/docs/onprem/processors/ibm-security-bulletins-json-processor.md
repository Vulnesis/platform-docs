---
title: "IBM security bulletins"
nav: "IBM"
description: "Imports IBM Support security bulletins per CVE, with the affected IBM product and IBM's severity, plus CRIT records for IBM Cloud services."
order: 518
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://www.ibm.com/support/pages/securityapp/api/site/datalist"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 7 * * *"
rawEndpoint: "none"
---
Imports IBM's security bulletins, which tell IBM customers which IBM product (Db2, WebSphere, MQ, QRadar, Cloud Paks and hundreds more) is affected by a CVE, including the many third-party CVEs IBM ships in its products.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ibm-security-bulletins-json-processor` |
| Image | `go-processors:ibm-security-bulletins-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 7 * * *` UTC, daily at 07:00 |
| CPU and memory | 0.5 vCPU, 2 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

IBM Support publishes security bulletins as pages under `ibm.com/support/pages/node/{nid}` and exposes a public JSON listing used by its security bulletin search. The listing returns one row per bulletin and CVE pair with the bulletin `nid`, `title`, `field_cve_id`, `field_product`, `field_oc_code` (IBM product code), a textual severity in `field_cvss_base_score` and `field_pub_date`. IBM publishes dozens of bulletins a day. The endpoint only ever returns the most recent rows (about 1,000, roughly six days); it ignores paging and date parameters. The listing also names every CVE any bulletin covers; for each one without an IBM record the processor asks IBM Support search (`/support/pages/securityapp/api/search`), which reaches the whole history.

Outbound host: `www.ibm.com`. Nothing is cloned.

## Licence and passthrough

The bulletins are IBM content under IBM's website terms of use; no open licence is stated, so check IBM's terms before redistributing. Titles, product names and dates are served as published, tagged `ibm`. The numeric score is a Vulnesis stand-in for IBM's severity word, and CRIT records are Vulnesis-derived. If you redistribute API output, attribute IBM and keep the bulletin link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `field_cve_id` (one record per CVE); `IBM-{nid}` when a bulletin has none | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` and `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `field_cvss_base_score` (Critical, High, Medium, Low) | `containers.cna.metrics` `cvssV3_1` with score 9.0, 7.5, 5.5 or 3.5 and no vector | `/v2/vuln/{identifier}` |
| `field_product` | `containers.cna.affected` (`vendor`, `product`) | `/v2/vuln/{identifier}/affected` |
| `nid` | `containers.cna.references` (`https://www.ibm.com/support/pages/node/{nid}`) | `/v2/vuln/{identifier}` |
| `field_x_force_url` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `field_pub_date` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `field_oc_code`, `field_product` | `x_crit`; CRIT records for IBM Cloud and SaaS products | `/v2/crit/lookup/...` |

## Processing conditions and source shortcomings

- Rows are grouped by bulletin `nid`. Each bulletin is hashed from its id, title, date and CVE list; unchanged bulletins are skipped.
- One record per CVE under `ibm`. When a later bulletin names the same CVE, it replaces the earlier bulletin's title, product and link on that record.
- CVEs listed in the same bulletin are not linked to each other: co-listed CVEs are treated as a bundle of separate bugs, not as aliases.
- CRIT staging is on in the published command: product codes and names are matched to IBM services; cloud-managed ones are marked automatic, on-premises ones version updates. Bulletins with no mapped product are offered to CRIT inference.
- IBM's listing has no CVSS vector, only a severity word. The API therefore shows a fixed representative score with a null vector, which ranks all IBM "High" items equally.
- The description is the bulletin title only; the remediation text and fixed fix packs are on the IBM page, which is not fetched.
- History comes from the search pass: missing CVEs newest first, one request every two seconds at most, continuing after the last CVE that got an answer. The newest bulletin gives the title and date; every bulletin naming the CVE gives a reference and an affected product. No CRIT candidates are staged from history. Five failures in a row end the pass.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `ibm` under the CVE.
- [`/v2/vuln/{identifier}/affected`](/vdb-api/reference/endpoints/): the IBM product.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the bulletin title and link.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `ibm`, and `x_crit` on the record.

**Raw endpoint:** none: listing payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `0 7 * * *` (UTC), the published schedule. Daily keeps the listing well inside IBM's six-day window, and the search pass picks up any bulletin that falls out of it. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping. Each run is one listing request plus history lookups in the time left, and writes only changed bulletins.

## Hardware

The published 0.5 vCPU and 2 GiB are sized for reading the full listing answer; keep them. One listing request per run, then up to one search request every two seconds. Writable `/tmp` only. Database growth is steady: a few hundred CVE records a week, tens of thousands a year. A new install fills its history through the search pass, a few hundred CVEs a day.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- Feeds [CRIT inference](/onprem/processors/crit-inference-processor/) with bulletins it could not classify.

## Use cases

- Find which IBM product a CVE affects, and IBM's bulletin for it, with `vulnesis vdb affected` and `vulnesis vdb advisories`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Track third-party CVEs (Java, OpenSSL, Log4j) as they land in IBM products.
