---
title: "1. Clone and review the repository"
nav: "1. Repository"
description: "Get fork rights to the private onprem-k3s repository, fork it, install the workstation tools and review what it deploys."
order: 2
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@5077a5a"]
updated: "26 Dec 2026"
---
onprem-k3s is the reference deployment. It holds the host configuration, the deployment recipes and the schema migrations. Your host's settings live in your own fork of it.

## Before you start

- A GitHub account for each administrator.
- The [Self-hosted licence](/onprem/get-started/access/) on your Vulnesis organization.
- A workstation with `git`, `just`, `ssh`, `rsync`, `python3`, `jq`, `envsubst` and `openssl`, and an SSH key pair (ed25519).

## Steps

1. Send your Vulnesis admin the GitHub handle of each person who needs the repository. `Vulnesis/onprem-k3s` is private, and the admin gives each handle the right to read and fork it.
2. Fork it into your own organization. The fork is private and is your fork for everything that follows.
3. Clone your fork to the workstation. Keep `Vulnesis/onprem-k3s` as a second remote named `upstream`, so you can merge releases.
4. Read these files before changing anything:

| File | What it tells you |
|---|---|
| `README.md` | what the stack runs and what it leaves out |
| `docs/operator-manual.md` | the install and day-to-day procedures |
| `docs/administrator-tools.md` | the commands for secrets, organizations, keys and processors |
| `hosts/example.nix` | every value a NixOS host needs |
| `config/example.env` | the same values for other Linux hosts, with defaults |
| `secrets.tsv` | every credential the stack can use and which component receives it |
| `versions.env` | the pinned versions of the platform components, including the backup plugin, the mirror image and age |

5. Run `just test`. It runs the repository's offline checks on your workstation.

## Check

- `git remote -v` shows your fork as `origin` and `Vulnesis/onprem-k3s` as `upstream`.
- `just test` passes.

## Next

[2. Customise for your site](/onprem/install/2-customise/)
