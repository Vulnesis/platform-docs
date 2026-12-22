---
title: "Snowflake security bulletins"
nav: "Snowflake"
description: "Snowflake connector and driver security bulletins scraped from the Snowflake Security Hub, with CWE, CPE and affected version ranges."
order: 530
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://www.snowflake.com/en/why-snowflake/snowflake-security-hub/security-bulletins/"]
checked: ["vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "17 Dec 2026"
recommendedSchedule: "0 6 * * MON"
rawEndpoint: "none"
---
`snowflake-fetch-processor` scrapes Snowflake's security bulletin pages and stores one record per CVE, with the affected connector, its version range and the CWE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `snowflake-fetch-processor` |
| Image | `go-processors:snowflake-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 6 * * MON` UTC, weekly on Monday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | `SNOWFLAKE_PROXY_TOKEN`, `SNOWFLAKE_PROXY_URL` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `d13bd29ef18a`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Snowflake publishes security bulletins for its client connectors and drivers (C/C++, Node.js, Go, .NET, JDBC, Python, PHP PDO) as HTML pages in its [Security Hub](https://www.snowflake.com/en/why-snowflake/snowflake-security-hub/security-bulletins/). Each bulletin is one CVE with a publication date, description, CWE, a CPE with a version range and a resolution. There are a few dozen bulletins in total and one or two new ones a quarter. There is no feed or API.

Outbound host: `www.snowflake.com`. The processor reads the paginated listing, then each bulletin page one second apart. No scratch files.

## Egress proxy

The gate in front of `www.snowflake.com` weighs the network a request comes from. If your host's network gets HTTP 403 from it, give the task a relay on a network Snowflake answers: set `SNOWFLAKE_PROXY_URL` and `SNOWFLAKE_PROXY_TOKEN` and the listing and every bulletin page are fetched through it. The relay and the steps are in [Egress proxy for a source](/onprem/components/processors/#egress-proxy-for-a-source).

## Licence and passthrough

Snowflake is not listed in the [licensing appendix](/vdb-api/sources/licensing/). The bulletins are public disclosures without a stated redistribution licence: check the publisher's terms before redistributing. Content is served as scraped, tagged `snowflake`. Vulnesis-derived parts: the package name chosen from the title (for example `snowflake-connector-python`) and a CVSS v4.0 vector computed from the description, which appears in `metrics` (Snowflake publishes no vector).

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| CVE id in the bulletin URL | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| page title | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `Publication date` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| CVE description line | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `CWE-NNN` line | `containers.cna.problemTypes[]` | `/v2/vuln/{identifier}` |
| CPE string | `containers.cna.affected[]` package URL field, vendor `snowflake` | `/v2/vuln/{identifier}/affected` |
| `(versions >= X, < Y)` | `containers.cna.affected[].versions[]` (`version`, `lessThan`, semver) | `/v2/vuln/{identifier}/affected` |
| bulletin URL, resolution anchor | `containers.cna.references[].url` (advisory, patch) | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- If the previous successful run finished less than 24 hours ago, the run exits without fetching. Running more often than daily has no effect.
- A bulletin is rewritten only when its page HTML changes.
- Product and package are chosen from title keywords; an unrecognised title becomes the product name with no package.
- The CPE string is stored in the affected entry's package URL field, not as a CPE, and no ecosystem is set, so registry fix lookups do not match these records.
- The published task passes `--emit-crit=true`: each bulletin also produces a cloud resource (CRIT) record under provider `snowflake`. Bulletins describe client drivers, so these attributions are coarse.
- A failed bulletin fetch is not retried in the run; the run reports failure only when nothing was stored or failures exceed a set share of the bulletins tried. The listing's first page failing ends the run.
- The HTML is regex-scraped from a CMS layout; a Snowflake redesign will silently drop fields rather than fail. Only one version range per bulletin is captured.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE id includes a record with `x_dataSource` `snowflake` beside the CVE's other sources, and `x_crit` when a CRIT record exists.
- `/v2/vuln/{identifier}/affected` lists the connector and its range.
- `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `snowflake`.
- `/v2/gcve` with `source=snowflake` lists bulletins by date.

**Raw endpoint:** none: bulletin pages are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * MON`, the published schedule. One or two bulletins a quarter do not justify more, and the 24-hour freshness gate makes anything faster than daily a no-op. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Each run downloads the listing pages and every bulletin page, about a megabyte. No scratch disk is used. The source adds a few dozen records.

## Depends on and feeds

- Records are keyed by CVE and stand alone; running [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first lets them join the CVE's other sources.
- Bulletins the CRIT product map cannot place are queued for [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Check whether a Snowflake driver version in your estate is in a published range with `vulnesis vdb affected` against your vdb-api (`VULNESIS_API_URL`).
- Read Snowflake's own description and CWE for a CVE with `vulnesis vdb vuln`.
- In Vulnesis's hosted Resolve Platform, the records are found through Lookup search.
