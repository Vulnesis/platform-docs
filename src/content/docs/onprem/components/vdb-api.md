---
title: "VDB API"
description: "The vdb-api image: its environment, health checks, resources, organization keys, and which processors each group of routes needs."
order: 3
sources: ["onprem-k3s/deploy/vdb-api/vdb-api.yaml", "onprem-k3s/scripts/org", "onprem-k3s/docs/operator-manual.md", "vdb-api GET /v2/spec"]
checked: ["onprem-k3s@d5e5d0f", "vdb-api@dca17ef", "cli@384bd0028"]
updated: "24 Dec 2026"
---
The VDB API serves the database over HTTPS with the same routes, parameters and plan gates as the hosted API at `api-vdb.vulnes.is`. The [endpoint reference](/vdb-api/reference/endpoints/) applies to your install; your own `GET /v2/spec` is the authoritative list for the version you run.

Set up in [install step 5](/onprem/install/5-provision/), with keys from [step 7](/onprem/install/7-organisation/) and names from [step 8](/onprem/install/8-dns-and-checks/). Settings: [Customisation](/onprem/administer/customisation/#domain-tls-and-access). Network: [Runtime traffic](/onprem/networking/runtime-traffic/).

## Image

`vdb-api:<tag>` from your registry. Tags are vdb-api commits, and `main` follows releases. Pin a commit for repeatable deployments. It listens on port 3000 over plain HTTP: terminate TLS in front of it.

| Check | Path | Meaning |
|---|---|---|
| Liveness | `GET /health` | the process is up |
| Readiness | `GET /ready` | 503 `{"status":"warming"}` until its caches are warm, then 200. Route traffic only when ready |

It runs as uid 65532 with a read-only root filesystem and needs a writable `/tmp`. The reference requests 0.5 CPU and 1 GiB and limits memory to 3 GiB per replica; `API_REPLICAS` sets the count, and rolling updates add a replica before removing one.

## Environment

| Variable | Value on a self-hosted install |
|---|---|
| `DATABASE_URL_WRITE`, `DATABASE_URL_READ`, `SAAS_DATABASE_URL` | Postgres connection strings (see [PostgreSQL](/onprem/components/postgresql/)) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `ARTIFACTS_BUCKET`, checksum settings | the object store (see [Object store](/onprem/components/object-store/)) |
| `AUTH_BACKEND` | `local`: the API checks organization keys itself |
| `AUTH_LOCAL_KEY` | 32 random bytes, hex. Seals every organization secret. Back it up: a new one invalidates every key |
| `JWT_SECRET` | 32 random bytes, hex. Signs the 15-minute session tokens from `/v2/auth/token` |
| `SNAPSHOT_BASE_URL`, `PUBLIC_BASE_URL` | `https://<your API hostname>`, so links the API writes point at your install |
| `ORIGIN_PROXY` | `stored-first`: public records come from your bucket, and from their publisher only when none is stored (see [Object store](/onprem/components/object-store/#raw-routes)) |
| `AI_FIREWALL_BASE_URL` | the address of your own [AI Firewall](/onprem/components/ai-firewall/); empty while that is off, so no gateway is advertised |
| `SSL_CERT_FILE` | `/etc/ssl/certs/ca-certificates.crt`, the system bundle, for outbound TLS |
| `PORT`, `LOG_LEVEL` | `3000`, `info` |

Leave the hosted-only settings unset; each falls back on its own: KMS signing and bring-your-own-key KMS, AppConfig feature flags, the GitHub token secret, and the upload bucket and queue (uploads stay off). The API makes no AI calls and has no AI settings.

## Organizations and keys

Keys are issued on your install and never involve Vulnesis. In onprem-k3s:

- `just org-add NAME [plan]` creates an organization (plan `enterprise` unless given: `community`, `pro`, `teams`, `business` or `enterprise`).
- `just org-key create ORG_UUID` prints the secret, the API key and the `Authorization` header once; clients use the API key, not the secret; `rotate` replaces it (the old one stops within a minute); `revoke` removes it; `just org-list` lists organizations, their members and plans.
- `just member-add ORG_UUID NAME` adds a member: a principal of the organization with its own UUID and key, so one client can be revoked without touching the others.
- `just auth-keys` (optional, before any key is issued) generates `AUTH_LOCAL_KEY` and `JWT_SECRET` with OpenSSL on your machine; otherwise the host generates them.

[Administrator tools](/onprem/administer/administrator-tools/) walks through these in order.

Clients send `Authorization: ApiKey UUID:API_KEY`, or sign with SigV4 using the organization's or member's UUID as the access key. Authentik tokens are not accepted. The plan decides gated fields and routes exactly as on the hosted API.

## Which routes need which processors

A route answers from whatever the enabled processors have written; with a source off, its records are simply absent.

| Routes | Needs |
|---|---|
| `/v2/vuln/{identifier}`, `/info`, `/search/vulns`, `/identifiers`, `/timeline` | [Vulnerability records](/onprem/reference/processor-catalogue/#vulnerability-records), plus any advisory source |
| `/affected`, `/fixes/registry`, `/{package}/versions`, `/packages/*`, `/scan/*`, `/v2/cli.sca` | [Ecosystem advisory databases](/onprem/reference/processor-catalogue/#ecosystem-advisory-databases) and [package registries](/onprem/reference/processor-catalogue/#package-registries) |
| `/fixes/distributions` | [Linux distributions](/onprem/reference/processor-catalogue/#linux-distributions) |
| `/advisories`, vendor `/archives` | [Vendor](/onprem/reference/processor-catalogue/#vendor-security-advisories) and [government](/onprem/reference/processor-catalogue/#government-and-cert-advisories) advisories |
| `/kev`, `/vulnetix-kev`, `/iocs`, `/sightings`, `/malware/*`, `/threat-actors` | [Known exploited and threat activity](/onprem/reference/processor-catalogue/#known-exploited-and-threat-activity) |
| `/exploits*`, `/snort-rules`, `/yara-rules`, `/nuclei`, `/virtual-patches`, `/countermeasures` | [Exploits and detection content](/onprem/reference/processor-catalogue/#exploits-and-detection-content) (defences also need [AI](/onprem/components/ai/)) |
| `/triage`, EPSS and CESS fields, `/eol/*`, `/scorecard` | [Scoring, lifecycle and enrichment](/onprem/reference/processor-catalogue/#scoring-lifecycle-and-enrichment) |
| `/summary`, trends, `/malware-campaigns`, every vendor `/archives` list, `/msrc/patch-tuesdays` | [summary-processor](/onprem/processors/summary-processor/): these answer 503 until it has run once. In onprem-k3s, `just proc apply` starts it once when it has never succeeded; with your own tooling, run it once after a fresh install or restore |
| `/raw/*` | the MITRE CVE, GHSA, OSV and EUVD processors (see [Object store](/onprem/components/object-store/#raw-routes)) |

Each processor page lists its exact routes.

`PUBLIC_BASE_URL` is the address clients use for your API; onprem-k3s sets it to your API hostname. With it set, `/v2/info` links to your own `/v2/vuln/{id}` and `/v2/raw/{source}/{id}`, and the document links in the `/redhat`, `/msrc` and `/broadcom` archives point at `/v2/archive-files/...` on your install, which serves those documents from your bucket with the same API key. Unset, those links name the hosted `vulnes.is` domain.

`ORIGIN_PROXY` sets where `/v2/raw` and `/v2/archive-files` read a public record. onprem-k3s sets `stored-first`: your stored copy, then the publisher when none is stored. `stored-only` never contacts a publisher; use it on an install without internet access. Unset or `origin` asks the publisher first, as the hosted API does.

Identifiers are matched as stored. CVE and GHSA ids and a fixed list of upper-case families (such as PYSEC, RUSTSEC, RHSA) are normalised; every other id, such as `cisco-sa-...` or `msrc_CVE-...`, must be sent in its stored case and is then found.

## List routes and their cache

The list routes (`/ecosystems`, `/sources`, `/metric-types`, `/exploit-sources`, `/exploit-types`, `/fix-distributions` and `/eol/categories`) answer from a computed list. An expired list is still served, for up to 23 hours after it expires, while one refresh runs.

| Header or answer | Meaning |
|---|---|
| `X-Cache` | `fresh`, `stale` (expired, a refresh is running) or `miss` (computed for this request) |
| `X-Data-As-Of` | when the list was computed, in Unix milliseconds |
| `503` with `Retry-After: 30` | no list was ready within 25 seconds; retry after the wait |

Each complete list is also saved to the object store and loaded when the API starts, so a restart serves lists at once (see [Object store](/onprem/components/object-store/#what-is-stored)). On the first start against a database nothing is saved yet: `/ecosystems` answers `503` until its first query finishes, which takes minutes on a full database. Ecosystem package counts count a package once, however many sources list it.

## Point the CLI at your install

Depends on: an organization and its API key from [install step 7](/onprem/install/7-organisation/), and the API name resolving ([step 8](/onprem/install/8-dns-and-checks/)).

Set three environment variables where the CLI runs:

| Variable | Value |
|---|---|
| `VULNESIS_API_URL` | your API address, such as `https://api.example.com` |
| `VULNESIS_ORG_ID` | the organization's UUID, such as `00000000-0000-0000-0000-000000000000` |
| `VULNESIS_API_KEY` | the `api key` line that `just org-key create` printed, not the `secret` line |

`vulnesis scan`, the SCA enrichment, quality gates and every `vulnesis vdb` command then use your install, and each scan is saved to the organization in your install's own database ([PostgreSQL](/onprem/components/postgresql/)). Alternatively, `vulnesis auth login --api-url https://api.example.com --org-id ORG_UUID --api-key API_KEY` stores the key and saves the address for later commands.

Check: `vulnesis auth status` shows the environment as the credential source and your API address, and [a scan is saved](/onprem/install/8-dns-and-checks/#check-that-a-scan-is-saved).
