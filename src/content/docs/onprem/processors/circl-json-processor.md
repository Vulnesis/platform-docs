---
title: "CIRCL Vulnerability-Lookup"
nav: "CIRCL"
description: "Loads CIRCL Vulnerability-Lookup CVE records, the advisories it links to each CVE, and community sightings of exploitation."
order: 107
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://vulnerability.circl.lu/"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 1 * * *"
rawEndpoint: "none"
---
This processor keeps a `circl` copy of each CVE from CIRCL's Vulnerability-Lookup, stores the advisories CIRCL links to it (GHSA, CERT-FR, FSTEC, CSAF bulletins and others) under their own ids, and records community sightings as exploit evidence.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `circl-json-processor` |
| Image | `go-processors:circl-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 1 * * *` UTC, daily at 01:00 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 300 min expected; stopped after 1200 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Computer Incident Response Center Luxembourg (CIRCL) runs [Vulnerability-Lookup](https://vulnerability.circl.lu/), an aggregator that restates CVE records in CVE JSON 5, attaches linked advisories from other publishers, and collects MISP-style sightings. The processor uses its public JSON API without an account: the list of records updated since a date, the sighting list, and one request per CVE. CIRCL holds about 750,000 records and updated about 3,800 a day in October 2026.

Egress: `vulnerability.circl.lu` only. The processor uses HTTP/1.1 and waits 200 ms between requests.

## Licence and passthrough

CIRCL publishes Vulnerability-Lookup data under CC-BY 4.0; attribute CIRCL. Linked advisories keep their original publishers' terms, and some of those restrict redistribution (FSTEC BDU, CNVD). Records are served as-is, tagged `circl`; the sighting categories are a Vulnesis mapping. If you redistribute API output, attribute CIRCL and check the original publisher's terms for any linked advisory.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cveMetadata`, `containers.cna` (CVE JSON 5) | `cveMetadata`, `containers.cna` | `/v2/vuln/{identifier}` |
| `vulnerability-lookup:linked` `fkie_nvd` | NVD fields as for the NVD processors | `/v2/vuln/{identifier}` |
| `vulnerability-lookup:linked` `github`, `certfr_avis`, `fstec`, `csaf_*` | a record under the advisory's own id, with title, descriptions, affected and references | `/v2/vuln/{identifier}` |
| linked advisory id | `aliases` of the CVE | `/v2/info/{identifier}` |
| sighting `uuid`, `type`, `source`, `creation_timestamp` | exploit record (`source` `circl-sighting`, `category`, `originalUrl`, `datePublished`) | `/v2/exploits/{identifier}` |

Sighting `type` maps to `category`: `exploited` to `weaponised`, `seen` to `social_mention`, `confirmed` to `sighting_confirmed`, `not exploited` to `sighting_refuted`, `not confirmed` to `sighting_unconfirmed`, `patched` and `not patched` to `sighting_patched` and `sighting_unpatched`.

## Processing conditions and source shortcomings

- Four phases per run: new sightings, records CIRCL updated since the last run, up to 1,000 published CVEs that have no `circl` record yet, and the 250 least recently fetched `circl` records.
- A record is written only when CIRCL's response differs from the stored one.
- A first run starts the update and sighting lists 2 days back. Older CVEs arrive through the missing phase: a quarter of its 1,000 are the newest, from the last 30 days, and the rest come from a walk through every year, newest first, that continues from a saved position and starts again after the oldest. A fresh install without a database ingest takes many runs to fill. `CIRCL_MISSING_LIMIT` raises the per-run limit.
- CIRCL answers 404 for some CVEs; the walk passes them and asks again on its next lap. Ten failures in a row end the walk at the last CVE that got an answer.
- A response over 16 MiB is fetched again without linked advisories; those CVEs get no linked documents from CIRCL.
- A linked record keyed by a CVE id is not stored (it would overwrite CIRCL's own copy); it only adds an alias. When a linked bulletin lists several CVEs, co-listed CVEs are not made aliases of each other.
- Linked records in formats without a dedicated mapper (for example GSD, VARIoT, PYSEC) keep only top-level id, title, description and date, which those formats mostly lack.
- Ten consecutive network errors end a phase. No AI is used.
- CIRCL is a mirror. Its copy of a CVE can keep version ranges the CNA has since corrected, so Safe Harbour picks (`/v2/packages/safety-matrix`) ignore `circl` ranges when another source states ranges for the CVE.
- Linked advisories are stored under `circl`, not their publisher, so the same RHSA, SUSE or CNVD bulletin can appear twice.

## API endpoints

- `/v2/vuln/{identifier}`: per-source records with `x_dataSource` `circl`, for the CVE and for linked advisory ids.
- `/v2/info/{identifier}`: `sources[].name` `circl` and the linked advisory aliases.
- `/v2/exploits/{identifier}`: sightings as `circl-sighting` records and in the `circl` sighting count.
- `/v2/exploit-trends`: sightings feed the trend counts.

**Raw endpoint:** none: CIRCL responses are archived to the object store but not served by the API.

## Scheduling

Recommended `0 1 * * *`: the update list is read from a saved cursor, so a daily run sees every change. The published schedule is already right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. A run stopped by its soft deadline reports `task.truncated`, saves its page and the next run continues. Running more often costs one request per changed record and moves the missing and rotation phases faster.

## Hardware

The published CPU and memory fit; the 16 MiB response cap exists to keep a single large CVE from exhausting memory. Scratch disk is not needed. Network per run is a few thousand requests, typically tens to a few hundred MB. Runs are long because of the courtesy delay, not CPU. Once filled this is one of the largest sources, hundreds of thousands of records.

## Depends on and feeds

- [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) first: the missing phase looks for published CVE Program records without a `circl` copy.
- Sightings feed [the summary processor](/onprem/processors/summary-processor/) for exploit trends.

## Use cases

- See community reports that a CVE is being exploited, alongside other exploit evidence, from `/v2/exploits/{identifier}` on your vdb-api.
- Reach advisories from CERT-FR, FSTEC and CSAF publishers you do not run a dedicated processor for, through the CVE's aliases.
