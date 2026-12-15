---
title: "Salesforce security advisories"
nav: "Salesforce"
description: "Salesforce, Tableau, MuleSoft, Slack and Heroku security advisories from Salesforce's advisory RSS feed, linked to the CVEs and GHSAs they cite."
order: 525
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://security.salesforce.com/security-advisories/rss"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 5 * * *"
rawEndpoint: "none"
---
`salesforce-advisories-rss-processor` reads Salesforce's security advisory feed and stores one record per advisory under Salesforce's own article identifier, linked to every CVE and GHSA the advisory names.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `salesforce-advisories-rss-processor` |
| Image | `go-processors:salesforce-advisories-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 5 * * SAT` UTC, weekly on Saturday at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Salesforce publishes security advisories for its product family (Tableau, MuleSoft, Slack, Heroku, Marketing Cloud, Commerce Cloud and the core platform) as an RSS 2.0 feed at [security.salesforce.com](https://security.salesforce.com/security-advisories/rss). The feed holds the whole history since 2017, about a hundred items, and grows by roughly 6 to 28 advisories a year. Most items are informational notices without a CVE. The linked help articles render only in a browser, so the RSS `<description>` is the full text the processor works from.

Outbound host: `security.salesforce.com`. One request per run; no scratch files.

## Licence and passthrough

Salesforce's advisories are public but carry no stated redistribution licence, and Salesforce is not listed in the [licensing appendix](/vdb-api/sources/licensing/). Check the publisher's terms before you redistribute the text. Titles, descriptions and links are served as published, tagged `salesforce`. The language tag on each description is detected by Vulnesis (the feed carries none). If you pass API output on, credit Salesforce as the author.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| article id from `<link>` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `<description>` (first 1,500 characters) | `containers.cna.descriptions[].value`, `lang` detected | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `<link>` and URLs in `<description>` | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| CVE and GHSA ids in title and description | `x_aliases` on the CVE's record | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The record id comes from the article link: a numeric help article id, or `status-`, `tableau-` or `mulesoft-` followed by the last path segment, or the host name and last segment for any other link. Items with no derivable id are skipped.
- An item is rewritten only when its id, publication date or body text changes.
- Salesforce republishes one advisory per language and per site. When a new item cites exactly the same set of CVEs as a stored one, its URL and text are folded into the earliest record instead of creating a second record. Items with no CVE are never folded, so CVE-less translations stay as separate records.
- The CVSS score quoted in the body is not stored as a metric. It is only used for cloud resource attribution.
- Analytics and asset CDN links are dropped from references.
- Cloud resource (CRIT) records are only produced when the task runs with `--emit-crit=true`. The published task does not pass it, so a default install writes none.
- Opinion: the feed has no affected versions and no structured product field, so the API shows no affected products for these records. The lowercase slug ids (`tableau-...`, `status-...`) do not survive the API's identifier normalisation, which upper-cases the part before the first dash, so those records are reachable through search and aliases but not by direct lookup.

## API endpoints

- `/v2/vuln/{identifier}` with the numeric article id returns the record with `x_dataSource` `salesforce`; a CVE's record lists the advisory in `x_aliases` when the CVE is already in your database.
- `/v2/search/vulns` finds advisories by title or description text.
- `/v2/gcve` with `source=salesforce` lists records in a date range.
- `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `salesforce`, only when CRIT emission is switched on.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 5 * * *`. A run is one feed request and unchanged items are skipped, so daily polling costs almost nothing and catches advisories within a day; the weekly published schedule can leave a critical Tableau advisory unseen for six days. In a fork of onprem-k3s, change the schedule where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap: a run still going blocks the next.

## Hardware

The published CPU and memory are ample for a feed of this size; no extra headroom is needed. Network per run is one small XML download. The processor writes nothing to `/tmp` or `/data`. The source contributes about a hundred records in total. First and later runs take seconds.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) or the [NVD processors](/onprem/processors/nist-nvd-recent-json-processor/) first: alias links are written only to CVE records that already exist.
- With CRIT emission on, advisories the deterministic product map cannot place are queued for [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Look up a Salesforce advisory and the CVEs it covers with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Read the advisory text and links with `vulnesis vdb advisories` on the article id.
- In Vulnesis's hosted Resolve Platform, the same records are found through Lookup search.
