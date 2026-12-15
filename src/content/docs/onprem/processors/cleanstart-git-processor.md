---
title: "CleanStart security advisories"
nav: "CleanStart"
description: "Imports CleanStart's OSV advisories for its hardened container images, so CleanStart package fixes sit beside the upstream CVE."
order: 213
group: "Ecosystem advisory databases"
sources: ["processors.json@20b53560", "https://github.com/cleanstart-dev/cleanstart-security-advisories"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 3 * * *"
rawEndpoint: "none"
---
This processor imports the CleanStart security advisory repository, so a CVE lookup also reports which CleanStart image package carries the fix. Run it if you scan or ship CleanStart hardened images.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cleanstart-git-processor` |
| Image | `go-processors:cleanstart-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 3 * * WED` UTC, weekly on Wednesday at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

CleanStart publishes advisories for its hardened container image catalogue as OSV JSON files in a public git repository on GitHub ([cleanstart-dev/cleanstart-security-advisories](https://github.com/cleanstart-dev/cleanstart-security-advisories)). Advisory ids vary in form (`CSAB-*` and others). New files land as CleanStart rebuilds images. The cadence is not documented upstream.

The processor clones the repository at run time into `/data`, so it needs outbound HTTPS to `github.com`. The image ships with a copy of the repository under `/data`. On onprem-k3s, `/data` is an empty per-run volume that hides that copy, so every run makes a fresh shallow clone.

## Licence and passthrough

The repository states no licence that Vulnesis has recorded. The [licensing appendix](/vdb-api/sources/licensing/) lists CleanStart under implicit or no stated licence, so check the publisher's terms before you redistribute. Advisory text, references, CWE ids, CVSS vectors and version ranges are passed through as published, tagged with source `cleanstart`. Vulnesis derives the extra CVSS v4.0 estimate and the AI inferences. If you redistribute API output, the CleanStart content stays under CleanStart's terms.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id`, or the first `CVE-*` in `aliases` | record identifier; `x_dataSource` = `cleanstart` in the Vulnesis ADP container | `/v2/vuln/{identifier}` |
| `aliases`, `upstream`, `related`, `id` | `aliases` | most `/v2/vuln/{identifier}/*` routes |
| `summary`, `details` | `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `severity[].score` | `containers.cna.metrics` (CVSS by vector version) | `/v2/vuln/{identifier}` |
| `database_specific.cwe_ids` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/cwe-guidance` |
| `affected[].package`, `ranges[].events`, `versions` | `affected[].packageName`, `versions[].version`, `lessThan`, `lessThanOrEqual`, `status` | `/v2/vuln/{identifier}/affected` |
| `references[].url`, `type` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `published`, `modified`, `withdrawn` | `cveMetadata.datePublished`, `dateUpdated`, `state` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- If an advisory lists a CVE in `aliases`, the record is filed under the first CVE. Otherwise it is filed under the CleanStart id.
- Advisories that carry no id and no CVE alias are skipped.
- Records flagged as malicious-package advisories (a `MAL-` id, or OpenSSF malicious-packages markers) are skipped. The OpenSSF processor owns those.
- A `withdrawn` advisory is kept with `state` `REJECTED`. Its `datePublished` is replaced by the withdrawal date.
- `Ubuntu`-type severity entries are dropped. Other vectors are kept once each.
- The processor records which advisory files it has seen and skips unchanged ones. If the repository HEAD has not moved since the last good run, the run exits early. A run with any file error does not record the HEAD, so the next run retries.
- When AI enrichment is on (`AI_GATEWAY_URL` and `CF_AIG_TOKEN` set, and the Cloudflare AI switch on in the database), stored records get CWE, ATT&CK, affected-routine and tree-sitter inference. Without AI those fields stay empty.
- Shortcoming: the advisories describe image packages, not upstream projects. A CVE therefore shows a CleanStart-specific `affected` entry next to upstream ranges, and consumers must pick the one that matches what they run.
- Shortcoming: the processor narrows its walk to files changed in the last three days of history. With a weekly schedule and full history, older changes can be missed until the per-file check catches them on a full scan.

## API endpoints

- `/v2/vuln/{identifier}`: one CVE JSON 5 record per source. This one has `x_dataSource` `cleanstart`.
- `/v2/vuln/{identifier}/affected` and `/v2/vuln/{identifier}/fixes/registry`: CleanStart packages and fixed versions.
- `/v2/vuln/{identifier}/timeline`, `/advisories` and `/remediation-plan` draw on the same record.

**Raw endpoint:** none. Upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 3 * * *` (daily). The published schedule is weekly, which is longer than the three-day change window the walk relies on. A run with no upstream change exits after the clone, so running daily costs little.

To use a different schedule in a fork of onprem-k3s, change it where your fork renders the processor CronJobs. onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler. Runs never overlap: a run still in progress blocks the next.

## Hardware

The published CPU and memory fit. The memory limit is hard, and the Go heap is capped at 80% of it. Scratch disk is a small shallow clone in a writable `/data`, plus `/tmp`. Database growth is small: hundreds to low thousands of records. The first run stores everything. Later runs touch only changed files.

## Depends on and feeds

- No processor needs to run first.
- [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) records are what CVE-keyed CleanStart rows alias to. Run it so CVE lookups resolve fully.

## Use cases

- See whether a CleanStart image package already carries the fix for a CVE found by `vulnesis scan` (set `VULNESIS_API_URL` to your vdb-api).
- `vulnesis vdb affected` and `vulnesis vdb fixes` report CleanStart ranges and fixed versions next to the other sources.
