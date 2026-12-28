---
title: Repository Monitor
description: Add GitHub repositories to be scanned on a schedule with the scanners you choose.
order: 0
sources: [vdb-site/api/internal/handler/monitor.go, vdb-manager/scripts/go-processors/internal/monitor, resolve-console/src/pages/resolve/monitor.vue]
checked: [vdb-site@feat/monitor, vdb-manager@feat/monitor]
updated: 28 Dec 2026
---

**Resolve > Inventory > Repository Monitor** (`/resolve/monitor`) scans the repositories you add, first at once and then on a schedule. Nothing is monitored until you add a repository.

## Add a repository

1. Connect the repository through the Vulnesis GitHub App. Only github.com repositories can be added.
2. Choose the repository, a branch and the scanners. A recommended scanner is highlighted with its reason. It is not ticked for you.

Your organisation needs a stored API key. The monitor uploads results with it. The key stays outside the machine that runs the scan.

## The status badge

The repository list and the repository page show a badge for each repository. Hover over it, or select it, to open its details and settings. It stays open until you select the **x**. Each change is saved at once. Monitoring can be turned on when at least one scanner is chosen.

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

Scans run one at a time from a queue, so a scan can start later than its set time. A repository that is still waiting is not queued again: its scanners run once the earlier scan ends. You can pause, remove or run a repository now. Results appear in Scanner Results marked **Monitor**, and the **Monitor only** filter shows them.

Uploads made by the monitor do not count against your daily API allowance.

Malware scanning of installed dependencies is not offered, because the monitor scans a fresh clone. The SCA scan publishes the SBOM. Repository analysis leaves pull request and issue metrics unmeasured.
