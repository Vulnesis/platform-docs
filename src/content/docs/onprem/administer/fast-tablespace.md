---
title: "Add a fast tablespace"
nav: "Fast tablespace"
description: "Put the most-read Postgres tables in a second tablespace, fast, on a faster disk, capped at a fixed size, on NixOS or other Linux."
order: 5
sources: ["onprem-k3s/nix/modules/pgfast.nix", "onprem-k3s/scripts/pgfast", "onprem-k3s/scripts/up", "onprem-k3s/scripts/db", "onprem-k3s/nix/modules/default.nix", "onprem-k3s/nix/modules/stack.nix", "onprem-k3s/justfile", "onprem-k3s/config/example.env", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@207fa19"]
updated: "23 Dec 2026"
---
The fast tablespace is a second [PostgreSQL](/onprem/components/postgresql/) tablespace, named `fast`, on a faster disk than the data directory. It is for a host whose data disk is slow and whose fast disk, often the OS disk, is too small for the whole database. You choose the tables that move to it; the rest stay on the data disk. It is off by default.

Each `just` recipe runs from your workstation against the host.

## Settings

| NixOS option | Default | Meaning |
|---|---|---|
| `onprem.db.fastTablespace.enable` | false | the tablespace and its image |
| `onprem.db.fastTablespace.imageFile` | required | the image file, an absolute path on the fast disk. Created if missing; never shrunk or deleted |
| `onprem.db.fastTablespace.size` | required | the image's size, a whole number of gigabytes followed by `G`, such as `<N>G`: the most the tablespace can hold |
| `onprem.db.fastTablespace.mountPoint` | `/var/lib/onprem-pgfast` | where the image is mounted. The volume is `<mountPoint>/data` |

| Variable | Default | Meaning |
|---|---|---|
| `PG_FAST_ENABLE` | false | the tablespace |
| `PG_FAST_DIR` | empty | the volume directory, owned by uid 26, directly inside the mount point of the fast filesystem. `just up pgfast` checks that its parent is mounted |
| `PG_FAST_SIZE` | empty | the volume's size with its unit, as Kubernetes reads it, such as `<N>Gi`. A bare number means bytes |

On NixOS the module sets the variables from the options: `PG_FAST_DIR` is `<mountPoint>/data`, and `PG_FAST_SIZE` is the image size with `Gi` in place of `G`.

## Before you start

- One database instance, `PG_INSTANCES=1`. With any other value `just up pgfast` stops with an error, because the tablespace has one volume.
- A fast disk with room for the image or filesystem and for everything else already on it.
- On NixOS, a path for the image file on the fast disk. The `onprem-pgfast-image` service creates the file if it is missing: sparse, formatted ext4 with the label `onprem-pgfast` and no reserved blocks. It loop-mounts the image with direct I/O and `noatime` at the mount point before k3s starts, then creates the volume directory inside it for uid and gid 26, which Postgres runs as in the CloudNativePG image.
- On NixOS, k3s requires the image service: if the image does not mount, k3s does not start. The volume directory exists only inside the mounted image, so the Postgres pod never starts against an empty directory.
- On other Linux, a fixed-size filesystem of your own on the fast disk, mounted, with the volume directory inside it owned by uid 26. `just up pgfast` stops when the parent of `PG_FAST_DIR` is not a mount point.

## Steps

1. Turn the tablespace on and apply it.

   | Host | Setting | Apply |
   |---|---|---|
   | NixOS | `enable = true`, `imageFile` and `size` under `onprem.db.fastTablespace` in `hosts/<name>.nix` | `just nixos-switch` |
   | Other Linux | `PG_FAST_ENABLE=true`, `PG_FAST_DIR` and `PG_FAST_SIZE` in `config/<name>.env` | `just up pgfast` |

   The `pgfast` part of the stack runs after the database. It creates the StorageClass `pgfast-static` and the PersistentVolume `vdb-pgfast` at `PG_FAST_DIR`, bound in advance to the claim `vdb-1-tbs-fast`, both with the `Retain` policy. It then adds the tablespace `fast`, owned by `vdb_owner`, to the cluster `vdb`. Postgres restarts once to mount it. Nothing moves by itself.

2. Choose the tables to move. `just pgfast tables` lists the 40 largest tables with their total size, their read count (sequential and index scans added together) and their tablespace.

3. Open a database shell with `just db psql`. It connects as the superuser over the pod's local socket. Run `SET ROLE vdb_owner` first.

4. Move each table with `ALTER TABLE ... SET TABLESPACE fast`, and each of its indexes with `ALTER INDEX ... SET TABLESPACE fast`. Each statement copies the table or index and locks it while it does, so a large table takes minutes.

5. Follow the moves with `just pgfast status`.

6. With backups on, take a new base backup with `just backup now`.

## The `just pgfast` recipe

`just pgfast STEP` runs the host's `scripts/pgfast` with sudo. The step is `status` when omitted.

| Step | Does |
|---|---|
| `status` | the fast filesystem's use, and each table and index in `fast` with its size |
| `tables` | the 40 largest tables with total size, read count and tablespace, to choose what to move |
| `deploy` | the same as `just up pgfast`: with `PG_FAST_ENABLE=true`, the volume and the tablespace; otherwise a report, with no change |

`just up` with no part runs `pgfast` after `db`. On NixOS the stack's `onprem-pgfast` unit runs it, after `onprem-db`.

## How the size cap works

The size of the filesystem under `PG_FAST_DIR` is the limit. On NixOS that filesystem is the image, so `size` is the hard limit: a full tablespace fills the image, never the disk under it. Postgres then refuses writes to the tables in `fast` with "could not extend file", and the rest of the host carries on. Netdata's disk-space alarms cover the mount.

A larger `size` grows the image and its filesystem the next time the image is mounted, at boot. A smaller `size` is ignored: the image is never shrunk.

The size recorded on the cluster and its volume claim stays at the first value. On a static host-path volume it is only a label, so leave it.

On other Linux the limit is the size of the filesystem you mounted.

## Check

| Command | Expect |
|---|---|
| `just up pgfast` | ends with `tablespace fast at <PG_FAST_DIR> (<PG_FAST_SIZE>)` and the space used of the filesystem's size |
| `just pgfast status` | the fast filesystem mounted, and the tables and indexes you moved |
| `just pgfast tables` | `fast` in the last column for each table you moved |
| `just nixos-status` | on NixOS, the `onprem-pgfast-image` and `onprem-pgfast` units listed, and neither failed |

## Retire it

Turning the tablespace off once tables have moved is not supported: CloudNativePG keeps a declared tablespace, and with the image unmounted Postgres cannot open the tables in it. To retire it:

1. Move every table and index back with `ALTER TABLE ... SET TABLESPACE pg_default` and `ALTER INDEX ... SET TABLESPACE pg_default`, as in steps 3 and 4.
2. Check that `just pgfast status` lists no tables or indexes.
3. Set `onprem.db.fastTablespace.enable = false` and run `just nixos-switch`, or set `PG_FAST_ENABLE=false` and run `just up pgfast`.

`just up pgfast` then reports that the cluster `vdb` still has the tablespace `fast` and leaves it as it is. Nothing in onprem-k3s drops the tablespace from the cluster, or deletes the volume or the image file.

## Next

- [PostgreSQL](/onprem/components/postgresql/): storage, growth and tuning.
- [Customisation](/onprem/administer/customisation/#database): the other database settings.
