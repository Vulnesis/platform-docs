---
title: "GitHub repository metadata"
nav: "GitHub enrichment"
description: "Fills in metadata, releases, activity and OpenSSF Scorecard results for GitHub repositories queued by scans and package enrichment."
order: 908
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@7c297161", "https://api.github.com"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "*/15 * * * *"
rawEndpoint: "none"
---
This processor works through a queue of GitHub repositories your VDB knows about and fetches their metadata, releases, recent activity and OpenSSF Scorecard result, using your own GitHub App.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `github-enrichment-processor` |
| Image | `go-processors:github-enrichment-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `*/15 * * * *` UTC, every 15 minutes |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 14 min expected; stopped after 60 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | `GITHUB_APP_ACCOUNT` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The [GitHub REST API](https://docs.github.com/en/rest) for public repositories, plus the [OpenSSF Scorecard API](https://api.securityscorecards.dev) for each repository's scorecard. Repositories enter the queue in two ways: a CLI scan sent to your vdb-api whose project has a GitHub remote, and [deps.dev package enrichment](/onprem/processors/enrich-googleosi-json/) when a package's current release names a GitHub source repository not yet known. Repository data on GitHub changes continuously.

Each run takes the batch size set by `GITHUB_ENRICH_BATCH` (1 to 100; the published value is in the table above), oldest first. Per repository it makes roughly 10 to 60 API calls: repository, owner, branches, contributors, languages, all releases (up to 20 pages), the newest 100 issues, comments and pull requests, reviews for 20 pull requests, workflows and runs, check suites on the default branch, and deployments. Outbound hosts: `api.github.com` and `api.securityscorecards.dev`. No git clone.

## Licence and passthrough

Repository metadata comes from GitHub under GitHub's terms of service and API terms, authenticated as your GitHub App (`GITHUB_APP_ID`, `APP_PRIVATE_KEY`). OpenSSF Scorecard results are published under CDLA Permissive 2.0. Both are stored as fetched, tagged with their source; nothing here is Vulnesis-derived except the queue state. If you redistribute API output, the Scorecard attribution applies and GitHub's terms govern repository data.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Repository `html_url` | `repositoryUrl` | `/v2/packages/search` |
| Scorecard `repo.name` | `repository` | `/v2/scorecard/search` |
| Scorecard `score` | `overallScore` | `/v2/scorecard/search` |
| Scorecard `date`, `scorecard.version`, `repo.commit` | `date`, `scorecardVersion`, `repositoryCommit` | `/v2/scorecard/search` |
| Scorecard `checks[]` (`name`, `score`, `reason`, `documentation`) | `checks[]` (`name`, `score`, `reason`, `documentationUrl`) | `/v2/scorecard/search` |

Releases, issues, pull requests, workflow runs, check runs and deployments are stored for Vulnesis's Software Factory and hosted repository pages; the public API does not serve them.

## Processing conditions and source shortcomings

- Up to half of each batch goes to repositories that still have no default branch recorded, retried at most every six hours; the rest is the oldest queued repositories.
- A repository GitHub reports as gone (HTTP 404, 410 or 451: private, deleted or blocked) is removed from the queue with the error recorded. Rate-limit, server and network errors keep it queued; it moves to the back of the queue.
- Only a failed repository fetch fails that repository. Sub-resources such as releases or workflows are best effort.
- The batch stops early when the GitHub App installation's remaining hourly quota falls under a floor (at least 500 calls, more where a Software Factory reserve is configured), so other GitHub-calling processors are not starved.
- Endpoints that need admin or push rights (collaborators, webhooks, security alerts) are not fetched.
- Only the newest page of issues, pull requests and workflow runs is kept, so activity history is a recent snapshot, not a full record.
- Scorecard has results only for repositories the OpenSSF project scans; many small repositories have none.

## API endpoints

- `/v2/scorecard/search` and `/v2/vuln/{identifier}/scorecard` (scorecards linked to a vulnerability by other processors).
- `/v2/packages/search`: repository URL for packages linked to a GitHub repository.

**Raw endpoint:** none. API responses are not archived by default; the fields used are stored in the database. Setting `GITHUB_PAYLOAD_ARCHIVE=true` on the task archives each successful response to the object store per repository and day, not served by the API.

## Scheduling

Every 15 minutes, as published. The queue drains at the batch size per run, and the quota guard protects the hourly GitHub limit, so frequent small runs work better than rare large ones. Raise `GITHUB_ENRICH_BATCH` rather than the frequency if your queue grows, watching the App's 5,000 calls per hour. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap; an empty queue exits quickly.

## Hardware

The published CPU and memory fit. The run is network bound and uses only `/tmp`. Network volume is a few megabytes per batch. Database growth depends on how many repositories your scans and package enrichment discover: tens of rows per repository, more for projects with many releases.

## Depends on and feeds

Fed by [deps.dev package enrichment](/onprem/processors/enrich-googleosi-json/) and by CLI scans against your vdb-api. Feeds [repository ranking](/onprem/processors/repo-rank-json-processor/), which reads the stars and push dates kept current here.

## Use cases

- Look up a package's source repository and its OpenSSF Scorecard result with `vulnesis vdb scorecard` when `VULNESIS_API_URL` points at your vdb-api.
- Keep repository health signals (stars, last push, archived state) current for the repositories in your scanned projects.
