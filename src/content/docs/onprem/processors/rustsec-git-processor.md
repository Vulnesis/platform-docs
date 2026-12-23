---
title: "RustSec advisory database"
nav: "RustSec"
description: "Imports RustSec advisories for crates.io and the Rust standard library, with patched-version ranges, derived CWEs and proof-of-concept detection."
order: 206
group: "Ecosystem advisory databases"
sources: ["processors.json@7c297161", "https://github.com/rustsec/advisory-db"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 4 * * *"
rawEndpoint: "none"
---
This processor imports the RustSec advisory database, the source `cargo audit` reads, so Rust dependencies are matched against RustSec's own ranges, including unmaintained and unsound crates that have no CVE.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `rustsec-git-processor` |
| Image | `go-processors:rustsec-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 4 * * *` UTC, daily at 04:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Rust Secure Code working group publishes [advisory-db](https://github.com/rustsec/advisory-db) as a git repository of Markdown files with a TOML front matter block, one per `RUSTSEC-YYYY-NNNN` advisory, under `crates/<crate>/` and `rust/<component>/`. It gets a few new advisories a week and holds about 1,300.

The scratch volume is the work directory: the first run starts from the repository built into the image and then pulls over HTTPS from `github.com`; later runs pull. Allow `github.com`.

## Licence and passthrough

The repository places its content in the public domain under CC0 1.0, so there are no attribution duties; advisories it imports from GHSA are CC-BY 4.0 and say so in their licence field. Advisory content is served as published, tagged with source `rustsec`; references carry `referenceSource` `RustSec`. CWE ids derived from `categories` and `keywords`, the derived CVSS v4 metric and the proof-of-concept classification are Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id`, `aliases` | `cveMetadata.cveId` (CVE alias when present, else the `RUSTSEC-` id), `aliases` | `/v2/vuln/{identifier}` |
| Markdown heading, body | `containers.cna.title`, `descriptions` (code blocks removed) | `/v2/vuln/{identifier}` |
| `package` | `affected[].packageName`, vendor `crates.io` or `rust` | `/v2/vuln/{identifier}/affected` |
| `versions.patched`, `versions.unaffected` | `affected[].versions[]` (`status` `affected` and `unaffected`) | `/v2/vuln/{identifier}/affected` |
| `versions.patched` | `fixes[].fixedVersions` | `/v2/vuln/{identifier}/fixes/registry` |
| `cvss` | `containers.cna.metrics` | `/v2/vuln/{identifier}` |
| `categories`, `keywords` | `containers.cna.problemTypes` (derived CWE) | `/v2/vuln/{identifier}`, `/cwe-guidance` |
| `url`, `references`, body links | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `date`, `withdrawn` | `cveMetadata.datePublished`, `state` | `/v2/vuln/{identifier}`, `/timeline` |
| Code block under a PoC or exploit heading | exploit with `source` `rustsec`, `category` `poc` | `/v2/vuln/{identifier}/exploits` |

## Processing conditions and source shortcomings

- When `aliases` holds a CVE id, the record is stored under that CVE and the `RUSTSEC-` id becomes an alias. `related` advisories are not treated as aliases.
- RustSec states fixes, not affected ranges. Each `patched` range is inverted into an affected range and also stored as unaffected.
- An advisory with no `patched` and no `unaffected` versions (unmaintained or never fixed crates) is stored as every version affected, so scans flag it.
- `informational` advisories (unmaintained, unsound, notice) are stored with an `[INFORMATIONAL: ...]` prefix on the description, not dropped.
- `withdrawn` advisories are kept with `state` `REJECTED`, dated by the withdrawal.
- A fenced code block under a heading containing "PoC", "proof of concept", "reproduce" or "exploit" creates an exploit entry linked to every CVE the advisory names. Only a hash and size of the code are kept; the code itself is in the archived Markdown file, not in the API.
- An unchanged repository HEAD exits early; otherwise only changed files are written. A run that stops at its time limit reports `task.truncated` and leaves the head unrecorded, so the next run walks the same head again and skips stored files by hash. When files fail, the head is not recorded as done: the next run walks the same head again, up to three walks in all, after which the failures wait for the next upstream change. Stored files are skipped by hash, so a repeat walk is cheap.
- No AI enrichment runs here.
- Many advisories have no CVE and no CVSS vector, so they show no severity unless another source covers the same id.
- Informational advisories describe maintenance status, not a vulnerability; they appear in scan results beside real vulnerabilities and need the description prefix to tell them apart.

## API endpoints

- `/v2/vuln/{identifier}`: a record with `x_dataSource` `rustsec` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected`, `/fixes/registry` and `/remediation-plan`: crates.io ranges with `source` `rustsec`.
- `/v2/vuln/{identifier}/exploits`: entries with `source` `rustsec` (no archive body).
- `/v2/cli.sca` and `/v2/{package}/vulns`: `Cargo.lock` matching.

**Raw endpoint:** none. Advisory Markdown files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 4 * * *`. Upstream changes a few times a week; the published daily schedule is right. An unchanged HEAD exits after a pull. Runs never overlap. Before the first batch the processor loads every known CVE id, which adds a minute or more on a large database.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU suffices. Memory holds the list of known CVE ids, which grows with your database; keep at least 25% headroom over the published value once NVD is fully loaded. The scratch volume needs tens of megabytes for the working copy and `/tmp` must be writable. The full set is about 1,300 records.

## Depends on and feeds

- Run after [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) so exploit entries link to CVEs that exist.
- The [cargo registry processor](/onprem/processors/cargo-json-processor/) supplies the crate versions Safe Harbour scores against.

## Use cases

- `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) flags vulnerable and unmaintained crates in `Cargo.lock` through `/v2/cli.sca`.
- `vulnesis vdb exploits` shows which Rust advisories ship a reproducer.
