---
title: "Networking"
nav: "Overview"
description: "The three network planes of a self-hosted install: runtime, management and break glass, with every port, direction and default state."
order: 1
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/nix/modules/host.nix", "onprem-k3s/nix/modules/wireguard.nix"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
Traffic to and from the host falls into three planes. Keeping them separate means an outage in one does not lock you out of the others.

## The three planes

| Plane | Purpose | Who starts the connection | Default |
|---|---|---|---|
| [Runtime](/onprem/networking/runtime-traffic/) | clients call the API; processors fetch from their sources | clients inbound, the host outbound | API open to the ranges you allow; Postgres closed |
| [Management](/onprem/networking/management-plane/) | administrators run commands and open dashboards | your workstation, over SSH | SSH open, keys only |
| [Break glass](/onprem/networking/break-glass/) | reach the host from off-site, or when the normal path is down | your workstation, over WireGuard, or the machine's console | off until enabled |

[DNS](/onprem/networking/dns/) serves the runtime plane. A [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/) is an optional runtime path for a host with no public address. A [Terraform sample](/onprem/networking/dns-terraform/) creates its records on Cloudflare. The management and break-glass planes work without it.

## Ports

| Port | Direction | Plane | Use | State |
|---|---|---|---|---|
| 22 TCP | in | management | SSH | open; key only, operator user only |
| 80 TCP | in | runtime | certificate validation, redirect to HTTPS | open to `onprem.api.httpAllow` / `HTTP_ALLOW` |
| 443 TCP | in | runtime | the VDB API, and the AI Firewall when it is on | open to the same ranges |
| 5432 TCP | in | runtime | Postgres over TLS | closed unless `onprem.db.allow` / `DB_ALLOW` lists ranges |
| 51820 UDP | in | break glass | WireGuard | closed unless `onprem.wireguard.enable` is set |
| 7844 TCP and UDP | out | runtime | [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/) connector | only with `onprem.tunnel.enable` |
| 6443 TCP | none | management | the Kubernetes API | closed to the network; reached through SSH |
| 8085 TCP | in, on `wg0` only | management | Beszel | reached by SSH tunnel; open to WireGuard peers when `onprem.wireguard.enable` is set |
| 19999 TCP | in, on `wg0` only | management | Netdata, when on | reached by SSH tunnel; open to WireGuard peers when `onprem.wireguard.enable` is set |
| 8080 TCP | in, on `wg0` only | management | Headlamp | reached by SSH tunnel; open to WireGuard peers when `onprem.wireguard.enable` is set |
| 443 TCP | out | runtime | registry, manifest, certificate authority, data sources, your AI endpoints | must be allowed |
| 8099 TCP | host to workstation | management | the first-boot SSH key page | only during [install step 2](/onprem/install/2-host/) |

Behind NAT, forward 80 and 443 to the host for the API, and 51820 UDP for WireGuard. Forward 5432 only if you open Postgres to outside networks. Behind carrier-grade NAT no IPv4 forward works: allow the ports to the host's IPv6 address, or serve the API and Postgres through a [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/), which needs no inbound port.

## Address ranges the cluster uses

| Range | Use |
|---|---|
| `10.42.0.0/16` | pods |
| `10.43.0.0/16` | services |
| `fd42::/56`, `fd43::/112` | pods and services, with IPv6 on |
| `10.77.0.0/24` | the WireGuard tunnel, unless you set another |

Your LAN, your VPNs and the WireGuard tunnel must not overlap the pod and service ranges.

## IPv4 or dual stack

A NixOS host is IPv4-only unless `onprem.ipv6` is true. On other Linux, `IPV6` is `auto`: dual stack when the host has a global IPv6 address. The choice is fixed when the cluster is created. Dual stack needs a global IPv6 address on the host, and an IPv6 range in `httpAllow` unless it is `any`. Run `just verify host` and `just verify-from-here` before you publish an AAAA record.

## Related

- [Install step 7](/onprem/install/7-go-live/): the checks that prove each plane.
- [Customisation](/onprem/administer/customisation/#domain-tls-and-access): every network setting.
