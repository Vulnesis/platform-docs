---
title: "Siemens ProductCERT CSAF advisories"
nav: "Siemens"
description: "Siemens ProductCERT security advisories (SSA-) from the TLP:WHITE CSAF 2.0 feed, with CVEs, CVSS vectors, CWEs, products and fix references."
order: 529
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://cert-portal.siemens.com/productcert/csaf/ssa-feed-tlp-white.json"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "31 Dec 2026"
recommendedSchedule: "0 3 * * *"
rawEndpoint: "none"
---
`siemens-csaf-processor` reads Siemens ProductCERT's CSAF feed and stores one record per SSA advisory with every CVE, score, CWE and affected product the advisory lists.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `siemens-csaf-processor` |
| Image | `go-processors:siemens-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `0 3 * * FRI` UTC, weekly on Friday at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Siemens ProductCERT publishes advisories for industrial automation, energy, building and healthcare products as CSAF 2.0 JSON, indexed by a TLP:WHITE feed at [cert-portal.siemens.com](https://cert-portal.siemens.com/productcert/csaf/ssa-feed-tlp-white.json). The index lists around 900 advisories. New ones arrive mostly on Siemens' monthly Patch Day (second Tuesday) and existing ones are revised often. A large share of index entries point at documents the portal no longer serves.

Outbound host: `cert-portal.siemens.com`. The portal answers 403 when requests come too fast, so fetches start half a second apart, 403 and 429 answers are retried, and the gap widens to as much as 15 seconds while the portal pushes back. No scratch files.

## Licence and passthrough

The [licensing appendix](/vdb-api/sources/licensing/) lists Siemens CSAF under restricted terms: the content is subject to Siemens' website terms and commercial redistribution is not permitted without Siemens' authorisation. The documents are marked TLP:WHITE. Content is served as published, tagged `siemens`. One field is Vulnesis-derived: a CVSS v4.0 vector computed from the description text, which appears in `metrics` beside Siemens' own vectors. Do not redistribute API output containing Siemens text commercially without Siemens' agreement.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `document.tracking.id` | `cveMetadata.cveId` (for example `SSA-027652`) | `/v2/vuln/{identifier}` |
| `document.title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `initial_release_date`, `current_release_date` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cve` | `x_aliases` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].notes` (description, summary, general) | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `scores[].cvss_v2/v3/v4` | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `cwes[].id`, `name` | `containers.cna.problemTypes[]` | `/v2/vuln/{identifier}` |
| `product_status.known_affected` resolved in `product_tree` | `containers.cna.affected[].product`, vendor `Siemens` | `/v2/vuln/{identifier}/affected` |
| `references[]`, `remediations[].url` | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The feed gives each advisory a change date but no hash, so the run notes when it last read each advisory. An advisory is downloaded only when it has not been read since its last change; a run with nothing due fetches no advisory. An advisory is rewritten only when its CSAF document's hash changes.
- Due advisories are read newest change first. A run cut short reports `task.truncated` with the number left, and the next run continues with those. An advisory that cannot be read or stored is tried again on the next run, then after 2, 4, 8 and 16 days, then every 30, without blocking the others.
- All vulnerabilities in one advisory are merged into the single SSA record; each CVE becomes an alias, so several SSAs can point at the same CVE.
- Remediations of category `vendor_fix` or patch become patch references; external references with exploit or PoC in the URL become exploit references.
- An advisory that answers 404 or 410 is stored as a placeholder in state `DEFERRED` with only its id and URL, and is retried after 30 days. A 404 never overwrites an advisory already stored with content.
- Affected products are names only; Siemens' version ranges in the product tree are not mapped, so the API cannot test a firmware version. Expect many `DEFERRED` records with no title: that is Siemens withdrawing documents from anonymous access, not data loss on your side.

## API endpoints

- `/v2/vuln/{identifier}` with the SSA id returns the advisory (`x_dataSource` `siemens`); a CVE's record lists every SSA covering it in `x_aliases`.
- `/v2/vuln/{identifier}/affected` with the SSA id lists Siemens products.
- `/v2/identifiers` with `prefix=SSA-` and `/v2/gcve` with `source=siemens` list advisories.

**Raw endpoint:** none: upstream CSAF files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 3 * * *`. A run with nothing due costs one request, so daily runs are cheap and pick up Patch Day releases and revisions within a day; the weekly published schedule lags by up to six days. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. A run that stops at its time budget is continued by the next one.

`--queue-mb` (default 64) bounds the fetched documents that wait to be stored; see [Memory](/onprem/components/processors/#memory).

## Hardware

The published CPU and memory fit. The first run fetches several hundred CSAF documents (tens of megabytes) and, with the portal's pacing, can take most of an hour or stop at its budget and continue on later runs. Incremental runs fetch only changed documents. No scratch disk is used. The source adds about 900 records.

## Depends on and feeds

- Run [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) first so CVE aliases link to existing CVE records.
- No other processor consumes this output.

## Use cases

- Find every Siemens advisory covering a CVE, with Siemens' vectors and CWEs, using `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Match Siemens products in an OT asset inventory through `vulnesis vdb affected`.
- In Vulnesis's hosted Resolve Platform, the advisories are found through Lookup search.
