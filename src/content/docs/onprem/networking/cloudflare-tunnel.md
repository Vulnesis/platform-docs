---
title: "Cloudflare Tunnel"
nav: "Cloudflare Tunnel"
description: "Reach Postgres or the VDB API through an outbound-only Cloudflare Tunnel: no inbound port, and it works behind carrier-grade NAT."
order: 5
sources: ["onprem-k3s/scripts/tunnel", "onprem-k3s/nix/modules/tunnel.nix", "onprem-k3s/config/example.env", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/versions.env"]
checked: ["onprem-k3s@38b046f"]
updated: "27 Dec 2026"
---
The tunnel connector, `cloudflared`, runs in the cluster in the namespace `tunnel` and connects out to Cloudflare. Cloudflare then sends requests for the hostnames you list to services in the cluster. Nothing listens on the host and the router needs no port forward, so the tunnel also works when the host has no public address: behind carrier-grade NAT, or behind a firewall you do not control.

The tunnel is in your own Cloudflare account. The host only runs its connector. It is off by default.

## When to use it

| Need | Use |
|---|---|
| Clients reach the VDB API, and the host has a public address you can forward or allow | [Runtime traffic](/onprem/networking/runtime-traffic/) and [DNS](/onprem/networking/dns/), not the tunnel |
| Clients reach the VDB API, and the host has no public IPv4 address and no reachable IPv6 address | the tunnel, route `api` |
| Your users see the [status page](/onprem/observability/status-access/#cloudflare-tunnel) without an inbound port | the tunnel, route `status` |
| Cloudflare Hyperdrive, Workers or Containers query this host's database | the tunnel, route `db` or `db-ro`, behind Cloudflare Access |
| Administrators reach the host from off-site | [Break-glass access](/onprem/networking/break-glass/) |

## Settings

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.tunnel.enable` | `TUNNEL_ENABLE` | false | run the connector |
| `onprem.tunnel.ingress` | `TUNNEL_INGRESS` | none | the routes, in order: a list of `hostname` and `service` on NixOS; space-separated `hostname=service` pairs in the variable |
| `onprem.tunnel.replicas` | `TUNNEL_REPLICAS` | 2 | connector pods, 1 to 4; two keep the tunnel up while one restarts |

The tunnel's run token is a credential, not a setting: `CLOUDFLARE_TUNNEL_TOKEN` in the secrets file.

| Service | Goes to |
|---|---|
| `db` | the Postgres primary, TCP |
| `db-ro` | the read-only pool: the replicas when `onprem.db.instances` / `PG_INSTANCES` is 2 or more, otherwise any instance |
| `api` | the VDB API, HTTP |
| `status` | the [status page](/onprem/observability/status-access/#cloudflare-tunnel), HTTP; accepted once the page has a public name |
| `http://`, `https://`, `tcp://`, `ssh://`, `rdp://`, `unix://` addresses, `http_status:NNN`, `hello_world` | as `cloudflared` defines them |

Routes match in order, and a request for any other hostname gets 404. A hostname may appear once.

## Before you start

- A Cloudflare account that holds the DNS zone of the hostnames you will route.
- `cloudflared` on a workstation, logged in to that account with `cloudflared tunnel login`.
- Outbound access from the host to Cloudflare's tunnel network on port 7844, TCP and UDP. See [Runtime traffic](/onprem/networking/runtime-traffic/#outbound).
- For a database route: a Cloudflare Access application for the Postgres hostname, with a service token, and a database role made for the client.

## Steps

1. On the workstation, create a locally managed tunnel with `cloudflared tunnel create vdb1`, then print its run token with `cloudflared tunnel token vdb1`. The token is a secret. A tunnel created in the Cloudflare dashboard is managed there and ignores the routes you set on the host; for one of those, leave the routes empty and set them in the dashboard.
2. Add the token to the secrets file: pipe a `CLOUDFLARE_TUNNEL_TOKEN=` line holding it into `just secret-add`.
3. Set the routes and turn the tunnel on.
   - NixOS: set `onprem.tunnel.enable` to true and list each route in `onprem.tunnel.ingress`, for example hostname `pg.example.com` with service `db`, and hostname `api.example.com` with service `api`. Then run `just nixos-switch`.
   - Other Linux: set `TUNNEL_ENABLE=true` and `TUNNEL_INGRESS="pg.example.com=db api.example.com=api"` in the host's settings, then run `just up tunnel`.
4. For each hostname, create its DNS record in the same Cloudflare account with `cloudflared tunnel route dns vdb1 HOSTNAME`. The record is a proxied CNAME to the tunnel.
5. For a database hostname, put it behind the Access application from Before you start, so only its service token passes. For Hyperdrive, create the Hyperdrive configuration with that hostname, the service token and the database role.

## Check

1. Run `just tunnel status`. It lists the connector pods, Running, and each pod's registered edge connections.
2. In the Cloudflare dashboard, the tunnel shows as Healthy.
3. For an `api` route, request the API's health route on the hostname from outside your network. It answers 200.
4. For a database route, connect through the client you set up, such as a Hyperdrive configuration, with the role you made for it.

| Symptom | Likely cause |
|---|---|
| `just up tunnel` or the switch stops with `CLOUDFLARE_TUNNEL_TOKEN is missing` | the token is not in the secrets file |
| Stops with `the status page is private` | set `onprem.status.hostname` / `STATUS_HOSTNAME` first |
| Stops with `not hostname=service` or `unknown service` | a malformed route in `TUNNEL_INGRESS` |
| `tunnel: not ready` | a wrong token, or outbound port 7844 to Cloudflare is blocked |
| Healthy, but a hostname answers 404 | the hostname is not in the route list, or the tunnel is dashboard-managed and the route is not set there |
| The hostname does not resolve | its DNS record was not created in the tunnel's account |

## Access control through the tunnel

Requests through the tunnel reach the service directly from inside the cluster. They do not pass the host firewall or Traefik, so `onprem.api.httpAllow` / `HTTP_ALLOW` and `onprem.db.allow` / `DB_ALLOW` do not apply to them. Cloudflare terminates TLS for the hostname, so it needs no certificate on the host.

- A database hostname is private only through Cloudflare Access. Never route `db` or `db-ro` without an Access application in front of it.
- An `api` hostname is public unless you put it behind Access. The API still requires an organization key for its authenticated routes.

## Changes and turning it off

The connector reads its token and routes when a pod starts. A new token or a changed route list rolls the pods one at a time, so the tunnel stays up.

Setting `onprem.tunnel.enable` to false (`TUNNEL_ENABLE=false`) and applying removes the `tunnel` namespace. Delete the tunnel and its DNS records in Cloudflare yourself.

The connector image is pinned in the fork's `versions.env` as `CLOUDFLARED_IMAGE`, `cloudflare/cloudflared:2026.12.2` at onprem-k3s `811eb63`.

## Related

- [Networking overview](/onprem/networking/overview/): the planes and ports.
- [Break-glass access](/onprem/networking/break-glass/): administrator access when the host has no public address.
- [Customisation](/onprem/administer/customisation/#remote-access): every setting.
