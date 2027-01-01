---
title: "AI proof-of-concept sessions"
nav: "PoC sessions"
description: "Runs a model in a sandbox to try to prove that a shortlisted code change is exploitable."
order: 817
group: "Exploits and detection content"
sources: ["processors.json@6ca6c55e", "vdb-manager/scripts/go-processors/cmd/aipoc-session-processor"]
checked: ["vdb-manager@6ca6c55e"]
updated: "31 Dec 2026"
rawEndpoint: "none"
---
`aipoc-session-processor` takes changes that were judged exploitable and, for each, lets a model work on a copy of the repository in a [sandbox](/onprem/components/sandbox/) to try to prove it. The result of each attempt is stored once.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `aipoc-session-processor` |
| Image | `go-processors:aipoc-session-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `0 * * * *` UTC, hourly at :00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | `AIPOC_API_KEY` |
| AI | receives the LLM gateway, decision model, embeddings settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The shortlist that the change judges write to your object store, for the repositories on the list of [repo-rank-json-processor](/onprem/processors/repo-rank-json-processor/). The sandbox reaches only the hosts its [egress proxy](/onprem/components/sandbox/#egress-proxy) allows.

## Processing conditions

- It refuses to start without a sandbox. Turn it on first: [Turn it on](/onprem/components/sandbox/#turn-it-on).
- The model is `AIPOC_MODEL`, or the model of the `vulnetix.aipoc` activity, through your AI gateway or `AIPOC_BASE_URL`.
- A run starts at most 20 attempts. An attempt left without a result for 3 hours is tried again.

## Scheduling

The manifest marks this task `suspend`, so it is applied suspended: start a run with `just proc run aipoc-session-processor`. See [Credentials and suspension](/onprem/components/processors/#credentials-and-suspension). To schedule it, name it in `PROCESSORS_RESUMED` (`onprem.processors.resumed`).

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping.

## Depends on and feeds

Needs the sandbox, an object store, [repo-rank-json-processor](/onprem/processors/repo-rank-json-processor/) and a shortlist from [prdiff-exploit-json-processor](/onprem/processors/prdiff-exploit-json-processor/) or [code-change-git-processor](/onprem/processors/code-change-git-processor/).
