---
title: "ACSC alerts (Australian Cyber Security Centre)"
nav: "ACSC alerts"
description: "Critical and high alerts from the Australian Cyber Security Centre RSS feed, stored as minted ACSC-YYYY-N records linked to the CVEs they mention."
order: 601
group: "Government and CERT advisories"
sources: ["processors.json@20b53560", "https://www.cyber.gov.au/rss/alerts"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 3,15 * * *"
rawEndpoint: "none"
---
`acsc-rss-processor` reads the Australian Cyber Security Centre's alert feed and stores each alert as an `ACSC-YYYY-N` record, linked to every CVE the alert mentions.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `acsc-rss-processor` |
| Image | `go-processors:acsc-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `30 15 * * *` UTC, daily at 15:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Australian Cyber Security Centre (ACSC, part of the Australian Signals Directorate) publishes critical and high alerts as an RSS 2.0 feed at [cyber.gov.au](https://www.cyber.gov.au/rss/alerts). The feed is a short rolling window of current alerts, usually two or three items, not an archive: older alerts drop out. Alerts appear a few times a month. ACSC's separate advisories and news feeds are not read.

Outbound host: `www.cyber.gov.au`. One request per run, over HTTP/1.1 with retries and long timeouts because the site's front end is slow to answer automated clients. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists ACSC under CC BY 4.0, © Commonwealth of Australia. Attribute the Commonwealth of Australia (ACSC) when redistributing. Alert text is served as published, tagged `acsc`. The `ACSC-YYYY-N` identifier and its GCVE issuance are Vulnesis-minted; ACSC alerts have no public identifier of their own.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| minted per new alert | `cveMetadata.cveId` (`ACSC-YYYY-N`) | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `<description>` | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `<link>`, else `<guid>` | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| CVE ids in title and description | `x_aliases` | `/v2/vuln/{identifier}` |
| minted id | GCVE issuance `GCVE-110-ACSC-YYYY-N` | `/v2/gcve/{year}/{month}` |

## Processing conditions and source shortcomings

- An alert is identified by its URL. An alert already stored is skipped, even if ACSC edits it; `--all` reprocesses every item in the window in place and keeps existing identifiers.
- The sequence number continues from the highest issued for the alert's publication year.
- An alert whose `<pubDate>` cannot be parsed is not stored: it is set aside in the object store and the run reports an error, so no identifier is minted for a wrong year.
- Opinion: because the feed is a two-or-three item window, an alert that appears and disappears between runs is lost for good, and there is no archive to backfill from. Alerts are prose: no products, versions or scores are stored, so the value is the CVE link and the fact that a national agency raised it.

## API endpoints

- `/v2/vuln/{identifier}` with `ACSC-YYYY-N` returns the alert (`x_dataSource` `acsc`); the CVE's record lists it in `x_aliases` when the CVE is in your database.
- `/v2/identifiers` with `prefix=ACSC-`, `/v2/gcve` with `source=acsc`, and `/v2/gcve/{year}/{month}` for the issuances.

**Raw endpoint:** none: parsed alerts are archived to the object store but not served by the API.

## Scheduling

Recommended: `30 3,15 * * *`. The window is tiny, so polling twice a day lowers the chance of missing a short-lived alert; a run is one request and stored alerts are skipped. The published once-a-day schedule works but leaves a larger gap. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is one small XML file. No writes to `/tmp` or `/data`. The source adds a few dozen records a year. If your egress goes through a proxy, allow long response times to `www.cyber.gov.au`.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first: links to CVEs are written only when the CVE record exists.
- No other processor consumes this output.

## Use cases

- Flag CVEs that the Australian government has issued an alert for, by checking `x_aliases` with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Keep an archive of ACSC alerts that ACSC itself does not retain in its feed.
- In Vulnesis's hosted Resolve Platform, the alerts are found through Lookup search.
