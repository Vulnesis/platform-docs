---
title: "Bulk export by identifier prefix"
nav: "Prefix export"
description: "Exports every vulnerability record in your VDB, grouped by id prefix (CVE, GHSA, CNVD...), as CVE JSON 5 tar.gz archives in your object store."
order: 106
group: "Vulnerability records"
sources: ["processors.json@20b53560"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 2 * * *"
rawEndpoint: "none"
---
This processor fetches nothing from outside. It reads the records the other processors have stored and writes a daily CVE JSON 5 export of them to your object store, one archive set per identifier prefix, for bulk consumers that do not want to page through the API.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cveprefix-json-processor` |
| Image | `go-processors:cveprefix-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 2 * * *` UTC, daily at 02:00 |
| CPU and memory | 1 vCPU, 6 GiB (request and limit) |
| Run time | about 120 min expected; stopped after 480 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The source is your own database. For each identifier prefix with at least 10 ids (for example `CVE`, `GHSA`, `CNVD`, `EUVD`, `BDU:2025`) the processor builds one CVE JSON 5 record per id, choosing the best source for that id (CVE Program first, then NVD, then GitHub, then Anchore, then any other) and adding KEV status (from the stored KEV catalogues and VulnCheck KEV) and the id's direct aliases. Prefixes that Vulnesis mints for its own records (such as `CISA`, `NCSC`, `GENTOO`) are excluded.

Egress: none beyond your database and object store.

## Licence and passthrough

The export carries no licence of its own: each record keeps the terms of the source it was built from, and an archive mixes many sources. Some prefixes come from sources whose terms restrict redistribution (CNVD, FSTEC BDU, VARIoT is non-commercial only). Check the source pages for each prefix before you publish an archive outside your organisation. The KEV flags and alias lists added to each record are Vulnesis-derived.

## Data mapping

Per prefix, in your object store under `<prefix>-archive/`:

| Object | Contents |
|---|---|
| `YYYY/MM/DD/<prefix>-full.tar.gz` | Dated snapshot of every record in the prefix |
| `latest/<prefix>-full.tar.gz` | The same, overwritten each run |
| `latest/manifest.json` | The ids and summary metadata of the last export |
| `recent/<prefix>-new.tar.gz` | Ids not in the previous manifest |
| `modified/<prefix>-modified.tar.gz` | Ids any source updated in the last 24 hours |
| `cves/<PREFIX>/<year>/<id>.json` | One file per new or modified record |

Each archive entry is a CVE JSON 5 record with Vulnesis extension fields for KEV status and aliases. It is built by the exporter, not copied from `/v2/vuln/{identifier}`, so the two can differ in detail.

## Processing conditions and source shortcomings

- A prefix whose id count is unchanged and has no new or modified records is skipped; nothing is rewritten.
- "Modified" means any source updated the id in the 24 hours before the run, not since the last run.
- Records are built in batches of 1,000 with 20 workers and streamed into the archives on local disk, then uploaded.
- Built records are cached on local scratch so a prefix interrupted mid-run need not rebuild them. Under Kubernetes the scratch volume is deleted with the pod, so this resume does not survive between runs.
- Once the soft deadline passes, no new prefix is started; the remaining prefixes are exported next run.
- If the per-record upload queue is full, that record's single-file JSON is skipped and the run still succeeds; the archives remain complete. A prefix that fails is logged and skipped and the run still reports success.
- Opinion: prefixes are taken from the id text, so the set of archives follows whatever id schemes your enabled processors store. Expect some small, oddly named prefixes.
- Opinion: the daily `modified` archive is a 24-hour window, so a consumer that misses a day must re-read the full archive.

## API endpoints

- No API route serves these archives. Serve them from your object store directly if consumers need them.
- The same records are available one at a time from `/v2/vuln/{identifier}`.

**Raw endpoint:** none: the archives are written to the object store but not served by the API.

## Scheduling

Recommended `0 2 * * *`: once a day, after your main record processors. The published schedule is already right, and the 24-hour `modified` window assumes a daily run. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches a task off), or set it in your own scheduler. Runs never overlap. Running more often rebuilds the large prefixes each time, because almost every day something in `CVE` changes; it costs a lot.

## Hardware

Memory is sized for the largest prefix; keep the published figure. Scratch disk is the significant cost: allow about three times the largest compressed archive under `/tmp`, and several GB more for the record cache while the `CVE` prefix (about 280,000 records) is being built. Size the node's ephemeral storage accordingly. The run reads heavily from the database; the published environment raises the read statement timeout for the prefix scan. Object-store writes per run are roughly the total size of all full archives twice (dated and latest).

## Depends on and feeds

- Run after the record processors whose data you want exported, such as [MITRE CVE](/onprem/processors/mitre-cve-json-processor/), [NIST NVD recent](/onprem/processors/nist-nvd-recent-json-processor/), [EUVD](/onprem/processors/euvd-json-processor/) and [CNVD](/onprem/processors/cnvd-git-processor/).
- KEV flags come from [CISA KEV](/onprem/processors/cisa-kev-json-processor/) and [VulnCheck KEV](/onprem/processors/vulncheck-kev-json-processor/).
- No other processor reads its output.

## Use cases

- Hand a downstream system, an air-gapped mirror or a data team a complete daily snapshot of your VDB in CVE JSON 5.
- Feed a consumer only the day's new and changed records from the `recent` and `modified` archives.
