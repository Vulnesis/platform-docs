---
title: "Object store"
description: "The S3-compatible bucket that holds archived upstream files, exploit content and CLI scan artifacts, and how the processors and the VDB API reach it."
order: 2
sources: ["onprem-k3s/deploy/garage", "onprem-k3s/scripts/s3", "onprem-k3s/deploy/processors/common.yaml", "onprem-k3s/deploy/vdb-api/vdb-api.yaml", "vdb-api /v2/raw routes"]
checked: ["onprem-k3s@b85ba2a7", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
---
The object store keeps what does not belong in Postgres: the upstream files the processors fetched, exploit and proof-of-concept files, and what the CLI uploads with scans. Any S3-compatible store works. The reference deployment runs Garage on one node.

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
| Upstream files as fetched (advisory JSON, feed snapshots, bundle archives), for audit and replay | most processors | not served in the current release (see below) |
| Exploit and proof-of-concept files | exploit processors | `GET /v2/exploits/{exploitUuid}/archive` and its `/meta` |
| Files that failed to parse (quarantine) | processors | not served; for your own inspection |
| CLI scan artifacts (SARIF, insight graphs, API specs, reachability and SCA caches) | the VDB API, from `/v2/cli.*` calls | the CLI and the API |

### Raw routes

The API defines `GET /v2/raw/{source}/{cveId}` to return an upstream record as fetched, for MITRE CVE, GHSA, OSV and EUVD, and `GET /v2/raw/sources` to list those and the NVD, VulnCheck and CISA KEV bundle archives (Business plan or above). From vdb-api `eb3f16f` the per-record routes work as follows:

| Source | Request by | Works for |
|---|---|---|
| `mitre-cve` | CVE id | every MITRE record already loaded |
| `osv` | the advisory's own id | every archived OSV record |
| `ghsa` | GHSA id, or a CVE aliased to one | no records yet: it needs a processor change that arrives with the next published manifest |
| `euvd` | EUVD id, or a CVE aliased to one | the same |
| `nist-nvd`, `vulncheck-nvd`, `vulncheck-kev`, `cisa-kev` | not retrievable per record (400) | listed only; nothing writes these bundle archives self-hosted |

`/v2/raw/sources` reports whether each source is available. The newest archived version of a record is returned. An API image older than that commit answers 404 for every source. Each processor page states what it archives.

## Reference deployment

Garage listens inside the cluster at `s3.garage.svc.cluster.local:3900`, with a CoreDNS rewrite so virtual-host names resolve. Its metadata and data live on host paths under `GARAGE_DIR`, which can be a disk of its own. `GARAGE_CAPACITY` is what the node offers to the layout and `GARAGE_DATA_SIZE` the volume size; start at 200 GB. The bootstrap step creates the bucket and one key per consumer, and writes them to the processor and API Secrets; no key comes from outside the host.

Garage in the reference is a single copy. Back the bucket up, or replicate it to a second store, if you need the archived files after a disk loss: the processors can re-fetch current upstream data, but not files a publisher has since removed.
