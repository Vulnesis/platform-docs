---
title: "Open-Xchange security advisories (CSAF)"
nav: "Open-Xchange"
description: "Imports Open-Xchange App Suite CSAF advisories per CVE, with CVSS, CWE, affected products and references."
order: 524
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://documentation.open-xchange.com/appsuite/security/advisories/csaf/changes.csv"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "31 Dec 2026"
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
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `6ca6c55edd09`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Open-Xchange GmbH publishes CSAF 2.0 advisories (`OXAS-ADV-YYYY-NNNN`) with a `changes.csv` listing each document's path and change time. Each advisory covers one to six CVEs. Open-Xchange publishes a few advisory documents a year, usually tied to App Suite releases; the index holds under twenty documents.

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

- An advisory is downloaded only when it has not been read since its last change; a run with nothing due exits at once. Nothing is written when every CVE of an advisory is already stored with its hash.
- Due advisories are read newest change first. A run cut short reports `task.truncated` with the number left, and the next run continues with those. An advisory that cannot be read or stored is tried again on the next run, then after 2, 4, 8 and 16 days, then every 30, without blocking the others.
- A listed document that answers 403, 404 or 410 is stored as a placeholder in state `DEFERRED`, with no title or text. It is tried again later; an advisory already stored with content keeps it.
- A CVSS v4.0 vector derived by keyword rules from the description is added beside Open-Xchange's CVSS v3 score.
- No CRIT records: App Suite is customer-run software, not a cloud resource type.
- `first_fixed` product statuses and the CPE strings in the product tree are not stored, so the API lists affected products but not the release that fixes them, and the products do not match by CPE.
- The advisory id (`OXAS-ADV-...`) is not stored as an alias, so you cannot look a record up by it; search by CVE.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `open-xchange` under the CVE.
- [`/v2/vuln/{identifier}/affected`](/vdb-api/reference/endpoints/): Open-Xchange products.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/) and `/cwe-guidance`: text, references and CWE guidance.

**Raw endpoint:** none: advisory documents are archived to the object store but not served by the API.

## Scheduling

Recommended `0 3 * * SAT` (UTC), the published schedule; a few advisories a year need no more. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping. A run with nothing due costs one small request, so daily runs would be cheap.

`--queue-mb` (default 64) bounds the fetched documents that wait to be stored; see [Memory](/onprem/components/processors/#memory).

## Hardware

The published CPU and memory fit with room to spare. Network per run is `changes.csv` plus any changed advisories, well under 1 MB. Writable `/tmp` only. Database growth: under a hundred records.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).

## Use cases

- Check whether your OX App Suite deployment is named in a CVE, with Open-Xchange's own score, using `vulnesis vdb vuln` and `vulnesis vdb affected`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Read the vendor's remediation links with `vulnesis vdb advisories`.
