---
title: "CERT-EU security advisories"
nav: "CERT-EU"
description: "CERT-EU security advisories for EU institutions, stored per CVE with the full advisory text, per-CVE CVSS scores, vendor, product and references."
order: 605
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://cert.europa.eu/publications/security-advisories-rss"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
`cert-eu-rss-processor` reads CERT-EU's security advisory feed, fetches each advisory's structured version, and adds a `cert-eu` record to every CVE the advisory names.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-eu-rss-processor` |
| Image | `go-processors:cert-eu-rss-processor-<commit>` from your registry |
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

CERT-EU, the cybersecurity service for the EU institutions, bodies and agencies, publishes security advisories (serials such as `2026-002`) on critical and high-severity vulnerabilities in widely used products. The [RSS feed](https://cert.europa.eu/publications/security-advisories-rss) lists the 10 most recent; each advisory also has a JSON version (the advisory URL with `/json` appended) whose `content_markdown` holds the full text with per-CVE CVSS statements and a references section. CERT-EU publishes a few advisories a month.

Outbound host: `cert.europa.eu`. One feed request plus one JSON request per new advisory. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists CERT-EU under CC BY 4.0. Attribute CERT-EU when redistributing. Text and scores are served as published, tagged `cert-eu`. Vulnesis-derived parts: vendor and product chosen from title keywords, the severity band computed from each score, and a CVSS v4.0 vector computed from the description text.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| each CVE id in `content_markdown` | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `content_markdown` | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| "CVE-... with a CVSS score of N.N" | `containers.cna.metrics[]` for that CVE | `/v2/vuln/{identifier}` |
| a `CVSS:` vector near a CVE, when present | `containers.cna.metrics[].vectorString` | `/v2/vuln/{identifier}` |
| advisory title (keyword match) | `containers.cna.affected[].vendor`, `product` | `/v2/vuln/{identifier}/affected` |
| advisory URL, `# References` links | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Advisories with no CVE are skipped.
- An advisory is reprocessed only when its guid, title or date changes.
- Scores are matched to CVEs sentence by sentence, in either word order, so each CVE gets its own score where CERT-EU states one. A vector is attached to the nearest CVE.
- A failed JSON fetch for one advisory is recorded as an error and the rest of the run continues; a run that stored nothing and hit errors exits with a failure.
- CVEs from the same advisory are not aliased to each other.
- Opinion: vendor and product come from a keyword map over the title, so an advisory for a vendor not in the map has an empty or rough affected entry, and there are no versions. The feed window is only 10 items; at CERT-EU's pace that is weeks of cover, but nothing older can be backfilled.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE id includes a record with `x_dataSource` `cert-eu`.
- `/v2/vuln/{identifier}/advisories` includes CERT-EU's full advisory text.
- `/v2/vuln/{identifier}/affected` includes the vendor and product.
- `/v2/gcve` with `source=cert-eu` lists records by date.

**Raw endpoint:** none: parsed advisories are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * *`, the published schedule. A few advisories a month against a 10-item window leaves ample margin; a run is one request when nothing changed. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is one feed plus a JSON document per new advisory, well under a megabyte. No writes to `/tmp` or `/data`. The source adds tens to a few hundred CVE records a year.

## Depends on and feeds

- Records are keyed by CVE and stand alone; running [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first lets them join the CVE's other sources.
- No other processor consumes this output.

## Use cases

- See which CVEs CERT-EU judged serious enough for an advisory to EU bodies, with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Read CERT-EU's recommended actions with `vulnesis vdb advisories`.
- In Vulnesis's hosted Resolve Platform, the text appears in Lookup advisories for the CVE.
