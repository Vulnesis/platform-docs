---
title: "ServiceNow security advisories"
nav: "ServiceNow"
description: "ServiceNow PSIRT advisories from the Now Support knowledge base, stored under their KB numbers and linked to the CVEs they fix."
order: 527
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://support.servicenow.com/kb?id=kb_article_view&sysparm_article=KB1226057"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * FRI"
rawEndpoint: "none"
---
`servicenow-kb-fetch-processor` reads ServiceNow's security advisory index article and each advisory it links, and stores one record per advisory under its KB number.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `servicenow-kb-fetch-processor` |
| Image | `go-processors:servicenow-kb-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 6 * * FRI` UTC, weekly on Friday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

ServiceNow's PSIRT lists its CVE advisories in one knowledge base article, [KB1226057](https://support.servicenow.com/kb?id=kb_article_view&sysparm_article=KB1226057), which links to a KB article per advisory. Pages are server-rendered HTML with an embedded JSON-LD article block; there is no RSS, JSON API or CSAF. Volume is small: a few dozen advisories since 2017, about 10 to 15 a year. Each advisory names the fixed patch per release family (Zurich, Yokohama, Xanadu and so on).

Outbound host: `support.servicenow.com`. Each run fetches the index and every linked article, half a second apart. No scratch files.

## Licence and passthrough

ServiceNow is not listed in the [licensing appendix](/vdb-api/sources/licensing/) and its support portal states no redistribution licence for advisory text: check the publisher's terms before redistributing. Titles, descriptions and links are served as published, tagged `servicenow`. Nothing is Vulnesis-derived in these records. Credit ServiceNow if you pass the text on.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| KB number | `cveMetadata.cveId` (for example `KB2693566`) | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| JSON-LD `datePublished`, else `dateModified` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| article body (first 1,500 characters) | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `Resolution`, `Mitigation` or `What you should do` paragraph | a second description prefixed `Resolution:` | same |
| article URL and URLs in the body | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| CVE and GHSA ids in the body | `x_aliases` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- An advisory is rewritten only when its KB number, publication date or page content changes.
- Links in the body are kept as references after removing analytics and asset hosts; cve.org, NVD and GHSA links are typed as advisories, release and patch links as patches.
- Release-family fix tables and the CVSS score are parsed but not stored as affected versions or metrics.
- Cloud resource (CRIT) records are produced only with `--emit-crit=true`. The published task does not pass it, so a default install writes none.
- Opinion: ServiceNow states fixes as release family plus patch name, which is not a version range; the API shows these advisories without affected products or fixed versions, so use the description text. The index page is the only discovery path: an advisory ServiceNow does not link there is never found.

## API endpoints

- `/v2/vuln/{identifier}` with the KB number returns the advisory (`x_dataSource` `servicenow`); the CVE's record lists it in `x_aliases` when the CVE is already in your database.
- `/v2/vuln/{identifier}/advisories` with the KB number returns the description and resolution text.
- `/v2/search/vulns` finds advisories by title; `/v2/gcve` with `source=servicenow` lists them by date.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * FRI`, the published schedule. ServiceNow publishes about one advisory a month, so a weekly run is timely enough. Every run refetches all linked articles (a few dozen requests), so running daily is possible but adds load on ServiceNow for little gain. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is a few dozen HTML pages, under a few megabytes. No writes to `/tmp` or `/data`. The source holds a few dozen records. First and later runs both take under a minute.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so alias links to CVE records can be written.
- With CRIT emission on, unplaced advisories are queued for [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Find the ServiceNow KB article for a CVE with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Read ServiceNow's resolution text with `vulnesis vdb advisories` on the KB number.
- In Vulnesis's hosted Resolve Platform, the advisories are found through Lookup search.
