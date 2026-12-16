---
title: "Organisation repository graph (analyze insights)"
nav: "Org repository graph"
description: "Joins each organisation's per-repository analyze results into cross-repository edges, orphaned-repository, bus-factor and package fan-out metrics."
order: 954
group: "Derived and organisation data"
sources: ["processors.json@de8b4e39"]
checked: ["vdb-manager@de8b4e39", "vdb-api@eb3f16f"]
updated: "16 Dec 2026"
recommendedSchedule: "40 2 * * *"
rawEndpoint: "none"
---
This processor fetches nothing. The CLI's analyze command uploads what each repository provides and consumes, and who commits to it, one repository at a time. This processor joins those uploads across an organisation and computes the metrics that only make sense organisation-wide. On a self-hosted install no vdb-api route reads its output; see Use cases before you keep it enabled.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `insights-org-graph-processor` |
| Image | `go-processors:insights-org-graph-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `0 * * * *` UTC, hourly at :00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 20 min expected; stopped after 80 min |
| Required credentials | none |
| Optional credentials | `AI_GATEWAY_TOKEN` |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `de8b4e39a968`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The input is your own database: repository analyze runs uploaded through `/v2/cli.insights`. Only organisations with at least one repository run are processed. For each, the processor reads the latest run of every repository: the join keys each one provides or consumes (packages it publishes, packages and images it depends on) and its committers.

Outbound hosts: none. Only the database.

## Licence and passthrough

No upstream content is added. The output is derived from your own repositories' metadata, including contributor identities, and is not served by the API. Treat it as internal data about your staff.

## Data mapping

The results are stored as organisation-scoped insight metrics with evidence, and edges between repositories. No vdb-api route returns them.

| Upstream field | API field | Route |
|---|---|---|
| A key one repository consumes and another provides | not served (stored: cross-repository edge, consumer to provider, confidence the lower of the two sides) | none |
| Committers in the last 365 days who have not committed anywhere else in the organisation in the last 90 days | not served (stored metric `org.repos.orphaned`, with each repository as evidence) | none |
| Commit counts per contributor across all repositories | not served (stored metric `org.bus_factor.commits`, with the ranked contributor list as evidence) | none |
| Internally published packages consumed by three or more repositories | not served (stored metric `org.packages.high_fan_out`) | none |

## Processing conditions and source shortcomings

- Each run rebuilds every organisation's edges and metrics from scratch, replacing the previous result; the per-repository runs are kept.
- A key consumed but provided by nobody in the organisation is an external dependency and forms no edge. A repository that consumes what it also provides forms no edge.
- Orphaned is not "quiet": a repository is orphaned only when nobody who committed to it in the last year is still active elsewhere in the organisation.
- An organisation whose load or write fails is logged and skipped; the others continue.
- Shortcoming: the result is only as complete as the analyze uploads. Repositories never analysed, or analysed long ago, are absent or stale, and edges to them are missing.
- Shortcoming: contributor matching depends on the identities in commit history; one person with several email addresses counts as several people, which inflates the bus factor.

## API endpoints

- None. vdb-api accepts the per-repository uploads (`/v2/cli.insights`) but no route reads the organisation-level result. In Vulnesis's hosted Resolve Platform it is read by the platform's own service, which is not part of the self-hosted stack.

**Raw endpoint:** none: this processor archives nothing.

## Scheduling

Recommended `40 2 * * *` if you keep it: analyze uploads are occasional, and nothing on a self-hosted install reads the result, so daily is enough. The published schedule is hourly. If you do not query it, switch it off with `PROCESSORS_DISABLED`. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. With no analyze uploads it exits after one query; otherwise every run recomputes every organisation in full.

## Hardware

The published CPU and memory fit. No scratch disk. Memory grows with the number of repositories and committers in the largest organisation, since that organisation's keys and committers are held at once. Database growth is small and does not accumulate: each run replaces the previous result.

## Depends on and feeds

- Needs analyze uploads through `/v2/cli.insights`; no other processor.
- Nothing depends on it.

## Use cases

- Only useful if you query your database directly: find repositories whose maintainers have left, the few people most of the organisation's work depends on, and internal packages whose release could break many repositories.
