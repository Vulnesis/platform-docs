---
title: "New commits of known repositories"
nav: "Repository heads"
description: "Finds new commits on the default branch of public repositories the database knows, and queues each range to be judged."
order: 815
group: "Exploits and detection content"
sources: ["processors.json@6ca6c55e", "vdb-manager/scripts/go-processors/cmd/repo-head-json-processor"]
checked: ["vdb-manager@6ca6c55e"]
updated: "31 Dec 2026"
rawEndpoint: "none"
---
`repo-head-json-processor` watches the default branch of public GitHub repositories that the database knows, and queues each new commit range for [code-change-git-processor](/onprem/processors/code-change-git-processor/).

> [!NOTE] Not in release 1.0.0
> The code change tables come with the next [on-prem release](/onprem/install/images/#releases). Without them a run ends at once with "the database has no code change tables yet": disable it with `PROCESSORS_DISABLED` to save the runs.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `repo-head-json-processor` |
| Image | `go-processors:repo-head-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0/15 * * * *` UTC, every 15 minutes |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 14 min expected; stopped after 60 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | `GITHUB_APP_ACCOUNT` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

GitHub's GraphQL API, with your GitHub App or a token, and one hour of [GH Archive](https://www.gharchive.org/) per run as a hint of which repositories to check first.

## Processing conditions

- A run asks about up to 40,000 repositories that are due, and stops when the hourly GraphQL budget left is below 2,000 points, so other processors can share the credential.
- A repository with recent commits is checked more often than a quiet one.
- `--dry-run` queries GitHub and writes nothing.

## Scheduling

Published every 15 minutes. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping.

## Depends on and feeds

Needs `GITHUB_APP_ID` and `APP_PRIVATE_KEY`. Feeds [code-change-git-processor](/onprem/processors/code-change-git-processor/).
