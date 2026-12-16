---
title: "ENISA EU Vulnerability Database (EUVD)"
nav: "EUVD"
description: "Loads ENISA EUVD records and the links between EUVD ids and their CVE, GHSA and other aliases, with each record's CVSS vector."
order: 105
group: "Vulnerability records"
sources: ["processors.json@20b53560", "https://euvd.enisa.europa.eu/"]
checked: ["vdb-manager@22732d1a", "vdb-api@eb3f16f"]
updated: "16 Dec 2026"
recommendedSchedule: "0 3 * * *"
rawEndpoint: "`/v2/raw/euvd/{cveId}`"
---
This processor reads the EUVD records ENISA changed since its last run and stores each one under its `EUVD-` id, linked to the CVE, GHSA and other ids EUVD lists as aliases. Its main value is that alias bridge.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `euvd-json-processor` |
| Image | `go-processors:euvd-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 3 * * *` UTC, daily at 03:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The European Union Agency for Cybersecurity (ENISA) publishes the [EU Vulnerability Database](https://euvd.enisa.europa.eu/) under the NIS2 Directive. The processor reads its public JSON search API, `https://euvdservices.enisa.europa.eu/api/search`, filtered by update date, 100 records a page. No account is needed. EUVD is updated continuously and held about 373,000 records in August 2026; a day typically changes a few hundred to a few thousand.

Egress: `euvdservices.enisa.europa.eu` only.

## Licence and passthrough

ENISA permits reuse of its published content with acknowledgement of the source; the Vulnesis licensing appendix lists EUVD under CC-BY 4.0. Attribute ENISA when you redistribute. Records are served as-is, tagged `euvd`; nothing on them is Vulnesis-derived. If you redistribute API output, keep the ENISA attribution with the EUVD records.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` (`EUVD-YYYY-N`) | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `aliases` (CVE, GHSA, PWNO, EUVD ids) | `aliases` | `/v2/info/{identifier}`, `/v2/inputs/resolve` |
| `datePublished`, `dateUpdated` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `baseScoreVector` | stored with the record, not shown as a metric | none |

## Processing conditions and source shortcomings

- Each run reads the records updated from 24 hours before the previous completed run up to today. The window never reaches back more than 7 days, and a first run covers only the last 7 days. A fresh install therefore does not load the whole EUVD catalogue unless the database was seeded with a database ingest; no full-catalogue task ships in the manifest.
- A run cut short by its soft deadline saves its position and the next run continues the same window backward; the window only advances when a run finishes it.
- When a record lists more than one CVE in `aliases`, it is a bundle of co-listed CVEs, not one vulnerability with many names, so all its CVE aliases are dropped. GHSA, PWNO and EUVD aliases are kept.
- For each CVE alias, an empty placeholder CVE record is created if none exists yet, to be filled by [MITRE CVE](/onprem/processors/mitre-cve-json-processor/).
- `description`, `baseScore` and `baseScoreVersion` are read and discarded. Each record is always stored as `PUBLISHED`.
- Five consecutive search failures end the run without advancing the window. No AI is used.
- Opinion: the search API has no title and no CWE, product or reference fields worth mapping, so EUVD records in the API are thin: an id, dates and aliases.
- Opinion: EUVD aliases are uneven. Many records bundle several CVEs, which is why bundled CVE aliases are dropped; a CVE missing from an EUVD alias list is not linked.

## API endpoints

- `/v2/vuln/{identifier}` with an `EUVD-` id: a per-source record with `x_dataSource` `euvd`.
- `/v2/info/{identifier}`: `sources[].name` `euvd` and the `aliases` that connect the EUVD id to CVE and GHSA ids. Every route that accepts an advisory id resolves an `EUVD-` id through these aliases.
- `/v2/search/vulns`: search by EUVD id.

**Raw endpoint:** `/v2/raw/euvd/{cveId}` (Business plan or above) takes an EUVD id or a CVE aliased to one. It finds nothing for records this processor loads until the processor change in the next published manifest, which records each archived file where the route looks; records loaded before then are found once the processor next stores them. Each record is archived to your object store either way.

## Scheduling

Recommended `0 3 * * *`: EUVD changes daily, and the 24-hour overlap means one run a day loses nothing. The published schedule is already right. Keep the gap between runs well under 7 days: after a longer outage, changes older than 7 days are never read. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. Running more often re-reads the overlap each time and costs little.

## Hardware

The published CPU and memory fit with room to spare; pages are processed one at a time. No scratch disk is used beyond `/tmp`. Network per run is a few MB. Database growth is one record and a few aliases per changed EUVD record.

## Depends on and feeds

- Run [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) so the CVE placeholders it creates are filled.
- Related: [ENISA EU KEV](/onprem/processors/eukev-json-processor/) loads ENISA's exploited-vulnerability list.
- Its records are included in the [CVE prefix export](/onprem/processors/cveprefix-json-processor/) as an `EUVD` prefix.

## Use cases

- Resolve an `EUVD-` id from a European advisory or regulator notice to its CVE and GHSA with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Let `vulnesis scan` and the other id-based routes accept EUVD ids as input.
