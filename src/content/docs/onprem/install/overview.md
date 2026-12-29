---
title: "Install the self-hosted data platform"
nav: "Overview"
description: "Seven short steps from an empty machine to a working install: one Nix host file, then Headlamp over WireGuard."
order: 1
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/hosts/example.nix"]
checked: ["onprem-k3s@3934434"]
updated: "30 Dec 2026"
---
You describe the host in one Nix file, install it with one command, and manage it from Headlamp in a browser.

## Steps

| Step | Result |
|---|---|
| [1. Prepare](/onprem/install/1-prepare/) | your fork, your workstation tools and a registry key |
| [2. Install NixOS](/onprem/install/2-host/) | a host you reach over SSH, with a data disk |
| [3. Write the host file](/onprem/install/3-configure/) | `hosts/vdb1.nix` |
| [4. Install the stack](/onprem/install/4-install/) | the database, object store, API and processors are running |
| [5. Connect with WireGuard](/onprem/install/5-connect/) | Headlamp opens in your browser |
| [6. Get your API key](/onprem/install/6-organisation/) | the key your clients send |
| [7. Go live](/onprem/install/7-go-live/) | DNS, certificates, source keys and checks |

## Before you start

- The [Self-hosted licence](/onprem/get-started/access/).
- A machine that meets [Hardware](/onprem/get-started/hardware/).
- A DNS zone you control.

## Conventions

- Commands are `just` recipes, run on your workstation inside your clone.
- `vdb1` is the host's name, its host file and its SSH alias. Run `export HOST=vdb1` once.
- `HOST_ADDRESS` is the host's address on your network.

## Other ways

| Instead of | Use |
|---|---|
| NixOS | [another Linux distribution](/onprem/install/other-linux/) |
| `main` images from `packages.vulnes.is` | [a release, a commit or your own mirror](/onprem/install/images/) |
| Filling an empty database | [seeding](/onprem/install/seed/), not available yet |
| onprem-k3s | [your own orchestration](/onprem/get-started/deployment-paths/) |

Once it runs, see [production readiness](/onprem/install/readiness/).
