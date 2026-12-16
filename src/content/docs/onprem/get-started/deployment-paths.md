---
title: "Deployment paths"
description: "Deploy with your own fork of onprem-k3s, which you must customise, or run the images in your own orchestration from their contracts."
order: 3
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md", "onprem-k3s/config/example.env", "onprem-k3s/scripts/processors"]
checked: ["onprem-k3s@b85ba2a7"]
updated: "16 Dec 2026"
---
## Path 1: fork onprem-k3s

onprem-k3s is the reference deployment: one host running k3s, CloudNativePG, Garage, cert-manager, the VDB API behind the Gateway API, and one CronJob per processor. It builds nothing; it pulls the images and renders Kubernetes objects from your settings and `processors.json`. Its operator manual covers installation step by step. Fork it: your host files and settings live in the fork, and the defaults are not a working deployment.

### What every fork must change

| Setting | Where (NixOS / other Linux) | Why |
|---|---|---|
| Host, operator user and SSH keys | `hosts/<name>.nix` / `config/<name>.env` | One file per host; copy the example |
| Domain and names | `onprem.domain` / `DOMAIN`, `API_HOSTNAME`, `DB_HOSTNAME` | Your own domain. Vulnesis zones are refused |
| TLS | `onprem.api.tls` / `TLS` (`acme`, `selfsigned`, `none`) | `acme` needs :80 reachable from the internet |
| Who reaches the API and Postgres | `api.httpAllow`, `db.allow` / `HTTP_ALLOW`, `DB_ALLOW` | Postgres is closed by default |
| Data disks | `dataDir`, `GARAGE_DIR` | Postgres needs 2 TB or more; see [Hardware](/onprem/get-started/hardware/) |
| Postgres memory and replicas | `PG_SHARED_BUFFERS`, `PG_EFFECTIVE_CACHE_SIZE`, `PG_MEMORY_*`, `PG_INSTANCES` | Match the host |
| Registry credential | `REGISTRY_USERNAME`, and `REGISTRY_PASSWORD` in the secrets file | See [Access](/onprem/get-started/access/) |
| Image versions | `VDB_API_TAG`, `PROCESSORS_TAG` | Pin to commits for repeatable deployments; `main` follows releases |
| Processor selection | `onprem.processors.disabled` / `PROCESSORS_DISABLED` | Space-separated task names not to schedule |
| Processor schedules | `onprem.processors.schedules` / `PROCESSORS_SCHEDULES` | Your own cron for named tasks, `TASK=CRON` separated by semicolons; the rest keep the published schedule |
| Processor budget | `PROCESSORS_CPU`, `PROCESSORS_MEMORY` | A quota for all processor pods together; runs that do not fit wait |
| Source credentials | the secrets file (`secrets.tsv` lists every key) | A task missing a required key is applied suspended |
| AI | `processors.ai.*` / `AI_GATEWAY_URL`, `SYSTEMONE_URL`, `EMBED_URL` and their companions, and keys | Optional; see [AI](/onprem/components/ai/) |

Every option and its default is in the fork's `config/example.env` and `nix/modules/default.nix`; the component versions are in `versions.env`. Those files are authoritative for your release.

### What the fork does not offer yet

- **Per-task resources.** CronJobs take CPU and memory from `processors.json` as published. To give a task more memory, change the fork's processor rendering (`scripts/processors`) and keep that change when you merge upstream releases. Schedules need no fork change: set `PROCESSORS_SCHEDULES`.
- **Backups.** No database or object store backup is configured. Add one (CloudNativePG's backup to an S3 bucket you control, or your own tooling) before you rely on the data.
- **More than one host.** The reference is single-node.

Once the stack is up, [Administrator tools](/onprem/administer/administrator-tools/) lists the commands for secrets, seeding, organizations, keys, processors and AI models in order.

### Keeping the fork current

Merge onprem-k3s releases into your fork, then `just nixos-switch` (NixOS) or `just up` (other Linux). With `PROCESSORS_TAG=main` the processors follow new releases on their own (every 6 hours on NixOS, or on `just proc apply`); a pinned tag changes only when you change it. Schema changes arrive as new migration files and are applied by `just up db`.

## Path 2: run the images yourself

Any orchestrator that runs containers on a schedule works: Kubernetes you already operate, Nomad, or systemd timers. You provide:

1. A Postgres 18 database with the `vector`, `pg_trgm` and `pg_stat_statements` extensions, a writer role for processors and a role for the API, migrated with the schema migrations from onprem-k3s. See [PostgreSQL](/onprem/components/postgresql/).
2. An S3-compatible bucket with one key for processors and one for the API. See [Object store](/onprem/components/object-store/).
3. The VDB API as a long-running service behind your TLS. See [VDB API](/onprem/components/vdb-api/).
4. Each processor you choose, run from `processors.json` on a schedule. See [Processors](/onprem/components/processors/).

You still need the schema migrations and `secrets.tsv` from onprem-k3s: they are the record of what the images expect. Read `processors.json` at your pinned commit on every upgrade, since tasks, images, resources and credential keys change between releases.
