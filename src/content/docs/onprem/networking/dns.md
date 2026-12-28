---
title: "DNS"
nav: "DNS"
description: "DNS for a self-hosted install: the records to create, what resolves at runtime, and why management access does not depend on it."
order: 2
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/dns"]
checked: ["onprem-k3s@d1c0cf9"]
updated: "28 Dec 2026"
---
The install answers only to names under your own domain. This page covers DNS at setup, at runtime, and for management.

## Setup

### The names

| Name | Default | Setting | Serves |
|---|---|---|---|
| API | `api.<domain>` | `onprem.api.hostname` / `API_HOSTNAME` | the VDB API over HTTPS |
| Database | `db.<domain>` | `onprem.db.hostname` / `DB_HOSTNAME` | the Postgres primary, TLS on 5432 |
| Read-only database | `db-ro.<domain>` | `onprem.db.readHostname` / `DB_RO_HOSTNAME` | the read-only pool, TLS on 5432 |
| Status page (optional) | none | `onprem.status.hostname` / `STATUS_HOSTNAME` | the [public status page](/onprem/observability/status-access/#public-name) over HTTPS |
| AI Firewall (optional) | `guardrails.<domain>` | `onprem.aiFirewall.subdomain` / `AI_FIREWALL_SUBDOMAIN` | the [AI Firewall](/onprem/components/ai-firewall/) over HTTPS |

`<domain>` is `onprem.domain` / `DOMAIN`. A request for any other name gets a 404 over HTTP and is refused by Postgres.

### The records

1. Run `just dns`. It prints the records as zone-file lines from the host's own settings, and changes nothing.
2. Create them at your DNS provider.
3. Run `just dns --check`. Each record reports `OK`, `MISSING` or `WRONG`.

| Record | Names | Value |
|---|---|---|
| A | every name above that you use | `onprem.publicIPv4` / `PUBLIC_IPV4`; when unset, `just dns` detects your public address. On an [internal-only install](#internal-only-installs), the host's LAN address |
| AAAA | the same names, with IPv6 on | the host's stable IPv6 address |
| CAA (optional) | the domain | `0 issue "letsencrypt.org"`. Keep it if your zone already has CAA records |

Create them as **DNS-only** records. A proxy or CDN in front breaks both Postgres and certificate validation, which must reach the host itself. On Cloudflare, the [sample Terraform configuration](/onprem/networking/dns-terraform/) creates them.

Behind NAT, the A records carry your router's public address, and the router forwards 80 and 443 to the host.

### Certificates depend on DNS

| `onprem.api.tls` / `TLS` | DNS needed | Certificate |
|---|---|---|
| `acme` | public records, and port 80 open to the internet | Let's Encrypt over HTTP-01, renewed automatically |
| `acme` with `onprem.api.acmeDns` / `ACME_DNS` | your domain's zone on Cloudflare; no open port | Let's Encrypt, [validated by a DNS record](/onprem/networking/dns-terraform/#validation-by-dns), renewed automatically |
| `selfsigned` | internal names only | issued on the host; clients must trust it |
| `none` | internal names only | none; put your own TLS proxy in front |

With `acme`, one certificate covers the API name, one covers both database names, and a public status page and each firewall have their own. [DNS records with Terraform](/onprem/networking/dns-terraform/#lets-encrypt-validation) lists what validation needs. Postgres clients connect with full verification against the system trust store.

### Internal-only installs

For an install that only your network uses:

1. Set `onprem.api.httpAllow` / `HTTP_ALLOW` to your private ranges, such as `192.168.1.0/24`. With IPv6 on, add your network's own IPv6 range.
2. Choose the certificate: `acme` with [validation by DNS](/onprem/networking/dns-terraform/#validation-by-dns), `selfsigned` or `none`.
3. Run `just dns`. It prints the host's LAN address for each name, and no AAAA records. If it detects the wrong address, set `onprem.lanIPv4` / `LAN_IPV4`. The database names follow `onprem.db.allow`: with a public range there, they keep the public address.
4. Create the records in your internal DNS. Public DNS works too: anyone can read the address there, but not reach it.

A client that comes over [WireGuard](/onprem/networking/break-glass/) needs the host's LAN address in its `AllowedIPs`, and the WireGuard range in `httpAllow`.

## Runtime

| Who resolves | What | If it fails |
|---|---|---|
| API clients | the API name | clients cannot connect; the host itself is unaffected |
| Database clients | the two database names | connections fail, because TLS routing is by name |
| The host and its pods | the registry, the manifest URL, each processor's source hosts, your AI endpoints | image pulls and processor runs fail and are retried on the next schedule |
| cert-manager and Let's Encrypt | the API and database names, at each renewal | the certificate is not renewed; the current one works until it expires |

The host uses the resolvers its network gives it. Processor pages list each source's hosts for resolver allow-lists.

**Changing address.** Lower the records' TTL a day ahead, change the address, then run `just dns --check`. With IPv6 from a provider prefix, the AAAA value changes when the prefix does: point dynamic DNS at the stable address that `just verify host` names.

**Recognising a DNS fault.** `just verify api` reports a mismatch when the API name's records point somewhere other than the host. With IPv6 off, an AAAA record sends IPv6 clients nowhere: remove it. A processor that cannot resolve its source fails that run and tries again on its next schedule.

## Management

Administration does not use the public names. Your SSH alias holds the host's address, or its tunnel address, so every `just` recipe works during a DNS outage or before any record exists.

| Path | Addressed by |
|---|---|
| SSH on the LAN | the host's LAN address in your SSH alias |
| SSH over [WireGuard](/onprem/networking/break-glass/) | the host's tunnel address in your SSH alias |
| The WireGuard endpoint | your router's public address, or a dynamic-DNS name when that address changes |

Keep the dynamic-DNS name for the WireGuard endpoint in a different zone, or with a different provider, from the API records, so one DNS failure cannot take both.

## Related

- [DNS records with Terraform](/onprem/networking/dns-terraform/): a sample configuration that creates the records on Cloudflare.
- [Install step 8](/onprem/install/8-dns-and-checks/): DNS in the install order.
- [Runtime traffic](/onprem/networking/runtime-traffic/): who may connect once the names resolve.
