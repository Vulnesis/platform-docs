---
title: "6. Seed the data (optional)"
nav: "6. Seed the data"
description: "Not available yet. How a seed copies an existing database before your first organization, how long it takes by disk type, and what the scrub removes."
order: 7
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/docs/administrator-tools.md"]
checked: ["onprem-k3s@ecf41d1"]
updated: "26 Dec 2026"
---
**Seeding isn't available yet.** Contact us before you plan an installation that needs existing data. Without a seed, [the processors fill the database](/onprem/install/backfill/).

Seeding copies a full vulnerability database into yours, so the API answers with complete data as soon as the copy ends. When seeding is available, a Vulnesis admin runs it with you.

**Seeding is destructive and is possible only at this stage.** It replaces the contents of the database, and it refuses to start while an organization with an issued key exists. Decide now.

## Leaving out Chainguard and Wolfi data

Set `INGEST_LEAVE_OUT` to `chainguard wolfi` in the environment of `just db-ingest start` to leave out the data Chainguard publishes for its images and for Wolfi. Those rows are never read from the source. Both names go together. The first start keeps the choice, so set the same value on every later start; another value stops it. Scans of Wolfi and Chainguard images then lack the fixed versions.

| Left out | Kept |
|---|---|
| both publishers' entries on CVEs, and OSV's `CGA-` records | what was read from Chainguard's public images, including `CGA-` ids in those results |
| their packages, with the CVE links and fixed versions | reference links and file names that contain a `CGA-` id |
| Wolfi's package index | the names of subscription images in transparency records |
| what was read from the images of a Chainguard subscription | other sources' entries about Wolfi and Chainguard, and Chainguard's own entries in public CVE records |

The processors load this data again on their next run: `chainguard-json-processor` and `wolfi-json-processor` the fixed versions, `osv-json-processor` the `CGA-` records with every other OSV source, and `distro-repo-index-processor` Wolfi's package index with those of the other distributions. Which tasks are scheduled is set by `PROCESSORS_DISABLED`, so settle it before `just proc apply`.

To ingest again with another choice, wait until the present ingest's log says `COMPLETE`, remove `/var/lib/onprem-k3s/ingest` on the host, and start again.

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

## Steps

1. Store the connection string as `DB_INGEST_SOURCE_URL` with `just secret-add`.
2. Run `just db-ingest start`. It runs on the host as a service, so you can disconnect. The processors are suspended while it runs.
3. Run `just db-ingest status` to follow it: tables done and failed, bytes copied and the last log lines. `just db-ingest stop` stops it; `just db-ingest start` then resumes with the remaining tables.
4. Let it finish. After the copy it rebuilds the indexes, removes the source's customer data, and resets sequences and statistics, without further input. Fields made for e-mail addresses are emptied. Addresses inside texts, raw records and public keys stay, so treat the copy as holding personal data. Vulnesis staff notes and names are removed; the decisions stay.
5. Run `just db-scrub dry-run` to review what the customer-data removal did. It changes nothing: it counts the addresses that an apply still empties in batches without emptying them. Only `just db-scrub apply`, which `just db-ingest finish` runs, empties them, and it does not finish while any remain.
6. Remove the `DB_INGEST_SOURCE_URL` line from the host's secrets file.

The processors stay suspended until you run `just proc apply` at [step 8](/onprem/install/8-dns-and-checks/).

[Administrator tools](/onprem/administer/administrator-tools/#2-seed-the-database-and-remove-the-sources-customer-data) lists exactly what the removal empties and what it keeps.

## Check

- `just db-ingest status` reports the ingest complete with no failed table.
- `just db-scrub dry-run` reports nothing left to remove.
- `just db status` shows the database healthy.

If the log says `SCRUB FAILED`, the batches that finished stay done, nothing else was changed, and the processors stay suspended. Fix the cause it names and run `just db-ingest finish`.

## Alternatives

Skip seeding and let the processors load the data: [Backfill with the processors](/onprem/install/backfill/). The database starts empty and fills over days, with no destructive step.

## Next

[7. Create your organization and keys](/onprem/install/7-organisation/)
