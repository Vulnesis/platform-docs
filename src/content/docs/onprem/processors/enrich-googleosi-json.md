---
title: "Google Open Source Insights (deps.dev) package enrichment"
nav: "deps.dev"
description: "Enriches packages with deps.dev publish dates, licences, source repositories, SLSA provenance and declared dependencies, and queues GitHub repositories."
order: 906
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@7c297161", "https://docs.deps.dev/api/v3/"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "10 * * * *"
rawEndpoint: "none"
---
This processor asks Google's Open Source Insights service (deps.dev) about the packages your vulnerability records name and the releases your registry processors recorded, and stores publish dates, licences, source repositories, build provenance and declared requirements. Each run does as much as fits in its time, and the next run carries on.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `enrich-googleosi-json` |
| Image | `go-processors:enrich-googleosi-json-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `10 * * * *` UTC, hourly at :10 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[deps.dev](https://deps.dev/) (Open Source Insights) is run by Google. Its [v3 JSON API](https://docs.deps.dev/api/v3/) describes packages in npm, PyPI, Go, Maven, Cargo, NuGet and RubyGems: versions with publish dates, licences, links (homepage, source repository), registries, SLSA provenance and attestations, and declared requirements. Google refreshes it continuously from the registries. No key is needed.

Outbound host (HTTPS): `api.deps.dev`. Nothing is cloned or written to the scratch volume. No GitHub credentials are needed: a new GitHub source repository is queued for [GitHub repository metadata](/onprem/processors/github-enrichment-processor/), which fetches its details and OpenSSF Scorecard with your GitHub App.

## Licence and passthrough

deps.dev data is published under CC BY 4.0: attribute Google Open Source Insights when you redistribute it. Fields are stored as published; Vulnesis adds only the links between packages, repositories and CVEs.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `versions[].versionKey.version`, `publishedAt` | `versions[].publishedAt` | `/v2/packages/safety-matrix` |
| `links[]` with label `SOURCE_REPO` or `REPOSITORY` (GitHub) | `repositoryUrl` | `/v2/packages/search` |
| `slsaProvenances[]` | `hasProvenance` | `/v2/packages/search` |

Declared requirements, licences, links, registries and attestations are stored but not served by a public route.

## Processing conditions and source shortcomings

- Two queues share each run, so neither starves the other. The first is the packages named in vulnerability affected data: never enriched first, real packages before malicious ones, then packages last enriched more than 30 days ago. The second is a sweep of the package versions the registry processors recorded.
- Each package takes three requests whatever its size: the list of all releases with publish dates, details of the newest 50 (licence, links, registries, provenance, attestations), and the declared requirements of the current release. Go lists a pseudo-version for every imported commit, so older Go pseudo-versions are left out.
- The sweep fills empty publish date, source repository and licence fields on package versions, 100 releases to a request, and never replaces a value. It reads 10,000 rows at a time and saves its place after each read and batch, staying seven days behind the newest ingest because deps.dev indexes a release some time after the registry publishes it.
- Only npm, PyPI, Go, Maven, Cargo, NuGet and RubyGems are asked about; deps.dev does not serve Packagist, Pub or Hex.
- Answers whose package name does not match the question, ignoring case and punctuation, are dropped. A source repository vouched for by a build attestation or the Go module proxy is preferred to the one the publisher declared.
- The processor keeps to at most five requests a second. A 429 or 503 slows every worker down; after four refusals, or a wait of more than five minutes, the run stops and reports truncated, and the next run carries on.
- A package that fails is tried again after a day; twenty failures in a row end the run. If the database is too slow for a read or batch, the sweep stops there and the packages carry on; the next run resumes the sweep at the same place.
- `packagesLeft` in the run stats is what remains of the vulnerable-package queue, and `sweptTo` is the ingest date the sweep has reached.
- Deps.dev SLSA provenance is sparse in practice, so `hasProvenance` is false for most packages; false means "none recorded", not "unsigned".

## API endpoints

- `/v2/packages/search`: `repositoryUrl` and `hasProvenance`.
- `/v2/packages/safety-matrix` (and its `/bulk` form): `publishedAt` per version, used for Safe Harbour picks. See the [endpoint reference](/vdb-api/reference/endpoints/).

vdb-api also calls `api.deps.dev` itself when a package search finds nothing locally, so allow that host for the API as well if you want that fallback.

**Raw endpoint:** none: the processor does not archive the upstream answers.

## Scheduling

Recommended: `10 * * * *`, the published hourly schedule. Each run works through both queues until its soft deadline and the next run carries on, so the schedule sets how much is covered each day. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap; a database lock holds one run at a time.

## Hardware

The published CPU and memory fit. No scratch disk beyond `/tmp`. Network volume is three requests per package plus one per 100 releases swept, at most five a second. Database growth is one dependency row per release, plus links, provenance and the declared requirements of each current release.

## Depends on and feeds

- Needs affected-package data from advisory processors such as [ghsa-git-processor](/onprem/processors/ghsa-git-processor/) or [osv-json-processor](/onprem/processors/osv-json-processor/), and package versions from registry processors such as [npm-json-processor](/onprem/processors/npm-json-processor/), [pypi-json-processor](/onprem/processors/pypi-json-processor/), [maven-json-processor](/onprem/processors/maven-json-processor/), [go-json-processor](/onprem/processors/go-json-processor/) and [cargo-json-processor](/onprem/processors/cargo-json-processor/).
- Feeds [github-enrichment-processor](/onprem/processors/github-enrichment-processor/) with new GitHub source repositories.

## Use cases

- See which source repository a package comes from, and its licence and provenance, before adopting it.
- `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) with `--sca-autofix` uses version publish dates in its Safe Harbour picks; `vulnesis vdb packages search` reads the repository data.
- In Vulnesis's hosted Resolve Platform, the same data feeds the dependency page and Package Firewall research.
