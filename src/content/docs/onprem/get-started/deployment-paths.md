---
title: "Deployment paths"
description: "Deploy with your own fork of onprem-k3s, which you must customise, or run the images in your own orchestration from their contracts."
order: 3
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/config/example.env", "onprem-k3s/scripts/processors"]
checked: ["onprem-k3s@a194b46"]
updated: "26 Dec 2026"
---
## Path 1: fork onprem-k3s

onprem-k3s is the reference deployment: one host running k3s, CloudNativePG, Garage, cert-manager, the VDB API behind the Gateway API, and one CronJob per processor. It builds nothing; it pulls the images and renders Kubernetes objects from your settings and `processors.json`. Its operator manual covers installation step by step. Fork it: your host files and settings live in the fork, and the defaults are not a working deployment.

### What every fork must change

Your host name, operator keys, domain, certificate mode, access ranges, data disk, registry credential and processor selection. [Install step 2](/onprem/install/2-customise/) lists the required values, and [Customisation](/onprem/administer/customisation/) lists every setting with its default and how to switch each optional feature.

The [install guide](/onprem/install/overview/) takes this path from an empty machine to a checked install in eight steps.

### What you add yourself

- **Per-task resources.** CronJobs take CPU and memory from `processors.json` as published. To give a task more memory, change the fork's processor rendering (`scripts/processors`) and keep that change when you merge upstream releases. Schedules need no fork change: set `PROCESSORS_SCHEDULES`.
- **Backups.** [Postgres backups](/onprem/administer/backups/) are built in and off by default; turn them on before you rely on the data. The object store is not backed up; see [Stability and production readiness](/onprem/install/readiness/).
- **More than one host.** The reference is single-node.

Once the stack is up, [Administrator tools](/onprem/administer/administrator-tools/) lists the commands for secrets, organizations, keys, processors and AI models in order.

### Keeping the fork current

Merge onprem-k3s releases into your fork, then `just nixos-switch` (NixOS) or `just up` (other Linux). With `PROCESSORS_TAG=main` the processors follow new releases on their own (every 6 hours on NixOS, or on `just proc apply`); a pinned tag changes only when you change it. Schema changes arrive as new migration files and are applied by `just up db` (see [Migrations](/onprem/components/postgresql/#migrations)).

## Path 2: run the images yourself

Any orchestrator that runs containers on a schedule works: Kubernetes you already operate, Nomad, or systemd timers. You provide:

1. A Postgres 18 database with the `vector`, `pg_trgm` and `pg_stat_statements` extensions, a writer role for processors and a role for the API, migrated with the schema migrations from onprem-k3s. See [PostgreSQL](/onprem/components/postgresql/).
2. An S3-compatible bucket with one key for processors and one for the API. See [Object store](/onprem/components/object-store/).
3. The VDB API as a long-running service behind your TLS. See [VDB API](/onprem/components/vdb-api/).
4. Each processor you choose, run from `processors.json` on a schedule. See [Processors](/onprem/components/processors/).

You still need the schema migrations and `secrets.tsv` from onprem-k3s: they are the record of what the images expect. Read `processors.json` at your pinned commit on every upgrade, since tasks, images, resources and credential keys change between releases.
