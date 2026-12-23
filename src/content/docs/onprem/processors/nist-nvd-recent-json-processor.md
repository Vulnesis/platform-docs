---
title: "NIST NVD, recently published CVEs"
nav: "NVD recent"
description: "Fetches CVEs NVD published in the last eight days: NVD CVSS scores, CWEs, references and CPE-based affected products."
order: 103
group: "Vulnerability records"
sources: ["processors.json@7c297161", "https://nvd.nist.gov/developers/vulnerabilities"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "30 0/6 * * *"
rawEndpoint: "none"
---
This processor brings newly published CVEs into the VDB with NVD's own analysis: CVSS scores, CWEs and CPE configurations. It covers a rolling eight-day publication window, so it catches new CVEs quickly but does not load NVD's history.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `nist-nvd-recent-json-processor` |
| Image | `go-processors:nist-nvd-recent-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 0/6 * * *` UTC, every 6 hours from 00:30 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 165 min expected; stopped after 660 min |
| Required credentials | `NIST_API_KEY` |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The US National Vulnerability Database (NIST) publishes the [CVE API 2.0](https://nvd.nist.gov/developers/vulnerabilities), a JSON REST API. New CVEs appear continuously, well over a hundred a day; NVD analysis (scores, CPEs, CWEs) is added later, often days or weeks after publication. Each run requests every CVE whose `published` date falls in the last eight days, 2,000 records per page, typically one or two pages.

Outbound host: `services.nvd.nist.gov` (HTTPS), plus your object store and, when AI is configured, your AI gateway.

The processor sends `NIST_API_KEY` as the NVD `apiKey` header. The key is free from NVD and raises the rate limit from 5 to 50 requests per 30 seconds; the manifest marks it required, so onprem-k3s keeps the task suspended until it is present.

## Licence and passthrough

NVD data is a US government work and is not subject to copyright. NVD asks users of its API to state that the product uses NVD data but is not endorsed or certified by NVD, and the API key is issued under NVD's terms of use. Content is served pass-through, tagged with its source: records appear in `/v2/vuln/{identifier}` with `x_dataSource: "nist-nvd"`. CWEs, ATT&CK techniques and affected versions added by AI inference are Vulnesis-derived. If you redistribute API output, keep the NVD notice.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cve.id`, `vulnStatus` (`Rejected`) | `cveMetadata.cveId`, `cveMetadata.state` | `/v2/vuln/{identifier}` |
| `cve.published`, `lastModified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| `cve.descriptions[]` | `containers.cna.descriptions`, `title` (first English text) | `/v2/vuln/{identifier}`, `/v2/search/vulns` |
| `metrics.cvssMetricV40/V31/V30/V2[].cvssData` | `metrics[].cvssV4_0` / `cvssV3_1` / `cvssV3_0` / `cvssV2_0` (`vectorString`, `baseScore`, `baseSeverity`) | `/v2/vuln/{identifier}`, `/v2/triage` |
| `weaknesses[].description[]` (`CWE-n`) | `problemTypes` | `/v2/vuln/{identifier}/cwe-guidance` |
| `references[]` (`url`, `tags`) | `references` | `/v2/vuln/{identifier}` |
| `configurations[].nodes[].cpeMatch[]` (vulnerable only) | `vendor`, `product`, `versions[]` (`version`, `lessThan`, `lessThanOrEqual`) | `/v2/vuln/{identifier}/affected` |

## Processing conditions and source shortcomings

- `Primary` metrics and weaknesses are stored as the CNA container, `Secondary` ones as ADP.
- Only CPE matches marked vulnerable are kept. Platform-only CPEs in AND configurations and `negate` flags are dropped. A match with no range and a wildcard version is dropped.
- `versionStartExcluding` is stored as an inclusive start version.
- Each update replaces the CPE ranges stored before for that product.
- Not stored: CISA KEV fields in the NVD record, `vendorComments`, `evaluatorComment`, `evaluatorSolution`, `cveTags`.
- Every record in the window is written again on each run; unchanged records are not skipped.
- When AI is configured, after storing the window the processor runs the affected-versions, ATT&CK, CWE and tree-sitter passes for each stored record until its time budget runs out. Records not reached keep their NVD data. With AI off, nothing is inferred.
- If the run stops before storing the whole window, the processor does not mark the run done, so the next run fetches the window again.
- NVD's analysis backlog means a new CVE often arrives here with no CVSS, CWE or CPE, so `/v2/vuln/{identifier}/affected` is empty for it until [NVD modified](/onprem/processors/nist-nvd-modified-json-processor/) picks up the later analysis.

## API endpoints

- `/v2/vuln/{identifier}`: one record with `x_dataSource: "nist-nvd"`; `/v2/info/{identifier}` lists `nist-nvd` in `sources`.
- `/v2/vuln/{identifier}/affected`, `/timeline`, `/cwe-guidance`, `/attack-techniques`, `/tree-sitter`, `/v2/triage`, `/v2/search/vulns`.

**Raw endpoint:** none. Each new or changed record is archived to the object store as JSON (every record is stored again, but one whose hash matches the stored one is not archived again), but no route serves it; `nist-nvd` appears in `/v2/raw/sources` only as a bundle source and cannot be retrieved per record.

## Scheduling

Recommended: `30 0/6 * * *`, matching the published schedule. Six hours keeps new CVEs fresh and stays well within the eight-day window, so a few missed runs lose nothing. Running more often re-writes the whole window (and re-runs AI passes) each time. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published resources fit; the window is a few thousand records at most and is held in memory. No scratch disk beyond `/tmp`. Network per run is a few megabytes.

## Depends on and feeds

Runs independently. It shares the `nist-nvd` records with [NVD modified](/onprem/processors/nist-nvd-modified-json-processor/), which keeps them current after publication. Older NVD records are not loaded by either processor: seed the database from an existing one (onprem-k3s `db-ingest`) for history. [NVD deep dive](/onprem/processors/nvd-deepdive-processor/) measures these records.

## Use cases

- NVD CVSS scores and CWEs for `vulnesis scan` SCA enrichment and `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Score-driven prioritisation with `vulnesis vdb triage`.
- In Vulnesis's hosted Resolve Platform, the same data backs Lookup search and the vulnerability page.
