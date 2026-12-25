---
title: "Back up and restore Postgres"
nav: "Backups"
description: "Turn on Postgres WAL archiving and base backups to an S3-compatible store, pause the processors for a base backup, and check the result."
order: 3
sources: ["onprem-k3s/scripts/backup", "onprem-k3s/scripts/db-scrub", "onprem-k3s/scripts/processors", "onprem-k3s/nix/modules/backup.nix", "onprem-k3s/nix/modules/stack.nix", "onprem-k3s/justfile", "onprem-k3s/config/example.env", "onprem-k3s/secrets.tsv", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@3596b89"]
updated: "26 Dec 2026"
---
onprem-k3s can back up the [Postgres](/onprem/components/postgresql/) cluster `vdb` to an S3-compatible store. It is off by default. Turn it on before the database holds anything you cannot rebuild.

| Page | For |
|---|---|
| This page | turning backups on with a store off the host, and running base backups |
| [Local store with an off-site mirror](/onprem/administer/backup-mirror/) | backups in the stack's own Garage, copied encrypted to a second store |
| [Backup checks and full disks](/onprem/administer/backup-checks/) | checks, alerts, and what to do when a disk fills |
| [Restore Postgres](/onprem/administer/restore/) | restoring from the store or the mirror |

## What is backed up

| Part | When |
|---|---|
| WAL archiving | each WAL segment is sent to the store as it closes |
| Base backups | on `BACKUP_SCHEDULE`, 03:00 UTC daily by default, and once as soon as backups are turned on |
| On-demand base backups | when you run `just backup now` |

Together they restore the database to any moment inside `BACKUP_RETENTION`, 30 days by default. The store keeps WAL and base backups compressed, and older ones are removed from it. Both always go to the same store.

The backups hold the database only. Keep the secrets file, your host file and the generated credentials, above all `AUTH_LOCAL_KEY`, with them. A database restored without its `AUTH_LOCAL_KEY` cannot open any issued API key.

## Settings

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.backup.enable` | `BACKUP_ENABLE` | false | WAL archiving and base backups |
| `onprem.backup.destination` | `BACKUP_DESTINATION` | required when on | bucket and path, written `s3://bucket/path`; one path per cluster |
| `onprem.backup.endpoint` | `BACKUP_ENDPOINT` | empty: the S3 client's default | the store's endpoint, such as `https://s3.example.com`, or `garage` for [the stack's own store](/onprem/administer/backup-mirror/) |
| `onprem.backup.region` | `BACKUP_REGION` | empty | the store's region, when it needs one |
| `onprem.backup.schedule` | `BACKUP_SCHEDULE` | `0 0 3 * * *` | base backups: six-field cron with seconds first, UTC |
| `onprem.backup.retention` | `BACKUP_RETENTION` | `30d` | how far back a restore reaches: days, weeks or months |
| `onprem.backup.maxBandwidth` | `BACKUP_MAX_BANDWIDTH` | empty: no limit | upload limit of a base backup in bytes a second, such as `20MB`. WAL is not limited |
| `onprem.backup.serverName` | `BACKUP_SERVER_NAME` | empty: `vdb` | the folder of the store the backups go under; a [restored cluster needs a new one](/onprem/administer/restore/#set-a-new-server-name) |

A base backup is uploaded compressed, so under `BACKUP_MAX_BANDWIDTH` the database disk is read faster than the limit, by the compression ratio. Measure the ratio at the first base backup.

## Before you start

- The stack is up, with the `db` and `api` parts done.
- A bucket in an S3-compatible store that is not on this host, and an access key that can read, write, list and delete in it.
- A route from the host to the store. On other Linux hosts the backup step also downloads the backup plugin's manifest from `github.com`.
- A quiet time. Turning backups on restarts Postgres once, which with one instance is a short outage.

## Turn backups on

1. Add `BACKUP_S3_ACCESS_KEY_ID` and `BACKUP_S3_SECRET_ACCESS_KEY` lines to the secrets file with `just secret-add`.
2. [Pause the processors](#pause-the-processors) and wait until none is running. The first base backup starts as soon as backups are on.
3. Turn backups on.
   - NixOS: in the host file set `onprem.backup.enable` to true with `destination`, and `endpoint`, `region`, `schedule` and `retention` as needed. For this switch also set `onprem.stack.processors` to false, so that the switch leaves the processors paused. Run `just nixos-switch`.
   - Other Linux: set `BACKUP_ENABLE=true`, `BACKUP_DESTINATION` and the other `BACKUP_*` keys in `config/<name>.env`, then run `just up backup`. Do not run `just up` without a part name yet, because it applies the processors again.
4. Follow the first base backup with `just backup status` until it reports a last successful backup. On a large database over a slow uplink this takes hours.
5. [Resume the processors](#resume-the-processors). On NixOS, first set `onprem.stack.processors` back to true and run `just nixos-switch`.

Check: `just backup status` reads `WAL archiving: True` and shows a first recovery point. There is nothing to restore from before the first base backup completes. `just backup check` then passes.

## Run a base backup now

Use this before an upgrade or a large change.

1. [Pause the processors](#pause-the-processors) and wait until none is running.
2. Run `just backup now`. It prints the backup's name.
3. Follow it with `just k -n vdb-data get backup NAME -w` until its phase is `completed`.
4. [Resume the processors](#resume-the-processors).

## Pause the processors

Running processor jobs write to the database while a base backup runs, and can fill the data disk, which stops the backup before it finishes. Pause them first.

1. On NixOS, stop the timer that applies the processors again: on the host, run `sudo systemctl stop onprem-processors.timer`. Until you resume, do not run `just nixos-switch` or a full `just up` unless a step here says so.
2. Suspend the scheduled jobs: on the host, run `sudo k3s kubectl -n vdb-proc get cronjobs -o name | xargs -I{} sudo k3s kubectl -n vdb-proc patch {} -p '{"spec":{"suspend":true}}'`.
3. Start no run by hand with `just proc run`.
4. Wait for the running jobs to end.

Check that `just k -n vdb-proc get cronjobs` shows every job suspended, and that `just k -n vdb-proc get pods` shows no pod `Pending` or `Running`. A long run can take hours to end. Start the base backup only when both hold.

## Resume the processors

1. Run `just proc apply`. It schedules the processors again. Tasks that were suspended for a [missing credential or a first run by hand](/onprem/components/processors/#credentials-and-suspension) stay suspended.
2. On NixOS, if you stopped the timer, run `sudo systemctl start onprem-processors.timer` on the host.

Check: `just proc status` shows the tasks `scheduled`.

## Change or turn off

Change a setting and apply it the same way. After a new access key, run `just secret-add`, then `just backup deploy`. `just backup render` prints what a deploy would apply and refuses settings that do not hold together, without changing anything.

Setting `onprem.backup.enable` to false (`BACKUP_ENABLE=false`) and applying stops WAL archiving, the schedule and the mirror. What is already in the stores stays there.

## Related

- [PostgreSQL](/onprem/components/postgresql/): the database being backed up.
- [Customisation](/onprem/administer/customisation/#backups): every setting.
- [Runtime traffic](/onprem/networking/runtime-traffic/#outbound): the outbound routes.
