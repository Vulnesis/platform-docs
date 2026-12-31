---
title: "Object store"
description: "The S3-compatible bucket that holds archived upstream files, exploit content and CLI scan artifacts, and how the processors and the VDB API reach it."
order: 2
sources: ["onprem-k3s/deploy/garage", "onprem-k3s/scripts/s3", "onprem-k3s/deploy/processors/common.yaml", "onprem-k3s/deploy/vdb-api/vdb-api.yaml", "vdb-api /v2/raw routes"]
checked: ["onprem-k3s@a194b46", "vdb-api@9efc6d4"]
updated: "31 Dec 2026"
---
The object store keeps what does not belong in Postgres: the upstream files the processors fetched, exploit and proof-of-concept files, and what the CLI uploads with scans. Any S3-compatible store works. The reference deployment runs Garage on one node.

Set up in [install step 4](/onprem/install/4-install/). Settings: [Customisation](/onprem/administer/customisation/#object-store).

## Contract

| Requirement | Value |
|---|---|
| Bucket | `vdb-manager-artifacts` (the name the images use; processors take it from `S3_BUCKET_NAME` in `processors.json`, the API from `ARTIFACTS_BUCKET`) |
| Addressing | virtual-host style (`<bucket>.<endpoint>`) |
| Credentials | one access key for the processors and one for the API, each with read and write on the bucket, as `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` |
| Endpoint | `AWS_ENDPOINT_URL_S3`, with `AWS_REGION` set to the store's region name |
| Checksums | `AWS_REQUEST_CHECKSUM_CALCULATION=when_required` and `AWS_RESPONSE_CHECKSUM_VALIDATION=when_required` for stores, such as Garage, that reject the SDK's default checksums |

## What is stored

| Content | Written by | Read through |
|---|---|---|
| Upstream files as fetched (advisory JSON, feed snapshots, bundle archives), for audit and replay | most processors | the raw routes below, for four sources |
| Exploit and proof-of-concept files | exploit processors | `GET /v2/exploits/{exploitUuid}/archive` and its `/meta` |
| Files that failed to parse (quarantine) | processors | not served; for your own inspection |
| CLI scan artifacts (SARIF, insight graphs, API specs, reachability and SCA caches) | the VDB API, from `/v2/cli.*` calls | the CLI and the API |
| Computed lists for the list routes, under `vdb-api/query-cache/v1/` | the VDB API | the VDB API when it starts; the objects can be deleted at any time, and an empty list is not saved |

### Raw routes

The API defines `GET /v2/raw/{source}/{cveId}` to return one public record, for MITRE CVE, GHSA, OSV and EUVD, and `GET /v2/raw/sources` to list those and the NVD, VulnCheck and CISA KEV bundle archives (Business plan or above). The per-record routes:

| Source | Request by | Stored copy for |
|---|---|---|
| `mitre-cve` | CVE id | every MITRE record already loaded |
| `osv` | the advisory's own id | every archived OSV record |
| `ghsa` | GHSA id, or a CVE aliased to one | every advisory the processor has stored |
| `euvd` | EUVD id, or a CVE aliased to one | every record the processor has stored |
| `nist-nvd`, `vulncheck-nvd`, `vulncheck-kev`, `cisa-kev` | not retrievable per record (400) | listed only; nothing writes these bundle archives self-hosted |

onprem-k3s sets `ORIGIN_PROXY` to `stored-first` in `deploy/vdb-api/vdb-api.yaml`: the API reads your stored copy first and asks the record's publisher only when the bucket holds none. The Red Hat and MSRC documents under `/v2/archive-files/` work the same way. Nothing fetched from a publisher is written to the bucket.

| `ORIGIN_PROXY` | Order |
|---|---|
| unset or `origin` | the publisher, then the stored copy |
| `stored-first` | the stored copy, then the publisher |
| `stored-only` | the stored copy only; no publisher is contacted. Any other value also means this |

Set `stored-only` for an install without internet access. With a publisher allowed, the API contacts only `raw.githubusercontent.com` (MITRE CVE and GHSA), `api.osv.dev`, `euvdservices.enisa.europa.eu`, `security.access.redhat.com` and `msrc.microsoft.com`, over HTTPS, and sends no customer header, id or key.

A record that is neither stored nor published answers 404. When no copy is stored and the publisher fails, the answer is 503 with `Retry-After`, never 404. `X-Vulnetix-Sha256` is the SHA-256 of the bytes sent. `X-Vulnetix-Source-Url` names the publisher's address when the record came from there, and `/v2/raw` sends `X-Vulnetix-R2-Path` instead when your stored copy answered. The `/v2/archive-files/` documents send none of these headers.

`/v2/raw/sources` reports whether each source is available. The newest archived version of a stored record is returned. Each processor page states what it archives.

## Reference deployment

Garage listens inside the cluster at `s3.garage.svc.cluster.local:3900`, with a CoreDNS rewrite so virtual-host names resolve. Its metadata and data live on host paths under `GARAGE_DIR`, which can be a disk of its own. `GARAGE_CAPACITY` is what the node offers to the layout and `GARAGE_DATA_SIZE` the volume size; start at 200 GB. The bootstrap step creates the bucket and one key per consumer, and writes them to the processor and API Secrets; no key comes from outside the host.

With [backups set to `garage`](/onprem/administer/backup-mirror/), Garage also holds the Postgres backups in a bucket of their own.

To browse buckets and keys, WireGuard peers can open Garage's web admin through the [Access Broker](/onprem/networking/access-broker/#garages-web-admin).

Garage in the reference is a single copy. Back the bucket up, or replicate it to a second store, if you need the archived files after a disk loss: the processors can re-fetch current upstream data, but not files a publisher has since removed.
