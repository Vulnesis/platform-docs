---
title: "Tencent Blade Team advisories"
nav: "Tencent Blade"
description: "Tencent Blade Team research advisories, read from Internet Archive snapshots of blade.tencent.com and stored under their CVE ids."
order: 533
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://blade.tencent.com/en/advisories/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 4 * * SUN"
rawEndpoint: "none"
---
`tencent-blade-fetch-processor` collects Tencent Blade Team's English advisories from the Internet Archive's copies of the team's site and stores one record per advisory under its CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `tencent-blade-fetch-processor` |
| Image | `go-processors:tencent-blade-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 4 * * SUN` UTC, weekly on Sunday at 04:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Tencent Blade Team, a Tencent security research group, published advisories (LoRaDawn, QualPwn, Magellan, V-Ghost and others) at [blade.tencent.com](https://blade.tencent.com/en/advisories/). The live site is not reliably reachable outside mainland China, so the processor lists the archived advisory pages through the Wayback Machine's CDX API and reads the most recent snapshot of each. Only a handful of English advisories are archived, and the team has published little since; treat the source as historical.

Outbound host: `web.archive.org` only. Requests are paced at one per second. No scratch files.

## Licence and passthrough

Tencent Blade is not listed in the [licensing appendix](/vdb-api/sources/licensing/). The advisories are Tencent's public disclosures, read from the Internet Archive's copy; neither states a redistribution licence, so check the publisher's terms. Content is served as published, tagged `tencent-blade`. Vulnesis-derived parts: a CVSS v4.0 vector computed from the description (in `metrics`) and, where the page gives no date, a publication date of 1 January of the CVE's year.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| first CVE id in the advisory body | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| archived `<title>` (archive prefix removed) | `containers.cna.title` | `/v2/vuln/{identifier}` |
| "On Month D, YYYY" or first ISO date in the body | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| advisory body | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| original blade.tencent.com URL, cve.mitre.org links for other CVEs named | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The run exits early when the previous successful run is within the stored refresh interval (one day).
- Only leaf advisory pages under `/en/advisories/` that the archive captured with status 200 are read.
- A page is rewritten only when the archived HTML changes.
- Other CVEs named in an advisory become cve.org references, not aliases or records of their own.
- The archived pages quote CVSS in prose, but no score, vector, vendor, product or affected version is extracted.
- Opinion: coverage is bounded by what the Wayback Machine happened to crawl, not by what Tencent published. The 1 January fallback date can become the earliest publication date known for the CVE, which pulls the CVE's timeline earlier than it should be.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE id includes a record with `x_dataSource` `tencent-blade`.
- `/v2/vuln/{identifier}/timeline` uses the earliest publication date across sources, so this record can move the "CVE Published" event.
- `/v2/gcve` with `source=tencent-blade` lists the records.

**Raw endpoint:** none: archived HTML is stored in the object store but not served by the API.

## Scheduling

Recommended: `0 4 * * SUN`, the published schedule. The source is effectively static and the archive crawls it rarely, so weekly is more than enough; monthly would also do. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap. You can also switch the task off with `PROCESSORS_DISABLED` once it has run once.

## Hardware

The published CPU and memory are ample. Network per run is one CDX query plus one archived page per advisory, well under a megabyte. No writes to `/tmp` or `/data`. The source adds fewer than ten records. Wayback responses can be slow; runs still finish well inside the budget.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so the records join the CVE's other sources.
- No other processor consumes this output.

## Use cases

- Read the original researcher write-up for the Blade CVEs (Qualcomm Wi-Fi, LoRaWAN, SQLite) with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Keep historic research disclosures in an air-gapped VDB without reaching the Tencent site.
- In Vulnesis's hosted Resolve Platform, the records are found through Lookup search.
