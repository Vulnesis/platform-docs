---
title: "DNS records with Terraform"
nav: "DNS with Terraform"
description: "A sample Terraform configuration that creates an install's DNS records on Cloudflare, including what Let's Encrypt validates through."
order: 3
sources: ["onprem-k3s/examples/dns-cloudflare/README.md", "onprem-k3s/examples/dns-cloudflare/main.tf", "onprem-k3s/examples/dns-cloudflare/variables.tf", "onprem-k3s/scripts/dns"]
checked: ["onprem-k3s@d1c0cf9"]
updated: "28 Dec 2026"
---
The repository carries a sample Terraform configuration, `examples/dns-cloudflare`, that creates the records from [DNS](/onprem/networking/dns/#the-records) in a Cloudflare zone you own. It runs on your workstation with Terraform 1.6 or later, or OpenTofu. Creating the same records by hand gives the same result, and nothing else in the install uses Terraform or Cloudflare.

## What it creates

| Name | Type | Value | Serves |
|---|---|---|---|
| `api.<domain>` | A, AAAA | the host's public address | the API on 443, and Let's Encrypt validation on 80 |
| `db.<domain>` | A, AAAA | the host's public address | the Postgres primary on 5432, and validation for its certificate |
| `db-ro.<domain>` | A, AAAA | the host's public address | the read-only pool on 5432, and validation for its certificate |
| `<domain>` | CAA | `0 issue "letsencrypt.org"` | permission for Let's Encrypt to issue |

Every record is DNS-only with a TTL of 300, the values `just dns` prints.

## Let's Encrypt validation

With `onprem.api.tls = "acme"` / `TLS=acme`, cert-manager answers HTTP-01 on port 80 of each name. The A and AAAA records are what Let's Encrypt validates through. For a host the internet cannot reach, use [validation by DNS](#validation-by-dns).

| Needed | Where |
|---|---|
| A and AAAA records, DNS-only | this configuration |
| CAA record allowing `letsencrypt.org` | this configuration, `caa` |
| Port 80 open to the internet | `onprem.api.httpAllow` / `HTTP_ALLOW` set to `any`, and a router forward behind NAT |
| `_acme-challenge` TXT records | not used |
| A DNS credential on the host | not used |

### Validation by DNS

With `onprem.api.acmeDns = "cloudflare"` / `ACME_DNS=cloudflare`, cert-manager proves each name under your domain with a short-lived `_acme-challenge` TXT record. No port need be open to the internet. The domain's zone must be on Cloudflare.

1. Create a Cloudflare API token with one permission, **Zone / DNS / Edit**, for that zone only.
2. Add it to the host's secrets file as `ACME_DNS_CLOUDFLARE_TOKEN`:

```bash
printf 'ACME_DNS_CLOUDFLARE_TOKEN=%s\n' "$TOKEN" | just secret-add
```

3. Set the option, then apply it with `just nixos-switch`, or `just up api` on other Linux.

Whoever holds the token can change every record of the zone, so make one for this host alone. cert-manager creates and removes the TXT records itself; leave them out of Terraform. A name outside your domain is still validated over port 80.

## Variables

| Variable | Value | Example |
|---|---|---|
| `zone_id` | the zone's ID, from its Overview page in Cloudflare | `0123456789abcdef0123456789abcdef` |
| `domain` | `onprem.domain` / `DOMAIN` | `example.com` |
| `public_ipv4` | the A value `just dns` prints; empty creates no A records | `192.0.2.10` |
| `public_ipv6` | the AAAA value `just dns` prints; empty creates no AAAA records | `2001:db8::10` |
| `api_hostname` | `onprem.api.hostname` / `API_HOSTNAME`, when not the default | `vdb.example.com` |
| `db_hostname` | `onprem.db.hostname` / `DB_HOSTNAME`, when not the default | `pg.example.com` |
| `db_ro_hostname` | `onprem.db.readHostname` / `DB_RO_HOSTNAME`, when not the default | `pg-ro.example.com` |
| `ttl` | record TTL in seconds | `300` |
| `caa` | `false` when the zone's CAA records are managed elsewhere | `true` |

The plan stops when both `public_ipv4` and `public_ipv6` are empty.

A host behind carrier-grade NAT has no inbound IPv4: leave `public_ipv4` empty and set `public_ipv6`. Let's Encrypt then validates over IPv6, so port 80 must be open to the host's IPv6 address, and clients reach the API over IPv6 only. `just dns` still prints A lines and `just dns --check` reports them `MISSING`; both are expected. For IPv4 clients, use the [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/).

Copy `terraform.tfvars.example` to `terraform.tfvars`, which Git ignores, and set the values there.

## The API token

| Property | Value |
|---|---|
| Permission | Zone, DNS, Edit |
| Zone resources | this zone only |
| Environment variable | `TF_VAR_onprem_dns_cloudflare_api_token` |

The configuration reads the token from that variable only and ignores `CLOUDFLARE_API_TOKEN`, a name that Wrangler and other tools also read. Export the variable from your secret store for the plan and apply, then unset it. The token is never written to `terraform.tfvars` or to the state file.

## Apply

1. Run `just dns` and enter its values in `terraform.tfvars`.
2. Export `TF_VAR_onprem_dns_cloudflare_api_token`.
3. In `examples/dns-cloudflare`, run `terraform init`, then `terraform plan`, then `terraform apply`.
4. Unset the variable.
5. Run `just dns --check`. Each record reports `OK`.
6. Run `just up api` to request the certificates now, then `just verify api db`.

## Afterwards

| Event | Action |
|---|---|
| Your public IPv4 or IPv6 prefix changes | set the new `public_ipv4` or `public_ipv6` and apply |
| A name already exists in the zone | import it with `terraform import`, or delete it, before the first apply |
| Another certificate authority also issues for the zone | add its CAA record in Cloudflare, or set `caa` to `false` |
| You move workstations | take `terraform.tfstate` with you, or configure your own backend |

## Related

- [DNS](/onprem/networking/dns/): the names, the records and what resolves at runtime.
- [Install step 8](/onprem/install/8-dns-and-checks/): DNS and certificates in the install order.
- [Runtime traffic](/onprem/networking/runtime-traffic/): opening port 80 for validation.
