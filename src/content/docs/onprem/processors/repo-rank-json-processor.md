---
title: "Active GitHub repository ranking"
nav: "Repository ranking"
description: "Ranks the most active public GitHub repositories in your VDB into a growing watch list for the pull-request exploit pipeline."
order: 909
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@20b53560", "https://github.com"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 2 * * *"
rawEndpoint: "none"
---
This processor ranks the public GitHub repositories already in your VDB by recent activity and writes the result as a watch list to your object store. It calls no external service and serves nothing through the API directly.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `repo-rank-json-processor` |
| Image | `go-processors:repo-rank-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0 2 * * *` UTC, daily at 02:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

There is no upstream fetch. The input is the GitHub repository metadata held in your own database (stars, forks, open issues, last push date, archived and visibility flags), which [GitHub enrichment](/onprem/processors/github-enrichment-processor/) keeps current from [GitHub](https://github.com). Only public, non-archived repositories hosted on `github.com` are candidates. No outbound host is contacted; the processor needs only the database (read connection) and the object store. No git clone.

## Licence and passthrough

The ranking is derived by Vulnesis from repository metadata that GitHub publishes under its terms of service. The list is an internal pipeline input written to your object store and is not served by the API, so redistribution of API output is not affected.

## Data mapping

The output is a CSV list in the object store, not an API response. Columns, from GitHub repository fields:

| Upstream field | List column | Route |
|---|---|---|
| `full_name`, `html_url` | `fullName`, `htmlUrl` | none |
| `stargazers_count`, `forks_count`, `open_issues_count` | `stars`, `forks`, `openIssues` | none |
| `pushed_at`, `archived` | `pushedAt`, `archived` | none |
| Derived | `repoUuid` (stable key per repository), `rankScore`, `firstQualifiedAt`, `lastRefreshedAt` | none |

## Processing conditions and source shortcomings

- Score is the logarithm of stars plus one, multiplied by a decay on days since the last push (90-day scale). A repository with no stars scores zero. Ties break on open issues.
- Candidates are the 20,000 most-starred qualifying repositories; the top 1,000 by score join the list.
- Nothing is ever removed. Every repository already on the list is refreshed from the database each run, and the whole list is re-sorted, so it only grows.
- One dated snapshot of the list is kept per day for audit; a failed snapshot write does not fail the run.
- The run fails if no object store bucket is configured, because the list has nowhere to go.
- Opinion: the candidate pool is only as wide as the repositories your VDB has discovered. On a self-hosted install that is the repositories behind your scanned projects and enriched packages, not GitHub as a whole, so the list reflects your estate more than the ecosystem.
- Opinion: stars measure popularity, not security relevance; a widely starred but rarely patched project can rank above a security-critical library.

## API endpoints

- None. No route reads the list, and the [pull-request exploit processor](/onprem/processors/prdiff-exploit-json-processor/) that consumes it writes its decisions to the object store only. In the published self-hosted manifest the next stage that would turn those decisions into exploit records (`aipoc-session-processor`) is disabled, so nothing from this chain reaches the API.

**Raw endpoint:** none: the list and its daily snapshots are written to the object store but not served by the API.

## Scheduling

Daily, as published. Stars and push dates change slowly and the input is refreshed by GitHub enrichment throughout the day, so more frequent runs change little. To change the schedule, edit it where your onprem-k3s fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or in your own scheduler. Runs never overlap. Each run is a full rebuild with one bounded query, so cost is the same whether anything changed or not.

## Hardware

The published CPU and memory are generous: one database query of up to 20,000 rows and one object write. No scratch disk beyond `/tmp`. No network traffic outside your cluster. Object store growth is one small CSV per day (well under a megabyte for a list of a few thousand repositories). No database writes.

## Depends on and feeds

Needs [GitHub enrichment](/onprem/processors/github-enrichment-processor/) to have filled repository metadata, which in turn is fed by [deps.dev package enrichment](/onprem/processors/enrich-googleosi-json/) and CLI scans. Feeds the [pull-request exploit processor](/onprem/processors/prdiff-exploit-json-processor/), which reads the list to choose which repositories' pull requests to judge. If you do not run that processor, this one has no consumer and can be switched off.

## Use cases

- Decide which upstream repositories the pull-request exploit processor watches for security-relevant changes, weighted toward active, popular projects.
- Inspect the daily snapshot to see which repositories in your estate are most active.
