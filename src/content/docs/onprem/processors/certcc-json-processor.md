---
title: "CERT/CC vulnerability notes"
nav: "CERT/CC"
description: "Imports CERT/CC vulnerability notes (VU#) from kb.cert.org as CERTCC records with English text, references, CVSS v2 and links to their CVEs."
order: 615
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://kb.cert.org/vuls/api/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 6 * * *"
rawEndpoint: "none"
---
`certcc-json-processor` reads the CERT Coordination Center's vulnerability notes for the current month and adds one `certcc` record per note, keyed `CERTCC-{year}-{idnumber}`, with the note's CVEs as aliases. Read the first-run warning under Processing conditions before you rely on it for history.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `certcc-json-processor` |
| Image | `go-processors:certcc-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 6 * * *` UTC, daily at 06:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The CERT Coordination Center at Carnegie Mellon University publishes vulnerability notes (ids such as `VU#772695`) at [kb.cert.org](https://kb.cert.org/vuls/), with a JSON API that returns all notes for one year and month (`https://kb.cert.org/vuls/api/{YYYY}/{MM}/`). CERT/CC publishes a handful of notes a month, mostly multi-vendor coordinated disclosures; the archive goes back to 2000 and holds a few thousand notes.

Outbound host: `kb.cert.org` (HTTPS). No account or key. Nothing is cloned.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) records Carnegie Mellon's terms: non-commercial redistribution is free, commercial use requires permission. Records are served as published, tagged `certcc`. Vulnesis adds the `CERTCC-…` and `GCVE-110-CERTCC-…` identifiers. If you redistribute API output commercially, get CERT/CC's permission for these records or filter them out.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `idnumber`, year of `datecreated` | `cveMetadata.cveId` as `CERTCC-{year}-{idnumber}` | `/v2/vuln/{identifier}` |
| `cveids[]` | `aliases` | `/v2/vuln/{identifier}`, `/v2/info/{identifier}` |
| `name` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `overview`, else `clean_desc` + `impact` + `resolution` + `workarounds` | `descriptions[]` with `lang` `en` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `publicdate` (else `datecreated`), `dateupdated` | `datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `cvss_basevector`, `cvss_basescore` (CVSS v2 only) | `containers.cna.metrics[].cvssV2_0` | `/v2/vuln/{identifier}` |
| note URL, `public[]`, `certadvisory` | `references[]` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |

## Processing conditions and source shortcomings

- Each scheduled run fetches only the current calendar month. There is no history on a fresh install: the archive since 2000 is only loaded by a backfill mode the CronJob does not use. Older notes arrive only through their CVE ids in other sources.
- A note is stored once. Notes already in the database are skipped on later runs, so CERT/CC revisions to a note are not picked up.
- The run on the first of a month looks only at the new month. A note published on the last day of a month after that day's run is never fetched.
- The processor records when it last ran and exits without work if less than 24 hours have passed, so extra runs do nothing.
- Only CVSS v2 base vectors are kept; CVSS v3 vectors in the same field are dropped. CERT/CC's own CAM and VRDA assessments and the temporal and environmental CVSS values are stored, but the API does not return them.
- No CWE and no affected products are recorded, and no Vulnesis-derived score is added.
- CVE aliases link to CVE records only if those exist when the note is stored. Each note also gets a GCVE issuance.
- Opinion: notes are long, well-written English prose and useful context, but the structured fields are sparse, and the month-only fetch makes coverage depend on the install date.

## API endpoints

- `/v2/vuln/{identifier}` with a `CERTCC-…` id: the record, `x_dataSource` `certcc`, its CVEs in `aliases`.
- `/v2/info/{identifier}`: `certcc` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: English text in `descriptions[]` with `source` `certcc`.
- `/v2/vuln/{identifier}/timeline`: `kb.cert.org` note URLs appear as `advisory` events.
- `/v2/gcve/{year}/{month}`: the `GCVE-110-CERTCC-…` issuances.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

See the [endpoint reference](/vdb-api/reference/endpoints/).

## Scheduling

Recommended: `30 6 * * *` (daily). CERT/CC publishes a few notes a month and the processor refuses to run twice within 24 hours, so the published schedule is right and more frequent runs exit at once. To reduce the month-boundary gap, a daily time late in the UTC day (for example `30 23 * * *`) catches more of the month's last day.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are generous: a run makes one request and stores a few records in under a minute. A writable `/tmp` is enough; there is no scratch data. Database growth is a handful of records a month.

## Depends on and feeds

- Run [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) first, so the alias links to CVE records form.
- Its GCVE issuances enter the queue filled by [gcve-review-sweeper](/onprem/processors/gcve-review-sweeper/).

## Use cases

- Read CERT/CC's coordinated-disclosure write-up for a CVE with `vulnesis vdb advisories` or `vulnesis vdb vuln`, with the CLI pointed at your vdb-api by `VULNESIS_API_URL`.
- See the CERT/CC note in a vulnerability's history with `vulnesis vdb timeline`.
