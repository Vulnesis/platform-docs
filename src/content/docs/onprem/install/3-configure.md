---
title: "3. Write the host file"
nav: "3. Host file"
description: "One Nix file holds your site's settings: name, operator key, domain, certificate, registry login, organization, WireGuard and data disk."
order: 4
sources: ["onprem-k3s/hosts/example.nix", "onprem-k3s/nix/modules/default.nix", "onprem-k3s/nix/modules/wireguard.nix"]
checked: ["onprem-k3s@3934434"]
updated: "30 Dec 2026"
---
## Steps

1. Make your workstation's WireGuard key pair. The command prints the public key.

```bash
(umask 077; wg genkey > ~/vdb1-wg.key); wg pubkey < ~/vdb1-wg.key
```

2. Write `hosts/vdb1.nix`:

```nix
{ ... }:
{
  onprem = {
    hostName = "vdb1";
    operator.keys = [ "ssh-ed25519 AAAA... you@workstation" ];
    domain = "example.com";                      # gives api., db. and db-ro.
    api.acmeEmail = "ops@example.com";           # Let's Encrypt
    images.registryUsername = "YOUR_ORG_UUID";
    organizations."Example Corp" = { };          # made with an API key

    wireguard = {
      enable = true;
      peers = [
        { name = "you"; publicKey = "YOUR_PUBLIC_KEY"; allowedIPs = [ "10.77.0.2/32" ]; }
      ];
    };
  };

  fileSystems."/srv/onprem" = {
    device = "/dev/disk/by-label/onprem";
    fsType = "btrfs";
    options = [ "noatime" ];
  };
}
```

3. Commit it. Host files are git-ignored, and they hold no secret.

```bash
git add -f hosts/vdb1.nix && git commit -m "add vdb1"
```

> [!CAREFUL] A WireGuard peer is a cluster administrator
> Peers open Headlamp with no login token. List only machines for which that is right.

## WireGuard is recommended

It is optional: remove the `wireguard` block to turn it off. We do not recommend that. Other remote access is less secure, has more overhead and takes more setup.

## Options

Add any of these now or later, then run `just nixos-switch`.

| To | See |
|---|---|
| change who reaches the API, or how it gets certificates | [DNS and certificates](/onprem/networking/dns-terraform/#lets-encrypt-validation) |
| add the package or AI firewall | [Package Firewall](/onprem/components/package-firewall/), [AI Firewall](/onprem/components/ai-firewall/) |
| use your own AI endpoints | [AI](/onprem/components/ai/) |
| choose processors and schedules | [Processors](/onprem/components/processors/) |
| back up the database | [Backups](/onprem/administer/backups/) |
| publish without opening a port | [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/) |
| use Tailscale, IPv6 or anything else | [Customisation](/onprem/administer/customisation/) |

## Keep site changes separate

Put site values only in your host file. If you change a shared file, record it in your fork, or send it upstream as a pull request.

## Next

[4. Install the stack](/onprem/install/4-install/)
