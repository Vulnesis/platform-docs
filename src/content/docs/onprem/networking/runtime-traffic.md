---
title: "Runtime traffic"
nav: "Runtime traffic"
description: "What reaches the install and what it reaches while it runs: API and Postgres access ranges, TLS, and the outbound hosts for an egress allow-list."
order: 4
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/nix/modules/host.nix", "onprem-k3s/versions.env"]
checked: ["onprem-k3s@d1c0cf9"]
updated: "29 Dec 2026"
---
At runtime, clients connect inbound to the API and optionally to Postgres, and the host connects outbound to fetch images and data.

## Inbound

| Service | Port | Who may connect | Setting |
|---|---|---|---|
| VDB API | 443, and 80 for validation and redirect | `any`, or the ranges you list | `onprem.api.httpAllow` / `HTTP_ALLOW` |
| AI Firewall, when on | 443, and 80 for validation and redirect | the same ranges as the API | `onprem.api.httpAllow` / `HTTP_ALLOW` |
| Postgres primary and read-only pool | 5432 | nobody, until you list ranges | `onprem.db.allow` / `DB_ALLOW` |

- Ranges are CIDRs of either address family. With IPv6 on, include an IPv6 range unless the value is `any`.
- `acme` certificates need `httpAllow` set to `any`, because the certificate authority validates over port 80 from the internet, unless you use [validation by DNS](/onprem/networking/dns-terraform/#validation-by-dns). [Let's Encrypt validation](/onprem/networking/dns-terraform/#lets-encrypt-validation) lists the DNS records it validates through.
- TLS ends at the gateway on the host, which routes by the name the client asks for. Postgres clients need a client library that sends the server name, which PostgreSQL 14 and later do.
- The ranges are enforced at the gateway's load balancer.

Give Postgres access only to the networks that need SQL, such as an analytics host. API clients need 443 alone.

## Outbound

The host and its pods connect outbound over HTTPS, and use your network's DNS and time servers.

| Destination | When | Why |
|---|---|---|
| `packages.vulnes.is`, or your own registry | install, upgrade, and whenever an image is pulled again after the weekly clean-up | the VDB API and processor images |
| The manifest URL (`vulnes.is` by default) | install, upgrade, and every 6 hours on NixOS | `processors.json` |
| `docker.io`, `ghcr.io`, `github.com`, `k3s.io` and the other public sources of the platform components | install, upgrade and `just verify` | k3s, CloudNativePG and Postgres, Garage, cert-manager, the backup plugin and mirror image, Headlamp, and the small images the checks run |
| `cache.nixos.org` and `github.com` | each build of a NixOS host | system packages |
| `proxy.golang.org`, `sum.golang.org` and `registry.npmjs.org` | the first build of a NixOS host with [Beszel](/onprem/observability/beszel/), and after an update of it | its source packages, as the host compiles it |
| `web.archive.org` | a build that compiles Netdata, with [its dashboard](/onprem/observability/netdata-access/#what-the-build-needs) on | the pinned dashboard release |
| `acme-v02.api.letsencrypt.org` | certificate issue and renewal, with `acme` | certificates |
| `api.cloudflare.com` | certificate issue and renewal, with validation by DNS | the validation records |
| `checkip.amazonaws.com` | `just dns`, when `onprem.publicIPv4` is unset | detecting your public address |
| `one.one.one.one` | hourly on a NixOS host behind NAT, with the Headlamp pages on; never with `publicAddressLookup = false` | the public address shown on [Health](/onprem/observability/cluster/#what-the-host-reports) |
| Each enabled processor's source hosts | on each processor's schedule | the data |
| `raw.githubusercontent.com`, `api.osv.dev`, `euvdservices.enisa.europa.eu`, `security.access.redhat.com`, `msrc.microsoft.com` | when a client asks the VDB API for a public record your bucket does not hold; never with `ORIGIN_PROXY: stored-only` | [raw records](/onprem/components/object-store/#raw-routes) from their publisher |
| Cloudflare's tunnel network, port 7844 TCP and UDP | while the [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/) is on | the tunnel connector |
| Your backup store, and the [mirror](/onprem/administer/backup-mirror/) store | while [backups](/onprem/administer/backups/) are on | WAL and base backups |
| `github.com`, or your `BACKUP_MIRROR_AGE_URL` | when a mirror job has no checked copy of age | the age release |
| Your egress relay | when a task has its proxy settings, on that task's schedule | fetching a source through [another network](/onprem/components/processors/#egress-proxy-for-a-source) |
| Package registries, or your mirrors of them | when a client installs through the [Package Firewall](/onprem/components/package-firewall/) | package lists and files |
| The model providers you use, such as `api.openai.com`, or your own model servers | when a client sends a request through the [AI Firewall](/onprem/components/ai-firewall/) | prompts and answers |
| Your AI endpoints | when configured | [AI](/onprem/components/ai/) |
| GitHub and the package registries, and your mirrors | while a [sandbox](/onprem/components/sandbox/#egress-proxy) session runs | cloning the project and installing its dependencies |
| Your notification recipients | when [notifications](/onprem/components/notifications/) are on and a rule matches | delivering the message |

With IPv6 on, processors connect to a source over IPv6 first and try IPv4 only when that fails, for web requests, the object store, git clones and the database.

Once installed, the image and manifest pulls are the only connections to Vulnesis. The API and processors send no telemetry.

### Building an egress allow-list

1. Start with the rows above that apply to your install.
2. Add the outbound hosts from the page of each processor you enable. Each page lists them under **Source**.
3. Disable the processors whose sources you do not allow, with `onprem.processors.disabled` / `PROCESSORS_DISABLED`, so they do not fail on every run.

Allow by host name where your firewall can. Many sources are served from content networks whose addresses change.

### Mirrored and offline installs

Point `onprem.images.registry` / `REGISTRY` at your mirror and `onprem.images.processorsManifestUrl` / `PROCESSORS_MANIFEST_URL` at your own copy of the manifest. The host then makes no connection to Vulnesis. Processors still need their sources: an install with no route to a source keeps the data it had from seeding.

## Related

- [Networking overview](/onprem/networking/overview/): the full port table.
- [VDB API](/onprem/components/vdb-api/) and [PostgreSQL](/onprem/components/postgresql/): the services behind these ports.
- [Processor catalogue](/onprem/reference/processor-catalogue/): every processor and its source.
