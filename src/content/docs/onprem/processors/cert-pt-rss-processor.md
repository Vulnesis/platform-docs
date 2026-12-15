---
title: "CNCS security alerts (CERT.PT, Portugal)"
nav: "CERT-PT"
description: "Portuguese-language CNCS security alerts, stored per CVE or under a CERTPT id, with any CVSS vector the alert publishes."
order: 609
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://www.cncs.gov.pt/docs/alertas-seguranca/feed-rss/index.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
`cert-pt-rss-processor` reads the security alerts of Portugal's Centro Nacional de Cibersegurança (CNCS, which runs CERT.PT) and adds a `cert-pt` record to each CVE an alert names, or one record under a `CERTPT-` id for alerts without a CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-pt-rss-processor` |
| Image | `go-processors:cert-pt-rss-processor-<commit>` from your registry |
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

CNCS publishes its "Alertas de Segurança" as an RSS 2.0 feed at [cncs.gov.pt](https://www.cncs.gov.pt/docs/alertas-seguranca/feed-rss/index.xml). There are three alert kinds: vulnerability alerts, threat alerts and malicious-code alerts; only the first reliably names CVEs. Content is Portuguese. The feed carries a long history (about 300 items) and gains a few alerts a week. For each new or changed item the processor also fetches the article page, which sits behind a cookie challenge that the processor answers.

Outbound host: `www.cncs.gov.pt`. No credential. Nothing is cloned.

## Licence and passthrough

CNCS states no redistribution licence for the feed; Vulnesis treats a public advisory feed as an implicit licence to aggregate (see the [licensing appendix](/vdb-api/sources/licensing/)). Check the publisher's terms before you redistribute. Text, vectors and links are served as published, tagged `cert-pt`. Vulnesis-derived fields: the `CERTPT-` identifier, its GCVE issuance, and a severity label computed from a bare score.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids on the article page | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| Article number, when no CVE | `cveMetadata.cveId` as `CERTPT-YYYY-NNNNNN` | `/v2/vuln/{identifier}`, `/v2/gcve` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `Descrição`, `Impacto`, `Resolução` sections | `containers.cna.descriptions[].value` (`lang` `pt`), as one combined text | `/v2/vuln/{identifier}/advisories` |
| First `CVSS:` or v2 vector, else a stated score | `containers.cna.metrics[]` (`cvssV4_0`, `cvssV3_1`, `cvssV3_0`, `cvssV2_0`) | `/v2/vuln/{identifier}` |
| `pubDate` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `link` and `Referências` links | `containers.cna.references[].url` | `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- Alerts with no CVE are kept under `CERTPT-` plus the publication year and article number, with a GCVE issuance so they list in `/v2/gcve`. If the publication date cannot be read, the current year is used, which can give the same alert a different id in another year.
- When the article page will not load, the feed description is used instead.
- One vector (the first on the page) is applied to every CVE in the alert. A score stated without a vector is stored with a severity computed from it.
- CVE ids are read from the whole page, not only the article body, so ids in page furniture can be attached.
- Co-listed CVEs are not recorded as aliases. Unchanged items (same id, date and title) are skipped; use `--all` or `--force` to reprocess.
- The upstream item is archived to the object store. No AI calls are made, although the manifest passes AI settings.
- Weakness: descriptions are Portuguese only, so the Vulnesis keyword-derived CVSS v4.0 rarely applies, and threat and malicious-code alerts have no product or version data at all.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record, `x_dataSource` `cert-pt`; also by `CERTPT-` id.
- `/v2/info/{identifier}`: `cert-pt` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: Portuguese `descriptions[]` and `references`, `source` `cert-pt`.
- `/v2/gcve` and `/v2/gcve/{year}/{month}`: the minted `CERTPT-` ids.

**Raw endpoint:** none: upstream items are archived to the object store but not served by the API.

## Scheduling

Recommended `0 6 * * *`: a few alerts a week, and a long feed window. The published schedule is right. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (`PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap. A run with nothing new downloads only the feed; pages are fetched only for new or changed alerts, so extra runs are cheap.

## Hardware

Published CPU and memory fit easily. No `/data` use; `/tmp` must be writable. The first run fetches about 300 article pages at a paced rate (a few minutes, tens of megabytes); later runs fetch a handful. Growth: a few hundred records at first, then a few a week.

## Depends on and feeds

Nothing must run first. CVE records join those from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) by id.

## Use cases

- Show Portugal's national alerts beside a CVE with `vulnesis vdb advisories`, with `VULNESIS_API_URL` set to your vdb-api.
- Track CNCS threat and malware alerts that have no CVE through their `CERTPT-` ids in `/v2/gcve`.
