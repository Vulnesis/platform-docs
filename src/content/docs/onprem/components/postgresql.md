---
title: "PostgreSQL"
description: "The database the processors write and the VDB API reads: version, extensions, roles, connections, migrations, tuning, storage and backups."
order: 1
sources: ["onprem-k3s/deploy/cnpg/cluster.yaml", "onprem-k3s/deploy/cnpg/database.yaml", "onprem-k3s/versions.env", "onprem-k3s/scripts/db", "onprem-k3s/scripts/lib.sh", "onprem-k3s/schema/migrate.sh", "onprem-k3s/schema/migrations", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@7930d05"]
updated: "26 Dec 2026"
---
Postgres holds everything the API serves: vulnerability records from every source, package versions, scores, exploits and detection content, lifecycle data, and your organizations and their keys. The processors write it; the VDB API reads it and writes only organization data and scan results.

Set up in [install step 5](/onprem/install/5-provision/). Settings: [Customisation](/onprem/administer/customisation/#database). Access from outside: [Runtime traffic](/onprem/networking/runtime-traffic/).

## Contract

| Requirement | Value |
|---|---|
| Version | PostgreSQL 18 (the reference runs CloudNativePG's `postgresql:18.7-standard` image; the pinned version is in the fork's `versions.env`) |
| Extensions | `vector` (pgvector), `pg_trgm`, `pg_stat_statements`. They need superuser to create, so create them before migrating |
| Database | `vdb`, UTF-8, `en_US.utf8` collation |
| Schema | The versioned migrations in onprem-k3s `schema/migrations`, applied in order as the database owner. Apply each new migration file on upgrade; never edit an applied one. See [Migrations](#migrations) |
| Roles | an owner (migrations), a processor role (read and write), and an API role (read, and write to organization and scan data) |
| TLS | Required from clients outside the cluster; inside, `sslmode=require` |

The processors take one connection string, `DATABASE_URL`. The VDB API takes `DATABASE_URL_WRITE` (the primary), `DATABASE_URL_READ` (a replica or the primary) and `SAAS_DATABASE_URL` (organizations and keys; the same primary on a self-hosted install).

## Reference deployment

onprem-k3s runs a CloudNativePG cluster named `vdb`, with the processor and API roles managed by the operator and passwords generated on the host. `PG_INSTANCES=2` adds a streaming replica behind the read-only service. With `DB_ALLOW` set, the database is published on :5432 with a Let's Encrypt certificate at `db.<domain>` and `db-ro.<domain>`, so tools can connect with `sslmode=verify-full`.

A libpq client with a `~/.postgresql/root.crt` from another server, such as a cloud database's CA bundle, checks this certificate against it even with `sslmode=require`, and fails with "certificate verify failed". For connections to this database, set `PGSSLROOTCERT` to the cluster's CA, or to a path that does not exist.

## Connections

`PG_MAX_CONNECTIONS` sets the connection limit, 200 by default, with 3 kept for superusers. On NixOS set it in `onprem.extraConfig`. Before it applies anything, `just db deploy` weighs `PG_SHARED_BUFFERS` plus the connections times 32 MB of `work_mem` against `PG_MEMORY_LIMIT`:

| Case | Result |
|---|---|
| below 50 | refused |
| above 200 and over the memory limit, or with a memory size it cannot read | refused |
| above 75% of the memory limit | warned |

The default settings are warned about and apply. With them, 201 connections are refused, so raise `PG_MEMORY_LIMIT` in the same change. A new value restarts Postgres. With one instance the database is down during the restart, up to about 3 minutes.

## Migrations

Upgrades bring schema changes as new files in `schema/migrations`. `just up db` applies every file not yet applied, in order (on NixOS, `just nixos-switch` runs the same step), and records each one with its checksum. A file that changed after it was applied stops the run. `just db status` lists what is applied. See [Provision](/onprem/install/5-provision/#later-changes) and [Deployment paths](/onprem/get-started/deployment-paths/).

Migrations `0007` to `0010` make slow operations fast and change no data:

| Migration | What gets faster |
|---|---|
| `0007_dependency_child_index` | deleting an upload |
| `0008_suppression_application_finding_index` | deleting findings |
| `0009_package_and_date_indexes` | the API's package lookups, notably after a restart on a slow disk, and the search for recent CVEs without an EPSS score |
| `0010_finding_current_resolve_by_index` | finding the current version of a finding after findings are deleted or updated |

0007 to 0009 build indexes while the database keeps serving. If a build is interrupted, the next run stops and names the index to drop with `just db psql` before migrating again. 0010 stops without changing anything if its function was edited by hand in the database.

Migrations `0011` to `0013` change no existing data. `0011` replaces an index used to read findings that are not open, and builds it while the database keeps serving. `0012` and `0013` add storage for what a licence scan read and for cloud sweeps still being stored, which [the seed scrub](/onprem/install/6-seed/) empties as customer data. Those two stop after five seconds if they must wait for a lock: run `just up db` again.

## Tuning

The reference settings favour bulk writes from the processors over strict durability: `synchronous_commit` off, large WAL (`max_wal_size` 16 GB), 15-minute checkpoints, zstd WAL compression, `PG_MAX_CONNECTIONS` connections, up to 6 parallel workers, and just-in-time compilation (`jit`) off, because compiling large queries made some much slower. The `jit` setting takes effect without a restart. A crash can lose the last moments of processor writes, which the next run re-fetches; it does not corrupt data. Memory is set by `PG_SHARED_BUFFERS`, `PG_EFFECTIVE_CACHE_SIZE`, `PG_MEMORY_REQUEST` and `PG_MEMORY_LIMIT` (see [Hardware](/onprem/get-started/hardware/)).

A processor write statement is cancelled after 180 seconds. On slow storage, where runs end with "canceling statement due to statement timeout", raise it with `PROCESSORS_WRITE_STATEMENT_TIMEOUT` (`onprem.processors.writeStatementTimeout` on NixOS), for example `20min`.

Read queries have limits too. On slow storage, where summary-processor ends with "context deadline exceeded" on some statistics, multiply every read limit with `PROCESSORS_QUERY_TIMEOUT_SCALE` (`onprem.processors.queryTimeoutScale` on NixOS), a number from 1 to 20. On a data disk reading about 34 MB/s, a scale of 4 let summary-processor finish every statistic, in just under four hours.

Queries slower than 2 seconds are logged, and `pg_stat_statements` keeps the 10,000 most frequent statements, so slow routes can be traced to their queries.

## Storage and growth

A full database is about 1.2 TB and grows every day. The largest contributors are the daily score history (EPSS for every CVE, every day), package versions from the registry processors, and multi-source vulnerability records. A subset of processors grows proportionally less. Keep at least 30% free: vacuum and index rebuilds need room. In the reference deployment the volume is a local path under `DATA_DIR` (storage class `local-path`, set by `PG_STORAGE_CLASS`); its size label `PG_STORAGE` is not enforced, so Postgres can fill the disk. A new storage class applies only to volumes created after the change: the running database stays on its volume. See [Customisation](/onprem/administer/customisation/#database).

When the data disk is slow and a faster disk is too small for the whole database, a second tablespace on the faster disk, capped at a fixed size, can hold the most-read tables: see [Fast tablespace](/onprem/administer/fast-tablespace/).

## Seeding and backups

- **Seeding.** Seeding isn't available yet. Contact us before you plan an installation that needs existing data. Seeding copies every table from an existing vdb database instead of waiting for the processors ([Administrator tools](/onprem/administer/administrator-tools/), step 2). Processors stay suspended while it runs. The ingest ends with a scrub that removes the source's customer data (organizations, members, findings, uploads, private repositories) in one checked transaction. Fields made for e-mail addresses are emptied, part of them before that in committed batches. Addresses inside texts, raw records and public keys stay, so treat the copy as holding personal data. The ingest refuses to start while an organization with an issued key exists, and the scrub refuses a database that holds organizations issued on your host.
- **Backups.** Off by default. [Back up and restore Postgres](/onprem/administer/backups/) turns on WAL archiving and scheduled base backups to an S3-compatible store. Keep the generated credentials (database roles, object store keys, `JWT_SECRET`, `AUTH_LOCAL_KEY`) with the backups: a new `AUTH_LOCAL_KEY` invalidates every issued API key.
