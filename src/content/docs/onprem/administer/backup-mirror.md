---
title: "Local backup store with an off-site mirror"
nav: "Off-site mirror"
description: "Keep Postgres backups in the stack's own Garage and copy them, encrypted with age public keys, to a second S3-compatible store off the host."
order: 3.1
sources: ["onprem-k3s/scripts/backup", "onprem-k3s/scripts/backup-mirror.sh", "onprem-k3s/nix/modules/backup.nix", "onprem-k3s/versions.env", "onprem-k3s/config/example.env", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@c4666c2"]
updated: "28 Dec 2026"
---
A store on the host is quick to write to and to restore from, but it goes with the host. With `endpoint` set to `garage`, [backups](/onprem/administer/backups/) go into the stack's own [Garage](/onprem/components/object-store/), and a mirror off the host is required unless you [keep the store without one](#without-a-mirror). The mirror also works with a store that is already off the host, as a second encrypted copy.

## How the mirror works

| Part | Behaviour |
|---|---|
| WAL | copied every 5 minutes, in its own job |
| Base backups and the rest | copied every 30 minutes; a long upload does not hold WAL back |
| Encryption | each object is encrypted with [age](https://age-encryption.org) to your public keys before it leaves the host. Nothing on the host can decrypt the mirror |
| Deletion | the jobs only add. The mirror store's lifecycle rule removes old files |
| Names | object names stay readable; they carry WAL positions and backup times |

The jobs fetch the pinned age release (`AGE_VERSION` in `versions.env`) and check its SHA-256 before anything is sent.

## Without a mirror

Set `onprem.backup.localOnly` to true (`BACKUP_LOCAL_ONLY=true`; false by default) to use `endpoint` `garage` with no mirror. Use it only when another job copies the database off the host, such as a nightly base backup sent elsewhere.

| Event | The local store on its own |
|---|---|
| A bad migration or deleted rows | [restore](/onprem/administer/restore/) to any moment inside `BACKUP_RETENTION` |
| The host is lost | no help; restore from the copy your other job made |
| The disk that holds both Postgres and Garage fails | no help; restore from that copy |

## Settings

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.backup.mirror.enable` | `BACKUP_MIRROR_ENABLE` | false | copy the store to a second one |
| `onprem.backup.mirror.destination` | `BACKUP_MIRROR_DESTINATION` | required when on | `s3://bucket/path` in the second store |
| `onprem.backup.mirror.endpoint` | `BACKUP_MIRROR_ENDPOINT` | empty: the S3 client's default | the second store's endpoint |
| `onprem.backup.mirror.region` | `BACKUP_MIRROR_REGION` | empty | its region, when it needs one |
| `onprem.backup.mirror.ageRecipients` | `BACKUP_MIRROR_AGE_RECIPIENTS` | required when on | age public keys; any one private key decrypts. A list on NixOS, space separated in the variable |
| `onprem.backup.mirror.walSchedule` | `BACKUP_MIRROR_WAL_SCHEDULE` | `*/5 * * * *` | the WAL job: five-field cron, UTC |
| `onprem.backup.mirror.schedule` | `BACKUP_MIRROR_SCHEDULE` | `*/30 * * * *` | base backups and the rest |
| `onprem.backup.mirror.bwlimit` | `BACKUP_MIRROR_BWLIMIT` | empty: none | upload limit in bytes a second, such as `10M` |
| `onprem.backup.mirror.ageUrl` | `BACKUP_MIRROR_AGE_URL` | empty: the release on `github.com` | an `https` copy of the age release, for a host with no route to `github.com` |

## Before you start

- A bucket in a second S3-compatible store off this host, and an access key for it that can list and write. It needs no read or delete.
- A machine other than this host to make the age key pair on.
- Room in Garage for the database's WAL and base backups over the whole retention window, which on a busy database can be several times the database's size a month. Size `GARAGE_CAPACITY` and the disk under `GARAGE_DIR` for it.
- The other points of [Backups](/onprem/administer/backups/#before-you-start).

## Steps

1. On the mirror bucket, set a lifecycle rule that keeps files at least as long as `BACKUP_RETENTION` plus one base backup interval.
2. Turn on object lock on the mirror bucket, with a default retention as long as the lifecycle keeps files. On some stores the write permission can also hide or overwrite files, and the lock keeps the earlier versions out of that key's reach. Where the store has no lock, keep hidden files as long as the lifecycle keeps files.
3. Off the host, make an age key pair with `age-keygen`. Keep the private key in your password store and in a second place. Without it the mirror cannot be read.
4. Add `BACKUP_MIRROR_S3_ACCESS_KEY_ID` and `BACKUP_MIRROR_S3_SECRET_ACCESS_KEY` lines to the secrets file with `just secret-add`.
5. [Pause the processors](/onprem/administer/backups/#pause-the-processors) and wait until none is running.
6. Set the options and apply, as in [Turn backups on](/onprem/administer/backups/#turn-backups-on): `enable`, `destination`, `endpoint` set to `garage`, and under `mirror` `enable`, `destination`, `endpoint` and `ageRecipients`. With Garage, the bucket and its key are made for you, so no `BACKUP_S3_*` lines are needed.
7. When the first base backup has completed, [resume the processors](/onprem/administer/backups/#resume-the-processors).

## Check

1. `just backup status` shows `WAL archiving: True` and a last success for both mirror jobs, `vdb-backup-mirror-wal` and `vdb-backup-mirror`.
2. The mirror bucket holds objects ending in `.age`.
3. `just backup check` passes.
4. [Restore from the mirror](/onprem/administer/restore/#from-the-mirror) once, before you need it.

The deploy refuses a store on this host that has no mirror and no `localOnly`, a mirror on this host, a mirror that is the store itself, and a missing public key.

## Related

- [Backup checks and full disks](/onprem/administer/backup-checks/)
- [Restore Postgres](/onprem/administer/restore/)
