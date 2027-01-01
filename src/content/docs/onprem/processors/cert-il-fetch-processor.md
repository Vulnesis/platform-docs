---
title: "CERT-IL (Israel) CVE advisories"
nav: "CERT-IL"
description: "Imports CVE advisories from the Israeli National Cyber Directorate, from its published CVE records or its government portal listing."
order: 620
group: "Government and CERT advisories"
sources: ["processors.json@6ca6c55e", "vdb-manager/scripts/go-processors/cmd/cert-il-fetch-processor"]
checked: ["vdb-manager@6ca6c55e"]
updated: "31 Dec 2026"
rawEndpoint: "none"
---
`cert-il-fetch-processor` loads the advisories of CERT-IL, the Israeli National Cyber Directorate, one record per `ILVN` id with its CVE ids as aliases. Records are tagged `cert-il`.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cert-il-fetch-processor` |
| Image | `go-processors:cert-il-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `10 6 * * *` UTC, daily at 06:10 |
| CPU and memory | 0.5 vCPU, 2 GiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Two routes, chosen by `--source`:

| `--source` | Reads | Note |
|---|---|---|
| `browser` (the published command) | the [advisory listing on gov.il](https://www.gov.il/en/departments/dynamiccollectors/cve_advisories_listing), with a headless browser | The site sits behind a Cloudflare challenge that blocks many networks |
| `cvelist` | the Directorate's CVE records in a checkout of [cvelistV5](https://github.com/CVEProject/cvelistV5), at `--repo` | Holds records from 2025 on |

## Licence and passthrough

Served as published, in English. Check the publisher's terms before redistributing.

## Processing conditions

- A scheduled run takes advisories published since the day before. `--all` reads the whole history, `--date-from YYYY-MM-DD` from a date, and `--limit N` caps the number.
- A stored advisory is not read again unless `--force` is given.

## Scheduling

The manifest marks this task `suspend`, so it is applied suspended: start a run with `just proc run cert-il-fetch-processor`. See [Credentials and suspension](/onprem/components/processors/#credentials-and-suspension). Try one run before you resume it: if the run finds the site's challenge, use `--source cvelist` in your own scheduler.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler and keep runs from overlapping.

## Depends on and feeds

No prerequisites. Its CVE aliases connect to records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/).
