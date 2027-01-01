---
title: "Microsoft Security Response Center (MSRC) CSAF"
nav: "Microsoft MSRC"
description: "Imports Microsoft's per-CVE CSAF and VEX advisories: CVSS, CWE, affected products, KB articles, exploitation status and Patch Tuesday grouping."
order: 520
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://msrc.microsoft.com/csaf/advisories/changes.csv"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "31 Dec 2026"
recommendedSchedule: "30 19 * * *"
rawEndpoint: "none"
---
Imports every Microsoft security advisory from MSRC's CSAF feed, including the KB articles and downloads that fix each product, and groups them by Patch Tuesday. This is the data behind the MSRC routes of the VDB API.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `msrc-csaf-processor` |
| Image | `go-processors:msrc-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `0 16 * * *` UTC, daily at 16:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 90 min expected; stopped after 360 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Microsoft publishes one CSAF 2.0 document per CVE (and per `ADV` advisory), plus a companion VEX document for many of them. The processor reads `changes.csv`, which lists every document (about 11,500) with its last change time, fetches each CSAF document and tries its VEX document. Microsoft releases most fixes on Patch Tuesday (the second Tuesday of the month, around 17:00 UTC) and revises advisories between releases.

Outbound host: `msrc.microsoft.com`. Nothing is cloned. If AI enrichment is configured, the gateway in `AI_GATEWAY_URL` is also contacted.

## Licence and passthrough

The documents are published by Microsoft under its website terms of use and carry Microsoft's legal disclaimer; the Vulnesis [licensing appendix](/vdb-api/sources/licensing/) lists Microsoft MSRC under vendor terms where redistribution is generally permitted with attribution. Check Microsoft's terms for your use. Advisory content is served as published, tagged `msrc`. AI-inferred CWE, ATT&CK and affected-function data and the derived CVSS v4.0 vector are Vulnesis-derived. If you redistribute API output, attribute Microsoft and keep the advisory link.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `document.tracking.id` | `cveMetadata.cveId` (`msrc_CVE-YYYY-NNNNN` or `ADVnnnnnn`); `trackingId` | `/v2/msrc/patch-tuesday/{date}` |
| `vulnerabilities[].cve` | `x_aliases`; `cveId` | `/v2/vuln/{identifier}`, `/v2/msrc/...` |
| `document.title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].notes` | `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].scores` | `containers.cna.metrics` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cwes` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}` |
| `product_tree` with `product_status.known_affected` (VEX overrides CSAF) | `containers.cna.affected`; `productFamilies` | `/v2/msrc/patch-tuesday/{date}` |
| `remediations` (`vendor_fix` KB id, URL) | `productFamilies[].products[].versions`; `msrcPatches` | `/v2/msrc/...`, `/v2/vuln/{identifier}/advisories` |
| `threats` (exploitability, exploited) | `exploitabilityIndex`, `isExploited` | `/v2/msrc/patch-tuesday/{date}` |
| `document.aggregate_severity.text` | `severity` | `/v2/msrc/patch-tuesday/{date}` |
| `tracking.initial_release_date`, `current_release_date` | `cveMetadata.datePublished`, `dateUpdated`; Patch Tuesday grouping | both |

## Processing conditions and source shortcomings

- `changes.csv` gives each document a change time. A document is downloaded only when it has not been read since its last change, newest change first; a run with nothing due reads only `changes.csv` and ends. An unchanged document is not written again.
- Due advisories are read newest change first. A run cut short reports `task.truncated` with the number left, and the next run continues with those. An advisory that cannot be read or stored is tried again on the next run, then after 2, 4, 8 and 16 days, then every 30, without blocking the others.
- A document is in a Patch Tuesday when its initial release date is the second Tuesday of a month (revisions do not move it).
- VEX statuses override the CSAF statuses for the same products; VEX remediations are added.
- With the LLM gateway configured ([Bring your own AI](/onprem/components/ai/)), each stored advisory gets CWE, ATT&CK, affected-function and tree-sitter inference after every due advisory is stored, in the time left; the run stats give `aiEnriched` and `aiNotReached`. Without it these fields stay empty.
- The published command has `--emit-crit=true`, which also produces CRIT records for Azure services.
- The record is keyed on `msrc_CVE-...`, so CVE records reach MSRC content through `x_aliases`. A `msrc_CVE-` id is found by direct lookup when sent in its stored case.
- `csafUrl`, `vexUrl` and `manifestUrl` in the MSRC routes link the archived documents. With `PUBLIC_BASE_URL` set (onprem-k3s sets it to your API hostname), these links point at `/v2/archive-files/...` on your own API, served from your bucket. Each run writes the `manifest.json` that `manifestUrl` links to for every archive date that has none or whose documents changed, so earlier dates are filled in too.
- Affected products are Microsoft product names (for example "Windows Server 2022"), with KB build numbers rather than version ranges.

## API endpoints

- [`/v2/msrc/patch-tuesdays`, `/v2/msrc/patch-tuesday/{date}` and `/v2/msrc/patch-tuesday-preparation`](/vdb-api/reference/endpoints/): releases with advisories, product families, KB articles and exploitation flags.
- [`/v2/vuln/{identifier}`](/vdb-api/reference/endpoints/): the CVE record lists the MSRC advisory in `x_aliases`.
- With AI enrichment: `/v2/vuln/{identifier}/cwe-guidance`, `/attack-techniques` and `/v1/vuln/{identifier}/tree-sitter` for the advisory.

**Raw endpoint:** none. CSAF and VEX documents are archived to the object store and reached through the archive links in the MSRC routes.

## Scheduling

The manifest also runs this image around the release, as `msrc-csaf-processor-patch-tuesday` (hourly on Tuesdays) and `msrc-csaf-processor-patch-week` (every six hours, Wednesday to Saturday). With those on, keep the published 16:00 UTC for the daily run. Without them, recommended `30 19 * * *` (UTC): after the Patch Tuesday release, so a release lands the same day. The published 16:00 UTC run is before the release and picks it up a day late. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping. Each run downloads only the documents changed since their last read, so extra runs are cheap; a Tuesday evening run catches the release the same day.

`--queue-mb` (default 64) bounds the fetched documents that wait to be stored; see [Memory](/onprem/components/processors/#memory).

## Hardware

The published CPU and memory fit; fetching is rate-limited to about three requests a second, so more CPU does not help. A full pass of about 11,500 documents takes close to an hour and transfers hundreds of MB. The first run can stop at its time budget and the next run continues with the documents not yet read; later runs fetch only changed documents. Writable `/tmp` only. Database growth: about 11,500 advisories with tens of thousands of product and KB rows.

## Depends on and feeds

- CVE aliases connect to CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/).
- With CRIT on, unclassified Azure advisories are offered to [CRIT inference](/onprem/processors/crit-inference-processor/).

## Use cases

- List each Patch Tuesday with its exploited CVEs and KB articles using `vulnesis vdb msrc`, pointed at your vdb-api through `VULNESIS_API_URL`.
- Find the KB update that fixes a Windows or Office CVE for a given product family.
