---
title: "CISA Vulnrichment"
nav: "CISA Vulnrichment"
description: "CISA's ADP enrichment of CVE records: SSVC decision points, CVSS, CWE and CPE data, stored as CISA- records linked to the CVE."
order: 111
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://github.com/cisagov/vulnrichment"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
`vulnrichment-git-processor` pulls CISA's Vulnrichment repository and stores each CVE record, with CISA's ADP container, as a `cisa_adp` record linked to the CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `vulnrichment-git-processor` |
| Image | `go-processors:vulnrichment-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 6 * * *` UTC, daily at 06:00 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

CISA publishes [cisagov/vulnrichment](https://github.com/cisagov/vulnrichment), a git repository of CVE JSON 5 records (one file per CVE under `{year}/{n}xxx/`). Each file holds the CNA container plus CISA's ADP container, which adds SSVC decision points (exploitation, automatable, technical impact) and, where the CNA gave none, CVSS, CWE and CPE data. CISA updates it many times a day; it holds about 170,000 files.

Outbound host: `github.com` (HTTPS git). The scratch volume is the work directory: the first run starts from the repository built into the image and then pulls; later runs pull.

## Licence and passthrough

Vulnrichment is a US government work and is published under CC0 1.0: no restriction on redistribution and no attribution duty, though crediting CISA is good practice. Records are served as-is, tagged `cisa_adp`. The Vulnesis `x_ssvc` field is computed by vdb-api from KEV, EPSS and CVSS; it is not CISA's SSVC, which appears as an `other` metric in the ADP container. Redistributing API output that includes these records needs no extra permission for the CISA content.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cveMetadata.cveId` | `cveMetadata.cveId` as `CISA-{year}-{n}`; the CVE id in `x_aliases` | `/v2/vuln/{identifier}` |
| `containers.cna.descriptions[]` | `containers.cna.descriptions[]` | `/v2/vuln/{identifier}` |
| `containers.adp[].metrics[].other` (type `ssvc`) | `containers.adp[].metrics[].other` | `/v2/vuln/{identifier}` |
| `containers.*.metrics[]` CVSS 2.0 to 4.0 | `metrics[]` | `/v2/vuln/{identifier}` |
| `containers.*.problemTypes[]` | `problemTypes[]` | `/v2/vuln/{identifier}`, `/cwe-guidance` |
| `containers.*.affected[]` vendor, product, `cpes`, `versions[]` | `affected[]` | `/v2/vuln/{identifier}/affected` |
| `containers.*.references[]` | `references[]` | `/v2/vuln/{identifier}` |
| `cveMetadata.datePublished`, `dateUpdated` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The CVE id is rewritten to `CISA-{year}-{n}` so CISA's copy does not overwrite the CVE record from the CVE list; the CVE id is linked as an alias. Look the record up by its `CISA-` id; a CVE lookup shows it in `x_aliases`. Affected-package counts fold `CISA-` ids onto the CVE.
- The run exits early when the repository head is the one it last finished. Otherwise it narrows to files changed in the last three days (all files on the first run) and skips files whose hash it already stored.
- A run stops at its time budget and reports `task.truncated`. The head is recorded only after a full walk, so an unfinished run is continued by the next one. When files fail, the head is not recorded as done: the next run walks the same head again, up to three walks in all, after which the failures wait for the next upstream change. Stored files are skipped by hash, so a repeat walk is cheap.
- A file that fails to parse or store is skipped and quarantined to the object store; the rest of the batch continues.
- No AI enrichment runs on these records.
- The CNA container is a copy of the CVE list record, so the same descriptions and references appear twice per CVE; the value is in CISA's ADP container.
- CISA enriches recent CVEs selectively, so older CVEs and many low-profile ones have no SSVC decision.

## API endpoints

- `/v2/vuln/{identifier}`: the `CISA-` record with `x_dataSource` `cisa_adp`; CISA's SSVC is an ADP metric of type `ssvc`.
- `/v2/vuln/{identifier}/affected`, `/affected-packages`: CPEs and version ranges added by CISA.
- `/v2/vuln/{identifier}/cwe-guidance`: CISA-supplied CWEs.

**Raw endpoint:** none: each stored file is archived to the object store under `cisa_adp/files/`, but no route serves it.

## Scheduling

Recommended: `0 6 * * *`, the published schedule. CISA changes the repository many times a day, so the head almost never matches and each run pulls and walks the recent changes; twice a day is reasonable if you want SSVC sooner.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap: a run still going blocks the next.

## Hardware

The published CPU and memory fit. The scratch volume must be writable and hold the working copy of about 170,000 files; allow a few GB. `/tmp` must be writable. The first install stores about 170,000 records and needs several runs to finish within the time budget; later runs touch hundreds to a few thousand.

## Depends on and feeds

- No hard prerequisite. Alias links join these records to [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and NVD records.
- Works alongside [Anchore ADP](/onprem/processors/anchore-adp-git-processor/), the other ADP source.

## Use cases

- CISA's SSVC decision points for prioritisation, read from `/v2/vuln/{identifier}` with `vulnesis vdb vuln` (CLI pointed at your vdb-api through `VULNESIS_API_URL`).
- CWE and CPE data for CVEs whose CNA supplied none, used by `/v2/vuln/{identifier}/cwe-guidance` and `vulnesis vdb affected`.
