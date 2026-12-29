---
title: "Reach the status page"
nav: "Status page access"
description: "Five ways to open the status page: an SSH tunnel, WireGuard, your tailnet, a public name, or a Cloudflare Tunnel, with steps and a check for each."
order: 8
sources: ["onprem-k3s/nix/modules/status.nix", "onprem-k3s/nix/modules/observability.nix", "onprem-k3s/deploy/status-gateway", "onprem-k3s/scripts/status", "onprem-k3s/scripts/tunnel", "onprem-k3s/justfile"]
checked: ["onprem-k3s@38b046f"]
updated: "29 Dec 2026"
---
The [status page](/onprem/observability/status-page/) starts out reachable from the host only. Each mode below opens it to a wider group. The page has no login in any mode: whoever can reach it can read it, so choose the mode by who should.

## Choose a mode

| Mode | Who can open it | Needs | Works on |
|---|---|---|---|
| [SSH tunnel](#ssh-tunnel) | administrators with SSH access | nothing; it works from the first install | any Linux |
| [WireGuard](#wireguard) | the listed peers | the WireGuard tunnel | NixOS; other Linux through SSH |
| [Tailscale](#tailscale) | your tailnet, within its access rules | a tailnet | NixOS; other Linux through SSH |
| [Public name](#public-name) | everyone your access ranges admit | a DNS name | any Linux |
| [Cloudflare Tunnel](#cloudflare-tunnel) | everyone, or those Cloudflare Access admits | a Cloudflare account; no inbound port | any Linux |

You can use several at once.

## SSH tunnel

### Before you start

You can reach the host with SSH, and `HOST` is set to its SSH alias.

### Steps

1. In your onprem-k3s checkout, run `just status-page`.
2. Open `http://localhost:8090`.
3. Close the tunnel with Ctrl-C.

If port 8090 is taken, give another: `just status-page 9000`.

### Check

The page loads and lists the checks.

## WireGuard

Each listed peer opens the page directly, with no SSH session.

### Before you start

- [WireGuard](/onprem/networking/break-glass/) is on and your workstation is a peer.
- `HOST_TUNNEL_IP` is the host's address in the tunnel, `10.77.0.1` unless you changed it.

### Steps

1. Run `just nixos-switch` if WireGuard was turned on before the host had the status page. The page is served to peers whenever WireGuard is on.
2. Bring the tunnel up on your workstation.
3. Open `http://HOST_TUNNEL_IP:8090`.

On another Linux with a WireGuard network of its own, point the SSH alias at the host's tunnel address and use `just status-page`.

### Check

- The page loads over the tunnel.
- With the tunnel down, port 8090 on the host's LAN address does not answer. The page accepts only traffic that arrives through WireGuard.

### Private name

Give the page a name and a port of its own, so that it does not collide with something you already run:

```nix
onprem.status = { subdomain = "status"; wireguardPort = 8090; };
```

Run `just nixos-switch`, then create the record that `just dns` prints. `status.<domain>` points at the host's tunnel address, so only listed peers reach the page, at `http://status.example.com:8090`. It is not `onprem.status.hostname`, which is the [public name](#public-name). Two services cannot share a name or a tunnel port.

To keep WireGuard and leave the page out of it, set `onprem.status.wireguard` to false and run `just nixos-switch`.

## Tailscale

The host publishes the page on your own tailnet over HTTPS.

### Before you start

- The host has joined your tailnet: see [Netdata access](/onprem/observability/netdata-access/#tailscale) for the auth key and tags.
- HTTPS certificates are turned on in your tailnet's settings.
- Your tailnet's access rules allow the people you want, on port 8090.

### Steps

1. Set `onprem.observability.tailscale.enable` to true, if it is not already, and run `just nixos-switch`.
2. From a device on the tailnet, open `https://HOST.TAILNET.ts.net:8090`, with the host's name and your tailnet's name.

`onprem.status.tailnetPort` changes the port. On another Linux that is already on your tailnet, set `HOST` to its tailnet name and use `just status-page`.

### Check

- On the host, `sudo tailscale serve status` lists port 8090.
- The page loads from a device on the tailnet with a valid certificate.

## Public name

Everyone sees the same page, with no login. Use it to tell your own users or customers how the platform is doing.

| Shown to the public | Kept off the public page |
|---|---|
| each check's name and group, your own checks included | addresses, hostnames and ports |
| up or down, history and response time | errors |
| the title, logo and colours you set | the conditions a check tests |

The host enforces the right-hand column. It reads every check file before it publishes, and refuses one that would show those details, by name. The public page accepts reading only. It also keeps its own history, so results recorded while the page was private stay private.

### Before you start

- A name for the page alone, such as `status.example.com`, under your own domain.
- The host is reachable on port 443 by the people who should see the page, and on port 80 from the internet when TLS is `acme`. [DNS](/onprem/networking/dns/#certificates-depend-on-dns) explains why.
- The names of your own checks are fit for the public to read.

### Steps

1. Set `onprem.status.hostname` in the host file, or `STATUS_HOSTNAME` on other Linux.
2. Apply it with `just nixos-switch`, or `just up status` on other Linux.
3. Run `just dns` and create the records it prints for the new name.

`onprem.api.httpAllow` / `HTTP_ALLOW` decides who can connect, as for the API. The page gets a certificate of its own, the same way the API does.

### Check

- `just dns --check` reports `OK` for the name.
- `just verify status` reports `PASS` for the page, for the details it keeps back and for refusing writes.
- The page loads from a network outside yours.

To make the page private again, empty the setting and apply. The public address and its certificate are removed.

## Cloudflare Tunnel

The page is published through Cloudflare, so the host needs no inbound port and no public address.

### Before you start

- The [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/) is running.
- A name for the page in the same Cloudflare account.

### Steps

1. Set `onprem.status.hostname` or `STATUS_HOSTNAME` to the name. This is what makes the page fit for the public, so the route is accepted only once it is set.
2. Add the route: the name as `hostname`, and `status` as `service`. On other Linux, add `status.example.com=status` to `TUNNEL_INGRESS`.
3. Apply with `just nixos-switch`, or `just up status tunnel` on other Linux.
4. Create the DNS record with `cloudflared tunnel route dns vdb1 status.example.com`.

For a login in front of the page, put the name behind a Cloudflare Access application. For a tunnel whose routes you manage in the Cloudflare dashboard, do step 1 first, then set the route there to `http://status.vdb-app.svc.cluster.local:8080`.

### Check

- `just tunnel status` shows the connector's edge connections.
- The page loads on the name from outside your network.

To make the page private again, remove the route first, then empty the name.

## Related

- [Status page](/onprem/observability/status-page/): what it checks, your own checks and your branding.
- [Management plane](/onprem/networking/management-plane/): SSH and the dashboards.
- [Customisation](/onprem/administer/customisation/#observability): the settings in one table.
