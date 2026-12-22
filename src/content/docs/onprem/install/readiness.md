---
title: "Stability and production readiness"
nav: "After install: readiness"
description: "When the data is ready, what to watch during a soak period, and what to add before production: backups, a second cluster, a read replica, more object storage."
order: 11
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/config/example.env"]
checked: ["onprem-k3s@5077a5a"]
updated: "26 Dec 2026"
---
The install is complete when [step 8](/onprem/install/8-dns-and-checks/) passes. It is ready for production once the data is in, it has run steadily, and it can be restored.

## When the data is sufficiently seeded

- The [backfill](/onprem/install/backfill/) groups each have a last success in `just proc status`. Once seeding is available, a finished seed is the alternative.
- summary-processor has succeeded, so the trend and archive-list routes answer.
- `/ready` returns 200.
- Requests for an old and a recent vulnerability both return data.

## Test stability

Run the install under its normal schedule for several days and watch it with [Netdata](/onprem/observability/netdata/) and [Headlamp](/onprem/observability/cluster/). [Checks](/onprem/observability/checks/) has the routine.

| Watch | Healthy |
|---|---|
| Data disk space | growth is steady and leaves room; a full database is about 1.2 TB and grows |
| Fast tablespace space | with the [fast tablespace](/onprem/administer/fast-tablespace/) on, `just pgfast status` shows room left in it |
| Data disk write latency | stays low during the daily score and registry runs |
| Memory | no pod is killed for memory; the host is not under pressure |
| Processor runs | `just proc status` shows recent successes and no task failing repeatedly |
| Pod restarts | none on the API or Postgres |
| `/ready` | 200 throughout |
| `just verify` | passes at the end of the test |

A task that ends with a statement timeout on slow storage needs a longer write limit, and a summary run that ends with "context deadline exceeded" needs longer read limits: see [PostgreSQL](/onprem/components/postgresql/).

## Recommended before production

| Recommendation | How |
|---|---|
| Disk-level backups | snapshot the data disk or the VM on a schedule, to storage off the host |
| Data-level backups | turn on [Postgres backups](/onprem/administer/backups/), and copy the object store's buckets |
| The API sealing key | keep `AUTH_LOCAL_KEY` with the database backups. A database restored without it cannot open any issued key |
| Your configuration | the host file in your fork, and the host's secrets file in your secret manager |
| A restore test | restore to a spare machine and run `just verify` there |
| A second cluster | install a second host on additional hardware and load balance the API across both |
| A read replica | `PG_INSTANCES` set to 2 adds a second database instance on the host and serves reads from it on the read-only database name. For a copy that survives a disk loss, run a second database on separate hardware |
| More API capacity | `onprem.api.replicas` / `API_REPLICAS` |
| An additional Garage instance | a second object store instance on other hardware, so archived files survive the loss of one disk |
| Pinned versions | set the image tags to commits, and upgrade on your own schedule |
| An upgrade routine | merge the upstream release, run `just nixos-switch`, then `just verify`. Try a new API version on part of the traffic with `just api-canary TAG WEIGHT`, then `just api-promote`, which sets the tag in your host file, rolls it out and removes the canary. `just api-promote --print` prints those steps and changes nothing |
| Restricted management access | limit port 22 to a management network, or reach it only through [WireGuard](/onprem/networking/break-glass/) |

The reference deployment is one host with backups off by default. Each row above is an addition you make.

## Related

- [Hardware](/onprem/get-started/hardware/): sizing for added replicas and processors.
- [Customisation](/onprem/administer/customisation/): every setting named here.
- [Networking](/onprem/networking/overview/): what a second host or a load balancer must reach.
