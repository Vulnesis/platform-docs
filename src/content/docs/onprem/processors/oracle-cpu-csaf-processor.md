---
title: "Oracle Critical Patch Update advisories (CSAF)"
nav: "Oracle CPU"
description: "Imports Oracle Critical Patch Update CSAF documents per vulnerability, with CVSS, CWE, affected and fixed products and CRIT records for Oracle Cloud."
order: 522
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://www.oracle.com/security-alerts/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 14 * * WED"
rawEndpoint: "none"
---
Imports Oracle's quarterly Critical Patch Updates (CPU), one record per Oracle bug, linked to the CVE, with Oracle's CVSS scores and the products affected and fixed, and records which Oracle Cloud and SaaS services are affected.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `oracle-cpu-csaf-processor` |
| Image | `go-processors:oracle-cpu-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `0 14 * * SUN` UTC, weekly on Sunday at 14:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Oracle publishes a Critical Patch Update on the third Tuesday of January, April, July and October, as an HTML page (`cpu{month}{year}.html`) and, since April 2022, a CSAF 2.0 JSON document beside it. Each CPU covers several hundred vulnerabilities across Database, Fusion Middleware, Java SE, MySQL, E-Business Suite, the SaaS applications and more. The processor builds the list of CPUs from January 2022 to today, fetches each CPU's HTML and CSAF, and reads one record per CSAF vulnerability; the HTML adds Oracle's per-bug notes.

Outbound host: `www.oracle.com`. Nothing is cloned.

## Licence and passthrough

CPU documents are Oracle content under Oracle's website terms of use; no open licence is stated, so check Oracle's terms before redistributing. Text, scores and product names are served as published, tagged `oracle`. CRIT records are Vulnesis-derived. If you redistribute API output, attribute Oracle and keep the CPU link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `vulnerabilities[].ids[]` where `system_name` is `Oracle Bug ID` | `cveMetadata.cveId` (`OSA-{bugId}`) | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cve`; other bug ids as `OSA-` ids | `x_aliases` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].notes` (description, summary, details); HTML notes cell | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| `vulnerabilities[].scores[].cvss_v3`, `cvss_v2` | `containers.cna.metrics` (`cvssV3_1`, `cvssV2_0`) | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cwes` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}` |
| `product_status.known_affected`, `fixed` resolved through `product_tree` | `containers.cna.affected` (`vendor` `Oracle`, `product`, status `affected` or `fixed`) | `/v2/vuln/{identifier}/affected` |
| CPU page anchor `#{bugId}`, `vulnerabilities[].references` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `document.tracking.current_release_date` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| Oracle Cloud and SaaS products in `product_tree` | `x_crit`; CRIT records | `/v2/crit/lookup/...` |

## Processing conditions and source shortcomings

- Each CPU is hashed from its HTML and CSAF; an unchanged CPU is skipped as a whole.
- A vulnerability with neither a bug id nor a CVE is skipped. One with a CVE but no bug id gets `OSA-{cve number}-{month}{year}`.
- CVE to `OSA-` links are stored with the CVE as primary, so a CVE record lists the Oracle bug ids in `x_aliases`. Secondary bug ids that are not the primary of any vulnerability get bare placeholder records under `oracle`.
- CRIT staging is on in the published command: one record per CVE, matched Oracle Cloud or SaaS service and CSAF status (`fixed`, `affected`, `not_affected`). On-premises products (Database, WebLogic, Java SE, Solaris, Oracle Linux, MySQL) produce no CRIT record.
- CPUs before April 2022 (HTML only) are not imported on the published command.
- Shortcoming: affected and fixed entries are product names as Oracle names them in the CSAF product tree, often with versions embedded, not structured version ranges, so they display but do not drive version matching.
- Shortcoming: the publication date is the CPU's latest revision date, so a CPU revised weeks later moves all its vulnerabilities' dates.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `oracle` under the `OSA-` id; the CVE record lists it in `x_aliases`.
- [`/v2/vuln/{identifier}/affected`](/vdb-api/reference/endpoints/) and `/advisories` for the `OSA-` id.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `oracle`, and `x_crit` on the CVE record.

**Raw endpoint:** none: CSAF documents are archived to the object store, once per CPU, but not served by the API.

## Scheduling

Recommended `0 14 * * WED` (UTC): the morning after the third-Tuesday release, so a new CPU lands within a day. The published Sunday run picks it up five days later. Oracle also publishes out-of-band Security Alerts, which this processor does not read. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. Every run re-downloads every CPU from 2022 to check its hash; only changed CPUs are written.

## Hardware

The published CPU and memory (larger than most vendor processors) fit; each CPU's CSAF document covers hundreds of vulnerabilities and is parsed whole. Network per run is the HTML and CSAF of every CPU since 2022, tens of MB. Writable `/tmp` only; nothing in `/data`. The first run writes a few thousand vulnerability records plus product and alias rows; each new CPU adds several hundred.

## Depends on and feeds

- CVE aliases connect to CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- Feeds [CRIT inference](/onprem/processors/crit-inference-processor/) with cloud products it could not classify.

## Use cases

- Find the Oracle bug, CVSS score and affected product releases for a CVE with `vulnesis vdb vuln` and `vulnesis vdb affected`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Tell Oracle Cloud and SaaS users whether a CPU item needs action on their side, from the CRIT record.
