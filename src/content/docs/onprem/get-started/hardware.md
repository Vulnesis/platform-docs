---
title: "Hardware"
description: "Host, disk and memory requirements for the self-hosted data platform, and the processor load from the published schedules."
order: 4
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/config/example.env", "onprem-k3s/deploy/vdb-api/vdb-api.yaml", "processors.json@7c297161"]
checked: ["onprem-k3s@5077a5a", "vdb-manager@7c297161"]
updated: "31 Dec 2026"
---
## Requirements

| | Minimum | Recommended for all processors |
|---|---|---|
| CPU | x86_64, 8 cores | 16 cores |
| Memory | 24 GB | 32 GB |
| OS disk | 250 GB (container images) | 250 GB SSD |
| Postgres disk | 2 TB | 2 to 4 TB NVMe, its own disk |
| Object store disk | 200 GB | 500 GB, on its own disk or the Postgres disk |
| Network | outbound HTTPS to the registry and every source you enable | the same, without a per-host allow-list if you can |

A full database is about **1.2 TB and grows**, mostly from vulnerability records, package versions and daily score history. Postgres is the bottleneck: give it fast disk and memory before giving processors more CPU. The object store holds archived upstream files and exploit content and grows more slowly. When the Postgres disk is slow and a faster disk, such as the OS disk, has room to spare, a [fast tablespace](/onprem/administer/fast-tablespace/) of a fixed size on the faster disk can hold the most-read tables.

The images are x86_64 (linux/amd64).

## How the memory divides

| Component | Request | Limit |
|---|---|---|
| Postgres | `PG_MEMORY_REQUEST` (default 6 GiB) | `PG_MEMORY_LIMIT` (default 10 GiB), with `PG_SHARED_BUFFERS` 4 GB and `PG_EFFECTIVE_CACHE_SIZE` 12 GB |
| VDB API | 0.5 CPU, 1 GiB per replica | 3 GiB per replica |
| All processors together | `PROCESSORS_CPU` (default 4) and `PROCESSORS_MEMORY` (default 12 GiB) | the same, as a quota |
| Object store, k3s, Traefik, cert-manager | about 1 to 2 GiB | |
| [Sandbox](/onprem/components/sandbox/#sizing), when on | `SANDBOX_CPU` (2) and `SANDBOX_MEMORY` (4 GiB) for each running session | the same, plus 256 MiB for its proxy |

The defaults, without the sandbox, add up to about 24 GiB of requests and 30 GiB of limits, so they fit a 32 GB host. A sandbox session needs 4 GiB more: on a 32 GB host it waits for processor runs to free that memory, or lower `PROCESSORS_MEMORY` or `SANDBOX_MEMORY`. The k3s reservations (`onprem.k3s.systemReserved` and `kubeReserved`, 3 GiB together) are part of that sum. A 24 GB host meets the requests, which is the minimum. Below the full budget, a task that needs more than the memory left never starts, and the largest task needs 7 GiB. With more than 32 GB, raise Postgres to about 8 GB shared buffers and 20 GB effective cache, and the processor budget to 8 CPU and 16 GiB; the load figures below explain why.

## Processor load

<!-- processors-json:generated -->
All 166 enabled processors on their published schedules. These are upper bounds: they assume every run takes its full expected time, while most runs finish early because their source has not changed.

| Measure | Value |
|---|---|
| Runs per day | 1416 |
| CPU time per day, at most | 259.1 vCPU-hours (10.8 vCPU on average) |
| Peak concurrent CPU requests | 18.5 vCPU (Friday 06:23 UTC) |
| CPU requests at the 95th percentile minute | 14.3 vCPU |
| Peak concurrent memory requests | 40 GiB |
| Largest single task | 1 vCPU, 7 GiB |

Current at vdb-manager `4dd32ad8d2a2`; the live values are in [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json). A processor budget below the peak is safe: runs that do not fit wait for capacity, as long as the budget is at least the largest single task.
<!-- /processors-json:generated -->

By default each processor runs with its CPU and memory as both request and limit, so the quota (`PROCESSORS_CPU`, `PROCESSORS_MEMORY` in onprem-k3s, or your own scheduler's limits) decides how many run at once. Runs that would exceed it wait until capacity frees, up to each run's deadline. The quota must be at least the largest single task, or that task never starts.

A queue clears by itself as runs finish; the quota needs no change. While it clears:

- A run that waits past its deadline fails and starts again at its next schedule.
- The largest tasks need all of their memory free at once. With the default 12 GiB, a 7 GiB run can wait until most other runs have finished.

Most load comes from a small number of tasks: the hourly and half-hourly package registry processors, the 15-minute enrichers, and a few large daily imports (NVD, MITRE CVE, VulnCheck NVD, the Ubuntu and CVE prefix imports). A subset sized for one purpose, such as distribution and ecosystem advisories for SCA only, runs comfortably within the minimum host. Each processor page gives its own sizing notes.

### Fit more runs on a host

Most runs use far less memory than their limit, so reserving all of it can leave the host looking full while runs wait. `PROCESSORS_REQUEST_PERCENT` (`onprem.processors.requestPercent`, 25 to 100) sets how much of its limit each run reserves; `PROCESSORS_CPU` and `PROCESSORS_MEMORY` then bound what runs reserve.

| Setting | A 7 GiB task reserves | All runs may use at most |
|---|---|---|
| `100` (default), 4 CPU, 12 GiB | 7 GiB | 4 CPU, 12 GiB |
| `50`, 4 CPU, 12 GiB | 3.5 GiB | 8 CPU, 24 GiB |

Each run keeps its own limit. Lower the figure only when the host has the memory for the larger total: runs that do use their limits can then press on the database and the API.

## Seeding time by disk type

[Seeding](/onprem/install/seed/) isn't available yet. It copies a full database and rebuilds its indexes. Write IOPS on the data disk is the limit, because of the data layout and the indexing.

| Data disk | Up to |
|---|---|
| NVMe | 5 hours |
| SSD | 35 hours |
| Spinning disks | 80 hours |

The same disk decides how the large daily runs perform afterwards. Size the machine before [install step 2](/onprem/install/2-host/).

## First load

Processors that import a whole source (a git repository or a full catalogue) read all of it on their first run, which takes far longer than later runs; a large first run can hit its deadline and take several runs to catch up. Others read only a recent window on every run, so their first runs bring no history (see [Processors](/onprem/components/processors/#history-on-a-new-install)). [Seeding](/onprem/install/seed/) isn't available yet.
