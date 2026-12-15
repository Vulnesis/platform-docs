---
title: "MongoDB security alerts"
nav: "MongoDB"
description: "Imports MongoDB security alerts per CVE for MongoDB Server, drivers and tools, with MongoDB's CVSS score, affected version ranges and Atlas CRIT records."
order: 519
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://www.mongodb.com/alerts/rss"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * 0"
rawEndpoint: "none"
---
Imports MongoDB's security alerts for MongoDB Server, its drivers and tools, with the affected version ranges MongoDB states, and records whether MongoDB Atlas is affected.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `mongodb-rss-processor` |
| Image | `go-processors:mongodb-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 6 * * 0` UTC, weekly on Sunday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

MongoDB publishes one alert per CVE on its alerts page, with an RSS feed that carries the full archive in a single document (about a hundred alerts since 2019). MongoDB ships security fixes in coordinated batches every one to two months, with a few to fifteen CVEs each. Each item's description is prose: an "affects" sentence listing products and versions, the CVSS score as a sentence, and the related Jira ticket (for example `SERVER-50605`).

Outbound host: `www.mongodb.com`. Nothing is cloned.

## Licence and passthrough

The alerts are MongoDB content under MongoDB's website terms; no open licence is stated, so check MongoDB's terms before redistributing the text. Text and the stated score are served as published, tagged `mongodb`. Version ranges are parsed from prose by Vulnesis, and the derived CVSS v4.0 vector and CRIT records are Vulnesis-derived. If you redistribute API output, attribute MongoDB and keep the alert link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `CVE-` id in the item | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| Jira ticket id (`SERVER-`, `RUST-`, `COMPASS-` and others) | `x_aliases` | `/v2/vuln/{identifier}` |
| `<title>` (CVE removed) | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<description>` (HTML stripped) | `containers.cna.descriptions` | `/v2/vuln/{identifier}/advisories` |
| "CVSS Score has been rated as N.N" | `containers.cna.metrics` (`cvssV3_1` score, no vector) | `/v2/vuln/{identifier}` |
| "This issue affects" products and versions | `containers.cna.affected` (`vendor` `MongoDB`, `product`, `versions` with `lessThan` or `lessThanOrEqual`) | `/v2/vuln/{identifier}/affected` |
| `<link>` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Items without a CVE id are skipped. A Jira ticket id that no other source knows gets a bare placeholder record under `mongodb`.
- Each item is hashed from its guid, title and description; unchanged items are skipped on later runs.
- Version phrases are parsed: "versions prior to X" becomes affected below X; "versions A to B" becomes A up to and including B; "version X" becomes that single version.
- A CVSS v4.0 vector derived by keyword rules from the description is added to the metrics beside MongoDB's score.
- CRIT staging is on in the published command: an alert that mentions Atlas produces a record for the Atlas service. Alerts with no mapped product are offered to CRIT inference.
- Shortcoming: the stated score has no vector, so the API shows a `cvssV3_1` score with a null vector.
- Shortcoming: "prior to and including X" is parsed the same as "prior to X", so version X is shown as fixed when it is in fact affected.
- Shortcoming: product names come from prose (for example "MongoDB Server v6.0"), not package coordinates, so they rarely match an SBOM component by name alone.

## API endpoints

- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): a per-source record with `x_dataSource` `mongodb` under the CVE.
- [`/v2/vuln/{identifier}/affected`](/vdb-api/reference/endpoints/): MongoDB products and version ranges.
- [`/v2/vuln/{identifier}/advisories`](/vdb-api/reference/endpoints/): the alert text.
- [`/v2/crit/lookup/{provider}/{service}/{resource_type}`](/vdb-api/reference/endpoints/) with provider `mongodb`, and `x_crit` on the record.

**Raw endpoint:** none: alert payloads are archived to the object store but not served by the API.

## Scheduling

Recommended `0 6 * * 0` (UTC, Sunday), the published schedule. MongoDB releases in batches every month or two, so weekly is enough. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs from `processors.json`; onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler and keep runs from overlapping. Each run is one feed request and writes only changed items, so running daily would cost little.

## Hardware

The published CPU and memory fit with room to spare. One feed request of well under 1 MB per run. Writable `/tmp` only; nothing in `/data`. Database growth: about a hundred records on the first run, a few a month after.

## Depends on and feeds

- CVE-keyed records sit beside the CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- Feeds [CRIT inference](/onprem/processors/crit-inference-processor/) with alerts it could not classify.

## Use cases

- Check which MongoDB Server or driver versions a CVE affects with `vulnesis vdb affected`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Tell Atlas users whether a MongoDB CVE needs action on their side, from the CRIT record.
