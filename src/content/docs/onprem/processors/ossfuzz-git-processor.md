---
title: "OSS-Fuzz vulnerability database"
nav: "OSS-Fuzz"
description: "Imports vulnerabilities found by Google's OSS-Fuzz continuous fuzzing, with the commit ranges and versions of the open-source projects affected."
order: 204
group: "Ecosystem advisory databases"
sources: ["processors.json@7c297161", "https://github.com/google/oss-fuzz-vulns"]
checked: ["vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "16 Dec 2026"
recommendedSchedule: "0 4 * * *"
rawEndpoint: "none"
---
This processor imports the bugs Google's OSS-Fuzz service finds by fuzzing open-source C, C++, Rust, Go and Python projects, many of which never receive a CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ossfuzz-git-processor` |
| Image | `go-processors:ossfuzz-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 4 * * THU` UTC, weekly on Thursday at 04:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Google publishes [oss-fuzz-vulns](https://github.com/google/oss-fuzz-vulns) as a git repository of OSV-format YAML files named `OSV-YYYY-NNN.yaml`, one folder per fuzzed project. Records are filed automatically when a fuzzer crash is fixed and its impact is confirmed, so the repository changes most days. It holds a few thousand advisories.

The scratch volume is the work directory: the first run starts from the repository built into the image and then pulls over HTTPS from `github.com`; later runs pull. Allow `github.com`, plus your AI gateway host if you configure one.

## Licence and passthrough

The Vulnesis licensing appendix lists OSS-Fuzz as CC0 open data; check the licence file in the repository before relying on that, as osv.dev lists its sources with their own terms. Advisory content is served as published, tagged with source `ossfuzz`; references carry `referenceSource` `OSS-Fuzz`. The derived CVSS v4 metric and any AI-inferred CWE, ATT&CK or affected-routine data are Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id`, `aliases` | `cveMetadata.cveId` (CVE alias when present, else the `OSV-` id), `aliases` | `/v2/vuln/{identifier}` |
| `summary`, `details` | `containers.cna.title`, `descriptions` | `/v2/vuln/{identifier}` |
| `affected[].package.name` | `affected[].packageName` (ecosystem `OSS-Fuzz`) | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].events` (`GIT` commits) | `affected[].versions[]` with `versionType` `GIT` | `/v2/vuln/{identifier}/affected` |
| `affected[].versions[]` | `affected[].versions[]` (exact releases) | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].repo` | `affected[].repo` | `/v2/vuln/{identifier}/affected` |
| `references[]` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `published`, `modified`, `withdrawn` | `cveMetadata.datePublished`, `dateUpdated`, `state` | `/v2/vuln/{identifier}`, `/timeline` |

## Processing conditions and source shortcomings

- When `aliases` holds a CVE id, the record is stored under that CVE and the `OSV-` id becomes an alias. Several OSS-Fuzz records naming the same CVE share one record.
- `withdrawn` records are kept with `state` `REJECTED`, dated by the withdrawal.
- Malicious-package records are skipped (none are expected here).
- An unchanged repository HEAD exits early. Otherwise every file is hashed and only changed files are written. A run that stops at its time budget, or has file errors, leaves the repository marker unset so the next run retries.
- When an AI gateway is configured, stored records get CWE, ATT&CK, affected-routine and tree-sitter inference within the run's time budget.
- Ranges are mostly git commit hashes, not release versions. Unless the record also lists released versions, a scan of a packaged dependency cannot match it by version.
- Package names are OSS-Fuzz project names (for example `libxml2`), not registry names, so they do not line up with distribution package names.

## API endpoints

- `/v2/vuln/{identifier}`: a record with `x_dataSource` `ossfuzz` in the Vulnesis ADP container; ask by the CVE id when one exists, else the `OSV-` id.
- `/v2/vuln/{identifier}/affected`: commit ranges and versions with `source` `ossfuzz`.
- `/v2/vuln/{identifier}/fixes/source`: commit URLs from the record's `references`.
- `/v2/vuln/{identifier}/cwe-guidance` and `/attack-techniques`: AI-inferred data when enabled.

**Raw endpoint:** none. Advisory files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 4 * * *`. Upstream adds records most days, so the published weekly Thursday schedule leaves up to a week of lag. Daily runs are cheap: an unchanged HEAD exits after a pull, and a changed one writes only new or edited files. Runs never overlap.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. The scratch volume needs a few hundred megabytes for the working copy and `/tmp` must be writable. The first run writes a few thousand records; later runs write a handful. AI inference, when enabled, dominates run time.

## Depends on and feeds

- No prerequisite. [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) supplies the full CVE record for aliased ids.
- [OSV](/onprem/processors/osv-json-processor/) carries the same records through osv.dev; both appear as separate sources.

## Use cases

- Find fuzzer-found memory-safety bugs in C and C++ libraries you vendor, including those with no CVE.
- `vulnesis vdb affected` and `vulnesis vdb fixes` against your vdb-api (`VULNESIS_API_URL`) return the fixing commit range for source builds.
