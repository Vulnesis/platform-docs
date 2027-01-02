---
title: "Netdata: the host"
nav: "Netdata"
description: "What Netdata collects on a self-hosted host, the charts and alerts to watch for Postgres and the processors, how long history is kept, and its settings."
order: 2
sources: ["onprem-k3s/nix/modules/observability.nix", "onprem-k3s/nix/modules/maintenance.nix", "onprem-k3s/nix/modules/wireguard.nix"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
Netdata is an option beside [Beszel](/onprem/observability/beszel/), for more detail. It is off by default; `onprem.observability.netdata.enable = true` and `just nixos-switch` turn it on, and so does its dashboard. It collects per-second metrics for the host and each container, keeps their history on the host, and raises alerts from built-in rules. Its web dashboard has a [separate licence](/onprem/observability/netdata-access/#the-dashboards-licence) and is off until you accept it: run [`just netdata-dashboard`](/onprem/observability/netdata-access/#quick-start). [Netdata access](/onprem/observability/netdata-access/) shows how to open it.

![Netdata's dashboard on the host, without signing in: disk reads and writes, CPU, memory, network, pressure and load for one host](/img/onprem-netdata-dashboard-v2-dark.webp)

> [!NOTE] Netdata was on by default before January 2027
> A host whose host file never named Netdata loses it at the next switch. Set `onprem.observability.netdata.enable = true` to keep it. What it collected stays on the disk.

## What it collects

| Area | Detail |
|---|---|
| CPU, memory, pressure | per core, with I/O wait and memory pressure |
| Disks | I/O, latency, backlog and utilisation per device; space per mount |
| Network | per interface |
| Containers | CPU, memory and I/O for each systemd service and each k3s container |
| Processes | by process, user and group |
| Services | systemd unit states |
| WireGuard | peers and traffic, when [WireGuard](/onprem/networking/break-glass/) is on |
| Hardware | temperature sensors and power, where the machine reports them |

Containers are listed by their Kubernetes pod identifier. To find which pod a chart belongs to, list the identifiers with `just k get pods -A -o custom-columns=NAMESPACE:.metadata.namespace,NAME:.metadata.name,UID:.metadata.uid`.

Netdata does not read Postgres statistics, Kubernetes objects or drive SMART data on this host. Use these instead:

| For | Use |
|---|---|
| Database state and replication | `just db status`, `just verify db` |
| Slow queries | the Postgres log and its statement statistics; see [PostgreSQL](/onprem/components/postgresql/) |
| Processors, jobs and pods | `just proc status`, [Headlamp](/onprem/observability/cluster/) |
| Drive health | smartd runs on the host and checks every drive it detects |

## What to watch

| Chart | Why it matters here |
|---|---|
| Space on the data disk | Postgres stops when the disk fills. A full database is about 1.2 TB and grows daily |
| Utilisation, backlog and latency on the data disk | write speed is the limit for seeding and the large daily runs. Sustained 100% utilisation means the disk is the bottleneck |
| CPU I/O wait | high I/O wait with idle CPU confirms the disk, not the processor budget, is holding work back |
| Memory and memory pressure | pressure precedes pods being killed |
| CPU per container | shows which processor run is using the host, and how much Postgres is using |
| Network throughput | image pulls and source downloads |

## Alerts

Netdata ships with alert rules for the host: disk space, disk backlog and utilisation, I/O wait, memory, network errors and more. They need no configuration.

| State | Meaning |
|---|---|
| Normal | within the rule's limits |
| Warning | outside the rule's normal range |
| Critical | act now; a full disk or exhausted memory |

On slow storage, three warnings are raised during heavy loads: `10min_cpu_iowait`, `10min_disk_backlog` and `10min_disk_utilization`. They describe the same condition, a data disk at its limit, and clear when the load ends. If they stay raised, the disk is undersized for the processors you run: see [Hardware](/onprem/get-started/hardware/).

Raised alerts show in the dashboard's alerts view. To receive them in your chat channels, webhooks or devices, route them through the notification service: see [Host alerts](/onprem/observability/alerts/). With the host claimed to [Netdata Cloud](/onprem/observability/netdata-access/#netdata-cloud), they also show there, and Netdata Cloud can deliver them to you.

## History

Netdata keeps three levels of detail in `/var/cache/netdata` on the host, each capped at 1 GiB.

| Detail | Kept for, at most | Disk, at most |
|---|---|---|
| Per second | 14 days | 1 GiB |
| Per minute | 3 months | 1 GiB |
| Per hour | 2 years | 1 GiB |

A level stops at its size cap before its time limit on a host with many metrics. With every processor running, a host produces about 97,000 metrics and keeps about four days of per-second detail.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `onprem.observability.netdata.enable` | false; true when the dashboard, `notify` or a claim token is set | run Netdata |
| `onprem.observability.netdata.dashboard` | false | add the web dashboard. Setting it accepts [its licence](/onprem/observability/netdata-access/#the-dashboards-licence) |
| `onprem.observability.netdata.wireguard` | follows `onprem.wireguard.enable` | with WireGuard on, serve the dashboard to its peers on the tunnel address, port 19999 |
| `onprem.observability.netdata.claimTokenFile` | unset | a file holding a Netdata Cloud claim token |
| `onprem.observability.netdata.notify` | false | send alerts through the notification service |
| `onprem.observability.netdata.tailnetPort` | 19999 | Netdata's HTTPS port on your tailnet, with Tailscale enabled |

Netdata listens on the host's loopback address. With [WireGuard](/onprem/observability/netdata-access/#wireguard) on, it also listens on the host's tunnel address.

## Related

- [Netdata access](/onprem/observability/netdata-access/): turning the dashboard on, its licence, and the four ways to open it.
- [Checks](/onprem/observability/checks/): where Netdata fits in the routine.
- [Hardware](/onprem/get-started/hardware/): sizing the disk these charts describe.
