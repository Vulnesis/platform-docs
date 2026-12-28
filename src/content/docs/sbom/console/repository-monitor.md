---
title: Monitoring
description: See and set what is scanned on a schedule, repository by repository and scanner by scanner.
order: 0
sources: [vdb-site/api/internal/handler/monitor.go, vdb-site/api/internal/handler/monitor_matrix.go, vdb-manager/scripts/go-processors/internal/monitor, resolve-console/src/pages/resolve/monitor.vue]
checked: [vdb-site@d375e2a1, resolve-console@a63dd5a]
updated: 28 Dec 2026
---

**Resolve > Settings > Monitoring** (`/resolve/monitor`) lists every monitored repository and branch against every scanner that can run on a schedule. Nothing is monitored until you add a repository.

## The matrix

Each row is a repository and branch. **Overall** is its badge, and each scanner column is the same badge for that scanner alone. A dashed **+** is a scanner that is not scheduled and has never run on that branch. Search by repository or branch, or show only the rows that need attention or are turned off.

Select a mark, or hover over it, to open the settings of that branch with the scanner highlighted. One panel is open at a time.

## Add a repository

1. Connect the repository through the Vulnesis GitHub App. Only github.com repositories can be added.
2. Select **Add repository**, choose the repository, then a branch and the scanners. A recommended scanner says why. It is not ticked for you.
3. Turn monitoring on. A scan is queued at once.

Another branch of a monitored repository is added from its panel.

## History

The history button on a row, or **History** beside a scanner in the panel, lists the snapshots of that branch. Filter them by scanner, or to the monitor's own scans. **Runs** lists what the monitor tried, including failed runs, which leave no snapshot.

## Scan now and remove

Both are in the panel. Removing a branch forgets its chosen scanners and keeps its snapshots and runs. Turning monitoring off keeps the scanners and leaves the row in the matrix.

Your organisation needs a stored API key. The monitor uploads results with it. The key stays outside the machine that runs the scan.

## The status badge

The matrix, the repository list and the repository page show the badge. Hover over it, or select it, to open its details and settings. It stays open until you select the **x**. Each change is saved at once. Monitoring can be turned on when at least one scanner is chosen.

| Icon | Meaning |
|---|---|
| Error | The last results contain a known exploit, malware or a known exploited vulnerability, or a scheduled scan was missed |
| Sync | Monitoring is on and its first scan is queued or running |
| Check | Monitoring is on |
| Warning | Monitoring is off, and there was a scan in the last 24 hours |
| Dash | Monitoring is off, and there was no scan in the last 24 hours |

| Colour | Meaning |
|---|---|
| Green | Scanned in the last 24 hours, no findings |
| Blue | Scanned in the last 24 hours, with findings that are not high, critical, exploitable or malware |
| Yellow | Last scanned 24 to 48 hours ago, no findings |
| Orange | Scanned in the last 48 hours, with high or critical findings, or with findings more than 24 hours old |
| Red | Not scanned in the last 48 hours, or the last results contain a known exploit, malware or a known exploited vulnerability |

Icons and colours count your own scans as well as the monitor's. A missed scan is one that has not succeeded 2 hours after it was due. The badge also shows the repository's TEA visibility, which follows its visibility on GitHub.

## Plans

| Plan | Repositories |
|---|---|
| Community | Uploads only |
| Pro | 5 |
| Business | 30 |
| Enterprise | 100 |

The count covers a rolling 28 days. A repository you remove keeps its place until 28 days after its last monitor result. After a plan downgrade the oldest repositories keep running and the others are paused.

## Scans

Vulnesis sets the schedule, in UTC. A scanner can have its own, so a run may hold only some of the scanners you chose. The badge shows the next run.

Scans run one at a time from a queue, so a scan can start later than its set time. A repository that is still waiting is not queued again: its scanners run once the earlier scan ends. You can also run a branch now. Results appear in Scanner Results marked **Monitor**, and the **Monitor only** filter shows them.

Uploads made by the monitor do not count against your daily API allowance.

Malware scanning of installed dependencies is not offered, because the monitor scans a fresh clone. The SCA scan publishes the SBOM. Repository analysis leaves pull request and issue metrics unmeasured.
