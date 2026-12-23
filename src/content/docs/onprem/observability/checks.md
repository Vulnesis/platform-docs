---
title: "Routine checks and first diagnosis"
nav: "Checks"
description: "What to check on a self-hosted install daily, weekly and after a change, and the first command to run for each symptom."
order: 5
sources: ["onprem-k3s/scripts/verify", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@b211ccd"]
updated: "24 Dec 2026"
---
A healthy install needs little attention. These checks catch the few things that go wrong slowly: a disk filling, a source that stopped answering, a certificate that did not renew.

## Routine

| When | Check | Healthy |
|---|---|---|
| Daily | `just proc status` | recent successes; no task failing on every run |
| Daily | [Netdata](/onprem/observability/netdata/): active alerts | none critical, and no warning outside a heavy load |
| Weekly | Netdata: data disk space, and its trend | room for months of growth; a full database is about 1.2 TB and grows |
| Weekly | `just verify` | every layer passes |
| After `just nixos-switch` or `just up` | `just nixos-status`, then `just verify` | every stack part finished; every layer passes |
| After a network or DNS change | `just dns --check`, `just verify-from-here`, then `/health` on the API name from outside | every record `OK`; ports 80 and 443 answer; 200 |
| After adding a credential | `just secrets-sync`, `just proc apply`, then `just proc status` | the task is no longer `suspended: needs KEY` |
| After `just db migrate` or a VDB API update | `vulnesis scan` in a project, then `GET /v2/packages/org?q=PACKAGE` for a package new to the organization ([scan saved](/onprem/install/8-dns-and-checks/#check-that-a-scan-is-saved)) | the package is listed once the save finishes |

With the [notification service](/onprem/administer/notifications/) enabled and a rule for failed runs, a failure reaches you as it happens, which replaces the daily look at `just proc status`. [Host alerts](/onprem/observability/alerts/) does the same for the Netdata alerts.

## What `just verify` proves

| Layer | Passes when |
|---|---|
| `host` | the node is ready, every pod is running or completed, and the gateway answers on port 80. With IPv6 on: a stable global address, a default route, and IPv6 from pods |
| `db` | migrations are applied, the three extensions exist, both roles may log in and hold grants on every table, the primary accepts writes, the database certificate is issued, and a TLS login works on each database name. With a replica: it is streaming |
| `s3` | an object can be put, read, listed and deleted, and an unknown bucket is refused |
| `api` | the gateway and route are accepted, the API is rolled out, HTTP redirects to HTTPS, `/health` and `/ready` return 200 with a valid certificate, `/health` answers through DNS when the name resolves, and the API logged no error in the last 15 minutes |
| `proc` | the manifest is published, the CronJobs exist, and no failed Job is kept |

`just verify` runs on the host. `just verify-from-here` asks ports 80 and 443 on each of the host's own addresses from your workstation and expects the gateway to answer. Behind NAT it does not test your router's public address: for that, request `/health` on the API name from outside your network.

A failed processor Job is kept for 7 days, or until three newer failures of the same task replace it. While it is listed, `just verify proc` and `just verify host` fail. Once you have read its log, remove it with `just k -n vdb-proc delete job NAME`.

## Symptoms

| Symptom | Run first | Cause |
|---|---|---|
| The API returns 503 | `just verify api` | the API pod is not ready (image or credential), or `/ready` is still warming its caches |
| The trend or archive-list routes return 503 | `just proc status` | summary-processor has not succeeded yet; start it with `just proc run summary-processor` |
| A CLI scan is not saved | `just verify db`, then the API log for `[cli.sca] background save failed` or `[cli.sca] persistence failed` | a migration is missing, such as `0006_licence_acknowledgement`: run `just db migrate` |
| Clients cannot connect, the host is healthy | `just dns --check`, then `/health` on the API name from outside your network | a record points elsewhere, the router does not forward ports 80 and 443, or `onprem.api.httpAllow` / `HTTP_ALLOW` excludes the client |
| The browser reports an invalid certificate | `just verify api` | the certificate was not issued: port 80 is not reachable from the internet, or the DNS record is missing |
| A pod is in `ImagePullBackOff` | `just k get pods -A` | the registry username or key is wrong, or the registry is unreachable; correct it and run `just secrets-sync` |
| A restarted VDB API or notify pod is in `ImagePullBackOff` while the registry is down | `just k get pods -A` | the tag is `main` or another moving tag, which pulls on every restart; pin a full commit or an exact version ([choose the image versions](/onprem/install/3-registry/)) so the next restart uses the copy on the server |
| A processor shows `suspended: needs KEY` | `just proc status` | a required credential is not in the secrets file |
| A processor fails on every run | Headlamp, the Job's log | its source is unreachable from your network, or its credential was rejected |
| A processor ends with a statement timeout | Netdata, data disk latency | slow storage: raise `onprem.processors.writeStatementTimeout` / `PROCESSORS_WRITE_STATEMENT_TIMEOUT` |
| summary-processor ends with "context deadline exceeded" on some statistics | Netdata, data disk latency | slow storage: set `onprem.processors.queryTimeoutScale` / `PROCESSORS_QUERY_TIMEOUT_SCALE`, for example to 4 |
| Processor runs wait a long time to start | Headlamp, Events in `vdb-proc` | the processor budget, a quota, is full and refuses new runs: raise `onprem.processors.memory` / `PROCESSORS_MEMORY` if the host has room |
| Pods are killed or evicted | Netdata, memory | the host is short of memory; see [Hardware](/onprem/get-started/hardware/#how-the-memory-divides) |
| Postgres stops accepting writes | Netdata, data disk space | the data disk is full |
| `just nixos-switch` fails | `just nixos-status` | the log names the option or the stack part; `just up` with the part name runs it again |
| `ssh` reports a changed host key after a reinstall | the host's console | expected: compare the fingerprint, then remove the old key from your known hosts |

## Related

- [Cluster and commands](/onprem/observability/cluster/): reading a failed run.
- [Stability and production readiness](/onprem/install/readiness/): the multi-day test before production.
- [Administrator tools](/onprem/administer/administrator-tools/): the commands in full.
