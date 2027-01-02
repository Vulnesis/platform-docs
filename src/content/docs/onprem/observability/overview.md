---
title: "Observability"
nav: "Overview"
description: "See what a self-hosted install is doing: the status page, Beszel for the host and containers, Headlamp for the cluster, Netdata for more detail."
order: 1
sources: ["onprem-k3s/nix/modules/observability.nix", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/verify", "onprem-k3s/nix/modules/status.nix"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
A self-hosted install reports on itself in these ways. None of them sends anything to Vulnesis.

| Source | Answers | Reach it with | Alerts |
|---|---|---|---|
| The [status page](/onprem/observability/status-page/) | is each service up, now and recently | a browser, through one of the [access modes](/onprem/observability/status-access/), a public name included | on the page |
| [Beszel](/onprem/observability/beszel/) | how the host is doing: CPU, memory, disks, services, each container with its log, checks of each part | a browser, over SSH, WireGuard or the Access Broker | in Beszel, and as [notifications](/onprem/observability/alerts/) |
| [Netdata](/onprem/observability/netdata/), optional | the same host in more detail, every second, with hundreds of built-in alerts | a browser, through one of the [access modes](/onprem/observability/netdata-access/) | on the dashboard; as [notifications](/onprem/observability/alerts/) when routed; through Netdata Cloud when the host is claimed |
| [Headlamp and the commands](/onprem/observability/cluster/) | what the cluster is running: processors, jobs, pods, logs | a browser over an SSH tunnel, or `just` recipes | [cluster events as notifications](/onprem/observability/cluster/#events-as-notifications), once you name a recipient |
| The [notification service](/onprem/components/notifications/) | which processor run failed, overran or was interrupted, and which host alert was raised | messages to the chat channels, webhooks and devices you name | yes; this is its purpose |

The status page is on by default on every host, and Beszel and Headlamp on a NixOS host. Netdata is off by default; its web dashboard is not open source, and [`just netdata-dashboard`](/onprem/observability/netdata-access/#quick-start) turns both on once you accept the licence. Headlamp, Beszel, Netdata and the status page listen only inside the host until WireGuard is on, when they also serve the listed peers. The notification service is on by default and calls nobody until you name a recipient; [Set up notifications](/onprem/administer/notifications/) does that.

## Which one to use

| Question | Look at |
|---|---|
| What needs attention now? | the page Monitoring in Headlamp; Beszel |
| Is the data disk filling? | Beszel, disk usage; `just disks` |
| Why is a load or a query slow? | Beszel, disk I/O and CPU per container; Netdata, disk latency |
| Did a processor fail last night? | `just proc status`; Headlamp, Jobs; the notification service tells you as it happens |
| Why did a processor fail? | Headlamp, the Job's log; `just k` with kubectl arguments |
| Is a pod restarting or waiting for an image? | Beszel, containers; Headlamp, Pods; `just k get pods -A` |
| Is each service up, and was it up last night? | the [status page](/onprem/observability/status-page/) |
| Is every layer healthy right now? | `just verify` |
| Can clients reach the API from outside? | `just verify-from-here`, then `/health` on the API name from outside your network |
| Did the last configuration change apply? | `just nixos-status` |

[Checks](/onprem/observability/checks/) turns these into a routine and a symptom table.

## Reaching the dashboards

No dashboard has a public address, unless you give the status page [a public name](/onprem/observability/status-access/#public-name). Reach them through the [management plane](/onprem/networking/management-plane/):

| From | Status page | Beszel | Netdata, when on | Headlamp |
|---|---|---|---|---|
| Your LAN or management network | `just status-page` | `just beszel` | `just netdata` | `just headlamp` |
| Off-site, over [WireGuard](/onprem/networking/break-glass/) | `http://10.77.0.1:8090` | `http://10.77.0.1:8085` | `http://10.77.0.1:19999` | `http://10.77.0.1:8080`, with the login token |
| Your tailnet, with Tailscale enabled | HTTPS on the host's tailnet name, port 8090 | only with `beszel.tailnetPort` | HTTPS on the host's tailnet name, port 19999 | HTTPS on the host's tailnet name, port 8443, with the login token |
| Anywhere, with no inbound port | a [Cloudflare Tunnel](/onprem/observability/status-access/#cloudflare-tunnel) | not available | Netdata Cloud | not available |

[Status page access](/onprem/observability/status-access/), [Beszel](/onprem/observability/beszel/#open-it) and [Netdata access](/onprem/observability/netdata-access/) have the steps and the check for each.

## Other Linux

Beszel, Netdata, Headlamp and the Tailscale option are set up on NixOS hosts only. On another distribution, install your own monitoring agent. The status page, the other `just` recipes and the notification service work on any host.

## Related

- [Install step 7](/onprem/install/7-go-live/): the checks that end the install.
- [Stability and production readiness](/onprem/install/readiness/): what healthy looks like over several days.
- [Set up notifications](/onprem/administer/notifications/) and the [notifications reference](/onprem/components/notifications/): events, rules and recipients.
- [Customisation](/onprem/administer/customisation/#observability): every observability setting.
