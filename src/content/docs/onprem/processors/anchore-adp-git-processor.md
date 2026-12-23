---
title: "Anchore ADP CVE data enrichment"
nav: "Anchore ADP"
description: "Anchore's CPE and version-range enrichment for recent CVEs, often available before NVD analysis, stored as ANCHORE- records."
order: 110
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://github.com/anchore/cve-data-enrichment"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 7 * * *"
rawEndpoint: "none"
---
`anchore-adp-git-processor` clones Anchore's CVE enrichment repository and stores each record as an `anchore_adp` record, giving CPEs and version ranges for CVEs that NVD has not analysed yet.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `anchore-adp-git-processor` |
| Image | `go-processors:anchore-adp-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 7 * * *` UTC, daily at 07:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Anchore publishes [anchore/cve-data-enrichment](https://github.com/anchore/cve-data-enrichment), a git repository with one JSON file per CVE under `data/anchore/{year}/`. Each file has an `additionalMetadata` block (CVE id, description, references, upstream dates) and an `adp` block with affected products, CPEs and version ranges. It is not a CVE JSON 5 record. The repository holds about 20,000 files (about 90 MB) and changes most days.

Outbound host: `github.com` (HTTPS git). The scratch volume is the work directory: the first run clones a shallow copy and later runs pull. The image carries no data.

## Licence and passthrough

The repository is published openly on GitHub; the Vulnesis licensing appendix lists Anchore ADP without a stated licence. Check the repository's LICENSE file before redistributing. Records are served as-is, tagged `anchore_adp`. Fields added by Vulnesis (`x_` fields in the Vulnesis ADP container) are not Anchore content. If you redistribute API output, Anchore's terms apply to these records.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `additionalMetadata.cveId` | `cveMetadata.cveId` as `ANCHORE-{year}-{n}`; the CVE id in `x_aliases` | `/v2/vuln/{identifier}` |
| `additionalMetadata.description` | `title`, `descriptions[].value` | `/v2/vuln/{identifier}` |
| `additionalMetadata.references[]` | `references[]` | `/v2/vuln/{identifier}` |
| `additionalMetadata.upstream.datePublished`, `dateUpdated` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `adp.affected[].vendor`, `.product` | `affected[].vendor`, `affected[].product` | `/v2/vuln/{identifier}/affected` |
| `adp.affected[].cpes[]` | matched by the `cpe` query parameter | `/v2/vuln/{identifier}/affected` |
| `adp.affected[].versions[]` `version`, `lessThan`, `lessThanOrEqual`, `status` | `affected[].versions[]` | `/v2/vuln/{identifier}/affected`, `/fixes/registry` |

## Processing conditions and source shortcomings

- The CVE id is rewritten to `ANCHORE-{year}-{n}` so Anchore's view does not overwrite the CNA record; the CVE id is linked as an alias. Look the record up by its `ANCHORE-` id; a CVE lookup shows it in `x_aliases`. Affected-package counts fold `ANCHORE-` ids onto the CVE so one vulnerability is counted once.
- The run exits early when the repository head is the one it processed last time. Otherwise it narrows to files changed in the last three days (all files on the first run), then skips files whose hash it has already stored. When files fail, the head is not recorded as done: the next run walks the same head again, up to three walks in all, after which the failures wait for the next upstream change. Stored files are skipped by hash, so a repeat walk is cheap. A run cut short reports `task.truncated` and leaves the head unrecorded, so the next run continues.
- Each record's version list replaces the earlier copy, so a corrected range does not leave the old one behind.
- A missing `datePublished` falls back to `dateUpdated`, then to the year in the CVE id.
- The title is the description cut to 500 characters.
- No AI enrichment runs on these records.
- Anchore gives no scores, CWE or CNA container, only applicability data, so the record is useful alongside the CVE record, not on its own.
- Coverage is selective: Anchore enriches CVEs relevant to its scanners, mostly open source and container content, not every CVE.

## API endpoints

- `/v2/vuln/{identifier}`: the `ANCHORE-` record, with `x_dataSource` `anchore_adp`.
- `/v2/vuln/{identifier}/affected`, `/affected-packages`, `/fixes/registry`: version ranges and CPEs.
- `/v2/sources`: lists Anchore ADP.

**Raw endpoint:** none: each stored file is archived to the object store under `anchore_adp/files/`, but no route serves it.

## Scheduling

Recommended: `0 7 * * *`, the published schedule. The repository changes about daily; an unchanged head exits within seconds of the pull, so running more often costs one pull per run.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit. The scratch volume must be writable and hold the working copy, about 100 MB; `/tmp` must be writable. The first run downloads the shallow clone (tens of MB). The first run stores about 20,000 records; later runs touch tens to hundreds.

## Depends on and feeds

- No hard prerequisite. The alias links join these records to the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and NVD.
- Works alongside [CISA Vulnrichment](/onprem/processors/vulnrichment-git-processor/), the other ADP source.

## Use cases

- Version ranges for recent CVEs that NVD has not analysed, so `vulnesis scan` (with `VULNESIS_API_URL` set to your vdb-api) can match them earlier.
- CPE-based matching for software inventories through `/v2/vuln/{identifier}/affected` and `vulnesis vdb affected`.
