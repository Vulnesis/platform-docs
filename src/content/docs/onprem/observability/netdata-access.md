---
title: "Reach Netdata"
nav: "Netdata access"
description: "Turn on the Netdata dashboard, what its licence allows, and four ways to open it: an SSH tunnel, WireGuard, your tailnet, or Netdata Cloud."
order: 3
sources: ["onprem-k3s/nix/modules/observability.nix", "onprem-k3s/nix/modules/wireguard.nix", "onprem-k3s/scripts/netdata-dashboard", "onprem-k3s/justfile"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
[Netdata](/onprem/observability/netdata/) is off by default. This page turns it on with its web dashboard, whose licence is separate from Netdata's own and is not open source. For monitoring pages with no licence to accept, use [Beszel](/onprem/observability/beszel/).

## Quick start

On your workstation, in your onprem-k3s checkout, with `HOST` set to the host's SSH alias:

1. Run `just netdata-dashboard`. It shows the licence terms and asks whether your organization accepts them.
2. Type `yes`. The recipe turns the dashboard on in your host file, applies it to the host and checks that the dashboard answers.
3. Run `just netdata`, then open `http://localhost:19999`.

The host compiles Netdata in step 2, so allow for a wait. It took 17 minutes on a laptop with 8 build threads; a smaller or busy host takes longer. Netdata restarts at the end. The rest of the stack is applied again, as with any `just nixos-switch`.

Commit your host file afterwards if you keep it in version control. To go off-site or give several people access, [choose a mode](#choose-a-mode).

## The dashboard's licence

| Part | Licence | On your host |
|---|---|---|
| Netdata agent: collection, history, alerts, API | GPL-3.0 or later, open source | off until you turn it or its dashboard on |
| Netdata dashboard: the web pages | [Netdata Cloud UI License v1.0](https://app.netdata.cloud/LICENSE.txt) (NCUL1), not open source | off until you accept it |

Both are Netdata Inc.'s work. Vulnesis does not include the dashboard in onprem-k3s or in its images: your host downloads it when it builds. The licence is between your organization and Netdata Inc.

In short, the dashboard's licence:

- costs nothing, and covers use inside a company
- allows use only with Netdata's own components, such as the agent on this host or Netdata Cloud
- does not allow modifying, separating or reverse engineering it
- requires you to pass on the terms with any copy you give to someone else
- comes with no warranty

This is a summary, not legal advice. Read the [full terms](https://app.netdata.cloud/LICENSE.txt) before you accept them.

### Your options

| You want | Do this |
|---|---|
| The dashboard on the host | [Quick start](#quick-start), or [set it by hand](#set-it-by-hand) |
| Metrics in a browser without the dashboard on the host | [Netdata Cloud](#netdata-cloud), under Netdata's own terms for that service |
| Netdata's alerts only | leave the dashboard off, turn on `onprem.observability.netdata.notify`, and send [host alerts](/onprem/observability/alerts/) to your channels |
| Metrics in your own tools | turn on `onprem.observability.netdata.enable`, leave the dashboard off, and read Netdata's API, such as `/api/v1/allmetrics?format=prometheus`, on the host or through `just netdata` |
| No Netdata | [turn it off](#turn-netdata-off) |

### Set it by hand

1. Read the [terms](https://app.netdata.cloud/LICENSE.txt). The setting records that you accept them.
2. In the host file, set `onprem.observability.netdata.dashboard` to true.
3. Run `just nixos-switch`.

From a script, `just netdata-dashboard --accept-licence` does the same without asking. Use it only once someone who can accept the terms for your organization has done so.

### Check, or turn it off

| Command | Result |
|---|---|
| `just netdata-dashboard status` | says whether the setting is on and whether the host serves the dashboard. Changes nothing |
| `just netdata-dashboard off` | removes the dashboard. Collection, history and alerts continue |

### What the build needs

- Outbound HTTPS to `web.archive.org`, where the dashboard release is pinned, as well as the usual `cache.nixos.org` and `github.com`.
- A few gigabytes free on the system disk for build tools.

The host compiles Netdata because the public NixOS cache holds no builds of packages that are not open source. It compiles again when you merge an onprem-k3s release that moves to newer system packages.

### If it does not work

| You see | Meaning | Do this |
|---|---|---|
| "File does not exist, or is not accessible" at port 19999 | Netdata runs without the dashboard | [Quick start](#quick-start) |
| The recipe says the switch did not finish | the build failed, or took over an hour | `just nixos-status` shows the log. Run the recipe again once it is fixed |
| The build cannot download from `web.archive.org` | your egress rules block it | allow the host, then run the recipe again |
| The recipe says the host file already sets a dashboard option | the setting is written inside a block | change it there, then run `just nixos-switch` |

## Where Netdata listens

Netdata listens on port 19999 of the host's loopback address, and with WireGuard on also of the host's tunnel address. It has no login of its own and is never published on a LAN or public address. You reach it through a path that already authenticates you.

## Choose a mode

| Mode | Use it from | What is exposed | Who is authenticated by |
|---|---|---|---|
| [SSH tunnel](#ssh-tunnel) | your LAN or management network | nothing new; SSH on port 22 | your SSH key |
| [WireGuard](#wireguard) | off-site | one UDP port for WireGuard; the dashboard to your peers | your WireGuard key |
| [Tailscale](#tailscale) | any device on your tailnet | nothing on the LAN or internet | your tailnet's sign-in and access rules |
| [Netdata Cloud](#netdata-cloud) | anywhere, in a browser | no inbound port; the host connects outbound | your Netdata Cloud sign-in |

The first three need the [dashboard on](#quick-start). Netdata Cloud does not. Start with the SSH tunnel. Add WireGuard when administrators work off-site. Use WireGuard, Tailscale or Netdata Cloud when several people need the dashboard without SSH access to the host.

## SSH tunnel

### Before you start

- The [dashboard is on](#quick-start).
- Your SSH alias for the host works ([install step 2](/onprem/install/2-host/)).

### Steps

1. Run `just netdata`. It opens an SSH tunnel from port 19999 on your workstation to Netdata on the host, and holds it open.
2. Open `http://localhost:19999` in a browser.
3. Press Ctrl-C in the terminal to close the tunnel.

### Check

- The dashboard loads and its charts update each second.
- From another machine on the LAN, a request to port 19999 on the host's address gets no answer.

## WireGuard

With the [dashboard on](#quick-start), access over the tunnel is on by default when WireGuard is on. Every listed peer can open the dashboard at the host's tunnel address, without an SSH session, unless its entry sets `netdata` to false. The host firewall opens port 19999 on `wg0` only, and Netdata answers only the host itself and the peers allowed here. The dashboard has no sign-in, so set `netdata = false` for a peer that should not read the host's metrics, such as a device added only for SSH:

```nix
onprem.wireguard.peers = [
  { name = "laptop"; publicKey = "..."; allowedIPs = [ "10.77.0.2/32" ]; }
  { name = "phone"; publicKey = "..."; allowedIPs = [ "10.77.0.3/32" ]; netdata = false; }
];
```

`netdata` is true by default and applies at the next `just nixos-switch`. A peer you add by hand with `wg set` has the tunnel at once, but Netdata refuses it until it is listed in the host file and switched.

The setting also holds for Netdata through the [Access Broker](/onprem/networking/access-broker/). It closes Netdata only: a peer that [Headlamp signs in without its token](/onprem/observability/cluster/#without-the-token-over-wireguard) is a cluster administrator and can still reach the host's metrics through the cluster.

### Before you start

- WireGuard is enabled on the host and your peer connects ([Break-glass access](/onprem/networking/break-glass/)).
- Each peer's `allowedIPs` entry is `/32` or `/128` (a single address), or an IPv4 `/24`. Netdata allows no other prefix through.

### Steps

1. Bring the WireGuard tunnel up on your workstation.
2. Open `http://10.77.0.1:19999`, using your `onprem.wireguard.address` if you changed it.

### Check

- `sudo wg show wg0` on the host shows a recent handshake for your peer.
- The dashboard loads.
- From another machine on the LAN, a request to port 19999 on the host's address gets no answer.

To keep the dashboard off the tunnel for every peer, set `onprem.observability.netdata.wireguard` to false and run `just nixos-switch`. Peers then open it with `just netdata`, with the SSH alias's `HostName` set to the host's tunnel address. The Access Broker has its own switch, `onprem.accessBroker.netdata.enable`, which follows this setting unless your host file sets it: set true there, it keeps the broker's way open.

## Tailscale

With Tailscale enabled, the host joins your own tailnet and publishes Netdata there over HTTPS. The [dashboard must be on](#quick-start). No SSH tunnel is needed, and anyone your tailnet's access rules admit can open it.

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

Netdata Cloud is Netdata's hosted service. A claimed host connects outbound to it, and you view the dashboard and receive alerts there. The dashboard comes from Netdata Cloud, so the host does not need its own. No inbound port is opened, which makes it the way to see the host from anywhere.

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

Remove what turns it on, or set `onprem.observability.netdata.enable` to false, and run `just nixos-switch`.

## Related

- [Netdata](/onprem/observability/netdata/): what the dashboard shows and what to watch.
- [Management plane](/onprem/networking/management-plane/): SSH, and why the dashboards stay off the network.
- [Customisation](/onprem/administer/customisation/#observability): the settings in one table.
