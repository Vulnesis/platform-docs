---
title: "PyPA Python advisory database"
nav: "PyPA (PYSEC)"
description: "Imports the Python Packaging Authority's PYSEC advisories: affected and fixed versions of PyPI packages, keyed to CVE ids where they exist."
order: 205
group: "Ecosystem advisory databases"
sources: ["processors.json@7c297161", "https://github.com/pypa/advisory-database"]
checked: ["vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "16 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "none"
---
This processor imports the PyPA advisory database, the PyPI-specific source that `pip-audit` uses, so Python dependencies are matched against PYSEC ranges as well as GHSA.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `pypi-git-processor` |
| Image | `go-processors:pypi-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 6 * * *` UTC, daily at 06:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `d3bd31aac42a`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Python Packaging Authority publishes the [advisory-database](https://github.com/pypa/advisory-database) git repository: OSV-format YAML files named `PYSEC-YYYY-NNN.yaml` under `vulns/<package>/`. Most records are generated from CVEs that name a PyPI package, with ranges computed from the package's release history. It changes a few times a week and holds a few thousand advisories.

The repository comes over HTTPS from `github.com`. The scratch volume is the work directory: the first run starts from the copy built into the image and then pulls, and later runs pull. Allow `github.com`, plus your AI gateway host if you configure one.

## Licence and passthrough

The database is published under CC-BY 4.0: redistribution is permitted with attribution to the PyPA advisory database. Advisory content is served as published, tagged with source `pypi`; references carry `referenceSource` `PyPI`. The derived CVSS v4 metric and any AI-inferred CWE, ATT&CK or affected-routine data are Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id`, `aliases` | `cveMetadata.cveId` (CVE alias when present, else the `PYSEC-` id), `aliases` | `/v2/vuln/{identifier}` |
| `details` | `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `affected[].package.name` | `affected[].packageName` (ecosystem `PyPI`) | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].events` | `affected[].versions[]` (`version`, `lessThan`, `lessThanOrEqual`) | `/v2/vuln/{identifier}/affected` |
| `affected[].versions[]` | `affected[].versions[]` (exact releases) | `/v2/vuln/{identifier}/affected` |
| `events[].fixed` | `fixes[].fixedVersions` | `/v2/vuln/{identifier}/fixes/registry` |
| `references[]` | `containers.cna.references` | `/v2/vuln/{identifier}`, `/fixes/source` |
| `published`, `modified`, `withdrawn` | `cveMetadata.datePublished`, `dateUpdated`, `state` | `/v2/vuln/{identifier}`, `/timeline` |

## Processing conditions and source shortcomings

- When `aliases` holds a CVE id, the record is stored under that CVE and the `PYSEC-` id becomes an alias. Lookups by `PYSEC-` id resolve through the alias.
- `related` ids are not treated as aliases.
- Malicious-package records (OpenSSF-sourced or flagged malicious) are skipped; the OpenSSF processor owns them.
- `withdrawn` records are kept with `state` `REJECTED`, dated by the withdrawal.
- An `introduced` with no `fixed` is stored as open-ended, so unfixed packages match every later version.
- An unchanged repository HEAD exits early; otherwise only files whose content changed are written. A run cut short by its time budget or by file errors leaves the repository marker unset so the next run retries.
- When an AI gateway is configured, stored records get CWE, ATT&CK, affected-routine and tree-sitter inference within the run's time budget.
- Many records have no `summary` or CVSS vector, so the title falls back to the id and severity comes from other sources for the same CVE.
- Ranges are generated from release history and the CVE text, so they inherit any mistakes in the CVE's product naming; GHSA's reviewed ranges for the same CVE can differ, and both are returned.

## API endpoints

- `/v2/vuln/{identifier}`: a record with `x_dataSource` `pypi` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected`, `/affected-packages`, `/fixes/registry` and `/remediation-plan`: PyPI ranges and fixed versions with `source` `pypi`.
- `/v2/cli.sca`, `/v2/{package}/vulns` and `/v2/packages/search`: package matching.

**Raw endpoint:** none. Advisory files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 6 * * *`. Upstream changes a few times a week; the published daily schedule is right. An unchanged HEAD exits after a pull; a changed one writes only edited files. Runs never overlap.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. The scratch volume needs about a hundred megabytes for the working copy and `/tmp` must be writable. The first run writes a few thousand records; later runs write a handful. With AI enabled, inference dominates run time.

## Depends on and feeds

- No prerequisite. [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [GHSA](/onprem/processors/ghsa-git-processor/) give the same CVEs their full records and a second range opinion.
- The [PyPI registry processor](/onprem/processors/pypi-json-processor/) uses the same `pypi` source name for its own malware records, with different ids.

## Use cases

- `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) matches `requirements.txt`, Poetry and uv lockfiles against PYSEC ranges in `/v2/cli.sca`.
- `vulnesis vdb fixes` returns the first fixed PyPI release for a CVE.
