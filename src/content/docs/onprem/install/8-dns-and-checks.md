---
title: "8. DNS, credentials and checks"
nav: "8. DNS and checks"
description: "Publish the DNS records, get the certificates issued, add third-party source credentials, confirm the processors run and run every check."
order: 10
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/dns", "onprem-k3s/secrets.tsv"]
checked: ["onprem-k3s@a194b46"]
updated: "17 Dec 2026"
---
This step makes the install reachable by name, gives the processors their source credentials, and proves each layer works.

## Before you start

- Control of the DNS zone for `onprem.domain`.
- With `acme`: ports 80 and 443 reachable from the internet, forwarded to the host if it is behind NAT.
- The keys for the third-party sources you subscribe to.

## DNS

1. Run `just dns`. It prints the records your settings need and changes nothing.
2. Create them at your DNS provider as DNS-only records, not proxied. On Cloudflare, the [sample Terraform configuration](/onprem/networking/dns-terraform/) creates them.
3. Run `just dns --check`. It reports `OK`, `MISSING` or `WRONG` for each record.

| Record | Name | Value |
|---|---|---|
| A | the API name, the database name, the read-only database name | your public IPv4 address |
| AAAA | the same three names, with IPv6 on | the host's stable IPv6 address |
| CAA (optional) | your domain | `0 issue "letsencrypt.org"` |

[DNS](/onprem/networking/dns/) covers internal names, address changes and what resolves at runtime.

## Certificates

With `acme`, cert-manager requests the certificates once the records resolve and renews them itself. [Let's Encrypt validation](/onprem/networking/dns-terraform/#lets-encrypt-validation) lists what it needs. Run `just up api` to request them now. With `selfsigned` or `none`, no DNS or internet access is needed.

## Third-party credentials

Most processors need no credential. A task whose required key is missing is scheduled suspended.

1. Add each key with `just secret-add`, one `KEY=value` line on its standard input.
2. Run `just secrets-sync`.
3. Run `just proc apply`. It applies the schedule again with the new credentials, and resumes the processors after seeding.
4. Run `just proc status`. A task still waiting shows `suspended: needs KEY`.

| Key | Source |
|---|---|
| `NIST_API_KEY` | NVD |
| `VULNCHECK_TOKEN` | VulnCheck KEV and NVD++ |
| `CROWDSEC_APIKEY` | CrowdSec |
| `VARIOT_API_TOKEN` | VARIoT |
| `OSM_API_TOKEN` | OpenSourceMalware |
| `GITHUB_APP_ID`, `APP_PRIVATE_KEY` | a GitHub App of yours |
| `AI_GATEWAY_TOKEN`, `EMBED_API_KEY`, `SYSTEMONE_API_KEY`, `TYPESAFE_API_KEY` | your own [AI](/onprem/components/ai/) endpoints |

[Processors](/onprem/components/processors/#credentials-and-suspension) lists which tasks need which key, and each processor page names its own.

## Check

Run each check. All must pass.

| Check | Passes when |
|---|---|
| `just dns --check` | every record is `OK` |
| `just verify host` | the node is ready, every pod is running and the gateway answers |
| `just verify db` | migrations, extensions, roles and grants are in place, the primary accepts writes, and the database certificate is issued |
| `just verify s3` | an object can be put, read, listed and deleted, and an unknown bucket is refused |
| `just verify api` | the API answers over HTTPS by name and through DNS, with a valid certificate |
| `just verify proc` | the processors are scheduled |
| `just verify-from-here` | ports 80 and 443 answer from your workstation on every address the host has |
| `/health` on the API name | 200 |
| `/ready` on the API name | 200. It returns 503 while the caches warm |
| A request with your key, such as `/v2/vuln/CVE-2021-44228/affected` | data is returned |
| `just proc status` | no task is suspended for a key you supplied |

`just verify` with no argument runs the five layer checks together. They run on the host; `just verify-from-here` is the only one that tests the path from outside.

[Observability](/onprem/administer/observability/) shows how to watch the host and the cluster while the checks and the first processor runs go on.

## Next

[Stability and production readiness](/onprem/install/readiness/)
