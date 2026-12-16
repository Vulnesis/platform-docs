---
title: "Processors"
description: "How processor images run: processors.json, the runtime contract, credentials and suspension, deadlines, choosing a subset and its dependencies."
order: 4
sources: ["processors.json@20b53560", "onprem-k3s/scripts/processors", "onprem-k3s/deploy/processors/common.yaml", "onprem-k3s/secrets.tsv", "vdb-manager/scripts/processors-manifest/exclude.tsv"]
checked: ["onprem-k3s@b85ba2a7", "vdb-manager@22732d1a"]
updated: "16 Dec 2026"
---
A processor is a short-lived job that fetches one source, maps it into the database and exits. Each has its own image and runs on a schedule. They are independent: run all of them, or only those your use needs.

## processors.json

vdb-manager publishes the list of processors for each release, public and without credentials:

- `https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json`, the current release
- `https://vulnes.is/marketing/downloads/onprem-k3s/processors/<vdb-manager commit>.json`, a pinned one

It is published only once every image it names can be pulled. It is the authoritative source for everything that changes between releases; these docs quote one release and link to it.

| Field | Meaning |
|---|---|
| `name` | the task, and the page name under [Processors](/onprem/reference/processor-catalogue/) |
| `enabled` | false for tasks that cannot run outside the Vulnesis SaaS; never run them |
| `image` | `go-processors:<task>-<commit>`, relative to your registry |
| `schedule` | cron, UTC |
| `command` | the container command; when it begins with a flag, it is arguments to the image's entrypoint |
| `cpuMillis`, `memoryMiB` | CPU and memory to request and limit |
| `expectedMinutes` | the run's own soft deadline |
| `env` | fixed environment values |
| `platformEnv` | settings your platform supplies: the [AI](/onprem/components/ai/) endpoints, empty for off |
| `secrets` | credential keys, each `optional` or required |
| `runAsRoot`, `kms` | a task that must run as uid 0, or that needs a KMS (SaaS only, never applied) |

## Runtime contract

| Item | Value |
|---|---|
| User | uid and gid 65532, non-root, all capabilities dropped (unless `runAsRoot`) |
| Writable paths | `/tmp` (also `HOME` and `TMPDIR`) and `/data` (git processors clone their source here). Both scratch, empty each run |
| Database | `DATABASE_URL`, the processor role |
| Object store | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, checksum settings (see [Object store](/onprem/components/object-store/)) |
| Deadlines | `EXPECTED_DURATION_MINUTES` = `expectedMinutes`: the processor stops taking new work near it and exits cleanly. Kill it if it runs past 4 times that, with a floor of 60 minutes |
| Memory | `GOMEMLIMIT` at 80% of `memoryMiB` keeps the runtime under its limit |
| Overlap | never run two of the same task at once; skip a start while one is running |
| Retries | none; the next scheduled run resumes |
| Network | outbound HTTPS to the source (each page lists its hosts) and to your AI endpoints if set |
| TLS trust | the images carry the public CA bundle |

In onprem-k3s, `just proc apply` renders one CronJob per enabled task with exactly this contract (`concurrencyPolicy: Forbid`, no retries, deadline as above), `just proc status` shows every task's schedule, state and last success, and `just proc run TASK` starts one now. `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS) replaces the published schedule for the tasks you name, written `TASK=CRON` in five-field UTC cron and separated by semicolons; `just proc status` then shows your schedule beside the published one. An invalid cron stops the apply.

## Credentials and suspension

Most processors need no credential. Some sources require a key or account of your own, under that publisher's terms:

| Credential | For |
|---|---|
| `NIST_API_KEY` | NVD API rate limits |
| `VULNCHECK_TOKEN` | VulnCheck KEV and NVD++ |
| `CROWDSEC_APIKEY` | CrowdSec CTI |
| `VARIOT_API_TOKEN` | VARIoT |
| `OSM_API_TOKEN` | OpenSourceMalware |
| `GITHUB_APP_ID`, `APP_PRIVATE_KEY` | a GitHub App of yours, for processors that read GitHub at volume. Install it on your own GitHub account and set `GITHUB_APP_ACCOUNT` to that account name in the processors environment: it defaults to `Vulnesis`, and an App installed elsewhere is otherwise refused |
| `SHADOWSERVER_PROXY_URL`, `SHADOWSERVER_PROXY_TOKEN` | optional, only if Shadowserver blocks your egress range |
| AI keys | optional, see [AI](/onprem/components/ai/) |

The catalogue shows which tasks require which. In the current processors.json the GitHub App keys are marked required for most package registry and several enrichment tasks, although those tasks run without them and only skip GitHub enrichment; without a GitHub App, onprem-k3s keeps them suspended. A task whose required credential is missing cannot do its work: onprem-k3s applies it suspended and `just proc status` names the missing keys; add them to the secrets file, `just secrets-sync`, then `just proc apply`. The current key list is the fork's `secrets.tsv`.

## History on a new install

Many processors read only a recent window of their source on scheduled runs (the last day, week or month, or a rolling feed) and some take their history only from a backfill mode that `processors.json` does not run. A new install therefore fills forward from the day it starts, not backwards. Each processor page says how far back it reaches. For full history, seed the database from an existing copy (see [PostgreSQL](/onprem/components/postgresql/#seeding-and-backups)), or run the backfill your fork needs by overriding that task's arguments for one run.

## Choosing a subset

Disable tasks you do not need (`PROCESSORS_DISABLED` in onprem-k3s, or simply do not schedule them). Keep the dependencies:

- **Vulnerability records first.** Advisory, enrichment and scoring processors attach to records; MITRE CVE and NVD are the base most others link to.
- **Package registries before malware and Safe Harbour.** The registry processors record package versions; malicious-package reports, Safe Harbour picks and `/v2/cli.sca` matching need them.
- **Enrichers after their inputs.** EPSS, references, Nuclei, exploit relinking and AI enrichment add to what the other processors wrote.
- **Derived processors last.** summary-processor feeds the trend and archive-list routes and must run once before they answer; `just proc apply` in onprem-k3s starts that first run for you. cve-dashboard-facts, org-stats, insights-org-graph and surface-liveness feed only the hosted Resolve Platform: drop them.

Each processor page has a "Depends on and feeds" section. The [catalogue](/onprem/reference/processor-catalogue/) lists all of them by group.

## Not available self-hosted

These are in `processors.json` with `enabled: false`: the AI proof-of-concept sandbox and its runner, and the OCI registry crawler (they start other tasks through the SaaS's own scheduler); registry SBOM publishing and tenant repository scanning (they act for Vulnesis itself, with Vulnesis keys); and GCVE publishing.
