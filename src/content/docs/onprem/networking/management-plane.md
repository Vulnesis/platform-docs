---
title: "Management plane"
nav: "Management plane"
description: "How administrators reach a self-hosted install outside runtime traffic: SSH for every command, tunnelled dashboards, and a closed Kubernetes API."
order: 6
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/nix/modules/host.nix", "onprem-k3s/nix/modules/observability.nix"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
The management plane is how you operate the host. It is separate from the traffic the install serves, and it does not depend on DNS or on the API being up.

## SSH is the transport

Every `just` recipe connects to the host over SSH and runs there. On a NixOS host:

| Property | Value |
|---|---|
| Port | 22 TCP, always open |
| Login | the operator user only (`onprem.operator.user`, `ops` unless set) |
| Authentication | the public keys in `onprem.operator.keys`; passwords are off |
| Root | no root login; the operator has sudo |
| Abuse limits | three attempts per connection, and repeat offenders are blocked |

Add or remove an administrator by editing `onprem.operator.keys` and running `just nixos-switch`.

## The Kubernetes API stays closed

Port 6443 is not open to the network. Use `just k` followed by kubectl arguments, which runs kubectl on the host through SSH. No kubeconfig leaves the host.

## Dashboards

| Dashboard | Shows | Reach it with |
|---|---|---|
| Status page | each service: up or down, history, response time | `just status-page`, then `http://localhost:8090` |
| Beszel | the host, its services, containers, checks and alerts | `just beszel`, then `http://localhost:8095` |
| Netdata, when on | the host in more detail | `just netdata`, then `http://localhost:19999` |
| Headlamp | the cluster: workloads, jobs, logs, events | `just headlamp`, then `http://headlamp.localhost:8080` with the token it prints |

Netdata is off until you turn it on with [`just netdata-dashboard`](/onprem/observability/netdata-access/#quick-start). They are carried to your workstation by an SSH tunnel. Close the tunnel with Ctrl-C. With WireGuard on, its peers can also open the status page, Beszel, Netdata and Headlamp directly at the host's tunnel address, ports 8090, 8085 ([per peer](/onprem/observability/beszel/#open-it)), 19999 ([per peer](/onprem/observability/netdata-access/#wireguard)) and 8080. [Status page access](/onprem/observability/status-access/) covers every way to reach the status page, a public name included. [Netdata access](/onprem/observability/netdata-access/) covers every way to reach Netdata, including Netdata Cloud for viewing from anywhere, and [Observability](/onprem/observability/overview/) describes what to watch in each.

With `onprem.observability.tailscale.enable`, the host joins your own tailnet and publishes the dashboards there over HTTPS, so no tunnel is needed. Tailscale is off unless you enable it. When it is on, the host trusts the tailnet interface, so every port on the host is reachable from your tailnet: limit access with your tailnet's access rules.

## First boot

A new NixOS host has SSH off. `just nixos-ssh-page HOST_ADDRESS` serves your public key from the workstation on port 8099 for the one command you run on the host's console. After the install, that temporary root access is removed. See [install step 2](/onprem/install/2-host/).

## Recommendations

- Reach port 22 from a management network only. Block it at your perimeter, and use [WireGuard](/onprem/networking/break-glass/) from outside.
- Give each administrator their own key, and remove it when they leave.
- Keep the SSH alias pointed at an address, not at the public API name, so management works during a DNS outage. See [DNS](/onprem/networking/dns/#management).
- Keep console access to the machine. It is the last resort when the network path is gone.

## Related

- [Break-glass access](/onprem/networking/break-glass/): WireGuard from off-site, and recovery from the machine's console.
- [Administrator tools](/onprem/administer/administrator-tools/): the commands this plane carries.
