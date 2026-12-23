---
title: "OCaml security advisories (OSEC)"
nav: "OCaml OSEC"
description: "Imports OSEC advisories for opam packages, with version constraints, CVE and GHSA aliases, CVSS vectors and fix commits."
order: 209
group: "Ecosystem advisory databases"
sources: ["processors.json@7c297161", "https://github.com/ocaml/security-advisories"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 3 * * MON"
rawEndpoint: "none"
---
This processor imports the OCaml community's `OSEC-*` advisories, the only advisory source for opam packages, so OCaml dependencies get vulnerability matches in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ocaml-git-processor` |
| Image | `go-processors:ocaml-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 3 * * MON` UTC, weekly on Monday at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The OCaml security team publishes advisories in the `ocaml/security-advisories` git repository as Markdown files carrying a block in their own key-value format (`id`, `published`, `modified`, `aliases`, `severity`, `affected`, `events`, `references`, `cwe`). It is not OSV. The catalogue holds tens of advisories and grows by a few a year.

The repository comes from `github.com`, the only outbound host. The scratch volume is the work directory: the first run starts from the copy built into the image and then pulls, and later runs pull.

## Licence and passthrough

The Vulnesis licensing appendix lists the OCaml advisory database under Creative Commons Attribution; check the repository's licence file before redistributing. Advisory text, constraints and references are served as published, tagged with source `ocaml`. Vulnesis-derived: a CVSS v4.0 vector inferred from the description text. If you redistribute API output, attribute the OCaml security team.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id`, or first CVE in `aliases` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `aliases` (CVE, GHSA) | `aliases` | `/v2/vuln/{identifier}`, `/v2/search/vulns` |
| `published`, `modified` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/timeline` |
| Markdown H1 and body | `title`, `descriptions` | `/v2/vuln/{identifier}` |
| `severity` | `metrics` | `/v2/vuln/{identifier}` |
| `cwe` | `problemTypes` | `/v2/vuln/{identifier}/cwe-guidance` |
| `affected` package and constraints | `packageName`, `versions` (`version`, `lessThan`, `lessThanOrEqual`) | `/v2/vuln/{identifier}/affected`, `/v2/vuln/{identifier}/fixes/registry` |
| `events` (fix commits), `references` | `references` | `/v2/vuln/{identifier}` |
| Fenced code blocks | exploit entries | `/v2/vuln/{identifier}/exploits` |

## Processing conditions and source shortcomings

- The record is keyed on the first CVE alias when there is one, otherwise on the `OSEC-` id, which stays an alias.
- Each group of AND-ed constraints becomes one range: `>=` and `>` both set the lower bound, `<` sets `lessThan`, `<=` sets `lessThanOrEqual`, `=` pins one version. `!=` is dropped. A range with no lower bound starts at `0`.
- `events` commit hashes become commit references, not ranges.
- Any fenced code block tagged with a programming language creates an exploit entry: "the advisory contains code", not a verified exploit.
- No AI enrichment runs in this processor.
- A run that stops at its time limit reports `task.truncated` and leaves the head unrecorded, so the next run walks the same head again and skips stored files by hash. When files fail, the head is not recorded as done: the next run walks the same head again, up to three walks in all, after which the failures wait for the next upstream change. Stored files are skipped by hash, so a repeat walk is cheap.
- `>` is stored as inclusive, so the boundary version itself is wrongly shown as affected; `!=` exclusions are lost. Opam versions are labelled `semver` although opam ordering differs.
- An advisory whose block cannot be parsed is skipped with a log line and no record.

## API endpoints

- `/v2/vuln/{identifier}`: one record per source, this one with `x_dataSource` `ocaml` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected`, `/fixes/registry` (opam packages), `/timeline`, `/exploits` (only where the advisory has a CVE alias).
- `/v2/identifiers` with prefix `OSEC-`.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended `0 3 * * MON`, the published schedule: the source changes a few times a year, so weekly is enough. Daily is cheap if you want it, because an unchanged repository head exits early. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. When the head has changed, files whose content is unchanged are skipped.

## Hardware

CPU fits. Memory: at start-up the processor loads every CVE id in your database (all sources) to link exploits, so memory grows with the VDB, not with this source; on a populated install raise memory to 1 GiB. Scratch disk is a few MB, network is one pull, and database growth is tens of records.

## Depends on and feeds

- Nothing must run first. For exploit links to attach, records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-recent-json-processor/) should already exist.

## Use cases

- Match opam dependencies in `vulnesis scan` SCA enrichment, with `VULNESIS_API_URL` pointing at your vdb-api.
- Look up an `OSEC-` id or its CVE with `vulnesis vdb vuln`, and the fixed version with `vulnesis vdb fixes`.
