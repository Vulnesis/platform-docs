---
title: "Observability"
nav: "Observability"
description: "Watch the host with Netdata and the cluster with Headlamp: how to open each, what to look at, and the command-line checks."
order: 3
sources: ["onprem-k3s/nix/modules/observability.nix", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@a194b46"]
updated: "17 Dec 2026"
---
A NixOS host runs two dashboards: Netdata for the host and Headlamp for the cluster. Both are on unless you turn them off, and neither is exposed to the network. The `just` recipes give the same facts on the command line, on any host.

## Netdata: the host

Netdata collects per-second metrics for the host and every container, and keeps their history on the host.

| | |
|---|---|
| Open | `just netdata`, then `http://localhost:19999`. The recipe holds an SSH tunnel open; Ctrl-C closes it |
| Listens on | the host's loopback address only |
| Setting | `onprem.observability.netdata.enable`, on unless set to false |
| Netdata Cloud (optional) | `onprem.observability.netdata.claimTokenFile`: a file on the host holding your claim token. Unset, the dashboard is local only |

What to watch:

| Chart | Why |
|---|---|
| Disk space on the data disk | Postgres stops when the disk fills. A full database is about 1.2 TB and grows |
| Disk write latency and utilisation on the data disk | write speed limits seeding and the large daily runs |
| Disk health (SMART) | early warning of a failing drive |
| Memory and swap | pressure here precedes pods being killed |
| CPU, per container | shows which processor or query is using the host |
| Network | throughput during image pulls and source downloads |

## Headlamp: the cluster

Headlamp is a web view of Kubernetes: workloads, jobs, logs and events.

| | |
|---|---|
| Open | `just headlamp`, then `http://localhost:8080`. The recipe prints a login token, then holds the tunnel open |
| Listens on | inside the cluster only |
| Setting | `onprem.observability.headlamp.enable`, on unless set to false |

What to look at:

| View | Why |
|---|---|
| CronJobs | one per processor: its schedule, whether it is suspended, and its last run |
| Jobs | failed runs and their logs |
| Pods | restarts on the API or Postgres, and pods waiting for an image |
| Events | scheduling failures, such as a run that does not fit the processor budget |

The login token grants full control of the cluster. Treat it as a credential.

## On your tailnet

With `onprem.observability.tailscale.enable`, the host joins your own tailnet and publishes both dashboards there over HTTPS, so no SSH tunnel is needed.

| Setting | Meaning |
|---|---|
| `onprem.observability.tailscale.authKeyFile` | a file on the host holding a tailnet auth key. Unset, log the host in by hand once |
| `onprem.observability.tailscale.tags` | tags the host advertises |
| `onprem.observability.netdata.tailnetPort` | 19999 unless set |
| `onprem.observability.headlamp.tailnetPort` | 8443 unless set |

## On the command line

| Command | Shows |
|---|---|
| `just nixos-status` | the state of each stack part and the end of the deploy log |
| `just logs` | the live logs of the stack parts and k3s |
| `just proc status` | every processor: schedule, state, last success, and any missing credential |
| `just verify` | a pass or fail for each layer: host, database, object store, API, processors |
| `just verify-from-here` | whether ports 80 and 443 answer from outside the host |
| `just db status` | the database cluster's state |
| `just k get pods -A` | every pod |
| `just disks` | disks, mounts and free space |

The host also checks its drives with SMART and removes unused container images weekly.

## Other Linux

Netdata, Headlamp and the Tailscale option are set up on NixOS hosts only. On another distribution, install your own monitoring agent and use the commands above.

## Related

- [Install step 8](/onprem/install/8-dns-and-checks/): the checks that end the install.
- [Stability and production readiness](/onprem/install/readiness/): what healthy looks like over several days.
- [Management plane](/onprem/networking/management-plane/): how the tunnels reach the dashboards.
