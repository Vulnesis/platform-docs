---
title: "Reach Netdata"
nav: "Netdata access"
description: "Four ways to open the Netdata dashboard without exposing it: an SSH tunnel, the tunnel through WireGuard, your tailnet, or Netdata Cloud."
order: 3
sources: ["onprem-k3s/nix/modules/observability.nix", "onprem-k3s/nix/modules/wireguard.nix", "onprem-k3s/justfile"]
checked: ["onprem-k3s@bc4bfc3"]
updated: "17 Dec 2026"
---
Netdata listens on the host's loopback address, port 19999, and has no login of its own. It is never published on a LAN or public address. You reach it through a path that already authenticates you.

## Choose a mode

| Mode | Use it from | What is exposed | Who is authenticated by |
|---|---|---|---|
| [SSH tunnel](#ssh-tunnel) | your LAN or management network | nothing new; SSH on port 22 | your SSH key |
| [SSH tunnel through WireGuard](#ssh-tunnel-through-wireguard) | off-site | one UDP port for WireGuard | your WireGuard key, then your SSH key |
| [Tailscale](#tailscale) | any device on your tailnet | nothing on the LAN or internet | your tailnet's sign-in and access rules |
| [Netdata Cloud](#netdata-cloud) | anywhere, in a browser | no inbound port; the host connects outbound | your Netdata Cloud sign-in |

Start with the SSH tunnel. Add WireGuard when administrators work off-site. Use Tailscale or Netdata Cloud when several people need the dashboard without SSH access to the host.

## SSH tunnel

### Before you start

- Your SSH alias for the host works ([install step 4](/onprem/install/4-host/)).

### Steps

1. Run `just netdata`. It opens an SSH tunnel from port 19999 on your workstation to Netdata on the host, and holds it open.
2. Open `http://localhost:19999` in a browser.
3. Press Ctrl-C in the terminal to close the tunnel.

### Check

- The dashboard loads and its charts update each second.
- From another machine on the LAN, a request to port 19999 on the host's address gets no answer.

## SSH tunnel through WireGuard

A WireGuard peer reaches the host's SSH port, not the dashboard port, so the dashboard still travels inside SSH.

### Before you start

- WireGuard is enabled on the host and your peer connects ([Break-glass access](/onprem/networking/break-glass/)).
- Your SSH alias's `HostName` is the host's tunnel address.

### Steps

1. Bring the WireGuard tunnel up on your workstation.
2. Run `just netdata`.
3. Open `http://localhost:19999`.

### Check

- `sudo wg show wg0` on the host shows a recent handshake for your peer.
- The dashboard loads.
- A request to port 19999 on the host's tunnel address gets no answer.

## Tailscale

With Tailscale enabled, the host joins your own tailnet and publishes Netdata there over HTTPS. No SSH tunnel is needed, and anyone your tailnet's access rules admit can open it.

### Before you start

- A tailnet of your own with MagicDNS and HTTPS certificates enabled.
- An auth key for the host. A tagged, reusable key suits a server.

### Steps

1. Put the auth key in a file on the host, readable by root only.
2. In the host file, set `onprem.observability.tailscale.enable` to true, `onprem.observability.tailscale.authKeyFile` to that file's path, and `onprem.observability.tailscale.tags` to the tags the key allows.
3. Run `just nixos-switch`.
4. From a device on the tailnet, open `https://` followed by the host's tailnet name and port 19999.

### Check

- The host appears in your tailnet's machine list with its tags.
- The dashboard loads over HTTPS from a tailnet device, and does not load from a device outside the tailnet.

The host trusts the tailnet interface, so every port on the host is reachable from your tailnet. Limit who reaches the host with your tailnet's access rules: allow the dashboard ports to the people who need them, and SSH to administrators only.

## Netdata Cloud

Netdata Cloud is Netdata's hosted service. A claimed host connects outbound to it, and you view the dashboard and receive alerts there. No inbound port is opened, which makes it the way to see the host from anywhere.

### Before you start

- A Netdata Cloud account and a space, and the claim token of that space.
- Outbound HTTPS from the host to Netdata Cloud.

### Steps

1. Put the claim token in a file on the host, readable by root only.
2. In the host file, set `onprem.observability.netdata.claimTokenFile` to that file's path.
3. Run `just nixos-switch`.
4. Open your space in Netdata Cloud. The host appears as a node.

### Check

- The node shows as live in your space.
- Its charts load in Netdata Cloud from a network that cannot reach the host.

By Netdata's design, metrics are stored on the host and pass through Netdata Cloud while you view them, and Netdata Cloud holds the node's metadata and alert history. Read Netdata's own terms against your data policy before you claim.

## Turn Netdata off

Set `onprem.observability.netdata.enable` to false and run `just nixos-switch`.

## Related

- [Netdata](/onprem/observability/netdata/): what the dashboard shows and what to watch.
- [Management plane](/onprem/networking/management-plane/): SSH, and why the dashboards stay off the network.
- [Customisation](/onprem/administer/customisation/#observability): the settings in one table.
