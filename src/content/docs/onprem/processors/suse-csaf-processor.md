---
title: "SUSE and openSUSE CSAF advisories"
nav: "SUSE CSAF"
description: "SUSE Linux Enterprise and openSUSE security advisories from SUSE's CSAF 2.0 feed, stored per CVE with affected products and linked VEX."
order: 315
group: "Linux distributions"
sources: ["processors.json@7c297161", "https://ftp.suse.com/pub/projects/security/csaf/"]
checked: ["vdb-manager@4dd32ad8", "vdb-api@eb3f16f"]
updated: "01 Jan 2027"
recommendedSchedule: "30 */6 * * *"
rawEndpoint: "none"
---
`suse-csaf-processor` loads SUSE's CSAF advisories for SUSE Linux Enterprise, openSUSE and SUSE's container products, one record per CVE, so the API can show which SUSE products a CVE affects and which update fixes it.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `suse-csaf-processor` |
| Image | `go-processors:suse-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `30 3 * * *` UTC, daily at 03:30 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 240 min expected; stopped after 960 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The SUSE Product Security Team publishes CSAF 2.0 documents at [ftp.suse.com/pub/projects/security/csaf](https://ftp.suse.com/pub/projects/security/csaf/): `suse-su-*` (SLES and SLED), `opensuse-su-*` and `opensuse-ru-*` files, with an `index.txt` and a `changes.csv` listing each file's last change. A second tree, `csaf-vex/`, holds one VEX document per CVE. SUSE publishes dozens of advisories every working day and revises existing ones in place. The index holds about 40,000 advisories and the VEX tree more than 50,000 documents.

Egress: `ftp.suse.com` over HTTPS. Nothing is cloned; documents are fetched at about two requests per second.

## Licence and passthrough

SUSE marks its CSAF documents TLP:WHITE with a SUSE copyright notice and publishes them for public consumption; no open data licence is stated, so check SUSE's terms before bulk redistribution. Content is served as published, tagged `suse`; no fields are Vulnesis-derived and no AI inference runs. If you redistribute API output, attribute SUSE.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `vulnerabilities[].cve` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `document.title` | `containers.cna.title`, `title` | `/v2/vuln/{identifier}`, `/v2/suse/archive/{month}` |
| `vulnerabilities[].notes`, `document.notes` | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}` |
| `scores[].cvss_v4` / `cvss_v3` / `cvss_v2` | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cwe` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}` |
| `product_status.known_affected`, `last_affected`, `recommended` with `product_tree` names | `containers.cna.affected[].vendor`, `product` | `/v2/vuln/{identifier}/affected` |
| `references[]`, `remediations[].url`, VEX document URL | `containers.cna.references[].url` | `/v2/vuln/{identifier}` |
| `tracking.initial_release_date`, `current_release_date` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `document.tracking.id` | `advisoryId`, `kind` | `/v2/suse/archive/{month}` |

## Processing conditions and source shortcomings

- Each advisory is split into one `suse` record per CVE it lists. The SUSE advisory id is kept as the record's advisory link, not as an alias.
- If a VEX document exists for the CVE, it is downloaded and archived, and its URL is added as a reference. Its statuses are not applied.
- An advisory whose URL answers 403, 404 or 410 is stored as a placeholder with state `DEFERRED`.
- The processor uses `changes.csv` to fetch only advisories that are new or changed since its last fetch, so in-place revisions are picked up. If `changes.csv` is unavailable it falls back to skipping every advisory already stored, and revisions are missed for that run.
- The index hash is recorded only after a complete pass, so a run cut short by its time limit leaves the remaining advisories due for the next run.
- A record lists the advisory's own links (notice, announcement, e-mail), that CVE's page, references and fix links, and the VEX document. Other CVEs' pages, the advisory-wide bug list and the ratings page are left out. Records stored earlier keep their longer lists.
- Affected products carry no version fields. The fixed package build is embedded in the product name (package, version and SUSE product), and `product_status.fixed` is not read.
- Several advisories often list the same CVE (one per product line), but there is one `suse` record per CVE, so the most recently stored advisory's products and references are the ones you see.

## API endpoints

- `/v2/vuln/{identifier}` returns the per-source record with `source` `suse`.
- `/v2/vuln/{identifier}/affected` lists SUSE products for the CVE.
- `/v2/vuln/{identifier}/fixes/distributions` lists `distro=suse` only from `lists.opensuse.org` announcement links and from short SUSE product rows; long package product names are filtered out, so coverage is partial.
- `/v2/suse/archives` and `/v2/suse/archive/{month}` list advisories per month, with `kind` `sles`, `opensuse` or `rancher`.

**Raw endpoint:** none: upstream CSAF and VEX files are archived to the object store but not served by the API.

## Scheduling

Every six hours, `30 */6 * * *` UTC, is recommended. A run stops starting fetches shortly before its expected duration and covers a few thousand advisories, so the first load takes many runs. The published daily schedule is enough once the backlog is cleared. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. With nothing changed upstream a run exits after reading the index.

`--queue-mb` (default 96) bounds the fetched documents that wait to be stored; see [Memory](/onprem/components/processors/#memory).

## Hardware

The published CPU and memory fit; three workers each hold one document. Scratch use is small; `/tmp` must be writable. Network per run is up to a few thousand JSON documents, usually tens to hundreds of megabytes. A full load adds tens of thousands of CVE records.

## Depends on and feeds

- No processor must run first.
- [`summary-processor`](/onprem/processors/summary-processor/) must run for `/v2/suse/archives` to answer; the monthly detail route queries live.

## Use cases

- `vulnesis vdb affected` and `vulnesis scan` against your vdb-api with `VULNESIS_API_URL` show which SLES and openSUSE products a CVE touches.
- `vulnesis vdb fixes` and `vulnesis vdb remediation plan` point SUSE hosts at the SUSE update that addresses a CVE.
- In Vulnesis's hosted Resolve Platform, the same data appears on vulnerability pages.
