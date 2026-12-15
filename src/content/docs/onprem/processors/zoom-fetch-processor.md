---
title: "Zoom security bulletins"
nav: "Zoom"
description: "Zoom Security Bulletins (ZSB-YYNNN) from the Zoom Trust Center, stored under their CVE and linked to the ZSB id, with Zoom service attribution."
order: 536
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://www.zoom.com/en/trust/security-bulletin/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * WED"
rawEndpoint: "none"
---
`zoom-fetch-processor` reads the Zoom Security Bulletin listing and each bulletin page, and stores one record per bulletin under its CVE, with the `ZSB-` id as an alias.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `zoom-fetch-processor` |
| Image | `go-processors:zoom-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 6 * * WED` UTC, weekly on Wednesday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Zoom publishes Security Bulletins (`ZSB-YYNNN`) for Zoom Workplace, Rooms, Phone, Webinars, Contact Center and its SDKs on the [Zoom Trust Center](https://www.zoom.com/en/trust/security-bulletin/). The listing is one HTML table of around 150 bulletins with id, title, severity, CVE and dates; bulletins mostly appear on the second Tuesday of the month. The detail pages build their body in the browser, so a plain fetch sees only the title and CVE references.

Outbound host: `www.zoom.com`. The processor fetches the listing and each bulletin page with a pause between requests. No scratch files.

## Licence and passthrough

Zoom is not listed in the [licensing appendix](/vdb-api/sources/licensing/) and the Trust Center states no redistribution licence: check the publisher's terms. Text is served as published, tagged `zoom`. Vulnesis-derived parts: the product inferred from the title, the CRIT attribution, and, for bulletins with no CVE, a minted `ZSB-YYYY-NNNN` id.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| first CVE id on the bulletin page | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `ZSB-YYNNN` and further CVEs | `x_aliases` | `/v2/vuln/{identifier}` |
| bulletin heading | `containers.cna.title`, and the only `descriptions[].value` | `/v2/vuln/{identifier}` |
| listing published date, else 1 January of the ZSB year | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| bulletin URL | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- If the previous successful run finished less than 24 hours ago, the run exits without fetching.
- A bulletin is rewritten only when its page content changes.
- A bulletin with no CVE on the page is stored under a minted `ZSB-YYYY-NNNN` id for the current year. A run with `--force` mints a new id for such a bulletin again rather than reusing the old one.
- The published task passes `--emit-crit=true`: each CVE gets a cloud resource (CRIT) record under provider `zoom`, with the service picked from title keywords (Workplace and SDK issues as customer updates; Phone, Webinars, Rooms, Contact Center and Meetings as provider-side) and status `fixed`.
- Severity, affected products and versions are rendered client-side and are not captured; the listing's severity is not stored.
- Opinion: the description is only the title, so the API has little text for these records. When the listing date is missing, the 1 January fallback can become the earliest date known for the CVE and move its timeline.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE id includes a record with `x_dataSource` `zoom` and `x_crit`.
- `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `zoom`.
- `/v2/gcve` with `source=zoom` lists bulletins by date; `/v2/gcve/{year}/{month}` lists minted ids.

**Raw endpoint:** none: bulletin pages are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * WED`, the published schedule: it runs the day after Zoom's usual Tuesday release. Faster than daily has no effect because of the 24-hour gate. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap. Each run refetches every bulletin page, so do not raise the frequency without need.

## Hardware

The published CPU and memory fit. Network per run is the listing plus about 150 HTML pages, a few tens of megabytes. No writes to `/tmp` or `/data`. The source adds a hundred or so records. Most runs finish within the published budget; the pause between requests dominates.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so the records join the CVE's other sources.
- Bulletins the CRIT map cannot place are queued for [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Find the ZSB for a Zoom CVE with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Tell whether a Zoom issue is fixed by Zoom or needs a client update through the CRIT lookup.
- In Vulnesis's hosted Resolve Platform, the records are found through Lookup search.
