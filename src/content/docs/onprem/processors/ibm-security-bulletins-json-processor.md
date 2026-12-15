---
title: "IBM security bulletins"
nav: "IBM"
description: "Imports IBM Support security bulletins per CVE, with the affected IBM product and IBM's severity, plus CRIT records for IBM Cloud services."
order: 518
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://www.ibm.com/support/pages/securityapp/api/site/datalist"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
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
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

IBM Support publishes security bulletins as pages under `ibm.com/support/pages/node/{nid}` and exposes a public JSON listing used by its security bulletin search. The listing returns one row per bulletin and CVE pair with the bulletin `nid`, `title`, `field_cve_id`, `field_product`, `field_oc_code` (IBM product code), a textual severity in `field_cvss_base_score` and `field_pub_date`. IBM publishes dozens of bulletins a day. The endpoint only ever returns the most recent rows (about 1,000, roughly six days); it ignores paging and date parameters.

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
- Shortcoming: IBM's listing has no CVSS vector, only a severity word. The API therefore shows a fixed representative score with a null vector, which ranks all IBM "High" items equally.
- Shortcoming: the description is the bulletin title only; the remediation text and fixed fix packs are on the IBM page, which is not fetched.
- Shortcoming: history is limited to about six days. If the processor is down longer than that, the bulletins published in the gap are never imported.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `ibm` under the CVE.
- [`/v2/vuln/{identifier}/affected`](/vdb-api/reference/endpoints/): the IBM product.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the bulletin title and link.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `ibm`, and `x_crit` on the record.

**Raw endpoint:** none: listing payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `0 7 * * *` (UTC), the published schedule. Daily keeps five days of slack inside IBM's six-day window; do not run it less often than every three days. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. Each run is one listing request and writes only changed bulletins, so twice daily is also cheap. Watch for failed runs: a week of failures loses data for good.

## Hardware

The published CPU and memory fit. One listing request of a few hundred KB per run. Writable `/tmp` only; nothing in `/data`. Database growth is steady: a few hundred CVE records a week, tens of thousands a year. A new install starts with only the last six days.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- Feeds [CRIT inference](/onprem/processors/crit-inference-processor/) with bulletins it could not classify.

## Use cases

- Find which IBM product a CVE affects, and IBM's bulletin for it, with `vulnesis vdb affected` and `vulnesis vdb advisories`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Track third-party CVEs (Java, OpenSSL, Log4j) as they land in IBM products.
