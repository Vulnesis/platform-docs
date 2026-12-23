---
title: "Adobe security bulletins (APSB and APSA)"
nav: "Adobe"
description: "Scrapes Adobe's security bulletin pages for per-CVE scores, CWEs and affected versions, and stages cloud-resource (CRIT) records for Adobe products."
order: 502
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://www.adobe.com/trust/security"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 6 * * 3"
rawEndpoint: "none"
---
`adobe-security-fetch-processor` reads Adobe's security bulletin index and every bulletin page, storing one record per CVE with Adobe's CVSS vector, CWE and affected versions, and the bulletin id (`APSB..`/`APSA..`) as an alias.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `adobe-security-fetch-processor` |
| Image | `go-processors:adobe-security-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 6 * * 1` UTC, weekly on Monday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Adobe publishes Product Security Bulletins (APSB) and Security Advisories (APSA) as HTML pages in its Trust Center (`www.adobe.com/trust/security`). The list comes from the collection query the Trust Center page itself runs, and holds the bulletins Adobe publishes there today, about 150, not the history back to 2006. New bulletins arrive mostly on Adobe's monthly release day (the second Tuesday), typically 5 to 15 a month, with occasional out-of-band releases.

Outbound host: `www.adobe.com` (HTTPS). Nothing is cloned.

## Licence and passthrough

Adobe's bulletins are published on its website under Adobe's general terms of use; no specific redistribution licence is stated and the source is not listed in the Vulnesis licensing appendix, so check the publisher's terms before redistributing. Content is stored as parsed from the page and tagged with the source `adobe`. The description is assembled by the processor from the bulletin summary, vulnerability category, impact and severity. An additional CVSS v4.0 vector derived by Vulnesis from that text is stored beside Adobe's CVSS v3.1 score.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE Number column | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| Bulletin id (`APSB26-44`) | `aliases` | `/v2/info/{identifier}` |
| Page title | `containers.cna.title` | `/v2/vuln/{identifier}` |
| Date Published, else last updated line, else index "Originally posted" | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| CVSS vector and base score columns | `metrics` (`cvssV3_1`) | `/v2/vuln/{identifier}` |
| Vulnerability Category (linked CWE) | `problemTypes` | `/v2/vuln/{identifier}` |
| Affected Versions table: Product, Affected Versions | `affected[].product`, `versions[].version` with `status` `affected` | `/v2/vuln/{identifier}/affected` |
| Bulletin URL, solution link | `references` | `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- Every run downloads every bulletin page, because the list does not say when a bulletin changed. A bulletin is skipped only when every CVE in it was stored from a page with the same hash, so a CVE that failed to store is tried again.
- Bulletins Adobe no longer lists in the Trust Center are not collected. Records already stored from them stay.
- A multi-CVE bulletin becomes one record per CVE. Legacy bulletins without a CVE are stored under their `APSB`/`APSA` id.
- If no date can be parsed, the record is stored with publication date zero (1 January 1970).
- The affected version is kept as Adobe's free text (for example "24.001.20604 and earlier"). The Solution table's updated version is not mapped, so no fixed version is recorded.
- CVSS and CWE are written only when the page's vulnerability table yields them.
- With `--emit-crit=true` (set in the published command), each CVE is mapped to an Adobe service by keywords in the product and title (Acrobat, Commerce, Experience Manager, ColdFusion, Experience Cloud; anything else falls back to Creative Cloud) and a CRIT record is published. Bulletins the keyword map cannot place but that mention a known product are queued for [CRIT inference](/onprem/processors/crit-inference-processor/).
- The source is HTML, so an Adobe layout change can silently shrink the parsed set, and free-text versions cannot be compared by machine.

## API endpoints

- `/v2/vuln/{identifier}`, `/v2/info/{identifier}`: per-source record `adobe`, with the bulletin id in `aliases`.
- `/v2/vuln/{identifier}/affected`: Adobe product and version text.
- `/v2/vuln/{identifier}/advisories`: description and references.
- `/v2/crit/lookup` and `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `adobe`.

**Raw endpoint:** none: bulletin HTML is archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * 3` (Wednesday 06:00 UTC), the morning after Adobe's release day. The published schedule runs on Monday, which leaves a Patch Tuesday bulletin unseen for six days. Every run downloads all bulletin pages, so a daily schedule costs about 150 page fetches a day; weekly after release day is the better trade.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. A run that reaches its time limit reports `task.truncated` with a `remaining` count and does not mark the source as read. The next run passes over the stored bulletins, about a second a page, and goes further.

## Hardware

The published CPU and memory fit. No scratch disk beyond writable `/tmp`. Each run transfers all bulletin pages (tens of megabytes). The first run stores the CVEs of the bulletins listed; later runs add tens a month.

## Depends on and feeds

No prerequisites. CRIT publication uses the CVE's canonical publication date when [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) has already loaded it. Unplaced bulletins feed [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Look up Adobe's own CVSS, CWE and affected-version text for a CVE with `vulnesis vdb vuln` or `vulnesis vdb affected`, pointing the CLI at your vdb-api with `VULNESIS_API_URL`.
- Look up a record by its `APSB` id. The alias resolves to a single CVE, so for a bulletin with several CVEs, use the bulletin link in `references` to see the full list.
- Query CRIT records for Adobe cloud services through `/v2/crit/lookup`.
