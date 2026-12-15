---
title: "SICK PSIRT advisories"
nav: "SICK PSIRT"
description: "SICK AG industrial sensor advisories (SCA-YYYY-NNNN) from the PSIRT Atom feed, with CVEs, CVSS and CWE taken from each advisory's CSAF document."
order: 528
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://tools.sick.com/rss/psirt/advisories.atom"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 7 * * *"
rawEndpoint: "none"
---
`sick-psirt-rss-processor` reads the SICK PSIRT advisory feed and stores one record per `SCA-` advisory, scored from the CSAF document SICK links for each one.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `sick-psirt-rss-processor` |
| Image | `go-processors:sick-psirt-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 7 * * TUE` UTC, weekly on Tuesday at 07:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

SICK AG, a maker of industrial sensors and automation devices, publishes PSIRT advisories as an Atom 1.0 feed at [tools.sick.com](https://tools.sick.com/rss/psirt/advisories.atom). Each entry links a PDF advisory and a CSAF 2.0 JSON document. The feed holds the full list, a few dozen to around 80 advisories, and gains a few a month at most.

Outbound hosts: `tools.sick.com` for the feed and `www.sick.com` for the CSAF documents. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) places SICK PSIRT under "implicit or no stated licence"; the CSAF documents are marked TLP:WHITE. Content is served as published, tagged `sick-psirt`. One field is Vulnesis-derived: a CVSS v4.0 vector computed from the description text, which appears in the record's `metrics` next to SICK's own scores. Check the publisher's terms before redistributing the advisory text.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `SCA-YYYY-NNNN` from `<title>` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `<title>` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<updated>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `<summary>` (HTML stripped) | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| product names after `):` in the title | `containers.cna.affected[].product`, vendor `SICK` | `/v2/vuln/{identifier}/affected` |
| PDF and CSAF links | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| CSAF `vulnerabilities[].cve` | `x_aliases` | `/v2/vuln/{identifier}` |
| CSAF `scores[].cvss_v2/v3/v4` | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| CSAF `cwes[].id`, `name` | `containers.cna.problemTypes[]` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- An advisory is rewritten only when its feed entry (id, title or `updated`) changes.
- The CSAF document is fetched once per changed entry without retry. If it fails to download, the advisory is stored without CVEs or scores and is not retried until SICK updates the feed entry. A CSAF that will not parse is set aside in the object store.
- Duplicate CVSS vectors and CWEs across the CSAF's vulnerabilities are collapsed; the record's headline vector prefers v4, then v3, then v2.
- Products are split from the title on " and "; no affected versions are stored, though the CSAF product tree has them.
- Opinion: the publication date is SICK's `updated` timestamp, so a revised advisory looks newly published. Without versions, `/v2/vuln/{identifier}/affected` can say which SICK product is affected but not which firmware.

## API endpoints

- `/v2/vuln/{identifier}` with `SCA-YYYY-NNNN` returns the advisory (`x_dataSource` `sick-psirt`); a CVE's record lists it in `x_aliases` when the CVE is in your database.
- `/v2/vuln/{identifier}/affected` with the SCA id lists the SICK products.
- `/v2/identifiers` with `prefix=SCA-` and `/v2/gcve` with `source=sick-psirt` list the advisories.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 7 * * *`. Unchanged entries are skipped and a run is one feed request plus a CSAF fetch per changed advisory, so daily polling is nearly free and shortens the gap after an OT advisory; the weekly published schedule also works. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. A first run downloads the feed and one CSAF per advisory, a few megabytes in total; later runs download the feed and only changed CSAFs. No writes to `/tmp` or `/data`. The source adds under a hundred records.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so the CSAF's CVEs can be linked to existing CVE records.
- No other processor consumes this output.

## Use cases

- Match SICK devices in an OT inventory to advisories through `/v2/vuln/{identifier}/affected` or `vulnesis vdb affected` against your vdb-api (`VULNESIS_API_URL`).
- Get SICK's CVSS vectors and CWEs for a CVE with `vulnesis vdb vuln`.
- In Vulnesis's hosted Resolve Platform, the advisories are found through Lookup search.
