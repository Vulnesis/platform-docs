---
title: "GitLab Gemnasium advisory database"
nav: "Gemnasium"
description: "Imports GitLab's Gemnasium dependency-scanning advisories: package affected ranges and fixed versions for npm, PyPI, Maven, Go, NuGet and more."
order: 203
group: "Ecosystem advisory databases"
sources: ["processors.json@20b53560", "https://gitlab.com/gitlab-org/security-products/gemnasium-db"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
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
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

GitLab publishes [gemnasium-db](https://gitlab.com/gitlab-org/security-products/gemnasium-db) as a git repository of YAML files, one per advisory per package, under `ecosystem/package/` folders. It covers npm, PyPI, Maven, Go, RubyGems, NuGet, Packagist, Conan, crates.io, Pub and Swift. It changes daily and holds tens of thousands of advisories (about 38,000 in the reference database).

Each run makes a shallow clone over HTTPS from `gitlab.com` into the scratch `/data` volume. Allow `gitlab.com` on your egress list.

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
- A run stopped by its time budget still records the repository as processed. Files it did not reach are picked up only when upstream changes again.
- One file per package per advisory means a multi-package vulnerability arrives as many files; they are merged under one CVE id, so per-package provenance depends on the package name.
- Range strings are hand-written and occasionally use syntax the parser does not know; those advisories appear with no version range.

## API endpoints

- `/v2/vuln/{identifier}`: data appears in records with `x_dataSource` `cve.org`, `github`, `gms` or `gitlab`.
- `/v2/vuln/{identifier}/affected`, `/affected-packages`, `/fixes/registry` and `/remediation-plan`: package ranges and fixes.
- `/v2/cli.sca`, `/v2/{package}/vulns` and `/v2/packages/search`: package matching.

**Raw endpoint:** none. Advisory YAML files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 3 * * *`. Upstream changes daily; the published schedule is right. An unchanged HEAD costs a clone and a lookup; a changed HEAD re-hashes every file but writes only changed ones. Runs never overlap.

To change it in a fork of onprem-k3s, edit where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. If the first run stops at its time budget, trigger one manual run with a longer expected duration so the whole repository is stored.

## Hardware

The published CPU and memory fit. `/data` needs a few hundred megabytes for the clone and `/tmp` must be writable. Each run downloads the full shallow clone. The first run writes tens of thousands of records and is the one most likely to hit the time budget; later runs are short.

## Depends on and feeds

- Run after [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [GHSA](/onprem/processors/ghsa-git-processor/) are loaded; this processor adds to their records.
- Shares the `gitlab` source name with [GitLab CVE records](/onprem/processors/gitlab-json-processor/).

## Use cases

- `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) gets a second range opinion per package, which closes gaps where GHSA has no ecosystem data.
- `vulnesis vdb fixes` and `vulnesis vdb affected` return Gemnasium's fixed versions.
