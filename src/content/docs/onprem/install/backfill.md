---
title: "Backfill with the processors"
nav: "Alternative to 6: backfill"
description: "Load history without seeding: which processors fetch a full source on their first run, the order to run them, and the arguments that reach further back."
order: 8
sources: ["processors.json@7c297161", "onprem-k3s/scripts/processors"]
checked: ["onprem-k3s@a194b46", "vdb-manager@7c297161"]
updated: "17 Dec 2026"
---
Without [seeding](/onprem/install/6-seed/), the database starts empty and the processors fill it. Some load their whole source on the first run. Others start from a recent window and move forward.

## Before you start

- [Step 5](/onprem/install/5-provision/) is done.
- The credentials for the sources you want are in the secrets file, added as [step 8](/onprem/install/8-dns-and-checks/#third-party-credentials) describes.

## What a first run loads

| Processors | First run |
|---|---|
| mitre-cve-json-processor, ghsa-git-processor, cisa-kev-json-processor | the full source, every run |
| osv-json-processor | the full source, ecosystem by ecosystem over successive runs |
| epss-csv-backfill | the last 3 days of daily scores, as published |
| nist-nvd-recent-json-processor | a rolling 8-day window |
| nist-nvd-modified-json-processor | the last 8 hours, then changes since its last run, up to 7 days back |
| npm-json-processor, pypi-json-processor, packagist-json-processor | a fixed window behind the registry's newest change |
| go-json-processor, alpine-apk-fetch-processor | the last 48 and 72 hours |
| nuget-json-processor | the 3 newest catalogue pages |
| maven-json-processor | 5 result pages each run |

Each [processor page](/onprem/reference/processor-catalogue/) states what its source offers and how far back it reaches.

## Steps

1. Run `just proc apply`. It schedules every enabled processor and starts summary-processor once.
2. Start the first runs now with `just proc run TASK`, in this order, waiting for each group to finish:

| Order | Group | Tasks |
|---|---|---|
| 1 | Vulnerability records | mitre-cve-json-processor, ghsa-git-processor, osv-json-processor, the NVD processors |
| 2 | Exploitation signals | cisa-kev-json-processor, epss-csv-backfill |
| 3 | Package registries | the registry processors you enabled |
| 4 | Enrichers | on their own schedules; they work through what the first three groups wrote |
| 5 | Summary | summary-processor again, last, so the trend routes cover what was loaded |

3. Follow progress with `just proc status`, which shows each task's state and last success.

## Reaching further back

`just proc run` starts a task with its published arguments. To load more history, run the task's image once as a Job of your own: copy the task's CronJob into a Job with the same image, environment, secrets and volumes, and add arguments to its command. Run it while no scheduled run of the same task is active.

| Task | Argument | Effect |
|---|---|---|
| epss-csv-backfill | `--fetch-days=N` | download the last N days of daily scores |
| | `--force` | reprocess dates already loaded |
| npm-json-processor | `--backfill-window=N` | start N changes behind the newest (20000 unless set) |
| | `--since=SEQUENCE` | start at a change sequence |
| pypi-json-processor | `--backfill-window=N` | start N serials behind the newest (40000 unless set) |
| | `--since=SERIAL` | start at a serial |
| packagist-json-processor | `--since=TIMESTAMP` | start at a change timestamp |
| go-json-processor | `--backfill-hours=N`, `--since=RFC3339` | start N hours back, or at a time |
| alpine-apk-fetch-processor | `--backfill-hours=N` | start N hours back |
| nuget-json-processor | `--backfill-pages=N`, `--since=RFC3339` | walk the N newest catalogue pages, or start at a time |
| maven-json-processor | `--max-pages=N` | walk N result pages; 0 walks until caught up |
| cargo-json-processor | `--max-pages=N` | walk N pages of recent updates; 0 walks until caught up |
| osv-json-processor | `-only ECOSYSTEMS` | process the named ecosystems only |
| | `-resume ECOSYSTEM` | continue from the named ecosystem |
| ghsa-git-processor | `--start-batch=N` | continue from batch N |
| mitre-cve-json-processor, ghsa-git-processor | `--force` | reprocess records that have not changed |

On the registry processors, `--force` restarts from the backfill window and ignores the saved position. A long backfill needs more time than the scheduled run: raise `EXPECTED_DURATION_MINUTES` in the Job, which is when the processor stops taking new work, and the Job's own deadline with it.

## Check

- `just proc status` shows a last success for each task you ran.
- After steps 7 and 8, a request for an older record, such as `/v2/vuln/CVE-2021-44228/affected`, returns data.
- The trend routes answer once summary-processor has succeeded.

## Next

[7. Create your organization and keys](/onprem/install/7-organisation/)
