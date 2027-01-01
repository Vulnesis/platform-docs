---
title: "Pwno bug disclosures"
nav: "Pwno"
description: "Imports the public bug-disclosure index of Pwno, whose memory-safety findings in major open-source projects often precede a CVE."
order: 118
group: "Vulnerability records"
sources: ["processors.json@6ca6c55e", "vdb-manager/scripts/go-processors/cmd/pwno-fetch-processor"]
checked: ["vdb-manager@6ca6c55e"]
updated: "31 Dec 2026"
rawEndpoint: "none"
---
`pwno-fetch-processor` loads Pwno's public disclosures, one `PWNO-NNNN` record each, so you can see AI-discovered memory-safety bugs in projects such as FFmpeg, Linux and Redis before a CVE is assigned. Records are tagged `pwno` and marked as AI discoveries.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `pwno-fetch-processor` |
| Image | `go-processors:pwno-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `45 5 * * *` UTC, daily at 05:45 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 10 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The bug index at `bugs.pwno.io/diff`, over HTTPS. There is no feed; the processor reads the data embedded in the page.

## Licence and passthrough

Titles and links are served as published. Pwno is the author; check its terms before redistributing.

## Processing conditions

- A redacted entry is stored as reserved, with the title `[REDACTED]`.
- A run within a day of the last one does nothing; `--force` overrides it.
- A change to the page's layout fails the run rather than storing part of the index.

## Scheduling

The manifest marks this task `suspend`, so it is applied suspended: start a run with `just proc run pwno-fetch-processor`. See [Credentials and suspension](/onprem/components/processors/#credentials-and-suspension). Daily is enough.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping.

## Depends on and feeds

No prerequisites. Records are read with `/v2/vuln/PWNO-NNNN`.
