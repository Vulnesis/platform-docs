---
title: "Commits that add or fix vulnerabilities"
nav: "Code changes"
description: "Asks a decision model whether a new commit range introduces exploitable code or silently fixes a security flaw."
order: 816
group: "Exploits and detection content"
sources: ["processors.json@6ca6c55e", "vdb-manager/scripts/go-processors/cmd/code-change-git-processor"]
checked: ["vdb-manager@6ca6c55e"]
updated: "31 Dec 2026"
rawEndpoint: "none"
---
`code-change-git-processor` fetches each queued commit range with git and asks your decision model whether it introduces exploitable code or fixes a security flaw, including a fix that nothing announces.

> [!NOTE] Not in release 1.0.0
> The code change tables come with the next [on-prem release](/onprem/install/images/#releases). Without them a run ends at once with "the database has no code change tables yet": disable it with `PROCESSORS_DISABLED` to save the runs.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `code-change-git-processor` |
| Image | `go-processors:code-change-git-processor-<commit>` from your registry |
| Acquisition | git |
| Published schedule | `5/15 * * * *` UTC, 5/15 * * * * |
| CPU and memory | 1 vCPU, 2 GiB (request and limit) |
| Run time | about 14 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `6ca6c55edd09`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The repositories themselves, over git. Changed code is sent to your [decision model](/onprem/components/ai/#systemone-decision-models).

## Processing conditions

- Without a decision model that may be called, a run does nothing.
- Spend is bounded by the daily cap of the `codechange.judge` activity; see [Model routing](/onprem/components/ai/#model-routing). When the model refuses, the rest of the queue waits.
- A finding records the weakness (CWE) for code that introduces a flaw.
- `--dry-run` fetches and counts, and asks no model.

## Scheduling

Published every 15 minutes. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping.

## Depends on and feeds

Needs the queue from [repo-head-json-processor](/onprem/processors/repo-head-json-processor/) and an object store. Its findings are read by [aipoc-session-processor](/onprem/processors/aipoc-session-processor/).
