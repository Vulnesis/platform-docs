---
title: "CERT.at security warnings"
nav: "CERT.at"
description: "Austrian national CERT security warnings in German, stored per CVE with CERT.at's description, affected systems, score and references."
order: 602
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://www.cert.at/cert-at.de.warnings.atom_1.0.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
`cert-at-rss-processor` reads CERT.at's warnings feed and adds a `cert-at` record to each CVE a warning names, with the German description, affected systems and references.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-at-rss-processor` |
| Image | `go-processors:cert-at-rss-processor-<commit>` from your registry |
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

CERT.at, Austria's national CERT, publishes security warnings (Warnungen) for widely used products as an Atom 1.0 feed at [cert.at](https://www.cert.at/cert-at.de.warnings.atom_1.0.xml). Warnings are in German and structured under fixed headings: Beschreibung, Auswirkungen, Betroffene Systeme, Abhilfe and Informationsquelle(n). The feed is a rolling window of about 18 recent warnings; CERT.at issues a few a week.

Outbound host: `www.cert.at`. One request per run. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists CERT.at among sources where redistribution is generally permitted with attribution. Text is served as published, in German, tagged `cert-at`. Vulnesis-derived parts: the vendor name split from each affected system line, the severity band computed from the score when CERT.at gives none, and a CVSS v4.0 vector computed from the description text. Credit CERT.at when redistributing.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| each `CVE-Nummer(n)` id | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<published>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| Beschreibung text | `containers.cna.descriptions[].value`, `lang` `de` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `CVSS Base Score` | `containers.cna.metrics[]` (score only, no vector) | `/v2/vuln/{identifier}` |
| Betroffene Systeme list items | `containers.cna.affected[].vendor`, `product` | `/v2/vuln/{identifier}/affected` |
| advisory link, Informationsquelle(n) links | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| CWE ids in the text | `containers.cna.problemTypes[]` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Warnings without a CVE (phishing, campaigns) are skipped.
- A warning is reprocessed only when its id, title or `updated` value changes.
- A warning naming several CVEs creates one `cert-at` record per CVE, each with the warning's full text, products and score. CVEs from the same warning are not aliased to each other.
- Opinion: CERT.at often gives "CVSS Base Score: bis zu 9.8" (up to), the highest score in the warning, and the processor applies that one score to every CVE in it, labelled as CVSS 3.1 without a vector. Treat it as a warning-level ceiling, not a per-CVE score. Affected systems are free-text German list items, so there are no machine-readable versions.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE id includes a record with `x_dataSource` `cert-at` beside the CVE's other sources.
- `/v2/vuln/{identifier}/affected` includes CERT.at's affected system lines.
- `/v2/vuln/{identifier}/advisories` includes the German description.
- `/v2/gcve` with `source=cert-at` lists records by date.

**Raw endpoint:** none: parsed warnings are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * *`, the published schedule. With an 18-item window and a few warnings a week, a daily run will not miss items; a run is one request and unchanged warnings are skipped. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is one small XML file. No writes to `/tmp` or `/data`. The source adds hundreds of CVE records a year. There is no backfill: only warnings in the window when you install are collected.

## Depends on and feeds

- Records are keyed by CVE and stand alone; running [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first lets them join the CVE's other sources.
- No other processor consumes this output.

## Use cases

- Show German-language warning text to Austrian or DACH stakeholders with `vulnesis vdb advisories` against your vdb-api (`VULNESIS_API_URL`).
- See which CVEs a national CERT considered important enough to warn about.
- In Vulnesis's hosted Resolve Platform, the text appears in Lookup advisories for the CVE.
