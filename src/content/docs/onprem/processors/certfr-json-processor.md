---
title: "CERT-FR alerts and advisories"
nav: "CERT-FR"
description: "Imports CERT-FR (ANSSI) alertes and avis from their JSON feeds: French text, affected vendors and products, and vendor advisory links per CVE."
order: 616
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://cert.ssi.gouv.fr/avis/json/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 1 * * *"
rawEndpoint: "none"
---
`certfr-json-processor` reads the French national CERT's alert and advisory feeds and adds `cert-fr` records for each CVE they cite. Use it for French-language advisory text and CERT-FR's links to the vendor bulletins.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `certfr-json-processor` |
| Image | `go-processors:certfr-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 1 * * *` UTC, daily at 01:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

CERT-FR, part of ANSSI, publishes two series at [cert.ssi.gouv.fr](https://cert.ssi.gouv.fr/): `alerte` (urgent alerts for actively exploited issues, closed when resolved) and `avis` (security advisories, several each working day). Each series has a JSON index (`/alerte/json/`, `/avis/json/`) and every advisory has its own JSON document with summary, risks, affected systems, CVEs, vendor advisory links and revision history. Most avis restate a vendor's bulletin and list many CVEs at once.

Outbound host: `cert.ssi.gouv.fr` (HTTPS). No account or key. Nothing is cloned.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists CERT-FR under vendor terms where redistribution is generally permitted with attribution; check ANSSI's terms for your use. Records are served as published, tagged `cert-fr`. For single-CVE advisories Vulnesis adds a CVSS v4.0 vector derived from the description text. If you redistribute API output, attribute CERT-FR.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cves[].name` | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `summary` (else `content`), plus `risks[].description` | `descriptions[]` with `lang` `fr` (first CVE only) | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| first and last `revisions[].revision_date` | `datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `closed_at` | `cveMetadata.state` `CLOSED` | `/v2/vuln/{identifier}` |
| `affected_systems[].product.vendor.name`, `.product.name` | `affected[].vendor`, `affected[].product` (first CVE only) | `/v2/vuln/{identifier}/affected` |
| advisory URL, `vendor_advisories[].url` | `references[]` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- Advisories that list no CVE are skipped.
- The first CVE in an advisory gets the full record: French text, affected systems and references. Every other CVE in the same advisory gets a minimal record with title, dates, state and references, but no text and no products.
- Co-listed CVEs are not made aliases of each other; a bulletin bundles separate bugs.
- The derived CVSS v4.0 vector is added only when the advisory lists a single CVE. It uses English keyword rules on French text, so treat it as unreliable; the API labels it with source `cert-fr`.
- A CVE cited by several advisories keeps one `cert-fr` record, overwritten by the last advisory stored.
- Every run downloads every advisory in both indexes and skips storing those whose content has not changed. The index's `last_revision_date` is not used to avoid the download.
- `affected_systems_content` (free-text version ranges) is not mapped, so there are no versions or fixed versions.
- A run exits as failed if any single advisory fails to fetch or store.
- Opinion: CERT-FR adds no CVSS or CWE of its own; its value is the French summary and the curated list of vendor bulletin links.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `x_dataSource` `cert-fr`.
- `/v2/info/{identifier}`: `cert-fr` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: French text in `descriptions[]` with `source` `cert-fr`, and vendor advisory URLs in `references[]` where the URL contains "advisory".
- `/v2/vuln/{identifier}/affected`: vendor and product rows with `source` `cert-fr`, no versions.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

See the [endpoint reference](/vdb-api/reference/endpoints/).

## Scheduling

Recommended: `0 1 * * *` (daily). CERT-FR publishes avis on working days; daily is enough, and the published schedule is already right. Running more often is not cheap: every run re-downloads the full indexes and every advisory in them at up to five requests a second.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler. Runs never overlap. A run that reaches its time budget stops fetching; unchanged and unreached advisories are both picked up on the next run.

## Hardware

The published CPU and memory fit. A writable `/tmp` is enough. Each run downloads every advisory document listed in the two indexes, a few thousand small JSON files. Database growth is in the tens of thousands of records at full coverage, since each avis lists many CVEs.

## Depends on and feeds

- Runs on its own. Records are keyed on CVE ids and sit beside the [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) records for the same CVE.

## Use cases

- Show French-speaking teams the CERT-FR summary for a CVE with `vulnesis vdb advisories`, with the CLI pointed at your vdb-api by `VULNESIS_API_URL`.
- Follow CERT-FR's links to the vendor bulletins for a CVE through `/v2/vuln/{identifier}` references.
