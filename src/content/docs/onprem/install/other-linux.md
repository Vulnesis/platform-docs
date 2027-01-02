---
title: "Install on another Linux distribution"
nav: "Other Linux"
description: "Install without NixOS: one config file and just recipes. Headlamp, Beszel, Netdata and WireGuard settings are NixOS only."
order: 9
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/config/example.env"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
Any distribution with systemd works. Headlamp, Beszel, Netdata, WireGuard settings and the maintenance timers come with NixOS only, so here you manage the install with `just` recipes.

## Before you start

- [Step 1](/onprem/install/1-prepare/) is done.
- The data disk is mounted, and a user with sudo and your SSH key has the alias `vdb1`.

## Steps

1. Copy `config/example.env` to `config/vdb1.env` and fill it in. [Customisation](/onprem/administer/customisation/) lists every setting.
2. Install:

```bash
export HOST=vdb1
just host-install && just verify host
just up
```

3. Add the registry key as in [step 4](/onprem/install/4-install/).
4. Create your organization and key:

```bash
just org-add "Example Corp"
just org-key create ORG_UUID
```

5. [Go live](/onprem/install/7-go-live/), leaving out the Headlamp actions.

Organizations can also be declared as JSON in `ORGANIZATIONS_FILE`, then applied with `just up organizations`.

After a config change, run `just up` again.
