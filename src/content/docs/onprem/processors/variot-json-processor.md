---
title: "VARIoT IoT vulnerability and exploit database"
nav: "VARIoT"
description: "Daily IoT vulnerability records and exploit entries from the VARIoT API, linked to CVEs, with IoT vendor and model names."
order: 108
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://www.variotdbs.pl/"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 6,18 * * *"
rawEndpoint: "none"
---
`variot-json-processor` pulls the vulnerability and exploit records that changed in VARIoT since the last window it finished and stores them as `variot` records, with exploit entries linked to their CVEs.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `variot-json-processor` |
| Image | `go-processors:variot-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 6 * * *` UTC, daily at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | `VARIOT_API_TOKEN` |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

VARIoT (Vulnerabilities and Attacks Repository for IoT) is an EU-funded database run from Poland at [variotdbs.pl](https://www.variotdbs.pl/). It aggregates IoT-relevant vulnerabilities from national databases (JVN, CNVD, NVD and others) and exploit archives, and adds IoT vendor and model names. It publishes a paginated JSON API with two collections, vulnerabilities and exploits, updated daily. The processor needs an API token from a free VARIoT account (`VARIOT_API_TOKEN`); without it, onprem-k3s applies the CronJob suspended.

Outbound host: `www.variotdbs.pl` (HTTPS). Nothing is cloned and no scratch disk is used beyond `/tmp`.

## Licence and passthrough

VARIoT data is published under CC BY-NC-SA 4.0: attribution is required, commercial redistribution is not permitted and derivatives must carry the same licence. Check the publisher's terms for your use. Vulnesis serves the records as-is, tagged `variot`. Fields added by Vulnesis (EPSS, SSVC, CESS, KEV status and other `x_` fields in the Vulnesis ADP container) are not VARIoT content. If you redistribute API output that includes `variot` records, the non-commercial condition travels with them.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cve` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `title.data` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description.data` | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}` |
| `cvss.data[]` (v2, v3) | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `problemtype_data.data[].problemtype` | `containers.cna.problemTypes[]` | `/v2/vuln/{identifier}` |
| `affected_products.data[]` vendor, model | `affected[].vendor`, `affected[].product` | `/v2/vuln/{identifier}/affected` |
| `references.data[].url`, `patch.data[].url` | `containers.cna.references[]` | `/v2/vuln/{identifier}` |
| `external_ids.data[]` | `x_aliases` | `/v2/vuln/{identifier}` |
| `sources_release_date.data[]` (earliest) | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| exploit `id`, `title.data`, `type.data`, CVE ids | exploit counts | `/v2/exploits` |

## Processing conditions and source shortcomings

- Each run reads updates from a saved position up to now, in windows of a week, vulnerabilities and then exploits. The position moves only past a window whose pages were all read and stored, so a missed or failed day is read on the next run. The first run starts a week before the newest stored record, or a week ago on an empty database.
- A window that fails, or does not fit in the run, is tried again on the next run at half the size; after five attempts that fail with an error it is reported and passed over. A run that ends at the soft deadline reports `task.truncated` with `daysLeft`.
- Vulnerability entries with no `cve` value are skipped, so VARIoT-only (`VAR-`) entries never appear.
- External ids other than NVD's become aliases (for example JVNDB and CNVD ids).
- Patch URLs are kept as references of type fix; the VARIoT page for the entry is added as the advisory reference.
- A CVSS entry without a severity gets one computed from its base score.
- Exploit entries are stored with their CVE links and affected products (vendor, model, version). The exploit body is not kept, only its hash, so there is no archived file to download.
- Exploit links to CVEs not yet in your database are still written; run `exploit-cve-relink-processor` to repair links that failed.
- VARIoT's affected entries give a vendor, a model and a free-text version. The processor keeps only vendor and model on the vulnerability record, so `/affected` shows products with no version ranges.
- Most content is copied from other national databases, so descriptions and scores often duplicate the NVD and JVN records already in the VDB.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record whose Vulnesis ADP container has `x_dataSource` `variot`.
- `/v2/vuln/{identifier}/affected`: vendor and product rows with no versions.
- `/v2/exploits`: VARIoT exploits count in the `poc` bucket of a CVE's exploit counts.

**Raw endpoint:** none: each upstream record is archived to the object store under `variot/`, but no route serves it.

## Scheduling

Recommended: `0 6,18 * * *`. VARIoT changes daily and each run continues from its saved position, so a failed or skipped run loses nothing; two runs a day halve the delay at little cost. The published schedule runs once a day.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap: a run still going blocks the next.

## Hardware

The published CPU and memory are enough; a run handles the records changed since the last one, typically tens to a few hundred a day. Network volume per run is small (a few MB). Database growth is small: VARIoT holds tens of thousands of CVE entries in total, but this processor reads changes from a week before its first run onward, so a new install does not load older history.

## Depends on and feeds

- Run [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) first so exploit links resolve to existing CVE records.
- [Exploit CVE relink](/onprem/processors/exploit-cve-relink-processor/) repairs exploit links written before the CVE existed.

## Use cases

- IoT vendor and model names for CVEs, useful when matching device inventories with `/v2/vuln/{identifier}/affected`.
- Additional exploit evidence in exploit counts, read by `vulnesis vdb exploits` with the CLI pointed at your vdb-api through `VULNESIS_API_URL`.
