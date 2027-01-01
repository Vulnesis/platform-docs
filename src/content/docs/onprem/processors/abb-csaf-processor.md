---
title: "ABB PSIRT CSAF advisories"
nav: "ABB"
description: "Loads ABB PSIRT security advisories from ABB's public CSAF 2.0 feed: CVEs, CVSS scores, CWEs, affected ABB products and remediation links."
order: 501
group: "Vendor security advisories"
sources: ["processors.json@7c297161", "https://psirt.abb.com/csaf/abb-csaf-feed-tlp-white.json"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "31 Dec 2026"
recommendedSchedule: "0 4 * * *"
rawEndpoint: "none"
---
`abb-csaf-processor` reads ABB's public CSAF feed and stores one vulnerability record per CVE in each ABB advisory, so lookups for CVEs in ABB industrial automation products (controllers, drives, SCADA and DCS software) return ABB's own scoring and product list.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `abb-csaf-processor` |
| Image | `go-processors:abb-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `0 4 * * FRI` UTC, weekly on Friday at 04:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

ABB's Product Security Incident Response Team publishes security advisories as CSAF 2.0 JSON documents, listed in a TLP:WHITE feed index at [psirt.abb.com](https://psirt.abb.com/csaf/abb-csaf-feed-tlp-white.json). The archive is small (tens of advisories) and grows by a few advisories a month, with occasional revisions to existing ones.

Outbound host: `psirt.abb.com` (HTTPS). The processor downloads the feed index and then each advisory document. It does not clone anything.

## Licence and passthrough

ABB marks the feed TLP:WHITE (unrestricted disclosure). The Vulnesis licensing appendix lists ABB CSAF under vendor terms where redistribution is generally permitted with attribution. Content is stored as ABB published it and tagged with the source `abb`. One field is Vulnesis-derived: an additional CVSS v4.0 vector computed from the description text, stored alongside ABB's own scores. If you redistribute API output, keep the attribution to ABB and the link to the advisory.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `vulnerabilities[].cve` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `document.title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `document.tracking.initial_release_date`, `current_release_date` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].notes[]` (description, summary, general), else `document.notes[]` | `descriptions` | `/v2/vuln/{identifier}/advisories` |
| `vulnerabilities[].scores[].cvss_v3`, `cvss_v4`, `cvss_v2` | `metrics` (`vectorString`, `baseScore`, `baseSeverity`) | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cwe` (or `cwes[]`) | `problemTypes` | `/v2/vuln/{identifier}` |
| `product_status.known_affected[]` resolved through `product_tree` | `vendor` (`ABB`), `product` | `/v2/vuln/{identifier}/affected` |
| `document.references[]`, `vulnerabilities[].references[]`, `remediations[].url` | `references` | `/v2/vuln/{identifier}/advisories` |

## Processing conditions and source shortcomings

- The feed gives each advisory a change date but no hash, so the run notes when it last read each advisory. An advisory is due until it has been read after its last change; dates carry no time, so it is read again until 48 hours after its date. A run with nothing due ends after one request.
- An advisory is written only when one of its CVEs is not stored with the advisory's hash.
- A CSAF vulnerability entry without a `cve` value is skipped. Multi-CVE advisories become one record per CVE, all sharing the advisory title and link.
- Remediation links with category `vendor_fix` or `patch` are typed as patch references; others as vendor references. URLs containing exploit or proof-of-concept wording are typed as exploit references.
- An advisory URL that answers 403, 404 or 410 is stored as a placeholder in state `DEFERRED`, keyed on the feed entry id, with no title or content. It is tried again later; an advisory already stored with content keeps it.
- Affected products carry the product name only. ABB's `product_tree` often embeds version text in the name, but no structured version ranges or fixed versions are produced.
- Due advisories are read newest change first. A run cut short reports `task.truncated` with the number left, and the next run continues with those. An advisory that cannot be read or stored is tried again on the next run, then after 2, 4, 8 and 16 days, then every 30, without blocking the others.

## API endpoints

- `/v2/vuln/{identifier}`: one record per source; ABB's appears with source `abb`.
- `/v2/info/{identifier}`: `sources[].name` includes `abb`.
- `/v2/vuln/{identifier}/affected`: ABB product rows (vendor `ABB`, no versions).
- `/v2/vuln/{identifier}/advisories`: ABB descriptions and references.

**Raw endpoint:** none: the advisory JSON is archived to the object store but not served by the API.

## Scheduling

Recommended: `0 4 * * *` (daily, 04:00 UTC). ABB publishes irregularly and a run with nothing due costs one HTTP request, so daily polling picks up new advisories within a day at almost no cost. The published schedule (weekly) is safe but can leave a new advisory unseen for up to a week.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap: a run still going blocks the next one.

`--queue-mb` (default 64) bounds the fetched documents that wait to be stored; see [Memory](/onprem/components/processors/#memory).

## Hardware

The published CPU and memory are ample: the feed and each advisory are small JSON documents, fetched at about five requests a second. No scratch disk is needed beyond a writable `/tmp`. Network volume is a few megabytes on the first run and kilobytes afterwards. Database growth is a few hundred records in total.

## Depends on and feeds

No prerequisites. ABB records merge with the same CVE from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) at query time, adding ABB's product list and vendor scoring.

## Use cases

- Check whether a CVE affects ABB equipment and read ABB's remediation links with `vulnesis vdb vuln`, `vulnesis vdb affected` or `vulnesis vdb advisories` pointed at your vdb-api through `VULNESIS_API_URL`.
- Compare ABB's CVSS scoring with NVD's for operational technology risk decisions.
