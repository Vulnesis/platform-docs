---
title: "Vercel security bulletins"
nav: "Vercel"
description: "Vercel security bulletins and incident notices from vercel.com/kb/bulletin, stored under their CVE when one is named and linked to the bulletin slug."
order: 535
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://vercel.com/kb/bulletin"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 5 * * *"
rawEndpoint: "none"
---
`vercel-security-bulletins-fetch-processor` reads Vercel's security bulletin index and each bulletin page, and stores one record per bulletin, keyed by CVE where the bulletin names one.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `vercel-security-bulletins-fetch-processor` |
| Image | `go-processors:vercel-security-bulletins-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 5 * * MON` UTC, weekly on Monday at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Vercel publishes security bulletins and incident notices (for the Vercel platform and Next.js) in its knowledge base at [vercel.com/kb/bulletin](https://vercel.com/kb/bulletin). They are HTML pages with no feed, no pagination and no archive. Publication is incident-driven: only a handful of bulletins exist, but one can appear at any time and often concerns an actively exploited Next.js issue.

Outbound host: `vercel.com`. Each run fetches the index and every bulletin, 200 ms apart. No scratch files.

## Licence and passthrough

Vercel is not listed in the [licensing appendix](/vdb-api/sources/licensing/) and the pages state no redistribution licence: check the publisher's terms. Text is served as published, tagged `vercel`. Nothing in the record is Vulnesis-derived; CRIT attribution, when switched on, is.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| first CVE id in title or body, else the URL slug | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| slug and other CVEs (when a CVE is primary) | `x_aliases` | `/v2/vuln/{identifier}` |
| `<title>` without the site suffix | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `lastUpdated` in the page data | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| meta description, else body text (first 2,000 characters) | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| page URL | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Every run fetches the full index; there is no freshness gate.
- A bulletin is rewritten only when its parsed content changes.
- The date is Vercel's last-updated date, so a revised bulletin shows its revision date as the publication date.
- No CVSS, CWE, affected packages or fixed versions are stored, though Next.js bulletins state fixed versions in prose.
- Cloud resource (CRIT) records are produced only with `--emit-crit=true`. The published task does not pass it, so a default install writes none.
- Opinion: slug-keyed bulletins (no CVE) have lowercase ids such as `vercel-april-2026-security-incident`; the API upper-cases the part before the first dash on lookup, so those records are found through search but not by direct id. For Next.js CVEs, the npm advisory sources carry the version ranges that these bulletins lack.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE id includes a record with `x_dataSource` `vercel`.
- `/v2/search/vulns` finds bulletins by title, including slug-keyed ones.
- `/v2/gcve` with `source=vercel` lists records by date.

**Raw endpoint:** none: parsed bulletins are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 5 * * *`. Bulletins are incident-driven and often urgent, and a run is a few small page fetches, so daily is cheap; the weekly published schedule can be six days late. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is the index plus a few bulletin pages, a few megabytes at most. No writes to `/tmp` or `/data`. The source adds fewer than twenty records.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so CVE-keyed bulletins join the CVE's other sources.
- No other processor consumes this output.

## Use cases

- Read Vercel's own statement on a Next.js CVE with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Track Vercel platform incidents alongside CVE data.
- In Vulnesis's hosted Resolve Platform, the bulletins are found through Lookup search.
