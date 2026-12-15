---
title: "Hardware"
description: "Host, disk and memory requirements for the self-hosted data platform, and the processor load from the published schedules."
order: 4
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/config/example.env", "onprem-k3s/deploy/vdb-api/vdb-api.yaml", "processors.json@20b53560"]
checked: ["onprem-k3s@b85ba2a7", "vdb-manager@22732d1a"]
updated: "16 Dec 2026"
---
## Requirements

| | Minimum | Recommended for all processors |
|---|---|---|
| CPU | x86_64, 8 cores | 16 cores |
| Memory | 16 GB | 32 GB or more |
| OS disk | 250 GB (container images) | 250 GB SSD |
| Postgres disk | 2 TB | 2 to 4 TB NVMe, its own disk |
| Object store disk | 200 GB | 500 GB, on its own disk or the Postgres disk |
| Network | outbound HTTPS to the registry and every source you enable | the same, without a per-host allow-list if you can |

A full database is about **1.2 TB and grows**, mostly from vulnerability records, package versions and daily score history. Postgres is the bottleneck: give it fast disk and memory before giving processors more CPU. The object store holds archived upstream files and exploit content and grows more slowly.

The images are x86_64 (linux/amd64).

## How the memory divides

| Component | Request | Limit |
|---|---|---|
| Postgres | `PG_MEMORY_REQUEST` (default 6 GiB) | `PG_MEMORY_LIMIT` (default 10 GiB), with `PG_SHARED_BUFFERS` 4 GB and `PG_EFFECTIVE_CACHE_SIZE` 12 GB |
| VDB API | 0.5 CPU, 1 GiB per replica | 3 GiB per replica |
| All processors together | `PROCESSORS_CPU` (default 4) and `PROCESSORS_MEMORY` (default 8 GiB) | the same, as a quota |
| Object store, k3s, Traefik, cert-manager | about 1 to 2 GiB | |

The defaults suit the 16 GB minimum host and a subset of processors. For all processors on a 32 GB host, raise Postgres to about 8 GB shared buffers and 20 GB effective cache, and the processor budget to 8 CPU and 16 GiB; the load figures below explain why.

## Processor load

<!-- processors-json:generated -->
All 161 enabled processors on their published schedules. These are upper bounds: they assume every run takes its full expected time, while most runs finish early because their source has not changed.

| Measure | Value |
|---|---|
| Runs per day | 1246 |
| CPU time per day, at most | 207.7 vCPU-hours (8.7 vCPU on average) |
| Peak concurrent CPU requests | 15.5 vCPU (Sunday 06:05 UTC) |
| CPU requests at the 95th percentile minute | 12 vCPU |
| Peak concurrent memory requests | 35.5 GiB |
| Largest single task | 1 vCPU, 7 GiB |

Current at vdb-manager `20b535608311`; computed from the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) by the docs generator. A processor budget below the peak is safe: runs that do not fit wait for capacity, as long as the budget is at least the largest single task.
<!-- /processors-json:generated -->

Each processor runs with its CPU and memory as both request and limit, so the quota (`PROCESSORS_CPU`, `PROCESSORS_MEMORY` in onprem-k3s, or your own scheduler's limits) decides how many run at once. Runs that would exceed it wait until capacity frees, up to each run's deadline. The quota must be at least the largest single task, or that task never starts.

Most load comes from a small number of tasks: the hourly and half-hourly package registry processors, the 15-minute enrichers, and a few large daily imports (NVD, MITRE CVE, VulnCheck NVD, the Ubuntu and CVE prefix imports). A subset sized for one purpose, such as distribution and ecosystem advisories for SCA only, runs comfortably within the minimum host. Each processor page gives its own sizing notes.

## First load

Processors that import a whole source (a git repository or a full catalogue) read all of it on their first run, which takes far longer than later runs; a large first run can hit its deadline and take several runs to catch up. Others read only a recent window on every run, so their history comes from seeding, not from the first runs (see [Processors](/onprem/components/processors/#history-on-a-new-install)). To start faster, seed the database from an existing copy (the operator manual's "Seeding the database from an existing one"), then let the processors keep it current.
