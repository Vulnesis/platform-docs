---
title: "CERT-Bund (BSI) CSAF advisories"
nav: "CERT-Bund"
description: "Imports the German BSI CERT-Bund WID advisories in CSAF 2.0: German text, affected vendors and products, and references for each CVE listed."
order: 614
group: "Government and CERT advisories"
sources: ["processors.json@7c297161", "https://wid.cert-bund.de/.well-known/csaf/white/index.txt"]
checked: ["vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "31 Dec 2026"
recommendedSchedule: "30 13 * * *"
rawEndpoint: "none"
---
`certbund-csaf-processor` reads the public CSAF directory of the German Federal Office for Information Security (BSI) and adds one `certbund` record for every CVE each WID advisory names. Use it for German-language advisory text and BSI's vendor and product coverage.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `certbund-csaf-processor` |
| Image | `go-processors:certbund-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `30 13 * * *` UTC, daily at 13:30 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `6ca6c55edd09`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The BSI's Warn- und Informationsdienst (WID) publishes CERT-Bund security advisories (ids such as `WID-SEC-W-2024-1234`) as CSAF 2.0 JSON documents, listed in a plain-text index at [wid.cert-bund.de](https://wid.cert-bund.de/.well-known/csaf/white/index.txt). The index holds more than 12,000 advisories from 2013 onwards, several are added each day, and existing advisories are revised in place. Each advisory can list from one to more than thirty CVEs, often across several vendors.

Outbound host: `wid.cert-bund.de` (HTTPS). No account or key. Nothing is cloned; each advisory is fetched over HTTP.

## Licence and passthrough

The documents come from the `white` (TLP:WHITE) CSAF distribution, which BSI publishes for unrestricted sharing. The [licensing appendix](/vdb-api/sources/licensing/) lists CERT-Bund under vendor terms where redistribution is generally permitted with attribution; check BSI's terms for commercial reuse. Records are served as published, tagged `certbund`. The only Vulnesis-derived field is a CVSS v4.0 vector computed from the description text (see below). If you redistribute API output, attribute BSI CERT-Bund for these records.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `vulnerabilities[].cve` | `cveMetadata.cveId` (one record per CVE) | `/v2/vuln/{identifier}` |
| `document.title` | `containers.cna.title` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].notes` (description, summary, general), else `document.notes` | `descriptions[]` with `lang` `de` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/advisories` |
| `document.tracking.initial_release_date`, `current_release_date` | `datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].scores[]` (`cvss_v4`, `cvss_v3`, `cvss_v2`) | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cwe` | `problemTypes` | `/v2/vuln/{identifier}` |
| `product_tree` names for `product_status.known_affected`, `last_affected` | `affected[].vendor`, `affected[].product` | `/v2/vuln/{identifier}/affected` |
| advisory URL, `document.references`, `vulnerabilities[].references`, `remediations[].url` | `references[]` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Advisories that name no CVE are skipped. A CVE listed in several advisories keeps one `certbund` record, overwritten by whichever advisory was stored last.
- If the index file is unchanged since the last complete run, the processor exits without fetching anything. Otherwise it fetches every advisory and skips the ones whose content has not changed.
- An advisory that answers 403, 404 or 410 is recorded as a placeholder under its WID id with state `DEFERRED` and no content.
- Affected entries carry vendor and product names only. Version text stays inside the product name (for example "Oracle Java SE < 8u401"), so there are no version ranges and no fixed versions.
- Remediation text is not kept; only remediation URLs become references.
- Vulnesis derives a CVSS v4.0 vector from the description with English keyword rules. On German text this produces unreliable vectors, and the API labels them with source `certbund`, so they look like BSI scores.
- BSI's CSAF almost never carries CVSS or CWE, so the value here is the German summaries and the product list, not scoring. Product names are free text and do not match package names or CPEs.

## API endpoints

- `/v2/vuln/{identifier}`: a per-source record with `x_dataSource` `certbund`.
- `/v2/info/{identifier}`: `certbund` in `sources[].name`.
- `/v2/vuln/{identifier}/advisories`: German text in `descriptions[]` with `source` `certbund`.
- `/v2/vuln/{identifier}/affected`: vendor and product rows with `source` `certbund` and no versions.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

See the [endpoint reference](/vdb-api/reference/endpoints/).

## Scheduling

Recommended: `30 13 * * *` (daily). BSI publishes several advisories a day, but they restate vendor advisories that other sources carry sooner, so daily is enough. The published schedule is already right. Running more often costs little when the index has not changed, but any change to the index means fetching every advisory again (at most five requests a second), which takes most of an hour.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. A run that hits its time budget stops fetching and leaves the index unmarked, so the next run continues.

`--queue-mb` (default 64) bounds the fetched documents that wait to be stored; see [Memory](/onprem/components/processors/#memory).

## Hardware

The published CPU and memory fit; this is the largest of the CERT processors because it fetches with ten concurrent workers. No scratch disk is needed beyond a writable `/tmp`. Each changed-index run downloads the whole corpus, roughly 12,000 small JSON files. Expect tens of thousands of records (about 40,000 at full coverage). The first run may not finish within its budget; later runs resume.

## Depends on and feeds

- Runs on its own. Records are keyed on CVE ids, so they sit beside the [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) records for the same CVE.
- Its vendor and product names feed the shared affected-product lookups used by `/v2/vuln/{identifier}/affected`.

## Use cases

- Give German-speaking teams the BSI wording of an advisory alongside the English CVE text, through `/v2/vuln/{identifier}/advisories` or `vulnesis vdb advisories` with the CLI pointed at your vdb-api by `VULNESIS_API_URL`.
- See which vendor products BSI considers affected with `vulnesis vdb affected`.
