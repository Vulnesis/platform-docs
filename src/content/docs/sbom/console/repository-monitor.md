---
title: Repository Monitor
description: Add GitHub repositories to be scanned every 6 hours with the scanners you choose.
order: 0
sources: [vdb-site/api/internal/handler/monitor.go, vdb-manager/scripts/go-processors/internal/monitor, resolve-console/src/pages/resolve/monitor.vue]
checked: [vdb-site@feat/monitor, vdb-manager@feat/monitor]
updated: 27 Dec 2026
---

**Resolve > Inventory > Repository Monitor** (`/resolve/monitor`) scans the repositories you add, every 6 hours. Nothing is monitored until you add a repository.

## Add a repository

1. Connect the repository through the Vulnesis GitHub App. Only github.com repositories can be added.
2. Choose the repository, a branch and the scanners. A recommended scanner is highlighted with its reason. It is not ticked for you.

Your organisation needs a stored API key. The monitor uploads results with it. The key stays outside the machine that runs the scan.

## Plans

| Plan | Repositories |
|---|---|
| Community | Uploads only |
| Pro | 5 |
| Business | 30 |
| Enterprise | 100 |

The count covers a rolling 28 days. A repository you remove keeps its place until 28 days after its last monitor result. After a plan downgrade the oldest repositories keep running and the others are paused.

## Scans

Scans run one at a time from a queue. A repository that is still waiting is not queued again. You can pause, remove or run a repository now. Results appear in Scanner Results marked **Monitor**, and the **Monitor only** filter shows them.

Uploads made by the monitor do not count against your daily API allowance.

Malware scanning of installed dependencies is not offered, because the monitor scans a fresh clone. The SCA scan publishes the SBOM. Repository analysis leaves pull request and issue metrics unmeasured.
