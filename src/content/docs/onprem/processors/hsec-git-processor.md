---
title: "Haskell security advisories (HSEC)"
nav: "Haskell HSEC"
description: "Imports HSEC advisories for Hackage packages and GHC components, with affected version ranges, CVE aliases and affected functions."
order: 208
group: "Ecosystem advisory databases"
sources: ["processors.json@7c297161", "https://github.com/haskell/security-advisories"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 4 * * *"
rawEndpoint: "none"
---
This processor imports the Haskell Security Response Team's `HSEC-*` advisories, so a Haskell dependency (Hackage package or GHC component) can be matched to a vulnerability and an `HSEC-` id quoted by `cabal audit` resolves in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `hsec-git-processor` |
| Image | `go-processors:hsec-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 4 * * MON` UTC, weekly on Monday at 04:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Haskell Security Response Team publishes advisories in the `haskell/security-advisories` git repository: Markdown files with a TOML header (`[advisory]`, `[[affected]]`, `[[references]]`). The catalogue is small, tens of advisories, growing by a few a month.

The repository comes from `github.com` (the only outbound host). The scratch volume is the work directory: the first run starts from the copy built into the image and then pulls, and later runs pull. Hackage has no other authoritative advisory source.

## Licence and passthrough

The Vulnesis licensing appendix lists the Haskell advisory database under Creative Commons Attribution; check the repository's licence file before redistributing. Advisory text, ranges and references are served as published, tagged with source `haskell`. Vulnesis-derived: a CVSS v4.0 vector inferred from the description text, the `GCVE-110-HSEC-*` identifiers, and the numbered clone ids described below. If you redistribute API output, attribute the Haskell Security Response Team.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `[advisory] id` or first CVE in `aliases` | `cveMetadata.cveId` | `/v2/vuln/{identifier}` |
| `aliases`, `related` | `aliases` | `/v2/vuln/{identifier}`, `/v2/search/vulns` |
| Markdown H1 and body | `title`, `descriptions` | `/v2/vuln/{identifier}` |
| `[advisory] cwe` | `problemTypes` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/cwe-guidance` |
| `[[affected]] cvss` | `metrics` | `/v2/vuln/{identifier}` |
| `[[affected]] package`; `[[affected.versions]] introduced`, `fixed` | `packageName`; `versions` `version`, `lessThan` (`*` when unfixed) | `/v2/vuln/{identifier}/affected`, `/v2/vuln/{identifier}/fixes/registry` |
| `[[affected]] declarations` | affected modules and functions | `/v2/vuln/{identifier}/affected` |
| `[[references]]` and body links | `references` | `/v2/vuln/{identifier}` |
| Fenced code blocks | exploit entries | `/v2/vuln/{identifier}/exploits` |

## Processing conditions and source shortcomings

- The record is keyed on the first CVE alias when there is one, otherwise on the `HSEC-` id.
- One record per `[[affected]]` entry: the first takes the primary id, later ones get Vulnesis-minted ids such as `HSEC-2025-0006-2`, all cross-linked as aliases. These suffixed ids do not exist upstream.
- Any fenced code block tagged with a programming language (including `haskell`) creates an exploit entry. This means "the advisory contains code", not a verified exploit.
- Records keyed on an `HSEC-` id get a GCVE identifier.
- No AI enrichment runs in this processor.
- A run that stops at its time limit reports `task.truncated` and leaves the head unrecorded, so the next run walks the same head again and skips stored files by hash. When files fail, the head is not recorded as done: the next run walks the same head again, up to three walks in all, after which the failures wait for the next upstream change. Stored files are skipped by hash, so a repeat walk is cheap.
- The TOML has no publication date, so it is taken from the file's first git commit. The clone is depth 1, so every file reports the latest commit's date. Where another source holds the same CVE the earlier date wins; HSEC-only records carry the date of the first import's latest commit, not the advisory's real date.
- Version ranges are per package, not per declaration, so affected functions are bounded only by the package range.

## API endpoints

- `/v2/vuln/{identifier}`: one record per source, this one with `x_dataSource` `haskell` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected`, `/fixes/registry` (Hackage packages), `/timeline`, `/exploits` (only where the advisory has a CVE alias).
- `/v2/identifiers` (prefix `HSEC-`), `/v2/gcve`.

**Raw endpoint:** none: upstream files are archived to the object store but not served by the API.

## Scheduling

Recommended `0 4 * * *`. The published schedule runs weekly, which is enough for the volume but can hold a new advisory for six days; daily costs a pull and an early exit when the repository head has not changed. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. When the head has changed, every advisory file is read and files whose content is unchanged are skipped.

## Hardware

CPU fits. Memory: at start-up the processor loads every CVE id held in your database (all sources) to link exploits, so memory grows with the VDB, not with this source. On a populated install raise memory to 1 GiB. Scratch use is a few MB, network per run is one pull, and database growth is tens of records.

## Depends on and feeds

- Nothing must run first. For exploit links to attach, records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-recent-json-processor/) should already exist.

## Use cases

- Match Hackage dependencies against these ranges in `vulnesis scan` SCA enrichment, with `VULNESIS_API_URL` pointing at your vdb-api.
- Resolve `HSEC-` ids from `cabal audit` output with `vulnesis vdb vuln`.
- Find affected functions for reachability review through `/v2/vuln/{identifier}/affected`.
