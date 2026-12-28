---
title: "Observability"
nav: "Overview"
description: "How to see what a self-hosted install is doing: the status page, Netdata for the host, Headlamp and commands for the cluster, and which to use when."
order: 1
sources: ["onprem-k3s/nix/modules/observability.nix", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/verify", "onprem-k3s/nix/modules/status.nix"]
checked: ["onprem-k3s@b211ccd"]
updated: "27 Dec 2026"
---
A self-hosted install reports on itself in four ways. None of them sends anything to Vulnesis.

| Source | Answers | Reach it with | Alerts |
|---|---|---|---|
| The [status page](/onprem/observability/status-page/) | is each service up, now and recently | a browser, through one of the [access modes](/onprem/observability/status-access/), a public name included | on the page |
| [Netdata](/onprem/observability/netdata/) | how the host is doing: disks, memory, CPU, network, each container, with built-in alerts | a browser, through one of the [access modes](/onprem/observability/netdata-access/) | on the dashboard; as [notifications](/onprem/observability/alerts/) when routed; through Netdata Cloud when the host is claimed |
| [Headlamp and the commands](/onprem/observability/cluster/) | what the cluster is running: processors, jobs, pods, logs | a browser over an SSH tunnel, or `just` recipes | [cluster events as notifications](/onprem/observability/cluster/#events-as-notifications), once you name a recipient |
| The [notification service](/onprem/components/notifications/) | which processor run failed, overran or was interrupted, and which host alert was raised | messages to the chat channels, webhooks and devices you name | yes; this is its purpose |

The status page is on by default on every host, and Netdata and Headlamp on a NixOS host. Netdata's web dashboard is not open source, so it is off until you accept its licence with [`just netdata-dashboard`](/onprem/observability/netdata-access/#quick-start). Headlamp, Netdata and the status page listen only inside the host until WireGuard is on, when they also serve the listed peers. The notification service is on by default and calls nobody until you name a recipient; [Set up notifications](/onprem/administer/notifications/) does that.

## Which one to use

| Question | Look at |
|---|---|
| Is the data disk filling? | Netdata, disk space; `just disks` |
| Why is a load or a query slow? | Netdata, disk latency and per-container CPU |
| Did a processor fail last night? | `just proc status`; Headlamp, Jobs; the notification service tells you as it happens |
| Why did a processor fail? | Headlamp, the Job's log; `just k` with kubectl arguments |
| Is a pod restarting or waiting for an image? | Headlamp, Pods; `just k get pods -A` |
| Is each service up, and was it up last night? | the [status page](/onprem/observability/status-page/) |
| Is every layer healthy right now? | `just verify` |
| Can clients reach the API from outside? | `just verify-from-here`, then `/health` on the API name from outside your network |
| Did the last configuration change apply? | `just nixos-status` |

[Checks](/onprem/observability/checks/) turns these into a routine and a symptom table.

## Reaching the dashboards

No dashboard has a public address, unless you give the status page [a public name](/onprem/observability/status-access/#public-name). Reach them through the [management plane](/onprem/networking/management-plane/):

| From | Status page | Netdata | Headlamp |
|---|---|---|---|
| Your LAN or management network | `just status-page` | `just netdata` | `just headlamp` |
| Off-site, over [WireGuard](/onprem/networking/break-glass/) | `http://10.77.0.1:8090` | `http://10.77.0.1:19999`, the host's tunnel address | `http://10.77.0.1:8080`, with the login token |
| Your tailnet, with Tailscale enabled | HTTPS on the host's tailnet name, port 8090 | HTTPS on the host's tailnet name, port 19999 | HTTPS on the host's tailnet name, port 8443, with the login token |
| Anywhere, with no inbound port | a [Cloudflare Tunnel](/onprem/observability/status-access/#cloudflare-tunnel) | Netdata Cloud | not available |

[Status page access](/onprem/observability/status-access/) and [Netdata access](/onprem/observability/netdata-access/) have the steps and the check for each.

## Other Linux

Netdata, Headlamp and the Tailscale option are set up on NixOS hosts only. On another distribution, install your own monitoring agent. The status page, the other `just` recipes and the notification service work on any host.

## Related

- [Install step 8](/onprem/install/8-dns-and-checks/): the checks that end the install.
- [Stability and production readiness](/onprem/install/readiness/): what healthy looks like over several days.
- [Set up notifications](/onprem/administer/notifications/) and the [notifications reference](/onprem/components/notifications/): events, rules and recipients.
- [Customisation](/onprem/administer/customisation/#observability): every observability setting.
