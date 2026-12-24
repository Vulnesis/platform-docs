---
title: "6. Seed the data (optional)"
nav: "6. Seed the data"
description: "Not available yet. How a seed copies an existing database before your first organization, how long it takes by disk type, and what the scrub removes."
order: 7
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/docs/administrator-tools.md"]
checked: ["onprem-k3s@ecf41d1"]
updated: "25 Dec 2026"
---
**Seeding isn't available yet.** Contact us before you plan an installation that needs existing data. Without a seed, [the processors fill the database](/onprem/install/backfill/).

Seeding copies a full vulnerability database into yours, so the API answers with complete data as soon as the copy ends. A Vulnesis admin runs it with you.

**Seeding is destructive and is possible only at this stage.** It replaces the contents of the database, and it refuses to run once an organization exists. Decide now.

## How long it takes

| Data disk | Up to |
|---|---|
| NVMe | 5 hours |
| SSD | 35 hours |
| Spinning disks | 80 hours |

Write IOPS on the data disk is the limit. The data layout and the index rebuild are write-heavy, so more CPU or memory does not shorten it. [Hardware](/onprem/get-started/hardware/) covers disk choice.

## Before you start

- [Step 5](/onprem/install/5-provision/) is done and `just db status` shows the database healthy.
- No organization has been created.
- A Vulnesis admin has agreed a time and supplies the read-only source connection.
- Your host can open a connection to the source's address.

## Steps

1. Store the connection string from the Vulnesis admin as `DB_INGEST_SOURCE_URL` with `just secret-add`.
2. Run `just db-ingest start`. It runs on the host as a service, so you can disconnect. The processors are suspended while it runs.
3. Run `just db-ingest status` to follow it: tables done and failed, bytes copied and the last log lines. `just db-ingest stop` stops it; `just db-ingest start` then resumes with the remaining tables.
4. Let it finish. After the copy it rebuilds the indexes, removes the source's customer data, empties the addresses of people, and resets sequences and statistics, without further input. Every record is kept.
5. Run `just db-scrub dry-run` to review what the customer-data removal did. It changes nothing: it counts the addresses that an apply still empties in batches without emptying them. Only `just db-scrub apply`, which `just db-ingest finish` runs, empties them, and it does not finish while any remain.
6. Remove the `DB_INGEST_SOURCE_URL` line from the host's secrets file.

The processors stay suspended until you run `just proc apply` at [step 8](/onprem/install/8-dns-and-checks/).

[Administrator tools](/onprem/administer/administrator-tools/#2-seed-the-database-and-remove-the-sources-customer-data) lists exactly what the removal empties and what it keeps. The seeded database still contains personal data from public sources.

## Check

- `just db-ingest status` reports the ingest complete with no failed table.
- `just db-scrub dry-run` reports nothing left to remove.
- `just db status` shows the database healthy.

If the log says `SCRUB FAILED`, the batches that finished stay done, nothing else was changed, and the processors stay suspended. Fix the cause it names and run `just db-ingest finish`.

## Alternatives

Skip seeding and let the processors load the data: [Backfill with the processors](/onprem/install/backfill/). The database starts empty and fills over days, with no destructive step.

## Next

[7. Create your organization and keys](/onprem/install/7-organisation/)
