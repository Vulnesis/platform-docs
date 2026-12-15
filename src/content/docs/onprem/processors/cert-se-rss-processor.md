---
title: "CERT-SE advisories (Sweden)"
nav: "CERT-SE"
description: "Swedish-language CERT-SE news and advisories, stored per CVE with the CVSS score the text states."
order: 610
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://www.cert.se/feed/rss.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6,18 * * *"
rawEndpoint: "none"
---
`cert-se-rss-processor` reads the CERT-SE feed from the Swedish Civil Contingencies Agency and adds a `cert-se` record, with the Swedish summary and any stated CVSS score, to each CVE an item names.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-se-rss-processor` |
| Image | `go-processors:cert-se-rss-processor-<commit>` from your registry |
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

CERT-SE, Sweden's national CSIRT within the Swedish Civil Contingencies Agency (MSB), publishes an RSS 2.0 feed at [cert.se/feed/rss.xml](https://www.cert.se/feed/rss.xml). It declares a daily update period and carries only the 10 most recent entries. About 60% are vulnerability notices that name CVEs and state a CVSS score in Swedish ("klassning på 9.8 enligt CVSS 3.1"); the rest are guidance articles and weekly digests.

Outbound host: `www.cert.se`, one request per run. No credential. Nothing is cloned.

## Licence and passthrough

CERT-SE states no redistribution licence for the feed; Vulnesis treats a public advisory feed as an implicit licence to aggregate (see the [licensing appendix](/vdb-api/sources/licensing/)). Check the publisher's terms before you redistribute. The Swedish text and link are served as published, tagged `cert-se`. Vulnesis-derived fields: the severity label computed from the stated score, and the CVSS version assumed when the text gives none.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids in `description` | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `description` (HTML stripped) | `containers.cna.descriptions[].value` (`lang` `sv`) | `/v2/vuln/{identifier}/advisories` |
| Stated score and CVSS version | `containers.cna.metrics[].cvssV3_1` (or `cvssV3_0`, `cvssV4_0`, `cvssV2_0`) `baseScore`, `baseSeverity`, no vector | `/v2/vuln/{identifier}` |
| `pubDate` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `link` | `containers.cna.references[].url` | `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- Items without a CVE id (guidance, weekly digests) are skipped.
- The one score in an item is applied to every CVE the item names. With no version stated, CVSS 3.1 is assumed.
- When neither Swedish phrasing matches, the first decimal within 60 characters of "CVSS" is taken as the score. Text such as "enligt CVSS 3.1" without a score can therefore be stored as a score of 3.1.
- No CWEs, affected products or reference links beyond the item link are extracted.
- Co-listed CVEs are not recorded as aliases. Items with an unchanged link, title and date are skipped; use `--all` or `--force` to reprocess.
- The upstream item is archived to the object store. No AI calls are made, although the manifest passes AI settings.
- Weakness: a 10-item window means a busy day can push items out before a daily run sees them, and score-only metrics without vectors cannot be recomputed or checked.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record, `x_dataSource` `cert-se`.
- `/v2/info/{identifier}`: `cert-se` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: Swedish `descriptions[]` with `source` `cert-se`.

**Raw endpoint:** none: upstream items are archived to the object store but not served by the API.

## Scheduling

Recommended `0 6,18 * * *`: the feed keeps only 10 entries, so two runs a day guard against items scrolling out. The published schedule is daily, which is usually enough. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (`PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap, and a run with nothing new ends after one small download, so extra runs cost almost nothing.

## Hardware

Published CPU and memory are far more than needed. No `/data` use; `/tmp` must be writable. Network per run is one feed of tens of kilobytes. Growth is a few records a week. A first run only sees the current 10 items; there is no history to backfill.

## Depends on and feeds

Nothing must run first. CVE records join those from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and [nist-nvd-recent-json-processor](/onprem/processors/nist-nvd-recent-json-processor/) by id.

## Use cases

- See whether CERT-SE has warned about a CVE and how it rated it, through `/v2/info/{identifier}` and `vulnesis vdb vuln` with `VULNESIS_API_URL` set to your vdb-api.
- Give Swedish-speaking teams the national advisory text with `vulnesis vdb advisories`.
