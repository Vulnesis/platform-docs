---
title: "Julia General registry malware scan"
nav: "Julia registry"
description: "Watches the Julia General registry for new package versions, records them, and issues malware advisories for packages whose build script is malicious."
order: 214
group: "Ecosystem advisory databases"
sources: ["processors.json@20b53560", "https://github.com/JuliaRegistries/General"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "45 2 * * *"
rawEndpoint: "none"
---
This processor does not import an advisory database. It watches the Julia General registry for newly registered package versions and records them. It then scans each package's build script and issues Vulnesis malware advisories (`GCVE-110-JULIA-…`) when it finds factual malicious behaviour.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `julia-git-processor` |
| Image | `go-processors:julia-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `45 2 * * *` UTC, daily at 02:45 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The [Julia General registry](https://github.com/JuliaRegistries/General) is a git repository of package metadata: `Package.toml` (name, uuid, source repository) and `Versions.toml` per package. New versions are registered continuously, many per hour, mostly by the JuliaRegistrator bot. The registry holds over 12,000 packages.

Package code is not in the registry. For each changed package, the processor reads `Project.toml` and `deps/build.jl` from the package's own GitHub repository through the GitHub API. `deps/build.jl` runs at install time (`Pkg.build`). It also reads the repository's contributors and licence. It loads public known-bad indicator feeds once per run and matches package source against them. If they cannot be loaded, that check is skipped.

Outbound hosts: `github.com` (registry clone) and `api.github.com` (package files), plus the indicator feeds. The registry is cloned at run time into a temporary directory under `/tmp`, with only the history the run needs (about 300 commits).

## Licence and passthrough

The General registry metadata is published under the MIT licence; check the repository's licence file. Package build scripts are under each package's own licence. They are analysed and archived, never served. The malware advisories, their CWE classification, descriptions and indicators are Vulnesis-derived, and Vulnesis's commercial terms cover them. If you redistribute API output, the advisories are your Vulnesis data, not upstream content.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `Package.toml` `name`, `uuid`, `repo`; newest `Versions.toml` entry | package version in ecosystem `julia` | package routes |
| detection over `deps/build.jl`, `Project.toml` | advisory `GCVE-110-JULIA-YYYY-NNNNNN`; `x_dataSource` = `julia` | `/v2/vuln/{identifier}`, `/v2/gcve/{year}/{month}` |
| detection findings | `containers.cna.descriptions`; `problemTypes` CWE-506 plus CWE-94, CWE-78 or CWE-200 | `/v2/vuln/{identifier}` |
| package name, all versions | `affected[].packageName`, `collectionURL` `https://juliahub.com` | `/v2/vuln/{identifier}/affected` |
| JuliaHub page, `repo` | `containers.cna.references` | `/v2/vuln/{identifier}` |
| dual-use code execution with no malicious evidence | non-malicious `GCVE-110-VULN-…` advisory with CWE and CVSS vector | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- An advisory is issued only on evidence-class findings: shell execution in `build.jl`, download then `include` or `eval`, decoded payloads passed to `eval`, environment exfiltration, or a known-bad indicator match. Weaker signals alone only annotate the package version.
- A package version cleared by human curation is never issued an advisory.
- When a SystemOne or TypeSafe decision endpoint is configured (`SYSTEMONE_URL` with `SYSTEMONE_API_KEY`), it can drop a detection it judges near-certainly benign. Without one, every detection is kept.
- Bot commit authors (JuliaRegistrator, GitHub Actions) are never treated as threat actors. Neither is the package's declared identity.
- The processor saves the registry HEAD at the end of each run and next time scans only packages changed since then. A first run scans the last 300 commits, not the whole registry.
- Without GitHub credentials the code runs in a reduced mode: versions are recorded, but no build scripts are fetched, so detection has nothing to scan. onprem-k3s marks `GITHUB_APP_ID` and the App private key as required, so it applies this task suspended until you add them. Use your own GitHub App.
- Shortcoming: packages skipped because of the time budget or a GitHub rate limit are not revisited until their registry files change again. A full first pass needs about 25,000 GitHub API requests, several hours of an App's hourly limit.
- Shortcoming: only `deps/build.jl` is scanned. Malicious code in a package's `src/`, loaded at `using` time, is not detected.

## API endpoints

- `/v2/vuln/{identifier}` with a `GCVE-110-JULIA-…` id: the advisory, `x_dataSource` `julia`.
- `/v2/gcve` and `/v2/gcve/{year}/{month}`: the advisories as GCVE issuances.
- `/v2/vuln/{identifier}/affected`: the Julia package, all versions.
- `/v2/malware/{ecosystem}/{package}` does not accept `julia`, so reach these records by identifier.

**Raw endpoint:** none. Scanned build scripts are archived to the object store but not served by the API.

## Scheduling

Recommended: `45 2 * * *` (daily). This is the published schedule. Running more often catches a malicious version sooner, but each run spends GitHub API budget on every changed package. Hourly runs share that budget with other GitHub-using processors on the same App.

To change it in a fork of onprem-k3s, edit where your fork renders the processor CronJobs. onprem-k3s has no per-task schedule setting, and `PROCESSORS_DISABLED` only switches tasks off. In your own orchestration, set it in your scheduler. Runs never overlap: a run still in progress blocks the next.

## Hardware

The published CPU and memory fit. The memory limit is hard, and the Go heap is capped at 80% of it. Scratch disk is the partial registry clone in writable `/tmp`, tens of megabytes. Network use per run is the clone plus two small files per changed package. Storage grows by one package-version row per changed package and a handful of advisories.

## Depends on and feeds

- Nothing must run first.
- [Malscan STIX](/onprem/processors/malscan-stix-processor/) publishes indicators that include these advisories' IOCs.

## Use cases

- Find out whether a Julia dependency version has a malicious build script before you install it.
- With `VULNESIS_API_URL` set to your vdb-api, `vulnesis vdb vuln` returns the advisory by its `GCVE-110-JULIA` id.
