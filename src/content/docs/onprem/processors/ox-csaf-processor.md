---
title: "Open-Xchange security advisories (CSAF)"
nav: "Open-Xchange"
description: "Imports Open-Xchange App Suite CSAF advisories per CVE, with CVSS, CWE, affected products and references."
order: 524
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://documentation.open-xchange.com/appsuite/security/advisories/csaf/index.txt"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 3 * * SAT"
rawEndpoint: "none"
---
Imports Open-Xchange's security advisories for OX App Suite and related products, one record per CVE, with the vendor's CVSS score and CWE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ox-csaf-processor` |
| Image | `go-processors:ox-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `0 3 * * SAT` UTC, weekly on Saturday at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Open-Xchange GmbH publishes CSAF 2.0 advisories (`OXAS-ADV-YYYY-NNNN`) with a plain-text `index.txt` listing each document's path. Each advisory covers one to six CVEs. Open-Xchange publishes a few advisory documents a year, usually tied to App Suite releases; the index holds under twenty documents today.

Outbound host: `documentation.open-xchange.com`. Nothing is cloned. Fetches run in a small pool of workers at about five requests a second.

## Licence and passthrough

The documents are Open-Xchange content. The Vulnesis [licensing appendix](/vdb-api/sources/licensing/) lists Open-Xchange CSAF under vendor terms where redistribution is generally permitted with attribution; check the advisory's own legal note and Open-Xchange's terms for your use. Content is served as published, tagged `open-xchange`. The CVSS v4.0 vector derived from the description is Vulnesis-derived. If you redistribute API output, attribute Open-Xchange and keep the advisory link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `vulnerabilities[].cve` (one record per CVE) | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `document.title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].notes` (description, summary, general), else `document.notes` | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| `vulnerabilities[].scores[].cvss_v3` | `containers.cna.metrics` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cwe` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}` |
| `product_status.last_affected`, `known_affected` resolved through `product_tree` | `containers.cna.affected` (`vendor` `Open-Xchange`, `product`) | `/v2/vuln/{identifier}/affected` |
| Advisory URL, `document.references`, `vulnerabilities[].references`, remediation URLs | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `tracking.initial_release_date`, `current_release_date` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The index is hashed; if it has not changed, the run exits at once.
- Each advisory is hashed and compared with the record of its first CVE; unchanged advisories are skipped.
- An index entry whose document answers 403, 404 or 410 is stored as a placeholder in state `DEFERRED`, with no title or text.
- A CVSS v4.0 vector derived by keyword rules from the description is added beside Open-Xchange's CVSS v3 score.
- No CRIT records: App Suite is customer-run software, not a cloud resource type.
- Shortcoming: `first_fixed` product statuses and the CPE strings in the product tree are not stored, so the API lists affected products but not the release that fixes them, and the products do not match by CPE.
- Shortcoming: the advisory id (`OXAS-ADV-...`) is not stored as an alias, so you cannot look a record up by it; search by CVE.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `open-xchange` under the CVE.
- [`/v2/vuln/{identifier}/affected`](/vdb-api/reference/endpoints/): Open-Xchange products.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/) and `/cwe-guidance`: text, references and CWE guidance.

**Raw endpoint:** none: advisory documents are archived to the object store but not served by the API.

## Scheduling

Recommended `0 3 * * SAT` (UTC), the published schedule; a few advisories a year need no more. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. An unchanged index costs one small request, so daily runs would be cheap.

## Hardware

The published CPU and memory fit with room to spare. Network per run is the index plus any changed advisories, well under 1 MB. Writable `/tmp` only; nothing in `/data`. Database growth: under a hundred records.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).

## Use cases

- Check whether your OX App Suite deployment is named in a CVE, with Open-Xchange's own score, using `vulnesis vdb vuln` and `vulnesis vdb affected`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Read the vendor's remediation links with `vulnesis vdb advisories`.
