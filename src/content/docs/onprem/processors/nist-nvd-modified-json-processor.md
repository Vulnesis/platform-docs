---
title: "NIST NVD, recently modified CVEs"
nav: "NVD modified"
description: "Fetches CVEs NVD changed since the last run, keeping NVD scores, CWEs, references and CPE configurations current."
order: 102
group: "Vulnerability records"
sources: ["processors.json@20b53560", "https://nvd.nist.gov/developers/vulnerabilities"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 3/6 * * *"
rawEndpoint: "none"
---
This processor keeps NVD records current. NVD adds its analysis (CVSS, CPE configurations, CWEs) and corrections after a CVE is published; this processor fetches every CVE whose NVD record changed since its last run and updates the stored copy.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `nist-nvd-modified-json-processor` |
| Image | `go-processors:nist-nvd-modified-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 3/6 * * *` UTC, every 6 hours from 03:30 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 165 min expected; stopped after 660 min |
| Required credentials | `NIST_API_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The US National Vulnerability Database (NIST) publishes the [CVE API 2.0](https://nvd.nist.gov/developers/vulnerabilities), a JSON REST API. Records change continuously as NVD analyses new CVEs, re-scores old ones and applies bulk updates; a six-hour window commonly holds hundreds to several thousand changed records. The processor requests the `lastModified` range from one hour before its previous run up to now, 2,000 records per page.

Outbound host: `services.nvd.nist.gov` (HTTPS), plus your object store and, when AI is configured, your AI gateway.

The processor sends `NIST_API_KEY` as the NVD `apiKey` header. The key is free from NVD and raises the rate limit from 5 to 50 requests per 30 seconds; the manifest marks it required, so onprem-k3s keeps the task suspended until it is present.

## Licence and passthrough

NVD data is a US government work and is not subject to copyright. NVD asks users of its API to state that the product uses NVD data but is not endorsed or certified by NVD, and the API key is issued under NVD's terms of use. Content is served pass-through with `x_dataSource: "nist-nvd"`. CWEs, ATT&CK techniques and affected versions added by AI inference are Vulnesis-derived. If you redistribute API output, keep the NVD notice.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cve.id`, `vulnStatus` (`Rejected`) | `cveMetadata.cveId`, `cveMetadata.state` | `/v2/vuln/{identifier}` |
| `cve.published`, `lastModified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| `cve.descriptions[]` | `containers.cna.descriptions`, `title` | `/v2/vuln/{identifier}`, `/v2/search/vulns` |
| `metrics.cvssMetricV40/V31/V30/V2[].cvssData` | `metrics[].cvssV4_0` / `cvssV3_1` / `cvssV3_0` / `cvssV2_0` | `/v2/vuln/{identifier}`, `/v2/triage` |
| `weaknesses[].description[]` (`CWE-n`) | `problemTypes` | `/v2/vuln/{identifier}/cwe-guidance` |
| `references[]` (`url`, `tags`) | `references` | `/v2/vuln/{identifier}` |
| `configurations[].nodes[].cpeMatch[]` (vulnerable only) | `vendor`, `product`, `versions[]` (`version`, `lessThan`, `lessThanOrEqual`) | `/v2/vuln/{identifier}/affected` |

## Processing conditions and source shortcomings

- The window starts one hour before the last successful run and reaches back at most seven days. On the very first run, or after a gap longer than seven days, it covers only the last eight hours or seven days respectively; older changes are not fetched.
- Mapping is the same as [NVD recent](/onprem/processors/nist-nvd-recent-json-processor/): `Primary` metrics and weaknesses become the CNA container, `Secondary` ones ADP; only vulnerable CPE matches are kept; platform CPEs, `negate` flags, `vendorComments`, evaluator notes and the CISA KEV fields in the record are dropped; `versionStartExcluding` is stored as an inclusive start.
- Each update replaces the CPE ranges stored before for that product.
- If the run stops before storing the whole window, the processor does not mark the run done, so the next run starts from the same point.
- When AI is configured, the affected-versions, ATT&CK, CWE and tree-sitter passes run for each stored record until the time budget is spent. With AI off, nothing is inferred.
- Opinion: NVD frequently re-touches large numbers of old records in one day (reference or CPE dictionary clean-ups), which makes some runs much longer than others without changing what the API returns.
## API endpoints

- `/v2/vuln/{identifier}`: the record with `x_dataSource: "nist-nvd"`; `/v2/info/{identifier}` lists `nist-nvd` in `sources`.
- `/v2/vuln/{identifier}/affected`, `/timeline`, `/cwe-guidance`, `/attack-techniques`, `/tree-sitter`, `/v2/triage`.

**Raw endpoint:** none. Each record is archived to the object store as JSON but no route serves it.

## Scheduling

Recommended: `30 3/6 * * *`, the published schedule, offset three hours from NVD recent so the two do not hit the NVD rate limit together. The window is anchored on the last run, so running more often just makes each window smaller. Do not leave it off for more than seven days, or the changes in between are lost. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or set it in your own scheduler. Runs never overlap.

## Hardware

The published resources fit for normal windows; a seven-day catch-up window can hold tens of thousands of records in memory, so give it extra memory when catching up. No scratch disk beyond `/tmp`. Network per run is a few to tens of megabytes.

## Depends on and feeds

Updates the same `nist-nvd` records as [NVD recent](/onprem/processors/nist-nvd-recent-json-processor/), and creates any it has not seen. Neither loads NVD history: seed the database with onprem-k3s `db-ingest` if you need it. [NVD deep dive](/onprem/processors/nvd-deepdive-processor/) measures these records.

## Use cases

- Current NVD CVSS and CWE data for `vulnesis scan` SCA enrichment and `vulnesis vdb vuln` against your vdb-api (`VULNESIS_API_URL`).
- Timely score changes in `/v2/vuln/{identifier}/timeline` (`vulnesis vdb timeline`).
- In Vulnesis's hosted Resolve Platform, the same data backs the vulnerability page.
