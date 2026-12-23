---
title: "GitLab Gemnasium advisory database"
nav: "Gemnasium"
description: "Imports GitLab's Gemnasium dependency-scanning advisories: package affected ranges and fixed versions for npm, PyPI, Maven, Go, NuGet and more."
order: 203
group: "Ecosystem advisory databases"
sources: ["processors.json@7c297161", "https://gitlab.com/gitlab-org/security-products/gemnasium-db"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 3 * * *"
rawEndpoint: "none"
---
This processor loads Gemnasium, the advisory database behind GitLab Dependency Scanning. It gives a second, independently curated set of package ranges next to GHSA, plus `GMS-` advisories that exist nowhere else.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `gemnasium-git-processor` |
| Image | `go-processors:gemnasium-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `0 3 * * *` UTC, daily at 03:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

GitLab publishes [gemnasium-db](https://gitlab.com/gitlab-org/security-products/gemnasium-db) as a git repository of YAML files, one per advisory per package, under `ecosystem/package/` folders. It covers npm, PyPI, Maven, Go, RubyGems, NuGet, Packagist, Conan, crates.io, Pub and Swift. It changes daily and holds tens of thousands of advisories (about 38,000 in the reference database).

The scratch volume is the work directory: the first run starts from the repository built into the image and then pulls over HTTPS from `gitlab.com`, and later runs pull. Allow `gitlab.com` on your egress list.

## Licence and passthrough

gemnasium-db is published under GitLab's own terms, and GitLab offers a delayed copy, `advisories-community`, for open use. Check the licence file in the repository before you redistribute this content; the Vulnesis licensing appendix lists Gemnasium without naming a licence. Advisory text, ranges, vectors and references are served as published; references carry `referenceSource` `GitLab`. The derived CVSS v4 metric is Vulnesis-derived.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `identifier`, `identifiers` | `cveMetadata.cveId` (first CVE id found), `aliases` | `/v2/vuln/{identifier}` |
| `package_slug` | `affected[].ecosystem`, `packageName` | `/v2/vuln/{identifier}/affected` |
| `affected_range` | `affected[].versions[]` (`version`, `lessThan`, `lessThanOrEqual`) | `/v2/vuln/{identifier}/affected` |
| `fixed_versions` | `fixes[].fixedVersions` | `/v2/vuln/{identifier}/fixes/registry` |
| `title`, `description` | `containers.cna.title`, `descriptions` | `/v2/vuln/{identifier}` |
| `cvss_v3`, `cvss_v2` | `containers.cna.metrics` | `/v2/vuln/{identifier}` |
| `cwe_ids` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}`, `/cwe-guidance` |
| `urls` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `pubdate`, `date` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}`, `/timeline` |

## Processing conditions and source shortcomings

- A CVE id in `identifier` or `identifiers` becomes the record id; otherwise the Gemnasium identifier is used.
- Each advisory is written twice: a short record under source `gitlab` that only notes Gemnasium has it, and the full record under the source its identifier implies: `cve.org` for `CVE-`, `github` for `GHSA-`, `gms` for `GMS-`, `gitlab` otherwise. The full data therefore sits beside MITRE's or GitHub's record for the same id, and whichever processor ran last owns that record's title and vector.
- `affected_range` strings are parsed: comma or space separated bounds, `||` alternatives, exact versions, bare `<X` (lower bound 0) and Maven interval notation.
- `solution`, `not_impacted`, `affected_versions` and `credit` are not stored.
- Advisories marked CWE-506 or titled as malicious or compromised packages are stored flagged as malicious and passed to threat-actor attribution.
- An unchanged repository HEAD exits early; otherwise only files whose content changed are written. Advisories deleted upstream stay in the VDB.
- No AI enrichment runs here.
- A run that stops at its time limit reports `task.truncated` and leaves the head unrecorded, so the next run walks the same head again and skips stored files by hash. When files fail, the head is not recorded as done: the next run walks the same head again, up to three walks in all, after which the failures wait for the next upstream change. Stored files are skipped by hash, so a repeat walk is cheap.
- One file per package per advisory means a multi-package vulnerability arrives as many files; they are merged under one CVE id, so per-package provenance depends on the package name.
- Range strings are hand-written and occasionally use syntax the parser does not know; those advisories appear with no version range.

## API endpoints

- `/v2/vuln/{identifier}`: data appears in records with `x_dataSource` `cve.org`, `github`, `gms` or `gitlab`.
- `/v2/vuln/{identifier}/affected`, `/affected-packages`, `/fixes/registry` and `/remediation-plan`: package ranges and fixes.
- `/v2/cli.sca`, `/v2/{package}/vulns` and `/v2/packages/search`: package matching.

**Raw endpoint:** none. Advisory YAML files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 3 * * *`. Upstream changes daily; the published schedule is right. An unchanged HEAD costs a pull and a lookup; a changed HEAD re-hashes every file but writes only changed ones. Runs never overlap.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. The scratch volume needs a few hundred megabytes for the working copy and `/tmp` must be writable. The first run writes tens of thousands of records and is the one most likely to hit the time budget; later runs are short.

## Depends on and feeds

- Run after [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [GHSA](/onprem/processors/ghsa-git-processor/) are loaded; this processor adds to their records.
- Shares the `gitlab` source name with [GitLab CVE records](/onprem/processors/gitlab-json-processor/).

## Use cases

- `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) gets a second range opinion per package, which closes gaps where GHSA has no ecosystem data.
- `vulnesis vdb fixes` and `vulnesis vdb affected` return Gemnasium's fixed versions.
