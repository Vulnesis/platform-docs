---
title: "Backup checks and full disks"
nav: "Backup checks"
description: "Check Postgres backups, get notified when archiving, base backups or the mirror fail, and recover when the backup store or the database disk fills."
order: 3.2
sources: ["onprem-k3s/scripts/backup", "onprem-k3s/nix/modules/backup.nix", "onprem-k3s/config/example.env", "onprem-k3s/docs/operator-manual.md", "notify/event/event.go"]
checked: ["onprem-k3s@3596b89", "notify@86fd1f1"]
updated: "26 Dec 2026"
---
`just backup check` judges your [backups](/onprem/administer/backups/) and prints one line for each check, `ok` or `FAIL`. It exits with an error when any check fails.

## Checks

| Check | Fails when |
|---|---|
| `archive` | WAL archiving is not healthy, the last archive attempt failed, more than 128 segments wait, or segments wait and none was archived for `alert.archiveMaxAge` |
| `base` | no base backup has succeeded, or the last one is older than `alert.baseMaxAge` |
| `mirror` | with the mirror on: no WAL mirror run succeeded for `alert.mirrorMaxAge`, or the last base backup is not in the mirror `alert.mirrorBaseMaxAge` after it finished |
| `pg-space` | the Postgres volume has less than `alert.minFreeGB` free, or cannot be measured |
| `garage-space` | with `endpoint` set to `garage`: Garage's disk has less than `alert.minFreeGB` free, or cannot be measured |

## Settings

The NixOS options sit under `onprem.backup`.

| NixOS option | Variable | Default | Set it to |
|---|---|---|---|
| `alert.archiveMaxAge` | `BACKUP_ALERT_ARCHIVE_MAX_AGE` | `30m` | how long segments may wait |
| `alert.baseMaxAge` | `BACKUP_ALERT_BASE_MAX_AGE` | `8d` | just over your base backup interval |
| `alert.mirrorMaxAge` | `BACKUP_ALERT_MIRROR_MAX_AGE` | `1h` | how long the WAL mirror may lag |
| `alert.mirrorBaseMaxAge` | `BACKUP_ALERT_MIRROR_BASE_MAX_AGE` | `2d` | the time a base backup takes to upload to the mirror |
| `alert.minFreeGB` | `BACKUP_ALERT_MIN_FREE_GB` | 50 | a few days of WAL |
| `alert.env` | `BACKUP_ALERT_ENV` | empty: the stack's notify service | a file with `NOTIFY_URL` and `NOTIFY_TOKEN` |

## Get notified

On NixOS a timer runs the check every 15 minutes while backups are on. On other Linux, run `scripts/backup check --notify` on the host from cron, as root.

The `archive`, `base` and `mirror` checks post to the [notification service](/onprem/components/notifications/):

| Event | When | Severity |
|---|---|---|
| `onprem-backup.archive.failed` | the check starts failing, and daily while it fails | critical |
| `onprem-backup.base.failed` | the same | critical |
| `onprem-backup.mirror.failed` | the same | warning |
| `onprem-backup.archive.recovered`, `.base.recovered`, `.mirror.recovered` | the check passes again | info |

Before you start: notifications are [set up and tested](/onprem/administer/notifications/).

1. Add a rule file to your rules directory that matches `onprem-backup.*` and names your recipients.
2. Run `just up notify` to load it.
3. Check with `just notify test onprem-backup.archive.failed`: it lists your rule and recipients and sends nothing.

On NixOS the check's output is also in the host's journal under the unit `onprem-backup-check`. [Host alerts](/onprem/observability/alerts/) send Netdata's disk space alerts through the same service.

## When a disk fills

Postgres removes a WAL segment only once it is archived. While the store cannot take WAL, because it is full, unreachable or refusing the key, every segment stays on the Postgres volume, and Postgres stops when that disk is full. The time you have is the free space divided by your WAL rate.

Work in this order.

1. Make room in the store, or make it bigger. With Garage, see what fills the disk under `GARAGE_DIR`, remove what you no longer need, or grow the disk and then raise `GARAGE_CAPACITY`. A shorter retention also frees space in the store; the mirror keeps its copies until its own lifecycle rule removes them. Archiving resumes by itself once the store takes writes.
2. If the Postgres disk is close to full, grow the volume or move other files off that disk. Never delete files in `pg_wal` by hand: that breaks the database.
3. As a last resort, turn archiving off by setting `onprem.backup.enable` to false and applying. Postgres then recycles its WAL and keeps running. From that moment there is no restore to a point in time. Turning it on again starts a new base backup at once, and only moments after it finished can be restored.

Check: `just backup check` passes, and `just backup status` reads `WAL archiving: True`.
