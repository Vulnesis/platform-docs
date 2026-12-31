---
title: "Processors"
description: "How processor images run: processors.json, the runtime contract, credentials, egress proxies, deadlines, choosing a subset and its dependencies."
order: 4
sources: ["processors.json@d3bd31aa", "onprem-k3s/scripts/processors", "onprem-k3s/deploy/processors/common.yaml", "onprem-k3s/secrets.tsv", "vdb-manager/scripts/processors-manifest/exclude.tsv"]
checked: ["onprem-k3s@f379ed3", "vdb-manager@6ca6c55e"]
updated: "31 Dec 2026"
---
A processor is a short-lived job that fetches one source, maps it into the database and exits. Each has its own image and runs on a schedule. They are independent: run all of them, or only those your use needs.

Scheduled in [install step 4](/onprem/install/4-install/), with credentials and status in [step 7](/onprem/install/7-go-live/); first loads are in [Backfill](/onprem/install/backfill/). Settings: [Customisation](/onprem/administer/customisation/#processors). Outbound hosts: [Runtime traffic](/onprem/networking/runtime-traffic/#outbound).

## processors.json

vdb-manager publishes the list of processors for each release, public and without credentials:

- `https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json`, the latest release
- `https://vulnes.is/marketing/downloads/onprem-k3s/processors/<vdb-manager commit>.json`, a pinned one

It is published only once every image it names can be pulled. It is the authoritative source for everything that changes between releases; these docs quote one release and link to it.

| Field | Meaning |
|---|---|
| `name` | the task, and the page name under [Processors](/onprem/reference/processor-catalogue/) |
| `enabled` | run only the tasks marked true |
| `image` | `go-processors:<task>-<commit>`, relative to your registry |
| `schedule` | cron, UTC |
| `command` | the container command; when it begins with a flag, it is arguments to the image's entrypoint |
| `cpuMillis`, `memoryMiB` | CPU and memory to request and limit; onprem-k3s can [request less](/onprem/get-started/hardware/#fit-more-runs-on-a-host) |
| `expectedMinutes` | the run's own soft deadline |
| `env` | fixed environment values |
| `platformEnv` | settings your platform supplies: the [AI](/onprem/components/ai/) endpoints, empty for off |
| `secrets` | credential keys, each `optional` or required |
| `runAsRoot`, `kms` | a task that must run as uid 0, or that needs a KMS (SaaS only, never applied) |

## Runtime contract

| Item | Value |
|---|---|
| User | uid and gid 65532, non-root, all capabilities dropped (unless `runAsRoot`) |
| Writable paths | `/tmp` (also `HOME` and `TMPDIR`) and a scratch volume, which git processors use as their work directory. Both are empty at the start of each run |
| Database | `DATABASE_URL`, the processor role |
| Object store | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, checksum settings (see [Object store](/onprem/components/object-store/)) |
| Deadlines | `EXPECTED_DURATION_MINUTES` = `expectedMinutes`: the processor stops taking new work near it and exits cleanly. Kill it if it runs past 4 times that, with a floor of 60 minutes |
| Memory | `GOMEMLIMIT` at 80% of `memoryMiB` keeps the runtime under its limit |
| Write timeout | `WRITE_STATEMENT_TIMEOUT`: the limit for one write statement, 180 seconds unless set; a number with `ms`, `s`, `min` or `h` |
| Read limits | `QUERY_TIMEOUT_SCALE`: a number from 1 to 20 that multiplies the read statement timeout of every task and every query deadline in summary-processor; unset leaves them as they are |
| Overlap | never run two of the same task at once; skip a start while one is running |
| Retries | none; the next scheduled run resumes |
| Network | outbound HTTPS to the source (each page lists its hosts) and to your AI endpoints if set |
| TLS trust | the images carry the public CA bundle |

In onprem-k3s, `just proc apply` renders one CronJob per enabled task with exactly this contract (`concurrencyPolicy: Forbid`, no retries, deadline as above), `just proc status` shows every task's schedule, state and last success, and `just proc run TASK` starts one now. `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS) replaces the published schedule for the tasks you name, written `TASK=CRON` in five-field UTC cron and separated by semicolons; `just proc status` then shows your schedule beside the published one. An invalid cron stops the apply.

## Memory

> [!NOTE] Not in release 1.0.0
> These need the `main` processor images, or the next on-prem release.

Use a run's own figures to size a task or to find out why it was stopped:

- Each run ends with a `memory used` log line: `peakRSSMiB`, `containerPeakMiB` and `memoryLimitMiB`. The container figure includes file cache and `/tmp`, so it can be well above the process's own.
- A run whose live heap comes near its limit writes a heap profile first, to `diagnostics/<task>/` in the object store, and logs `heap profile kept`. Open it with `go tool pprof`.
- A feed, document or API answer that is read whole is limited to 256 MiB. A larger one is an error, never cut short.

The CSAF processors hold fetched documents in a queue until they are stored. `--queue-mb` sets its size; a document larger than the queue goes alone. A smaller queue lowers peak memory and can slow the run. Add the flag to the command in your own scheduler.

| Processor | `--queue-mb` default |
|---|---|
| `suse-csaf-processor` | 96 |
| `redhat-csaf-processor`, `msrc-csaf-processor`, `certbund-csaf-processor`, `siemens-csaf-processor`, `abb-csaf-processor`, `ox-csaf-processor`, `certfr-json-processor` | 64 |

## Credentials and suspension

Most processors need no credential. Some sources require a key or account of your own, under that publisher's terms:

| Credential | For |
|---|---|
| `NIST_API_KEY` | NVD API rate limits |
| `VULNCHECK_TOKEN` | VulnCheck KEV and NVD++ |
| `CROWDSEC_APIKEY` | CrowdSec CTI |
| `VARIOT_API_TOKEN` | VARIoT |
| `OSM_API_TOKEN` | OpenSourceMalware |
| `GITHUB_APP_ID`, `APP_PRIVATE_KEY` | a GitHub App of yours (the task receives the key as `GITHUB_APP_PRIVATE_KEY`), for processors that read GitHub at volume. Optional for most tasks, which skip GitHub enrichment without it; required by github-enrichment-processor, github-poc-processor, github-yara-fetch-processor and enrich-nse-fetch. `GITHUB_APP_ACCOUNT` names the account the App is installed on, and is not needed when the App has one installation |
| AI keys | optional, see [AI](/onprem/components/ai/) |

A task that `processors.json` marks `suspend` is applied suspended too, because it needs a first run by hand. `just proc status` shows it as `suspended: first run by hand`. Start that run with `just proc run TASK`. The task is scheduled once the mark is removed upstream and the manifest is applied again.

The catalogue shows which tasks require which. A task whose required credential is missing cannot do its work: onprem-k3s applies it suspended and `just proc status` names the missing keys; add them to the secrets file, `just secrets-sync`, then `just proc apply`. The current key list is the fork's `secrets.tsv`.

## Egress proxy for a source

Three sources answer by the network a request comes from: the same request gets the page from one address range and HTTP 403 or no answer from another. For these the task can send its fetches through a relay of yours that leaves from a network the source answers.

| Task | Source host | Settings |
|---|---|---|
| [akamai-fetch-processor](/onprem/processors/akamai-fetch-processor/) | `www.akamai.com` | `AKAMAI_PROXY_URL`, `AKAMAI_PROXY_TOKEN` |
| [snowflake-fetch-processor](/onprem/processors/snowflake-fetch-processor/) | `www.snowflake.com` | `SNOWFLAKE_PROXY_URL`, `SNOWFLAKE_PROXY_TOKEN` |
| [shadowserver-dashboard-processor](/onprem/processors/shadowserver-dashboard-processor/) | `dashboard.shadowserver.org` | `SHADOWSERVER_PROXY_URL`, `SHADOWSERVER_PROXY_TOKEN` |

The URL is the relay's HTTPS address and the token is a secret you generate. A task uses the relay when both of its settings are present, and fetches directly otherwise. One relay can serve all three sources with the same token.

### What the relay does

The relay is a small HTTPS endpoint you run where the source answers: an edge function, a cloud function, or a service at another site of yours. For every page the task sends one request:

| Part | Value |
|---|---|
| Method | `GET` |
| Address | the task's `PROXY_URL` setting, with the source page's full address, percent-encoded, in the query parameter `u` |
| Token | the task's `PROXY_TOKEN` setting, in the header `X-Vulnesis-Proxy-Token` |
| Other headers | the browser headers the task would send to the source: `User-Agent`, `Accept`, `Accept-Language`, `Cache-Control`, and for Akamai `Referer`, `Sec-Ch-Ua`, `Sec-Ch-Ua-Mobile`, `Sec-Ch-Ua-Platform`, `Sec-Fetch-Dest`, `Sec-Fetch-Mode`, `Sec-Fetch-Site`, `Sec-Fetch-User` and `Upgrade-Insecure-Requests` |

The relay then:

1. Answers 401 unless the token matches, compared in constant time.
2. Answers 403 unless `u` is an `https` address on one of the three source hosts. This keeps the relay from fetching anything else.
3. Requests that address with the browser headers above and without the token header, following redirects only while they stay on the same host.
4. Returns the source's status code, body and `Content-Type`, with `Retry-After` when the source sent one.

The source sees the relay's network and the relay's own connection, so run it on a platform the source answers.

### Turn it on

1. Add both settings of the task to the secrets file with `just secret-add`.
2. Run `just secrets-sync`, then `just proc apply`.
3. Start a run with `just proc run TASK`.

Check: the run's log has a line at the start naming the source and `egress`, with `via` set to `proxy`. It reads `direct` when either setting is missing. `just proc status` shows the run's result.

## History on a new install

Many processors read only a recent window of their source on scheduled runs (the last day, week or month, or a rolling feed) and some take their history only from a backfill mode that `processors.json` does not run. A new install therefore fills forward from the day it starts, not backwards. Each processor page says how far back it reaches. For full history, run the backfill your fork needs by overriding that task's arguments for one run. [Seeding](/onprem/install/seed/) isn't available yet.

## Choosing a subset

Disable tasks you do not need (`PROCESSORS_DISABLED` in onprem-k3s, or simply do not schedule them). Keep the dependencies:

- **Vulnerability records first.** Advisory, enrichment and scoring processors attach to records; MITRE CVE and NVD are the base most others link to.
- **Package registries before malware and Safe Harbour.** The registry processors record package versions; malicious-package reports, Safe Harbour picks and `/v2/cli.sca` matching need them.
- **Enrichers after their inputs.** EPSS, references, Nuclei, exploit relinking and AI enrichment add to what the other processors wrote.
- **Derived processors last.** summary-processor feeds the trend and archive-list routes and must run once before they answer; `just proc apply` in onprem-k3s starts that first run for you.

Each processor page has a "Depends on and feeds" section. The [catalogue](/onprem/reference/processor-catalogue/) lists all of them by group.

## Disabled tasks

`just proc apply` leaves out every task with `enabled: false` in `processors.json`. Do not schedule them yourself.
