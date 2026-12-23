---
title: "NCSC-NL CSAF advisories"
nav: "NCSC-NL"
description: "Imports Dutch NCSC advisories in CSAF 2.0 as one NCSC record per advisory, with Dutch text, affected products, scores and links to the CVEs it covers."
order: 618
group: "Government and CERT advisories"
sources: ["processors.json@7c297161", "https://advisories.ncsc.nl/csaf/v2/changes.csv"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 13 * * *"
rawEndpoint: "none"
---
`ncsc-nl-csaf-processor` reads the CSAF directory of the Dutch National Cyber Security Centre and adds one `ncsc-nl` record per advisory, keyed `NCSC-{year}-{number}`. The CVEs the advisory covers are recorded as its aliases.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ncsc-nl-csaf-processor` |
| Image | `go-processors:ncsc-nl-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `0 13 * * *` UTC, daily at 13:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

NCSC-NL publishes security advisories (ids such as `NCSC-2026-0098`) as CSAF 2.0 JSON, listed with their change times in [advisories.ncsc.nl](https://advisories.ncsc.nl/csaf/v2/changes.csv). The index holds about 6,000 advisories, several new ones appear each week, and existing advisories are revised. One advisory often bundles many CVEs from one or more vendors.

Outbound host: `advisories.ncsc.nl` (HTTPS). No account or key. Nothing is cloned.

## Licence and passthrough

NCSC-NL states that no rights can be derived from its advisories, and the [licensing appendix](/vdb-api/sources/licensing/) puts it under "redistribution restrictions apply": informational use, with redistribution needing review. Records are served as published, tagged `ncsc-nl`. Vulnesis adds the `NCSC-…` and `GCVE-110-NCSC-…` identifiers and a CVSS v4.0 vector derived from the description text. Review NCSC-NL's terms before you redistribute API output that includes these records.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `document.tracking.id` | `cveMetadata.cveId` as `NCSC-{year}-{number}` (leading zeros removed) | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cve` | `aliases` | `/v2/vuln/{identifier}`, `/v2/info/{identifier}` |
| `document.title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].notes` (description, summary, general), else `document.notes` | `descriptions[]` with `lang` `nl` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `document.tracking.initial_release_date`, `current_release_date` | `datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].scores[]` (`cvss_v4`, `cvss_v3`, `cvss_v2`) | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cwe` | `problemTypes` | `/v2/vuln/{identifier}` |
| `product_tree` names for `known_affected`, `last_affected` | `affected[].vendor`, `affected[].product` | `/v2/vuln/{identifier}/affected` |
| advisory URL, document and vulnerability `references`, `remediations[].url` | `references[]` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- One record per advisory. Descriptions, scores, CWEs, products and references from all its vulnerabilities are merged and deduplicated, so a score in the record can belong to any of the bundled CVEs.
- The CVE ids are written as aliases. A link to a CVE record is made only if that CVE already exists in your database when the advisory is stored.
- Each advisory also gets a GCVE issuance, `GCVE-110-NCSC-{year}-{number}`.
- An advisory is downloaded, one at a time, only when it has not been read since its last change; a run with nothing due ends early. An unchanged advisory is not written again.
- Due advisories are read newest change first. A run cut short reports `task.truncated` with the number left, and the next run continues with those. An advisory that cannot be read or stored is tried again on the next run, then after 2, 4, 8 and 16 days, then every 30, without blocking the others.
- Advisories answering 403, 404 or 410 are kept as `DEFERRED` placeholders and tried again later; an advisory already stored with content keeps it.
- Affected entries are names only, with versions inside the product text; there are no ranges or fixed versions.
- Vulnesis derives a CVSS v4.0 vector from the description using English keyword rules, which suit Dutch text poorly, and the API labels it with source `ncsc-nl`.
- The advisory-per-record model fits how NCSC-NL publishes, but per-CVE questions need the alias step, and merged scores cannot be attributed to a single CVE.

## API endpoints

- `/v2/vuln/{identifier}` with an `NCSC-…` id: the record, `x_dataSource` `ncsc-nl`, with its CVEs in `aliases`.
- `/v2/info/{identifier}`: `ncsc-nl` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: Dutch text in `descriptions[]` with `source` `ncsc-nl`.
- `/v2/vuln/{identifier}/affected`: vendor and product rows, no versions.
- `/v2/vuln/{identifier}/timeline`: the advisory URL can appear as an `advisory` event.
- `/v2/gcve/{year}/{month}`: the `GCVE-110-NCSC-…` issuances.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

See the [endpoint reference](/vdb-api/reference/endpoints/).

## Scheduling

Recommended: `0 13 * * *` (daily). NCSC-NL publishes a few advisories a week, so daily is enough, and the published schedule is already right. Running more often costs a download of `changes.csv` and the advisories changed since their last read.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit; the work is sequential and network-bound. A writable `/tmp` is enough. The first pass downloads about 6,000 small JSON files; later runs download the changed ones. Database growth is a few thousand records plus alias links. The first pass may stop at its time budget; the next run continues with the advisories not yet read.

## Depends on and feeds

- Run [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) first, so the CVE records exist and the alias links form.

## Use cases

- Look up the Dutch advisory covering a CVE and its affected products with `vulnesis vdb vuln` and `vulnesis vdb affected`, with the CLI pointed at your vdb-api by `VULNESIS_API_URL`.
- Read the NCSC-NL wording through `/v2/vuln/{identifier}/advisories` or `vulnesis vdb advisories`.
