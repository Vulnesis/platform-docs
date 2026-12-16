---
title: "1. Clone and review the repository"
nav: "1. Repository"
description: "Get access to the private onprem-k3s repository, make your own copy, install the workstation tools and review what it deploys."
order: 2
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@a194b46"]
updated: "17 Dec 2026"
---
onprem-k3s is the reference deployment. It holds the host configuration, the deployment recipes and the schema migrations. Your host's settings live in your own copy of it.

## Before you start

- A GitHub account for each administrator.
- The [Self-hosted licence](/onprem/get-started/access/) on your Vulnesis organization.
- A workstation with `git`, `just`, `ssh`, `rsync`, `python3`, `jq`, `envsubst` and `openssl`, and an SSH key pair (ed25519).

## Steps

1. Send your Vulnesis admin the GitHub handle of each person who needs the repository. `Vulnesis/onprem-k3s` is private, and the admin grants each handle read access.
2. Make your own private copy. Fork it, or create an empty private repository in your organization and push a clone to it.
3. Clone your copy to the workstation. Keep `Vulnesis/onprem-k3s` as a second remote named `upstream`, so you can merge releases.
4. Read these files before changing anything:

| File | What it tells you |
|---|---|
| `README.md` | what the stack runs and what it leaves out |
| `docs/operator-manual.md` | the install and day-to-day procedures |
| `docs/administrator-tools.md` | the commands for secrets, organizations, keys and processors |
| `hosts/example.nix` | every value a NixOS host needs |
| `config/example.env` | the same values for other Linux hosts, with defaults |
| `secrets.tsv` | every credential the stack can use and which component receives it |
| `versions.env` | the pinned versions of k3s, CloudNativePG, Postgres, cert-manager and Garage |

5. Run `just test`. It runs the repository's offline checks on your workstation.

## Check

- `git remote -v` shows your copy as `origin` and `Vulnesis/onprem-k3s` as `upstream`.
- `just test` passes.

## Next

[2. Customise for your site](/onprem/install/2-customise/)
