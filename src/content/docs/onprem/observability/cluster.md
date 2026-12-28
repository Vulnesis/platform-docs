---
title: "Cluster view: Headlamp and commands"
nav: "Cluster and commands"
description: "See what the cluster is running with Headlamp and the just recipes: processors, jobs, pods, logs, and the state of each stack part."
order: 4
sources: ["onprem-k3s/nix/modules/observability.nix", "onprem-k3s/justfile", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@cb1da13"]
updated: "28 Dec 2026"
---
The cluster's state is visible two ways: Headlamp in a browser, and `just` recipes on the command line. Both go through SSH, and Headlamp also answers [WireGuard](/onprem/networking/break-glass/) peers. The Kubernetes API is not open to the network.

## Headlamp

Headlamp is a web view of Kubernetes: workloads, jobs, logs and events.

| | |
|---|---|
| Open | `just headlamp`, then `http://localhost:8080`. The recipe prints a login token, then holds an SSH tunnel open; Ctrl-C closes it |
| Another local port | `just headlamp PORT` |
| Listens on | inside the cluster; with WireGuard on, also the host's tunnel address |
| Over WireGuard | `http://10.77.0.1:8080` (the host's `onprem.wireguard.address`), for listed peers only, with no SSH session. It asks for the login token, which `just headlamp` prints. On with `onprem.wireguard.enable`; `onprem.observability.headlamp.wireguard = false` turns it off |
| On your tailnet | with Tailscale enabled: HTTPS on the host's tailnet name, port 8443 (`onprem.observability.headlamp.tailnetPort`). It still asks for the login token |
| Setting | `onprem.observability.headlamp.enable`, on unless set to false |
| Hosts | NixOS only |

The login token grants full control of the cluster. Treat it as a credential: do not paste it into chat or tickets.

What to look at:

| View | Namespace | Why |
|---|---|---|
| CronJobs | `vdb-proc` | one per processor: its schedule, whether it is suspended, and its last run |
| Jobs | `vdb-proc` | failed runs and their logs |
| Pods | `vdb-app` | the VDB API: restarts, and pods waiting for an image |
| Pods | all | anything not running |
| Events | `vdb-proc` | runs the processor budget refused: the budget is a quota, and a run that does not fit is not created until capacity frees |

## Commands

Each runs from your workstation with `HOST` set.

| Command | Shows |
|---|---|
| `just nixos-status` | the state of each stack part and the end of the deploy log |
| `just logs` | the live logs of the stack parts and k3s |
| `just proc status` | every processor: schedule, state, last success, and any missing credential |
| `just verify` | a pass or fail for each layer: host, database, object store, API, processors |
| `just verify-from-here` | whether ports 80 and 443 answer from outside the host |
| `just db status` | the database cluster's state |
| `just k get pods -A` | every pod. `just k` passes any kubectl arguments to the host |
| `just disks` | disks, mounts and free space |
| `just notify status` | the [notification service](/onprem/administer/notifications/) and its loaded rules, when it is enabled |

`just verify` takes one layer as an argument: `host`, `db`, `s3`, `api` or `proc`. [Install step 8](/onprem/install/8-dns-and-checks/#check) says what each layer proves.

## Reading a failed processor run

1. `just proc status` names the task and when it last succeeded.
2. In Headlamp, open Jobs in `vdb-proc`, pick the failed Job and read its log. On the command line, `just k -n vdb-proc get jobs` lists them and `just k -n vdb-proc logs job/NAME` prints one.
3. The task's [processor page](/onprem/reference/processor-catalogue/) lists its source, its credentials and the conditions under which a run ends early.
4. `just proc run TASK` starts it again now.

A task shown as `suspended: needs KEY` is waiting for a credential: see [install step 8](/onprem/install/8-dns-and-checks/#third-party-credentials).

## Related

- [Netdata](/onprem/observability/netdata/): the host under the cluster.
- [Checks](/onprem/observability/checks/): what to run and when.
- [Management plane](/onprem/networking/management-plane/): how these commands reach the host.
