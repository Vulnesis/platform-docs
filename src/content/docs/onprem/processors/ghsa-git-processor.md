---
title: "GitHub Advisory Database"
nav: "GHSA"
description: "Imports every GitHub Security Advisory (reviewed and unreviewed) with package-level affected ranges for npm, PyPI, Maven, Go, crates.io and more."
order: 201
group: "Ecosystem advisory databases"
sources: ["processors.json@7c297161", "https://github.com/github/advisory-database"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "30 */6 * * *"
rawEndpoint: "`/v2/raw/ghsa/{cveId}`"
---
This processor loads the GitHub Advisory Database, the largest source of package-level affected and fixed versions in the VDB. Without it, lockfile matching for most language ecosystems depends on the smaller OSV-format databases.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `ghsa-git-processor` |
| Image | `go-processors:ghsa-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `30 4 * * *` UTC, daily at 04:30 |
| CPU and memory | 0.5 vCPU, 2 GiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

GitHub publishes the [GitHub Advisory Database](https://github.com/github/advisory-database) as a public git repository of OSV-format JSON files, one per `GHSA-xxxx-xxxx-xxxx` advisory, in `reviewed` and `unreviewed` trees. It covers npm, PyPI, Maven, Go, RubyGems, NuGet, Packagist, crates.io, Pub, Hex, Swift and GitHub Actions. The repository changes many times a day and holds roughly 350,000 advisories, most of them unreviewed copies of NVD records.

The repository comes over HTTPS from `github.com`. The scratch volume is the work directory: the first run starts from the copy built into the image and then pulls, and later runs pull. Allow `github.com` on your egress list, plus your AI gateway host if you configure one.

## Licence and passthrough

The database is published under CC-BY 4.0: redistribution is permitted with attribution to GitHub. Advisory content is served as published, tagged with source `github`. The derived CVSS v4 metric and AI-inferred CWE, ATT&CK, affected-routine and proof-of-concept data are Vulnesis-derived. If you pass API output on, keep the GitHub attribution with it.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `id` | `cveMetadata.cveId` (the GHSA id is kept as the record id) | `/v2/vuln/{identifier}` |
| `aliases`, `upstream` | `aliases` | `/v2/vuln/{identifier}/affected`, `/fixes/registry` |
| `summary`, `details` | `containers.cna.title`, `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `severity[].score` | `containers.cna.metrics` (`cvssV3_1`, `cvssV4_0`...) | `/v2/vuln/{identifier}` |
| `database_specific.cwe_ids` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}`, `/cwe-guidance` |
| `affected[].package`, `ranges[].events` | `affected[].packageName`, `ecosystem`, `versions[].version`, `lessThan`, `lessThanOrEqual` | `/v2/vuln/{identifier}/affected` |
| `events[].fixed` | `fixes[].fixedVersions` | `/v2/vuln/{identifier}/fixes/registry` |
| `references[]` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| `published`, `modified`, `withdrawn` | `cveMetadata.datePublished`, `dateUpdated`, `state` | `/v2/vuln/{identifier}`, `/timeline` |

## Processing conditions and source shortcomings

- The GHSA id stays the primary id. CVE ids in `aliases` become alias links, so `/v2/vuln/CVE-...` returns the CVE's own records and the GHSA record is reached by its GHSA id or through a package purl.
- Malicious-package advisories are skipped. `related` ids are not treated as aliases.
- `withdrawn` advisories are kept with `state` `REJECTED`, dated by the withdrawal.
- An `introduced` with no `fixed` is stored as open-ended, so unfixed packages still match in scans.
- An unchanged repository HEAD exits early. Otherwise every file is hashed and only changed files are written.
- When an AI gateway is configured, stored advisories get CWE, ATT&CK, affected-routine and tree-sitter inference, plus a GHSA-only proof-of-concept search. Inference is time-boxed, so a catch-up run leaves some records un-enriched.
- The run reports `task.errored` when at least 5 files failed and they were 1% or more of the files that needed storing. A failed file leaves the head unrecorded, so the next run tries it again. A run cut short reports `task.truncated`, and the next run continues with the files left, since there is no time window: every file whose hash differs from the stored one is due.
- Unreviewed advisories are NVD copies, mostly without ecosystem data, so many records carry no `affected` package.

## API endpoints

- `/v2/vuln/{identifier}`: a record with `x_dataSource` `github` in the Vulnesis ADP container.
- `/v2/vuln/{identifier}/affected` and `/affected-packages`: package ranges with `source` `github`.
- `/v2/vuln/{identifier}/fixes/registry` and `/remediation-plan`: fixed versions.
- `/v2/vuln/{identifier}/exploits`: proof-of-concept links from the AI pass.
- `/v2/search/vulns`, `/v2/packages/search`, `/v2/{package}/vulns` and `/v2/cli.sca`: package and version matching.

**Raw endpoint:** `/v2/raw/ghsa/{cveId}` (Business plan or above) takes a GHSA id or a CVE aliased to one, and returns the advisory file once the processor has stored it.

## Scheduling

Recommended: `30 */6 * * *`. Upstream changes many times a day; the published daily schedule works if a day of lag is acceptable. A changed HEAD costs a pull, a hash of every file and a load of all stored hashes (minutes on a large database), so running more often than every few hours is wasteful. Runs never overlap. A run stopped by its time budget leaves the repository marker unset, so the next run continues.

The first load is slow: about one second per advisory was measured against a remote database, over 100 hours for the full set, and each run stops before its expected duration and the next one continues. To finish the first load sooner, run it hourly or raise its expected duration (which sets both the internal budget and the Kubernetes deadline). To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published memory fits; the map of stored file hashes is the largest consumer. The limit equals the request, so add 25% headroom if you also load other large sources. The scratch volume needs a few gigabytes for several hundred thousand files and `/tmp` must be writable. Each run pulls the changes since the last one. Expect several hundred thousand records once loaded.

## Depends on and feeds

- No prerequisite. Load [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) and [NVD](/onprem/processors/nist-nvd-recent-json-processor/) so CVE aliases resolve to full CVE records.
- Malicious-package advisories come from [OpenSSF malicious packages](/onprem/processors/oss-malware-git-processor/), not from here.
- [Gemnasium](/onprem/processors/gemnasium-git-processor/) also writes its `GHSA-` advisories under source `github`.

## Use cases

- `vulnesis scan` pointed at your vdb-api with `VULNESIS_API_URL` matches lockfile packages against GHSA ranges in one `/v2/cli.sca` round trip.
- `vulnesis vdb fixes` and `vulnesis vdb affected` return fixed and affected versions per package.
- In Vulnesis's hosted Resolve Platform, the same data drives finding fix panels and the Remediation Planner.
