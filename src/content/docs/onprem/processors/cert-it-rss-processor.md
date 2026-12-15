---
title: "CSIRT Italia advisories (ACN)"
nav: "CSIRT-ITA"
description: "Italian-language CSIRT Italia security bulletins, stored per CVE or under a CERTIT id when no CVE is named."
order: 606
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://www.acn.gov.it/portale/feedrss/-/journal/rss/20119/723192"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
`cert-it-rss-processor` reads the CSIRT Italia bulletin feed from the Italian National Cybersecurity Agency (ACN) and adds a `cert-it` record to each CVE a bulletin names, or a record under its own bulletin code when no CVE exists yet.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-it-rss-processor` |
| Image | `go-processors:cert-it-rss-processor-<commit>` from your registry |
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

CSIRT Italia, part of the Agenzia per la Cybersicurezza Nazionale, publishes security bulletins as an RSS 2.0 feed at [acn.gov.it](https://www.acn.gov.it/portale/feedrss/-/journal/rss/20119/723192). The feed is a rolling window of about 50 items, written in Italian, with several new bulletins on most days. The feed text is a one-line summary; CVE ids and the bulletin code (for example `AL01/260331/CSIRT-ITA`) are on each bulletin's own page, so the processor fetches every page in the window.

Outbound host: `www.acn.gov.it`, one feed request plus about 50 page requests per run. No credential. Nothing is cloned.

## Licence and passthrough

ACN does not state a redistribution licence for the feed; Vulnesis treats it as an implicit licence to aggregate (see the [licensing appendix](/vdb-api/sources/licensing/)). Check the publisher's terms before you redistribute. Title, Italian summary and link are served as published, tagged `cert-it`. Vulnesis-derived fields: the severity score (mapped from the Italian keyword, see below), the vendor guessed from the title, and the `CERTIT-` identifier.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE ids on the bulletin page | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| Bulletin code, when no CVE | `cveMetadata.cveId` as `CERTIT-YYYY-ALnn-MMDD` | `/v2/vuln/{identifier}` |
| `title` | `containers.cna.title`; a product name picked from the title by pattern to `containers.cna.affected[].product` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/affected` |
| `description` | `containers.cna.descriptions[].value` (`lang` `it`) | `/v2/vuln/{identifier}/advisories` |
| Severity word `critica`, `alta`, `media`, `bassa` | `containers.cna.metrics[].cvssV3_1.baseScore` 9.5, 8.0, 5.0, 2.0, no vector | `/v2/vuln/{identifier}` |
| `pubDate` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `link` | `containers.cna.references[].url` | `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- A bulletin without a CVE is kept under a `CERTIT-` id built from its bulletin code and date; a bulletin with neither is skipped. When CSIRT Italia later assigns a CVE, the `CERTIT-` record stays separate. Unlike other minted CERT ids, these get no GCVE issuance, so they do not appear in `/v2/gcve`.
- If a bulletin page will not load, the record is built from the feed summary alone and often has no CVE.
- CVE ids are taken from the whole page text, which can include ids from related-content links.
- The score is a fixed value per severity word, not a CVSS assessment. It is rendered among the CNA metrics labelled `cert-it`, so it looks like a measured score.
- Proof-of-concept and active-exploitation mentions are detected but kept only in the archived item; they do not reach KEV or exploit routes.
- Unchanged bulletins (same feed id, title and date) are skipped, but every page is still fetched each run before that check.
- The upstream item is archived to the object store. No AI calls are made, although the manifest passes AI settings.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record, `x_dataSource` `cert-it`; also by `CERTIT-` id.
- `/v2/info/{identifier}`: `cert-it` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: Italian `descriptions[]` with `source` `cert-it`.
- `/v2/vuln/{identifier}/affected`: product from the title, no versions.

**Raw endpoint:** none: upstream items are archived to the object store but not served by the API.

## Scheduling

Recommended `0 6 * * *`: with a 50-item window and a few bulletins a day, daily runs miss nothing. The published schedule is right. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (`PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap. Each run refetches about 50 pages, so running much more often adds load on ACN for little gain.

## Hardware

Published CPU and memory fit with wide headroom. No `/data` use; `/tmp` must be writable. Network per run is a few megabytes of HTML. Growth is tens of records a week.

## Depends on and feeds

Nothing must run first. CVE records join those from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and [nist-nvd-recent-json-processor](/onprem/processors/nist-nvd-recent-json-processor/) by id.

## Use cases

- Show Italian-language national advisories next to a CVE with `vulnesis vdb advisories`, with `VULNESIS_API_URL` pointing at your vdb-api.
- Track bulletins that have no CVE yet by their `CERTIT-` id through `vulnesis vdb vuln`.
