---
title: "Canadian Centre for Cyber Security advisories"
nav: "CERT-CA (CCCS)"
description: "Canadian Centre for Cyber Security alerts and advisories in English and French, stored per CVE or under a CERTCA- id when no CVE is named."
order: 604
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://www.cyber.gc.ca/api/cccs/atom/v1/get?feed=alerts_advisories&lang=en"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
`cert-ca-rss-processor` reads the Canadian Centre for Cyber Security's English and French advisory feeds, merges the two languages, and adds a `cert-ca` record to each CVE an advisory names.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-ca-rss-processor` |
| Image | `go-processors:cert-ca-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 6 * * *` UTC, daily at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Canadian Centre for Cyber Security (CCCS, often called CERT-CA) publishes alerts and advisories (serial numbers such as `AV26-258`) as Atom 1.0 feeds in [English](https://www.cyber.gc.ca/api/cccs/atom/v1/get?feed=alerts_advisories&lang=en) and [French](https://www.cyber.gc.ca/api/cccs/atom/v1/get?feed=alerts_advisories&lang=fr). Each feed holds about 40 recent entries. Most advisories are short notices that a vendor released updates, listing affected products and CVEs and linking the vendor advisory. CCCS issues several a day on weekdays.

Outbound host: `www.cyber.gc.ca`. Two requests per run. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists CCCS under the Open Government Licence (Canada), which permits redistribution with attribution. Text is served as published in both languages, tagged `cert-ca`. Vulnesis-derived parts: the `CERTCA-20YY-NNN` id for advisories without a CVE, the vendor split from each product line, and a CVSS v4.0 vector computed from the description text. Attribute the Government of Canada when redistributing.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| each CVE id in the content | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| serial number, when no CVE is named | `cveMetadata.cveId` as `CERTCA-20YY-NNN` | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<published>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| English and French `<content>` text | `containers.cna.descriptions[].value`, `lang` `en` and `fr` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| a "CVSS N.N" mention | `containers.cna.metrics[]` (score only) | `/v2/vuln/{identifier}` |
| product list items | `containers.cna.affected[].vendor`, `product` | `/v2/vuln/{identifier}/affected` |
| advisory link and listed reference links | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- English entries are primary; French entries are matched by the serial in the URL and add a French description. If the French feed fails, the run continues in English only; if the English feed fails, the run stops.
- An advisory is reprocessed only when its id, title or `updated` value changes.
- An advisory naming several CVEs creates one record per CVE, each carrying the whole advisory's products and text. CVEs from the same advisory are not aliased to each other.
- Advisories without any CVE are kept under a minted `CERTCA-` id derived from the serial number.
- Opinion: these advisories are mostly pointers to vendor releases, so the product list covers every product in the release, not only those affected by a given CVE. The occasional score is whatever "CVSS" number appears in the text, without a vector.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE id includes a record with `x_dataSource` `cert-ca`; `CERTCA-` ids return their own record.
- `/v2/vuln/{identifier}/advisories` includes the English and French descriptions.
- `/v2/vuln/{identifier}/affected` includes the product lines.
- `/v2/identifiers` with `prefix=CERTCA-` and `/v2/gcve` with `source=cert-ca` list records.

**Raw endpoint:** none: parsed advisories are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * *`, the published schedule. A 40-entry window holds about a week of advisories, so daily polling keeps up; a run is two requests and unchanged entries are skipped. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is two small XML files. No writes to `/tmp` or `/data`. The source adds thousands of CVE records a year, because each advisory fans out to every CVE it lists.

## Depends on and feeds

- Records are keyed by CVE and stand alone; running [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first lets them join the CVE's other sources.
- No other processor consumes this output.

## Use cases

- Give French-language advisory text to Canadian stakeholders with `vulnesis vdb advisories` against your vdb-api (`VULNESIS_API_URL`).
- See which CVEs the Canadian government has flagged, alongside the vendor's record, with `vulnesis vdb vuln`.
- In Vulnesis's hosted Resolve Platform, the text appears in Lookup advisories for the CVE.
