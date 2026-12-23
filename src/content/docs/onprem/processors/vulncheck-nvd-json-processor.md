---
title: "VulnCheck NVD++ backup"
nav: "VulnCheck NVD++"
description: "Loads VulnCheck's NVD 2.0 backup, NVD records with VulnCheck's backfilled CVSS and CPE data, as a second NVD opinion per CVE."
order: 104
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://api.vulncheck.com/v3/backup/nist-nvd2"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "30 8 * * *"
rawEndpoint: "none"
---
This processor downloads VulnCheck's NVD 2.0 backup and stores every changed CVE as a `vulncheck-nvd` record beside the NIST NVD record, so you can see where VulnCheck filled in a vector, CWE or CPE that NVD left empty.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `vulncheck-nvd-json-processor` |
| Image | `go-processors:vulncheck-nvd-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 8 * * *` UTC, daily at 08:30 |
| CPU and memory | 1 vCPU, 3 GiB (request and limit) |
| Run time | about 300 min expected; stopped after 1200 min |
| Required credentials | `VULNCHECK_TOKEN` |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[VulnCheck](https://vulncheck.com) publishes NVD++, a mirror of the NVD in the NVD 2.0 JSON format with VulnCheck's own corrections and backfilled CVSS and CPE data. The processor asks the backup index at `https://api.vulncheck.com/v3/backup/nist-nvd2` for the newest backup and downloads it from the pre-signed object-storage URL the index returns. The backup is one ZIP (about 470 MB) of gzipped JSON chunks covering the whole CVE corpus, around 350,000 records, and is regenerated about daily.

Egress: `api.vulncheck.com` and the download host named in the index response (a pre-signed storage URL, fetched without your token). Allow both.

## Licence and passthrough

NVD content is a US government work. The VulnCheck additions and the backup service are VulnCheck's, available to accounts under VulnCheck's terms of service, which you accept when you create the `VULNCHECK_TOKEN`. Check those terms before redistributing. Records are served as-is, tagged `vulncheck-nvd`; ATT&CK mappings, inferred CWEs and tree-sitter queries added by AI enrichment are Vulnesis-derived. If you redistribute API output, treat the `vulncheck-nvd` records as subject to VulnCheck's terms, not as public domain.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cve.id` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `cve.vulnStatus` `Rejected` | `cveMetadata.state` `REJECTED` | `/v2/vuln/{identifier}` |
| `cve.published`, `cve.lastModified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `cve.descriptions` | `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `cve.metrics.cvssMetricV31`, `V30`, `V40`, `V2` | `containers.cna.metrics` (`vectorString`, `baseScore`) | `/v2/vuln/{identifier}` |
| `cve.weaknesses` (CWE ids) | `containers.cna.problemTypes` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/cwe-guidance` |
| `cve.configurations` vulnerable `cpeMatch` | `containers.cna.affected` (vendor, product, versions) | `/v2/vuln/{identifier}/affected` |
| `cve.references` | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Chunks are walked in reverse order, the most recent CVE ids first, so recent CVEs are stored before older ones when a run runs out of time.
- A record whose bytes are unchanged since the last run is skipped without a write. If the whole backup is byte-identical to the last completed one, the run exits early. A backup is marked complete only when every chunk was read and every record stored; a run cut short reports `task.truncated` with the number of chunks left, and a record that fails is tried again on the next run.
- Only CPE matches marked vulnerable are kept; platform-only CPEs ("running on") and the AND/OR structure of NVD configurations are dropped, so vendor and product are taken from each vulnerable CPE alone. Each update replaces the record's earlier version ranges.
- A record is stored as `REJECTED` when NVD marks it so; it is not deleted.
- When AI is configured, CWE and ATT&CK inference, affected-routine and tree-sitter enrichment run once after ingest, stopping at the run's soft deadline. Without AI, records are stored and those fields stay empty.
- The backup is all-or-nothing. There is no incremental feed, so every run downloads the full archive even when a few hundred records changed.
- VulnCheck restates NVD. Where neither filled a field, both records are empty, and the two records will often disagree only on CPE detail.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `x_dataSource` `vulncheck-nvd` in the Vulnesis ADP container.
- `/v2/info/{identifier}`: `sources[].name` `vulncheck-nvd`.
- `/v2/vuln/{identifier}/affected`, `/v2/vuln/{identifier}/cwe-guidance`, `/v2/vuln/{identifier}/attack-techniques` and `/v1/vuln/{identifier}/tree-sitter` (the last two only with AI).

**Raw endpoint:** none. `/v2/raw/sources` lists `vulncheck-nvd` as a bundle archive, not retrievable per record. Each record is archived to your object store, but no route serves it.

## Scheduling

Recommended `30 8 * * *`: the backup changes about daily, and the published schedule is already right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. Running more often costs the full download each time, so there is little to gain.

## Hardware

The archive is streamed to `/tmp` and needs about 0.5 GB of scratch; chunks are decompressed in memory, which is why the task needs the published memory. A first run on an empty database stores records newest first until its soft deadline and continues on the following days; expect several runs to cover all 350,000 records. Later runs mostly hash and skip. Network per run is the full archive, about 0.5 GB.

## Depends on and feeds

- Needs nothing first. It shares the VulnCheck account with [VulnCheck KEV](/onprem/processors/vulncheck-kev-json-processor/).
- Complements [NIST NVD recent](/onprem/processors/nist-nvd-recent-json-processor/) and [NIST NVD modified](/onprem/processors/nist-nvd-modified-json-processor/).

## Use cases

- Compare NVD's and VulnCheck's scoring and CPE data for a CVE with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Give `vulnesis scan` SCA enrichment a vector and CWE for CVEs NVD has not yet analysed.
