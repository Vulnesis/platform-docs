---
title: "Beszel: the host, its services and containers"
nav: "Beszel"
description: "The monitoring pages of a self-hosted host: what Beszel shows, the ways to open it, its first alerts and checks, what it cannot show, and its settings."
order: 1.5
sources: ["onprem-k3s/nix/modules/beszel.nix", "onprem-k3s/beszel-bridge", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@1f6532a"]
updated: "02 Jan 2027"
---
[Beszel](https://beszel.dev) runs on every NixOS host from the first install. It is open source (MIT), keeps its history on the host and sends nothing elsewhere.

## Open it

| From | Do this |
|---|---|
| Your LAN or management network | run `just beszel`, then open `http://localhost:8095` |
| Off-site, over [WireGuard](/onprem/networking/break-glass/) | open `http://10.77.0.1:8085`, the host's tunnel address |
| Through the [Access Broker](/onprem/networking/access-broker/) | the same address, with your rules and a log of who opened it |
| Your tailnet | not published until `onprem.observability.beszel.tailnetPort` names a port |

Beszel has no login here: everyone who can open it is its administrator. They can change its alerts and checks, and read the log of every container. They cannot change the cluster or the host with it. To keep a device out, set `beszel = false` on its entry:

```nix
onprem.wireguard.peers = [
  { name = "laptop"; publicKey = "..."; allowedIPs = [ "10.77.0.2/32" ]; }
  { name = "phone"; publicKey = "..."; allowedIPs = [ "10.77.0.3/32" ]; beszel = false; }
];
```

It applies at the next `just nixos-switch`, with and without the Access Broker. In Headlamp, the page Monitoring under Vulnesis shows what needs attention now and links to Beszel.

## What it shows

| Area | Detail |
|---|---|
| Host | CPU, memory, swap, load, network, temperatures, with history |
| Disks | space and I/O of `/`, the data disk, the fast disk and those you add; SMART state of each drive |
| Services | every systemd service and timer, with its state, CPU and memory |
| Containers | everything k3s runs, grouped by namespace, under the name of its Deployment, StatefulSet or CronJob, with CPU, memory, network and logs. Crash loops and the newest failed job show too |
| Checks | the database, object store, cluster DNS, pods, cluster volumes, processors, certificates, backups, and each service that is installed |

## What it does not show

| For | Use |
|---|---|
| Requests, queries or queue lengths of a service. Beszel has a fixed set of figures, and a check only passes or fails | `just db status`, the service's own page |
| A processor that ran for less than a minute, which can fall between two samples | the page Processors in [Headlamp](/onprem/observability/cluster/), `just proc status` |
| Network use of each container in a pod. k3s counts it per pod, so the pod's first container shows all of it | |
| Figures of every second, and hundreds of ready alerts | [Netdata](/onprem/observability/netdata/), which can run beside it |

## Alerts

| Alert | Raised when |
|---|---|
| Status | the host sends no figures for 5 minutes |
| Disk | over 85% full for 10 minutes |
| Memory, CPU | over 90% for 10 minutes |
| Temperature | over 85 °C for 10 minutes |
| Failed service | a systemd service is failed. Beszel looks every 10 minutes, and raises or clears it then |
| Container health | a pod is not ready for 5 minutes |
| Check | more than 10% of its tries in the last hour failed |
| Certificate | 7 days or less left |

Change them with the bell beside the host. Your changes stay: a switch adds the host, its checks and, once, these alerts, and later changes only the checks it made itself.

The volumes check is newer than version 1.1.0. It fails when the disk behind a volume of the cluster is 85% full, also when Postgres has a disk of its own. Garage keeps its data in folders instead: when they are on a disk of their own, add it to `extraFilesystems`, and the disk alert covers it.

Alerts go to the [notification service](/onprem/observability/alerts/) wherever that is on.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `onprem.observability.beszel.enable` | true | run Beszel |
| `onprem.observability.beszel.wireguard` | follows `onprem.wireguard.enable` | serve it to WireGuard peers on the tunnel address |
| `onprem.observability.beszel.wireguardPort` | 8085 | its port there |
| `onprem.observability.beszel.tailnetPort` | unset | its HTTPS port on your tailnet, where everyone who reaches the host is then its administrator |
| `onprem.observability.beszel.notify` | follows `onprem.notify.enable` | send alerts through the notification service |
| `onprem.observability.beszel.extraFilesystems` | the data and fast disks | more disks to watch: a name and a folder on each |
| `onprem.observability.beszel.checks` | none | more web addresses to check: a name and an address on each. The name of a check that is there already replaces it, for a part you run elsewhere, and `null` leaves it out |
| `onprem.observability.beszel.theme.css`, `.logo`, `.name` | the Vulnesis look | your own stylesheet, picture and name. The colours are CSS variables |

The host compiles Beszel at the first switch, so allow for a wait.

On a host with 55 containers and 113 services, all of it together uses about 70 MB of memory and 2% of one processor core.

## If something is missing

| You see | Look at, on the host |
|---|---|
| No page | `journalctl -u onprem-beszel-front -u beszel-hub` |
| The host is down, or not there | `journalctl -u onprem-beszel-setup -u beszel-agent` |
| No containers, or a failing check of ours | `journalctl -u onprem-beszel-bridge` |
| "This device may not open Beszel" | `beszel = false` on that peer in the host file |

## Related

- [Host alerts](/onprem/observability/alerts/): send alerts to your channels.
- [Checks](/onprem/observability/checks/): where the pages fit in the routine.
- [Customisation](/onprem/administer/customisation/#observability): every observability setting.
