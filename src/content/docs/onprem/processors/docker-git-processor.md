---
title: "Docker Hardened Images advisories"
nav: "Docker Hardened Images"
description: "Imports Docker's OSV advisories for the packages inside Docker Hardened Images, one record per CVE with the affected image packages and versions."
order: 212
group: "Ecosystem advisory databases"
sources: ["processors.json@7c297161", "https://github.com/docker-hardened-images/advisories"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 5 * * *"
rawEndpoint: "none"
---
This processor imports the OSV advisories Docker publishes for the packages shipped in Docker Hardened Images (DHI), so findings in those images can be matched to Docker's own affected and fixed versions.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `docker-git-processor` |
| Image | `go-processors:docker-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 5 * * *` UTC, daily at 05:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Docker publishes the `docker-hardened-images/advisories` git repository with two directories: `osv/`, one OSV 1.5 JSON file per package and CVE (`osv/<package>/CVE-....json`), and `vex/`, OpenVEX statements per image. This processor reads `osv/` only; [Docker VEX enrichment](/onprem/processors/enrich-docker-vex/) reads `vex/`. The repository is small (about 5 MB, around a thousand OSV files) and changes daily.

The scratch volume is the work directory: the first run starts from the repository built into the image and then pulls from `github.com`, and later runs pull. With AI enrichment configured, it also calls your `AI_GATEWAY_URL` host.

## Licence and passthrough

The Vulnesis licensing appendix lists Docker Hardened Images data under Apache 2.0; keep the attribution and licence notice if you redistribute. Fields are served as published, tagged with source `docker`. Vulnesis-derived: a CVSS v4.0 vector inferred from the description text, and, when AI is configured, inferred CWEs, ATT&CK techniques, affected functions and tree-sitter queries.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` (already a CVE id) | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `aliases` (GHSA and others) | `aliases` | `/v2/vuln/{identifier}`, `/v2/search/vulns` |
| `summary`, `details` | `descriptions` | `/v2/vuln/{identifier}` |
| `published`, `modified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}/timeline` |
| `severity[].score` | `metrics` | `/v2/vuln/{identifier}` |
| `affected[].package.ecosystem` (`DHI`), `name` | `vendor` `DHI`, `packageName` | `/v2/vuln/{identifier}/affected` |
| `affected[].ranges[].events`, `affected[].versions` | `versions` `version`, `lessThan`, `lessThanOrEqual` | `/v2/vuln/{identifier}/affected`, `/v2/vuln/{identifier}/fixes/registry` |
| `references` | `references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Upstream ids are CVE ids, so every record merges with other sources' records for that CVE. Several files for one CVE (one per package) add their packages to the same record.
- A range with no fix is stored as affected from its `introduced` version onward (`lessThan` `*`). `withdrawn` advisories get state `REJECTED`. Malicious-package records are skipped.
- With AI configured, each stored record goes through CWE and ATT&CK inference, affected-function extraction and tree-sitter query generation after its batch commits; with AI off, those fields stay empty.
- Ranges and packages are added or updated, never deleted.
- When files fail, the head is not recorded as done: the next run walks the same head again, up to three walks in all, after which the failures wait for the next upstream change. Stored files are skipped by hash, so a repeat walk is cheap. A run cut short by its time limit reports `task.truncated` and does not record the head.
- The `DHI` ecosystem has no registry URL in the VDB, so these entries carry an empty `collectionURL` and no ecosystem on `/fixes/registry`; filter by package name, not by ecosystem.
- `database_specific.source_package` (the file or upstream package that carries the flaw, such as a DLL) is kept only in the stored raw record, not as an API field.

## API endpoints

- `/v2/vuln/{identifier}`: one record per source, this one with `x_dataSource` `docker` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected`, `/fixes/registry`, `/timeline`, `/remediation-plan`.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended `0 5 * * *`, the published schedule: the repository changes daily, and this run must finish before [Docker VEX enrichment](/onprem/processors/enrich-docker-vex/) at its published 05:30 UTC, because VEX statements attach only to records that exist. If you move one, move both and keep the gap. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. An unchanged repository head exits early.

## Hardware

The published CPU and memory fit; a full run of the whole repository takes minutes. Scratch is the working copy, about 5 MB. Because one CVE can come from several files, some unchanged files are re-stored on every run where the head changed; the cost is small at this size. Database growth is around a thousand records.

## Depends on and feeds

- Feeds [Docker VEX enrichment](/onprem/processors/enrich-docker-vex/), which must run after it.

## Use cases

- Triage container scan findings on Docker Hardened Images against Docker's own fixed versions, with `vulnesis vdb fixes` and `VULNESIS_API_URL` pointing at your vdb-api.
- Use `vulnesis vdb affected` to see which DHI packages a CVE touches.
