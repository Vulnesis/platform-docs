---
title: "Restore Postgres"
nav: "Restore"
description: "Restore Postgres into a new cluster from the backup store or the encrypted mirror, to a point in time or a named restore point."
order: 3.3
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/backup", "onprem-k3s/scripts/mirror-restore", "onprem-k3s/nix/modules/backup.nix"]
checked: ["onprem-k3s@3596b89"]
updated: "29 Dec 2026"
---
A restore builds a new cluster from the [backup store](/onprem/administer/backups/). It never overwrites the running one, and you apply it by hand. Practise it once, before you need it.

## Record a restore point

Before an upgrade or a large change, run `just backup 'point NAME'`, with a name of letters, digits, `-` or `_`. It records a named moment and closes the WAL segment, so the point reaches the store within seconds. Restoring to it needs a base backup that finished before the point, and that backup's ID.

## From the store

Before you start:

- A base backup that finished before the moment you want.
- Room on the data disk for a second copy of the database.

Steps:

1. Write a CloudNativePG Cluster manifest for a new cluster, such as `vdb-restore` in the namespace `vdb-data`, with:
   - one instance, the `PG_IMAGE` from `versions.env`, and storage of class `local-path` with the size `PG_STORAGE`;
   - a recovery bootstrap whose source is an external cluster;
   - that external cluster using the plugin `barman-cloud.cloudnative-pg.io` with `barmanObjectName` set to `vdb-backup` and `serverName` set to the name the backups were written under, `vdb` unless you changed it.
2. Choose the moment. Leave the recovery target out for the latest data. For a time, set `targetTime`, and CloudNativePG picks the base backup. For a restore point, set `targetName` and `backupID`, the newest base backup that finished before the point:

   ```yaml
   recoveryTarget: { targetName: "NAME", backupID: "20260131T030000" }
   ```

   Without `backupID` the cluster is refused (`BackupID is missing`). The ID is the name of the backup's folder in the store (`SERVER/base/ID/`). While the old cluster still answers, list the IDs and when each finished:

   ```bash
   sudo k3s kubectl -n vdb-data get backup.postgresql.cnpg.io \
     -o custom-columns='ID:.status.backupId,FINISHED:.status.stoppedAt,PHASE:.status.phase'
   ```
3. With the fast tablespace in use, declare the tablespace `fast` in the manifest too, with a storage class that has room.
4. Apply the manifest on the host with `sudo k3s kubectl apply`.
5. Check the restored data.
6. With the stack stopped, point the services at the restored data.

Check: the new cluster is healthy and holds the data you expect for that moment.

## Set a new server name

The store keeps each cluster's WAL and base backups in a folder named after the server. A restored cluster starts a new history from an older point, so it needs a new folder before it takes backups. This applies when a restored cluster replaces the live one, when you move the database to another disk by restoring it, and on a new host, whose mirror would otherwise write into the old folders.

1. [Pause the processors](/onprem/administer/backups/#pause-the-processors) and wait until none is running.
2. Set `onprem.backup.serverName` (`BACKUP_SERVER_NAME`) to a new name, such as `vdb-2`.
3. Apply it: `just nixos-switch`, or `just up backup` on other Linux. On NixOS, set `onprem.stack.processors` to false for this switch.
4. Wait for the base backup that starts under the new name, then [resume the processors](/onprem/administer/backups/#resume-the-processors). On NixOS, first set `onprem.stack.processors` back to true and switch.

The deploy refuses to archive a restored cluster under the name it was restored from. The new name can be restored from once its first base backup has finished. Moments before the change are read from the old name, later ones from the new. Retention applies to the folder being written, so remove the old one by hand once you no longer need its moments.

Moving Postgres to another disk with a temporary replica is not a restore, and keeps the name.

## From the mirror

Use this when the host is gone and you have the [mirror](/onprem/administer/backup-mirror/).

Before you start:

- A machine with `rclone`, `age`, a copy of your fork, and disk room for a base backup and the WAL after it.
- The age private key.
- An access key that can read the mirror bucket. The mirror's own key cannot, so make one for the restore.

Steps:

1. Configure an rclone remote for the mirror store with that key.
2. Set `AGE_IDENTITY_FILE` to the private key file, then run `bash scripts/mirror-restore SOURCE DEST` from your fork. `SOURCE` is the mirror as `remote:bucket/path`, and `DEST` a folder or a path in another S3 store. A stopped run resumes where it left off. `ONLY` restores one path prefix.
3. Serve the decrypted copy as S3, for example with `rclone serve s3` and an access key you choose, or copy it into any S3 store.
4. On the host that takes over, an onprem-k3s install, install the backup plugin by turning backups on once and then off.
5. Restore as [from the store](#from-the-store), with an ObjectStore whose destination and endpoint point at the copy, and a Secret holding its access key.
6. [Set a new server name](#set-a-new-server-name) before the restored cluster takes backups.

Check: `scripts/mirror-restore` ends with `done` and the object count, and the restored cluster holds the data you expect.

The mirror holds the WAL it had received when the host was lost: it trails by up to the WAL schedule, plus the time Postgres takes to close a segment and any upload backlog. A base backup still uploading cannot be used, so the restore starts from the one before it and replays more WAL.
