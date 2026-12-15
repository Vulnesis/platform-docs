---
title: "CNVD, China National Vulnerability Database"
nav: "CNVD"
description: "Imports China's CNVD vulnerability records, keyed on CNVD-YYYY-NNNNN ids, with their CVE cross-references kept as aliases."
order: 112
group: "Vulnerability records"
sources: ["processors.json@20b53560", "https://helga.circl.lu/vulnerability-lookup/CNVD-Dump"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 3 * * *"
rawEndpoint: "none"
---
`cnvd-git-processor` loads records from China's National Vulnerability Database (CNVD) so that `CNVD-` identifiers resolve in your VDB and can be reconciled with the CVEs they cross-reference.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cnvd-git-processor` |
| Image | `go-processors:cnvd-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 3 * * TUE` UTC, weekly on Tuesday at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

CNVD is run by CNCERT/CC. It offers no public API, so the processor reads CIRCL's git mirror of the CNVD JSON dumps, [CNVD-Dump](https://helga.circl.lu/vulnerability-lookup/CNVD-Dump). The mirror holds several hundred dump files, each containing many records, and is a rolling window rather than the full CNVD history. Its update cadence is set by CIRCL and is not documented. Records are in Chinese.

Each run makes a shallow clone of the mirror into its scratch `/data` directory. Outbound host: `helga.circl.lu`.

## Licence and passthrough

CNVD content is proprietary to its publisher and CNVD's terms prohibit bulk export. The [licensing appendix](/vdb-api/sources/licensing/) lists it under "redistribution restrictions apply". Records are served as-is, tagged with source `cnvd`; the Vulnesis enrichment container and any derived score are Vulnesis-derived. If you redistribute API output that includes CNVD records, review CNVD's terms first; internal use is the safe default.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `number` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description`, `formalWay`, `patchDescription` (or `patchName`), `discovererName` | `containers.cna.descriptions[]` (`lang` `zh`) | `/v2/vuln/{identifier}` |
| `openTime` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| `submitTime` | `cveMetadata.dateUpdated` | `/v2/vuln/{identifier}` |
| `cves.cve[].cveNumber` | aliases | `/v2/info/{identifier}`, `/v2/inputs/resolve` |
| `referenceLink`, `cves.cve[].cveUrl`, `bids.bid[].bidUrl` | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| `products.product[]` | `product`, `packageName` (vendor `cnvd`) | `/v2/vuln/{identifier}/affected` |

## Processing conditions and source shortcomings

- The record is always keyed on the CNVD number; CVE ids from the `cves` block become aliases, never the primary id. Records with no `number` are skipped.
- Each record is skipped when its content hash matches the stored copy, so unchanged records cost no writes.
- The run stops at its soft deadline (about 10% before the expected duration) and still records the upstream commit as processed, so dump files it did not reach are not revisited until the mirror changes again.
- When a previous run exists, only files changed in the last three days are read. On a fresh shallow clone the processor cannot diff history: if the newest upstream commit is under three days old the run finds no files and exits without work; otherwise it reads every file and relies on the content hash.
- No AI enrichment runs for this source.
- Shortcoming: CNVD publishes a Chinese severity label (`serverity`: 低, 中, 高, 超危) and no CVSS vector. The label is not carried into `metrics`, so CNVD records have no severity in the API, and the description-derived Vulnesis score, which matches English keywords, rarely fires on Chinese text.
- Shortcoming: product names are free text with no version ranges, so CNVD rows never match a package version in a scan.

## API endpoints

- `/v2/vuln/{identifier}` with a `CNVD-` id returns the record; the Vulnesis container carries `x_dataSource` `cnvd`.
- `/v2/info/{identifier}` lists `cnvd` among the sources and the CVE aliases.
- `/v2/vuln/{identifier}/affected` returns the product strings.

**Raw endpoint:** none: dump files that produced writes are archived to the object store but not served by the API.

## Scheduling

Recommended `0 3 * * *` (UTC). Because a run only does work once the newest upstream commit is more than three days old, daily runs pick that window up sooner than the published weekly schedule. An unchanged mirror exits right after the clone, so the extra runs cost one clone each. In a fork of onprem-k3s, change the schedule where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap: a run still going blocks the next.

## Hardware

The published CPU and memory fit; one dump file is held in memory at a time. Allow writable `/tmp` and `/data` with room for the clone, which is the main network transfer of each run. The first run loads every record in the mirror (tens of thousands) and may hit the soft deadline; give the first run a larger expected duration so it completes, since a truncated run is not resumed.

## Depends on and feeds

No prerequisites. CNVD aliases join records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) when that processor is enabled.

## Use cases

- Resolve a `CNVD-` identifier from a Chinese-market report to the CVEs it covers with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- See products named by CNVD that the CVE record omits, through `/v2/vuln/{identifier}/affected` and `vulnesis vdb affected`.
