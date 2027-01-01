---
title: "Break-glass access with WireGuard"
nav: "Break-glass access"
description: "Reach the host from off-site over WireGuard: host and peer settings, IPv4 port forwarding and IPv6 firewall rules on your router, checks and recovery."
order: 7
sources: ["onprem-k3s/nix/modules/wireguard.nix", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@d1c0cf9"]
updated: "02 Jan 2027"
---
WireGuard gives an administrator a private path to the host's SSH, status page and Netdata dashboard from anywhere. It is the break-glass route when you are off-site or the usual management network is unavailable, and the recommended route across a WAN. One UDP port is exposed; SSH is not.

The host listens. Each administrator's workstation is a peer that dials in. A peer can change networks and the tunnel follows it.

## Before you start

- The host is installed, or you are preparing its host file before [install step 4](/onprem/install/4-install/).
- WireGuard is installed on each administrator's workstation.
- You can change the router or firewall in front of the host.

## Values used on this page

| Placeholder | Meaning | Example |
|---|---|---|
| `HOST_TUNNEL_IP` | the host's address inside the tunnel | `10.77.0.1` |
| `PEER_TUNNEL_IP` | one peer's address inside the tunnel | `10.77.0.2` |
| `HOST_LAN_IP` | the host's address on your LAN | `192.0.2.10` |
| `ROUTER_WAN_IP` | your router's public IPv4 address | `198.51.100.7` |
| `HOST_IPV6` | the host's global IPv6 address | `2001:db8::10` |
| `ENDPOINT_NAME` | a DNS name for the endpoint | `wg.example.com` |
| `HOST_PUBLIC_KEY`, `PEER_PUBLIC_KEY` | WireGuard public keys | |

## 1. Create a key pair on each peer

On each workstation, generate a WireGuard private key and derive its public key. The private key stays on the workstation. Send only the public key to whoever edits the host file.

## 2. Enable WireGuard on the host

Set these in the host file, then run `just nixos-switch`.

| Setting | Default | Meaning |
|---|---|---|
| `onprem.wireguard.enable` | off | turns the tunnel interface `wg0` on and opens the UDP port in the host firewall |
| `onprem.wireguard.address` | `10.77.0.1/24` | the host's tunnel address and the tunnel subnet |
| `onprem.wireguard.listenPort` | `51820` | the UDP port |
| `onprem.wireguard.privateKeyFile` | `/var/lib/wireguard/wg0.key` | the host's private key, generated on first start; it never leaves the host |
| `onprem.wireguard.peers` | none | one entry per administrator: `name`, `publicKey` (`PEER_PUBLIC_KEY`) and `allowedIPs` (`PEER_TUNNEL_IP/32`); `netdata = false` [keeps a peer off Netdata](/onprem/observability/netdata-access/#wireguard) |

Choose a tunnel subnet that does not overlap your LAN, the peers' networks, or the cluster ranges `10.42.0.0/16` and `10.43.0.0/16`.

Read the host's public key with `sudo wg show wg0 public-key` on the host. Peers need it.

A peer reaches SSH on port 22, the API ports when `onprem.api.httpAllow` admits it, the [status page](/onprem/observability/status-access/#wireguard) on port 8090, the [Netdata dashboard](/onprem/observability/netdata-access/#wireguard) on port 19999, [Headlamp](/onprem/observability/cluster/#headlamp) on port 8080, which [opens without a login token](/onprem/observability/cluster/#without-the-token-over-wireguard) unless you turn that off, and, when you [turn it on](/onprem/components/notifications/#send-from-a-wireguard-peer), the notification service on port 8091, which asks for its token. The Kubernetes API stays behind SSH.

To turn WireGuard off, set `onprem.wireguard.enable` to false and run `just nixos-switch`. To revoke one administrator, remove their peer entry and switch.

## 3. Configure each peer

| Section | Field | Value |
|---|---|---|
| Interface | `PrivateKey` | the peer's own private key |
| Interface | `Address` | `PEER_TUNNEL_IP/24` |
| Peer | `PublicKey` | `HOST_PUBLIC_KEY` |
| Peer | `Endpoint` | `ROUTER_WAN_IP:51820`, `ENDPOINT_NAME:51820`, or `[HOST_IPV6]:51820` |
| Peer | `AllowedIPs` | `HOST_TUNNEL_IP/32` |
| Peer | `PersistentKeepalive` | `25` |

- `AllowedIPs` set to the host's tunnel address sends only traffic for the host through the tunnel. The rest of the workstation's traffic is unaffected. To use a service the host keeps on its [own network only](/onprem/networking/dns/#internal-only-installs), add the host's LAN address too, such as `192.168.1.10/32`.
- `PersistentKeepalive` keeps the path open when the peer is behind NAT.
- An IPv6 endpoint is written in square brackets.

Then point your SSH alias at the tunnel: set `HostName` to `HOST_TUNNEL_IP`. Every `just` recipe now runs through WireGuard.

## 4. Open the path on your router

The WireGuard port must reach the host from the internet. What that takes depends on the address family.

### IPv4: NAT port forward

1. Give the host a fixed LAN address: a static address or a DHCP reservation for `HOST_LAN_IP`.
2. Add a port forward on the router: protocol UDP, external port 51820, to `HOST_LAN_IP` port 51820.
3. If the router has a separate inbound firewall, allow UDP 51820 on the WAN side.
4. Use `ROUTER_WAN_IP:51820` as the peers' endpoint.

If your provider changes the router's public address, register a dynamic-DNS name and use `ENDPOINT_NAME:51820`. WireGuard resolves the name when the tunnel starts, so restart the tunnel after the address changes.

Carrier-grade NAT prevents an IPv4 port forward: the router's WAN address is then not a public address, and inbound connections never arrive. Use IPv6, or ask your provider for a public IPv4 address. Clients of the API and the database can use a [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/) instead, which needs no inbound port.

### IPv6: firewall rule

IPv6 has no NAT, so nothing is forwarded. The router's firewall blocks inbound connections until you allow them.

1. Give the host a stable global address: a fixed interface identifier or a DHCPv6 reservation for `HOST_IPV6`.
2. Add a firewall rule on the router: allow inbound UDP, destination `HOST_IPV6`, destination port 51820. Allow that port to that address only.
3. Use `[HOST_IPV6]:51820` as the peers' endpoint.

If your provider changes your IPv6 prefix, the host's address changes with it. Use a dynamic-DNS name with an AAAA record as the endpoint, and update the firewall rule's destination when the prefix changes. Some routers let a rule match the interface identifier alone, which survives a prefix change.

The peer needs IPv6 connectivity to use an IPv6 endpoint.

## Check

1. On the peer, bring the tunnel up.
2. On the host, run `sudo wg show wg0`. The peer shows a recent handshake and both transfer counters rise.
3. On the peer, run `ssh vdb1`. It connects to `HOST_TUNNEL_IP`.
4. Run `just verify host` through the tunnel.

| Symptom | Likely cause |
|---|---|
| No handshake | wrong public key on either side, the port not forwarded or allowed on the router, or the endpoint address wrong |
| No handshake on IPv4, the forward is correct | the router is behind carrier-grade NAT |
| Handshake, but SSH does not connect | `AllowedIPs` on one side does not match the other side's tunnel address, or the tunnel subnet overlaps a local network |
| Connects, then stalls on large transfers | the path has a smaller MTU: set the peer's MTU to 1380, then 1280 |
| Worked, then stopped after an address change | the endpoint name was resolved at start: restart the tunnel |

## When the tunnel is down

1. Use the management network: SSH to `HOST_LAN_IP` from the LAN.
2. Use the machine's console, physical or through your hypervisor. Log in with the user you created in the NixOS installer; the operator account has no password.
3. If a configuration change caused the loss, run `sudo nixos-rebuild switch --rollback` on the host's console to return to the previous configuration.
4. Check the host file on the host, correct it, and rebuild.

Test the local console path before you rely on the install, and keep its credentials where the on-call administrator can reach them.

## Key hygiene

- One key pair per administrator and per device. Never share a private key.
- Remove a peer entry to revoke access. No other peer is affected.
- The host's private key is generated on the host and stays there. A reinstalled host has a new public key: update every peer.

## Related

- [Management plane](/onprem/networking/management-plane/): SSH and the dashboards the tunnel carries.
- [Status page access](/onprem/observability/status-access/#wireguard): opening the status page over the tunnel.
- [Netdata access](/onprem/observability/netdata-access/#wireguard): opening the dashboard over the tunnel.
- [DNS](/onprem/networking/dns/#management): naming the endpoint.
- [DNS records with Terraform](/onprem/networking/dns-terraform/): managing a zone's records from your workstation.
- [Customisation](/onprem/administer/customisation/#remote-access): the settings in one table.
