---
title: "CERT.LV advisories (Latvia)"
nav: "CERT-LV"
description: "Advisories from the Latvian national CERT feed, mostly republished CERT/CC notes and CISA alerts, stored per CVE."
order: 608
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://cert.lv/rss/attacks.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
`cert-lv-rss-processor` reads the CERT.LV advisory feed and adds a `cert-lv` record, with English description and references, to each CVE an item names.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-lv-rss-processor` |
| Image | `go-processors:cert-lv-rss-processor-<commit>` from your registry |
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

CERT.LV, Latvia's national CERT, publishes an RSS 2.0 feed at [cert.lv/rss/attacks.xml](https://cert.lv/rss/attacks.xml). Its items are mostly republished CERT/CC vulnerability notes (structured HTML sections: Overview, Description, Impact, Solution, References, with CVE ids in tables) and CISA alerts. Feed metadata is Latvian; item content is English. The feed holds about 15 items and changes a few times a week. The server can be slow to send the body, so the processor allows up to five minutes for the download.

Outbound host: `cert.lv`, one request per run. No credential. Nothing is cloned.

## Licence and passthrough

CERT.LV publishes the feed without a stated licence; the [licensing appendix](/vdb-api/sources/licensing/) lists it under vendor terms where redistribution is generally permitted with attribution. Most content originates with CERT/CC, whose terms allow free non-commercial redistribution and require permission for commercial use, so check both publishers' terms before you redistribute. Text and links are served as published, tagged `cert-lv`. The only Vulnesis-derived field is a CVSS v4.0 vector derived from the English description by keyword rules.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids in `description` | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `Overview` and `Description` sections | `containers.cna.descriptions[].value` (`lang` `en`) | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `pubDate` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `link` and `References` section links | `containers.cna.references[].url`, `references` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- Items without a CVE id are skipped.
- A multi-CVE item becomes one record per CVE with the same text; co-listed CVEs are not recorded as aliases.
- No scores, CWEs or affected products are taken from this feed, even where the CERT/CC note has them.
- The record's advisory link is the original CERT/CC or CISA URL, not a cert.lv page.
- An item is skipped when its link, title and publication date are unchanged since the last run. Use `--all` or `--force` to reprocess.
- Impact and Solution text is kept only in the archived item, not in API descriptions or `solutions`.
- The upstream item is archived to the object store. No AI calls are made, although the manifest passes AI settings.
- Weakness: this feed adds little that is unique. The same notes arrive first-hand, with richer fields, from [certcc-json-processor](/onprem/processors/certcc-json-processor/) and [cert-us-rss-processor](/onprem/processors/cert-us-rss-processor/), so most CVEs gain a duplicate per-source record with the same text.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record, `x_dataSource` `cert-lv`.
- `/v2/info/{identifier}`: `cert-lv` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: `descriptions[]` and advisory `references` with `source` `cert-lv`.
- `/v2/vuln/{identifier}/timeline`: advisory links as `advisory` events.

**Raw endpoint:** none: upstream items are archived to the object store but not served by the API.

## Scheduling

Recommended `0 6 * * *`: the feed changes a few times a week and holds about 15 items, so a daily run misses nothing. The published schedule is right. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (`PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap. A run with nothing new finishes once the feed downloads. If you already run certcc-json-processor and cert-us-rss-processor, you can switch this task off with `PROCESSORS_DISABLED` and lose little.

## Hardware

Published CPU and memory are more than enough. No `/data` use; `/tmp` must be writable. Network per run is one small feed. Growth is a handful of records a week.

## Depends on and feeds

Nothing must run first. CVE records join those from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) by id.

## Use cases

- Confirm that the Latvian national CERT has relayed a CVE, through `sources[].name` on `/v2/info/{identifier}`.
- Read the relayed advisory text with `vulnesis vdb advisories`, with `VULNESIS_API_URL` set to your vdb-api.
