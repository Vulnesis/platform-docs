---
title: "Google Open Source Insights (deps.dev) package enrichment"
nav: "deps.dev"
description: "Enriches packages with deps.dev version data, dependency graphs, source repository links, SLSA provenance and OpenSSF Scorecard results."
order: 906
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@20b53560", "https://docs.deps.dev/api/v3/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "*/15 * * * *"
rawEndpoint: "none"
---
This processor takes one package per run, asks Google's Open Source Insights service (deps.dev) about every version, walks each version's dependencies three levels deep, and records publish dates, source repository, provenance and, for GitHub-hosted projects, repository metadata and the OpenSSF Scorecard.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `enrich-googleosi-json` |
| Image | `go-processors:enrich-googleosi-json-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `*/15 * * * *` UTC, every 15 minutes |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[deps.dev](https://deps.dev/) (Open Source Insights) is run by Google. Its [v3 JSON API](https://docs.deps.dev/api/v3/) describes packages in npm, PyPI, Go, Maven, Cargo, NuGet and other registries: versions with publish dates, licences, links (homepage, source repository), registries, SLSA provenance and attestations, and resolved dependency graphs. Google refreshes it continuously from the registries. No key is needed.

Outbound hosts (HTTPS): `api.deps.dev`; `api.github.com` for repository, branch, contributor and language details; `api.securityscorecards.dev` for Scorecard results. Nothing is cloned or written to `/data`.

GitHub credentials are used when present: a GitHub App (`GITHUB_APP_ID` with its private key) or a token in `GITHUB_PAT` or `GITHUB_TOKEN`. Without them the GitHub calls run anonymously and hit GitHub's low unauthenticated rate limit quickly. An App ID without its key, or the reverse, stops the run.

## Licence and passthrough

deps.dev data is published under CC BY 4.0: attribute Google Open Source Insights when you redistribute it. OpenSSF Scorecard results are open data (Vulnesis lists them under CDLA Permissive 2.0). GitHub metadata is subject to GitHub's terms. Fields are stored as published; Vulnesis adds only the links between packages, repositories and CVEs.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `versions[].versionKey.version`, `publishedAt` | `versions[].publishedAt` | `/v2/packages/safety-matrix` |
| `links[]` with label `SOURCE_REPO` or `REPOSITORY` (GitHub) | `repositoryUrl` | `/v2/packages/search` |
| `slsaProvenances[]` | `hasProvenance` | `/v2/packages/search` |
| Scorecard `repo.name`, `score`, `date`, `scorecard.version`, `repo.commit`, `checks[]` | `repository`, `overallScore`, `date`, `scorecardVersion`, `repositoryCommit`, `checks[]` | `/v2/scorecard/search` |

Dependency graph nodes, registry URLs, attestations, and GitHub branches, contributors and languages are stored but not served by a public route.

## Processing conditions and source shortcomings

- Packages are chosen in order: first packages named in vulnerability affected data that were never enriched; then packages the registry processors ingested that still have no source repository recorded, newest first; then the least recently enriched package, for a refresh.
- Only packages in registries deps.dev covers are queued: NPM, PYPI, GO, MAVEN, CARGO, RUBYGEMS, NUGET, PACKAGIST, PUB and HEX.
- Every version is enriched, and each version's dependency graph is walked to depth 3. A dependency version enriched within the previous 12 hours is not fetched again.
- Only the first GitHub link is followed for repository data and Scorecard.
- Publish dates and source repository are written only onto package versions the registry processors already hold; new values never blank existing ones. Versions deps.dev reports that the VDB does not hold are not added.
- Opinion: one package per run is about 96 packages a day at the published schedule. The vulnerable-package queue keeps up, but the registry backlog (millions of packages on a full install) will not be covered in any useful time; expect provenance and Scorecard for a small fraction of packages.
- Opinion: deps.dev SLSA provenance is sparse in practice, so `hasProvenance` is false for most packages; false means "none recorded", not "unsigned".

## API endpoints

- `/v2/packages/search`: `repositoryUrl` and `hasProvenance`.
- `/v2/packages/safety-matrix` (and its `/bulk` form): `publishedAt` per version, used for Safe Harbour picks.
- `/v2/scorecard/search`: Scorecard results by repository name. See the [endpoint reference](/vdb-api/reference/endpoints/).

vdb-api also calls `api.deps.dev` itself when a package search finds nothing locally, so allow that host for the API as well if you want that fallback.

**Raw endpoint:** none: the processor does not archive the upstream answers.

## Scheduling

Recommended: `*/15 * * * *`, the published schedule. Throughput is one package per run, so frequency sets coverage; a run on a package with many versions can take most of its budget, and the next tick waits. Running every 5 minutes triples throughput; with GitHub credentials configured the rate limits allow it.

To change it in a fork of onprem-k3s, edit the schedule where your fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap. There is no early exit: every run always has a package to refresh.

## Hardware

The published CPU and memory fit. No scratch disk beyond `/tmp`. Network volume varies with the package: one request per version plus one per dependency node, from a few requests to several thousand for a package with hundreds of versions. Database growth is dependency nodes, links and repository records, roughly tens to thousands of rows per package.

## Depends on and feeds

- Needs affected-package data from advisory processors such as [ghsa-git-processor](/onprem/processors/ghsa-git-processor/) or [osv-json-processor](/onprem/processors/osv-json-processor/), and package versions from registry processors such as [npm-json-processor](/onprem/processors/npm-json-processor/), [pypi-json-processor](/onprem/processors/pypi-json-processor/), [maven-json-processor](/onprem/processors/maven-json-processor/), [go-json-processor](/onprem/processors/go-json-processor/) and [cargo-json-processor](/onprem/processors/cargo-json-processor/).
- Shares repository and Scorecard records with [github-enrichment-processor](/onprem/processors/github-enrichment-processor/).

## Use cases

- See which source repository a package comes from and its OpenSSF Scorecard before adopting it.
- `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) with `--sca-autofix` uses version publish dates in its Safe Harbour picks; `vulnesis vdb scorecard` and `vulnesis vdb packages search` read the Scorecard and repository data.
- In Vulnesis's hosted Resolve Platform, the same data feeds the dependency page and Package Firewall research.
