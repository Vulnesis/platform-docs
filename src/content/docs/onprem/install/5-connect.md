---
title: "5. Connect with WireGuard"
nav: "5. Connect"
description: "Bring up the WireGuard tunnel from your workstation and open Headlamp, the web console for your install."
order: 6
sources: ["onprem-k3s/nix/modules/wireguard.nix", "onprem-k3s/nix/modules/observability.nix"]
checked: ["onprem-k3s@3934434"]
updated: "30 Dec 2026"
---
## Steps

1. Read the host's public key:

```bash
ssh vdb1 sudo wg show wg0 public-key
```

2. Save this as `/etc/wireguard/vdb1.conf` on your workstation:

```ini
[Interface]
PrivateKey = contents of ~/vdb1-wg.key
Address = 10.77.0.2/24

[Peer]
PublicKey = HOST_PUBLIC_KEY
Endpoint = HOST_ADDRESS:51820
AllowedIPs = 10.77.0.1/32
PersistentKeepalive = 25
```

3. Start the tunnel:

```bash
sudo wg-quick up vdb1
```

4. Open `http://10.77.0.1:8080`. Headlamp opens signed in. Its **Vulnesis** section runs the rest of your install.

To connect from outside your network, [forward UDP 51820 on your router](/onprem/networking/break-glass/#4-open-the-path-on-your-router) and use your public address as the `Endpoint`.

## Without WireGuard

`just headlamp` opens Headlamp through SSH and prints its login token. To keep WireGuard but require the token, set `onprem.observability.headlamp.wireguardAutoLogin = false`.

More: [WireGuard](/onprem/networking/break-glass/), [Headlamp](/onprem/observability/cluster/).

## Next

[6. Create your organization](/onprem/install/6-organisation/)
