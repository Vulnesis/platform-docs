---
title: "Databricks security bulletins"
nav: "Databricks"
description: "Imports Databricks Knowledge Base security bulletins for proprietary Databricks components, per CVE, with CVSS and affected and fixed versions."
order: 511
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://kb.databricks.com/sitemap.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * SAT"
rawEndpoint: "none"
---
Imports Databricks' first-party security bulletins for proprietary components such as the JDBC and ODBC drivers, which GitHub advisories do not cover.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `databricks-fetch-processor` |
| Image | `go-processors:databricks-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 6 * * SAT` UTC, weekly on Saturday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 20 min expected; stopped after 80 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Databricks publishes security bulletins as Knowledge Base articles, with no feed or API. The processor reads `kb.databricks.com/sitemap.xml`, keeps URLs whose path matches `security-bulletin-...-cve-YYYY-NNNN`, and scrapes each article's HTML: the header prelude (`Bulletin ID: DB-YYYY-NN`, publication date), the Problem, Cause and Solution sections, and the table holding CVE, affected versions, fixed versions and CVSS. Volume is very low: one or two bulletins a year, one live bulletin at the time of writing.

Outbound host: `kb.databricks.com`. Nothing is cloned. Open-source Databricks projects (MLflow, Delta and others) come through GitHub advisories instead.

## Licence and passthrough

Knowledge Base articles are Databricks content under Databricks' website terms; no open licence is stated, so check Databricks' terms before redistributing the text. Values are served as published, tagged `databricks`. The description is assembled from the article's sections, and a CVSS v4.0 vector derived from that text is Vulnesis-derived. If you redistribute API output, attribute Databricks and keep the article link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE in the URL path, other `CVE-` ids in the body | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `Bulletin ID: DB-YYYY-NN` | alias candidate | none today |
| Article title | `containers.cna.title` | `/v2/vuln/{identifier}` |
| Problem, Cause and Solution sections | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| `CVSSvN.N` table cell or prose vector | `containers.cna.metrics` (`cvssV3_1`) | `/v2/vuln/{identifier}` |
| Product from the URL slug; Affected Versions and Fixed Versions columns | `containers.cna.affected` (`vendor` `Databricks`, `versions` with `status` `affected` and `fixed`) | `/v2/vuln/{identifier}/affected` |
| Article URL, CVE record link | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `Publication Date` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- A bulletin whose URL has no CVE is never discovered.
- A multi-CVE bulletin produces one record per CVE. The CVEs are not linked to each other as aliases (co-listed CVEs are treated as a bundle).
- A bulletin URL already stored is skipped. The processor does not re-read an article after its first import, so a later edit by Databricks is not picked up.
- A page that parses but yields no CVE is set aside as a parse error.
- Shortcoming: affected and fixed versions are free text copied from the table, not structured ranges, so they display but do not drive version matching.
- Shortcoming: the Databricks bulletin id is not linked to anything, because no source publishes records under it.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `databricks` under the CVE.
- [`/v2/vuln/{identifier}/affected`](/vdb-api/reference/endpoints/): Databricks product with affected and fixed version text.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the assembled description.

**Raw endpoint:** none: upstream pages are archived to the object store but not served by the API.

## Scheduling

Recommended `0 6 * * SAT` (UTC), the published schedule. With one or two bulletins a year, weekly is plenty. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. Each run fetches the sitemap and only new bulletin pages, so extra runs cost one request each.

## Hardware

The published CPU and memory fit easily. Network per run is the sitemap (around 1,000 URLs) plus any new article. Writable `/tmp` only; nothing in `/data`. Database growth: a handful of records.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).

## Use cases

- Confirm which Databricks driver version fixes a CVE with `vulnesis vdb affected`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Read the vendor's problem and solution text with `vulnesis vdb advisories`.
