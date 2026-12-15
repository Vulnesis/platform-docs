---
title: "Tailscale security bulletins"
nav: "Tailscale"
description: "Tailscale security bulletins (TS-YYYY-NNN) from the public RSS feed, stored under the CVE when one is assigned and linked to the TS id."
order: 531
group: "Vendor security advisories"
sources: ["processors.json@20b53560", "https://tailscale.com/security-bulletins/index.xml"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * SUN"
rawEndpoint: "none"
---
`tailscale-rss-processor` reads Tailscale's security bulletin feed and stores one record per bulletin, under its CVE when it has one and under its `TS-` id otherwise.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `tailscale-rss-processor` |
| Image | `go-processors:tailscale-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `0 6 * * SUN` UTC, weekly on Sunday at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Tailscale Inc. publishes security bulletins for its clients, `tailscaled`, Tailscale SSH, `tsnet` and the coordination server as an RSS feed at [tailscale.com](https://tailscale.com/security-bulletins/index.xml). The feed carries the complete history from TS-2022-001, a few dozen bulletins, and grows by two or three a quarter. Most bulletins have no CVE.

Outbound host: `tailscale.com`. One request per run. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists Tailscale among vendor sources where redistribution is generally permitted with attribution. Bulletin text is served as published, tagged `tailscale`. Vulnesis-derived parts: a CVSS v4.0 vector computed from the description (in `metrics`) and, with CRIT on, the service attribution. Credit Tailscale when redistributing.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| first CVE in the bulletin, else `TS-YYYY-NNN` from `<title>` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `TS-YYYY-NNN` (when a CVE is primary) | `x_aliases` | `/v2/vuln/{identifier}` |
| `Description:` line | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `<pubDate>` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| item body (HTML stripped) | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `<link>` | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- If the previous successful run finished less than 24 hours ago, the run exits without fetching.
- A bulletin is rewritten only when its guid, date or description changes.
- When a bulletin names a CVE, the first CVE becomes the record id and the TS id is its alias. When it names none, the TS id is the record id.
- The published task passes `--emit-crit=true`: each bulletin produces a cloud resource (CRIT) record under provider `tailscale`, with the service chosen from keywords (ACL and coordination issues as provider-fixed, client and daemon issues as needing a version update).
- Vendor and product are recorded as Tailscale; no affected versions are stored, although bulletins state fixed versions in prose.
- Opinion: a bulletin with more than one CVE keeps only the first; the others are not linked. Fixed versions exist only as text, so the CLI cannot gate on them.

## API endpoints

- `/v2/vuln/{identifier}` with the CVE, or with the TS id when the bulletin has no CVE, returns the record (`x_dataSource` `tailscale`), with `x_crit` when a CRIT record exists. For a CVE-keyed bulletin the TS id resolves to an empty placeholder that lists the CVE in `x_aliases`.
- `/v2/crit/lookup/{provider}/{service}/{resource_type}` with provider `tailscale`.
- `/v2/identifiers` with `prefix=TS-` and `/v2/gcve` with `source=tailscale` list bulletins.

**Raw endpoint:** none: parsed bulletins are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * SUN`, the published schedule, given two or three bulletins a quarter. A daily run is also cheap (one request) if you run Tailscale widely and want same-day notice; anything faster than daily is ignored by the 24-hour gate. In a fork of onprem-k3s, change it where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory are ample. Network per run is one small XML file. No writes to `/tmp` or `/data`. The source adds a few dozen records. Runs finish in seconds.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so CVE-keyed bulletins join the CVE's other sources.
- Bulletins the CRIT map cannot place are queued for [crit-inference-processor](/onprem/processors/crit-inference-processor/).

## Use cases

- Look up a Tailscale bulletin by TS id or CVE with `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Tell whether a Tailscale issue was fixed on Tailscale's side or needs a client update through the CRIT lookup.
- In Vulnesis's hosted Resolve Platform, the bulletins are found through Lookup search.
