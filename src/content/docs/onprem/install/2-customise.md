---
title: "2. Customise for your site"
nav: "2. Customise"
description: "Create your host file, set the required values, choose the optional features, and record your changes in your own fork."
order: 3
sources: ["onprem-k3s/hosts/example.nix", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/nix/modules/default.nix"]
checked: ["onprem-k3s@a194b46"]
updated: "27 Dec 2026"
---
Everything specific to your site goes in one host file. The shared files stay as upstream wrote them.

## Before you start

- Write access to your own fork ([step 1](/onprem/install/1-repository/)).
- Decided: the host's name, your DNS domain, who logs in, and how the API gets its certificate.

## Steps

1. Copy `hosts/example.nix` to `hosts/vdb1.nix`. The file name is the host's name, which is also `HOST` and your SSH alias.
2. Set the required values:

| Value | Setting | Notes |
|---|---|---|
| Host name | `onprem.hostName` | lowercase letters, digits and `-`. Fixed once data exists |
| Domain | `onprem.domain` | your own. The API and database names default to `api.`, `db.` and `db-ro.` under it |
| Operator login | `onprem.operator.user`, `onprem.operator.keys` | the SSH public keys are the only way in: password and root logins are off |
| Certificate | `onprem.api.tls`, `onprem.api.acmeEmail` | `acme` (Let's Encrypt, which validates through your [DNS records](/onprem/networking/dns-terraform/#lets-encrypt-validation)), `selfsigned` or `none` |
| Who reaches the API | `onprem.api.httpAllow` | `any`, or address ranges. `acme` needs `any`, unless it [validates by DNS](/onprem/networking/dns-terraform/#validation-by-dns) |
| Data disk | `fileSystems."/srv/onprem"`, `onprem.dataDir` | the device path is filled in at [step 4](/onprem/install/4-host/), once the host exists |

3. Leave `onprem.images.registryUsername` for [step 3](/onprem/install/3-registry/), which supplies the organization UUID.
4. Choose the optional features. Each is off, or at its default, until you set it:

| Feature | Setting | Details |
|---|---|---|
| WireGuard for remote administration | `onprem.wireguard.enable` | [Break-glass access](/onprem/networking/break-glass/) |
| Tailscale for the dashboards | `onprem.observability.tailscale.enable` | [Observability](/onprem/observability/overview/) |
| IPv6 (dual stack) | `onprem.ipv6` | fixed when the cluster is created; see [Networking](/onprem/networking/overview/) |
| Postgres reachable from outside | `onprem.db.allow` | [Runtime traffic](/onprem/networking/runtime-traffic/) |
| Read replica, Postgres memory, volume sizes | `onprem.extraConfig` | [Customisation](/onprem/administer/customisation/#database) |
| Which processors run, and when | `onprem.processors.disabled`, `onprem.processors.schedules` | [Processors](/onprem/components/processors/) |
| A gateway for AI clients | `onprem.aiFirewall.enable` | [AI Firewall](/onprem/components/ai-firewall/) |
| Your own AI endpoints | `onprem.processors.ai.*` | [AI](/onprem/components/ai/) |
| Sandbox for AI proof-of-concept sessions | `onprem.sandbox.enable` | [Sandbox](/onprem/components/sandbox/) |

5. Commit the host file to your fork. Host files are git-ignored, so add it with `git add -f hosts/vdb1.nix`. Credentials never go in this file; they go in the host's secrets file at [step 5](/onprem/install/5-provision/).
6. Keep a short record in your fork of each customisation and why you made it.

[Customisation](/onprem/administer/customisation/) lists every setting, its default, and how to switch each optional feature on and off.

## Keep site changes separate

Put site values only in your host file. When you change a shared file, such as a recipe, a module or a manifest, decide which kind of change it is:

- **Specific to your site**: keep it in your fork and record it, so you can carry it through each upstream merge.
- **Useful to every install**: open a pull request to `Vulnesis/onprem-k3s`. Once merged upstream, your fork no longer carries the difference.

## Check

- `git status` shows the host file committed. Steps 3 and 4 add the registry username and the data disk.
- `just test` passes.
- The host file holds no password, token or private key.

## Other Linux

Copy `config/example.env` to `config/vdb1.env` and set the same values under their variable names. Commit it the same way.

## Next

[3. Get registry access](/onprem/install/3-registry/)
