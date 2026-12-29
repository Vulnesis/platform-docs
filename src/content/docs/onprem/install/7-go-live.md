---
title: "7. Go live"
nav: "7. Go live"
description: "Publish the DNS records, get certificates, add source keys, and check that the API answers and saves a scan."
order: 8
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/dns", "onprem-k3s/secrets.tsv", "onprem-k3s/headlamp/src"]
checked: ["onprem-k3s@3934434"]
updated: "30 Dec 2026"
---
## DNS and certificates

```bash
just dns            # the records to create
just dns --check    # after you create them
just up api         # request the certificates
```

Create the records DNS-only, not proxied. Let's Encrypt needs ports 80 and 443 reachable from the internet. For other set-ups, see [DNS](/onprem/networking/dns/), [Terraform for Cloudflare](/onprem/networking/dns-terraform/) and [validation by DNS](/onprem/networking/dns-terraform/#validation-by-dns).

## Third-party credentials

Most processors need none. In Headlamp, **Access** shows each key that is not set, with the command that adds it. For example:

```bash
printf 'NIST_API_KEY=%s\n' "$(cat nist.key)" | just secret-add
just secrets-sync && just proc apply
```

[Processors](/onprem/components/processors/#credentials-and-suspension) lists which task needs which key.

## Fill the database

Scheduled processors fill the database on their own. To start now, open **Processors** and choose **Run now**, in the order given in [Backfill](/onprem/install/backfill/).

## Check

1. Headlamp **Health** shows every part running and its certificates issued.
2. From your workstation:

```bash
just verify
just verify-from-here
curl -fsS https://api.example.com/ready
```

`/ready` returns 503 while the caches warm. `just verify s3` prints `SKIP` while imports use the whole processor quota: run it again later.

## Check that a scan is saved

1. Run `vulnesis scan` in a project with a dependency manifest.
2. After a few seconds, ask for a package from it:

```bash
curl -fsS -H "Authorization: ApiKey UUID:API_KEY" "https://api.example.com/v2/packages/org?q=PACKAGE"
```

## Next

[Production readiness](/onprem/install/readiness/). [Netdata](/onprem/observability/netdata/) and the [status page](/onprem/observability/status-page/) show how the host is doing.
