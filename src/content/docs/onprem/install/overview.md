---
title: "Install the self-hosted data platform"
nav: "Overview"
description: "The eight steps from an empty machine to a checked install: who does each one, what it depends on, and what done means."
order: 1
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/docs/administrator-tools.md"]
checked: ["onprem-k3s@5077a5a"]
updated: "25 Dec 2026"
---
The install is eight steps, run in order from a workstation against one host. Each step page has the same parts: **Before you start**, **Steps**, **Check**, and **Next**.

## The steps

| Step | Who | Depends on |
|---|---|---|
| [1. Clone and review the repository](/onprem/install/1-repository/) | you; a Vulnesis admin grants fork rights | your GitHub handles sent to Vulnesis |
| [2. Customise for your site](/onprem/install/2-customise/) | you | write access to your own fork |
| [3. Get registry access](/onprem/install/3-registry/) | a Vulnesis admin provisions the key; you set it | the [Self-hosted licence](/onprem/get-started/access/) |
| [4. Prepare the hardware and NixOS host](/onprem/install/4-host/) | you | a machine that meets [Hardware](/onprem/get-started/hardware/) |
| [5. Provision the cluster](/onprem/install/5-provision/) | you | steps 2, 3 and 4 |
| [6. Seed the data](/onprem/install/6-seed/) (not available yet) | a Vulnesis admin, with you | step 5, and no organization created yet |
| [7. Create your organization and keys](/onprem/install/7-organisation/) | you | step 6 finished or skipped |
| [8. DNS, credentials and checks](/onprem/install/8-dns-and-checks/) | you | control of your DNS zone, optionally with the [Terraform sample](/onprem/networking/dns-terraform/) |

Seeding isn't available yet. Contact us before you plan an installation that needs existing data. Step 6 is the only step that cannot be done later. It replaces the database contents and takes up to 5 hours on NVMe, 35 hours on SSD and 80 hours on spinning disks. The alternative is to [backfill with the processors](/onprem/install/backfill/).

## Conventions

- Commands are `just` recipes run on your workstation, inside your clone of the repository.
- `HOST` is the name you give the host. It is the name of your host file and your SSH alias. Set it once with `export HOST=vdb1`; these pages use `vdb1`.
- `HOST_ADDRESS` stands for the host's address on your network.
- Settings are written as `onprem.x` (NixOS host file) / `X` (config file on other Linux). [Customisation](/onprem/administer/customisation/) lists every one.

The steps describe a NixOS host, which the reference deployment builds from a Nix flake. Any other Linux distribution with systemd also works; steps 4 and 5 each end with the commands for that path.

## Done means

- `just verify` passes every layer: host, database, object store, API and processors.
- `/health` and `/ready` on your API name both return 200.
- A request signed with one of your organization keys returns data.
- `just proc status` shows no task suspended for a credential you meant to supply.

After that, [Stability and production readiness](/onprem/install/readiness/) covers the soak period, backups and added capacity.

## Related

- [Networking](/onprem/networking/overview/): ports, DNS, and the management and break-glass paths.
- [Observability](/onprem/observability/overview/): Netdata for the host, Headlamp for the cluster.
- [Administrator tools](/onprem/administer/administrator-tools/): every command in full.
