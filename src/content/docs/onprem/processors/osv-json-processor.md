---
title: "OSV.dev open source vulnerability database"
nav: "OSV.dev"
description: "Every OSV.dev ecosystem's advisories, with package names, version ranges and aliases, stored under their native OSV ids."
order: 109
group: "Vulnerability records"
sources: ["processors.json@20b53560", "https://osv.dev/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 12 * * *"
rawEndpoint: "`/v2/raw/osv/{cveId}`"
---
`osv-json-processor` downloads the full OSV.dev export for every ecosystem OSV publishes and stores each advisory as an `osv` record under its native id, with package version ranges for SCA matching.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `osv-json-processor` |
| Image | `go-processors:osv-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 12 * * *` UTC, daily at 12:30 |
| CPU and memory | 0.25 vCPU, 2 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[OSV.dev](https://osv.dev/), run by Google, aggregates advisories from GitHub, PyPI, Go, RustSec, Debian, Ubuntu, Alpine, AlmaLinux, Red Hat, Chainguard, Bitnami and many more into the OSV JSON schema. It publishes one `all.zip` per ecosystem in a public bucket, refreshed continuously. The processor lists the bucket at start, so new ecosystems are picked up without an update; versioned sub-folders (such as `Alpine:v3.10`) are ignored. Total volume is several hundred thousand advisories; the Ubuntu archive alone is about 800 MB.

Outbound host: `osv-vulnerabilities.storage.googleapis.com` (HTTPS). Archives are streamed to `/tmp` during the run.

## Licence and passthrough

OSV.dev data keeps the licence of each contributing database: for example GHSA, PyPI and Go advisories are CC BY 4.0, RustSec is CC0, and distribution advisories follow their vendor's terms. Attribute the original database named in each advisory. Records are served as-is, tagged `osv`. Fields added by Vulnesis (`x_` fields in the Vulnesis ADP container, and AI-inferred CWE, ATT&CK and affected-function data) are not OSV content. If you redistribute API output, each advisory's upstream licence applies to it.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `aliases`, `related`, `upstream` | `x_aliases` | `/v2/vuln/{identifier}` |
| `summary`, `details` | `containers.cna.descriptions[]` | `/v2/vuln/{identifier}` |
| `severity[].score` | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `database_specific.cwe_ids` | `containers.cna.problemTypes[]` | `/v2/vuln/{identifier}` |
| `affected[].package.ecosystem`, `.name` | `affected[].ecosystem`, `affected[].packageName` | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].events` `introduced` | `affected[].versions[].version` | `/v2/vuln/{identifier}/affected` |
| `fixed`, `limit` / `last_affected` | `versions[].lessThan` / `versions[].lessThanOrEqual` | `/v2/vuln/{identifier}/fixes/registry` |
| `affected[].versions[]` | `versions[].version` | `/v2/vuln/{identifier}/affected` |
| `published`, `modified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |
| `references[]` | `containers.cna.references[]` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- The primary id is always the OSV id (`PYSEC-`, `RUSTSEC-`, `GHSA-`, `DEBIAN-CVE-`...). CVE ids are never promoted; they are stored as alias links, so a CVE lookup lists the OSV record in `x_aliases`.
- Malicious-package advisories (`MAL-` ids or OpenSSF malicious-packages origin) are skipped; [OSS malware](/onprem/processors/oss-malware-git-processor/) handles them.
- Files that fail OSV schema checks (no `id` or `modified`, empty range events) are skipped and quarantined to the object store.
- Withdrawn advisories are stored with state `REJECTED`.
- An `introduced` with no `fixed` becomes an open range (`lessThan` `*`), so unfixed packages still match.
- Ubuntu's own priority severity is dropped; CVSS vectors are kept.
- The processor records each ecosystem archive's hash and each file's hash and skips unchanged ones. Ecosystems are taken in rotation and a run stops at its time budget; an unfinished ecosystem is first in line next run.
- With an LLM gateway configured, each stored record queues AI passes for affected functions, ATT&CK techniques, CWE and tree-sitter queries.
- Opinion: the same vulnerability arrives several times (the CVE record, the GHSA record and each distribution's OSV copy), so expect several per-source records per CVE.
- Opinion: distribution ecosystems use their own version schemes and many entries list only explicit versions, not ranges.

## API endpoints

- `/v2/vuln/{identifier}`: per-source record with `x_dataSource` `osv`, looked up by the OSV id.
- `/v2/vuln/{identifier}/affected`, `/affected-packages`, `/fixes/registry`: package ranges and fixed versions.
- `/v2/cli.sca`: OSV ranges are used in SCA matching for `vulnesis scan`.
- `/v2/vuln/{identifier}/cwe-guidance`, `/attack-techniques`, `/tree-sitter`: AI-derived data when AI is on.

**Raw endpoint:** `/v2/raw/osv/{cveId}` takes the OSV id (Business plan or above). In vdb-api 9551ff24 its lookup expects a folder in the stored file name and OSV archive entries have none, so it answers 404; the files are archived to the object store under `osv/files/`.

## Scheduling

Recommended: `30 12 * * *`, the published schedule. OSV changes continuously, but every run downloads every ecosystem archive (several GB) before it can tell what changed, so more frequent runs cost real bandwidth. During the first days, while the processor catches up through its rotation, you can run it every few hours and return to daily afterwards.

In a fork of onprem-k3s, change the schedule where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

Memory fits; the processor streams archives to disk. The CPU allowance runs four batch workers slowly: give it 1 CPU for the catch-up period. `/tmp` must be writable and hold the day's archives, several GB. The first install takes many runs and adds several hundred thousand records; incremental runs touch thousands.

## Depends on and feeds

- No prerequisite. CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [GHSA](/onprem/processors/ghsa-git-processor/) join through the alias links.
- AI passes need the LLM gateway settings (`AI_GATEWAY_URL`, `CF_AIG_TOKEN`); without them the records are stored and the AI fields stay empty.

## Use cases

- Open source package matching for `vulnesis scan` and `vulnesis vdb affected`, with the CLI pointed at your vdb-api through `VULNESIS_API_URL`.
- Fixed versions for `vulnesis vdb fixes` and remediation plans.
- Distribution and language advisories in one schema without running each dedicated processor.
