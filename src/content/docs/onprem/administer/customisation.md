---
title: "Customisation reference"
nav: "Customisation"
description: "Every onprem-k3s setting a site can change, with its NixOS option, config variable and default, and how to switch each optional feature on or off."
order: 2
sources: ["onprem-k3s/nix/modules/default.nix", "onprem-k3s/config/example.env", "onprem-k3s/hosts/example.nix", "onprem-k3s/nix/modules/wireguard.nix", "onprem-k3s/nix/modules/status.nix", "onprem-k3s/nix/modules/pgfast.nix"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
A site customises the reference deployment through one file: `hosts/<name>.nix` on NixOS, or `config/<name>.env` on other Linux. This page lists the settings a site changes. [Install step 3](/onprem/install/3-configure/) says which to set first.

Apply a change with `just nixos-switch` on NixOS, or `just up` on other Linux. On other Linux, run `just host-install` first after changing the access ranges or IPv6. Credentials are not settings: they go in the host's secrets file with `just secret-add`.

## Optional features

| Feature | Default | Turn on | Turn off |
|---|---|---|---|
| SSH | on | always on | not possible; restrict it at your perimeter |
| [WireGuard](/onprem/networking/break-glass/) | off | `onprem.wireguard.enable = true`, with at least one peer | set to false |
| [Tailscale](/onprem/observability/netdata-access/#tailscale) | off | `onprem.observability.tailscale.enable = true` | set to false |
| [Status page](/onprem/observability/status-page/) | on, from the host only | give it a [public name](/onprem/observability/status-access/#public-name) with `onprem.status.hostname` / `STATUS_HOSTNAME` | `onprem.status.enable = false` / `STATUS_ENABLE=false` |
| [Netdata](/onprem/observability/netdata/) | on | | `onprem.observability.netdata.enable = false` |
| [Headlamp](/onprem/observability/cluster/) | on | | `onprem.observability.headlamp.enable = false` |
| Let's Encrypt certificates | on | `onprem.api.tls = "acme"` / `TLS=acme` | `selfsigned` or `none` |
| IPv6 | off | `onprem.ipv6 = true` / `IPV6=true`, before the cluster is created | fixed once the cluster exists |
| Postgres from outside | closed | list ranges in `onprem.db.allow` / `DB_ALLOW` | empty the list |
| [Fast tablespace](/onprem/administer/fast-tablespace/) | off | `onprem.db.fastTablespace.enable = true` / `PG_FAST_ENABLE=true` | move every table and index back, then set to false |
| Read replica on the same host | off | `PG_INSTANCES` set to 2 or more | set to 1 |
| More API replicas | 1 | `onprem.api.replicas` / `API_REPLICAS` | set to 1 |
| [AI](/onprem/components/ai/) | off | set an endpoint under `onprem.processors.ai` | empty the endpoint |
| [Postgres backups](/onprem/administer/backups/) | off | `onprem.backup.enable = true` / `BACKUP_ENABLE=true`, with a destination | set to false |
| [Backup mirror](/onprem/administer/backup-mirror/) | off | `onprem.backup.mirror.enable = true` / `BACKUP_MIRROR_ENABLE=true` | set to false, unless the store is on the host and `localOnly` is off |
| [Notifications](/onprem/components/notifications/) | on; calls nobody until you name a recipient | name a recipient `ops` for the [cluster alerts](/onprem/observability/cluster/#events-as-notifications) | `onprem.notify.enable = false` / `NOTIFY_ENABLE=false` |
| [Sandbox](/onprem/components/sandbox/) | off | `onprem.sandbox.enable = true` / `SANDBOX_ENABLE=true` | set to false |
| A single processor | scheduled | | add its name to `onprem.processors.disabled` / `PROCESSORS_DISABLED` |
| All processors | scheduled | | `onprem.stack.processors = false` |
| Processor manifest refresh | every 6 hours | `onprem.stack.processorsInterval` | pin `processorsTag` to a commit |

WireGuard, Tailscale, Beszel, Netdata, Headlamp and the `onprem.stack` options exist on NixOS hosts only.

## Host

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.hostName` | `NODE_NAME` | required | the node's name and the object store zone. Fixed once data exists |
| `onprem.operator.user` | your own user | `ops` | the login user, with sudo |
| `onprem.operator.keys` | your own user's keys | required | SSH public keys; the only way to log in |
| `onprem.dataDir` | `DATA_DIR` | `/srv/onprem` | where the database and object store volumes live; a filesystem of its own |
| `onprem.requireDataMount` | none | true | refuses to build when the data directory is not a separate mount |
| `onprem.secretsFile` | `SECRETS_FILE` | `/var/lib/secrets/onprem.env`; `/etc/onprem-k3s/secrets.env` on other Linux | the host's secrets file |
| `onprem.nixAccessTokensFile` | none | unset | a token file that lets the host fetch a private repository when it builds from a git URL |

## Domain, TLS and access

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.domain` | `DOMAIN` | required | your DNS domain. Vulnesis's own zones are refused |
| `onprem.publicIPv4` | `PUBLIC_IPV4` | detected | the address the A records carry |
| `onprem.lanIPv4` | `LAN_IPV4` | detected | the address the A records carry when `httpAllow` lists private ranges only |
| `onprem.ipv6` | `IPV6` | false on NixOS; `auto` on other Linux | dual stack; fixed when the cluster is created. `auto` turns it on when the host has a global IPv6 address |
| `onprem.api.enable` | `API_ENABLE` | true | false for a host whose VDB API is deployed by something else. The next switch, or `just api`, removes the API's Deployment, Service and routes; the database, Gateway, certificates and firewalls stay. The status page leaves its API checks out. `just org-key` needs the API |
| `onprem.api.hostname` | `API_HOSTNAME` | `api.<domain>` | the API's name |
| `onprem.api.tls` | `TLS` | `acme` | `acme`, `selfsigned` or `none` |
| `onprem.api.acmeEmail` | `ACME_EMAIL` | empty | the certificate account's contact, required with `acme` |
| `onprem.api.acmeServer` | `ACME_SERVER` | Let's Encrypt | another ACME directory, such as your own certificate authority |
| `onprem.api.acmeDns` | `ACME_DNS` | empty (validation over port 80) | `cloudflare` validates names under your domain by a DNS record, so no port need be open to the internet; see [Validation by DNS](/onprem/networking/dns-terraform/#validation-by-dns) |
| `onprem.api.httpAllow` | `HTTP_ALLOW` | `any` | who may reach ports 80 and 443 |
| `onprem.api.replicas` | `API_REPLICAS` | 1 | API instances |
| `onprem.db.hostname` | `DB_HOSTNAME` | `db.<domain>` | the Postgres primary's name |
| `onprem.db.readHostname` | `DB_RO_HOSTNAME` | `db-ro.<domain>` | the read-only pool's name |
| `onprem.db.allow` | `DB_ALLOW` | empty (closed) | who may reach port 5432 |

See [DNS](/onprem/networking/dns/), [DNS records with Terraform](/onprem/networking/dns-terraform/) and [Runtime traffic](/onprem/networking/runtime-traffic/).

## Database

On NixOS these go inside `onprem.extraConfig`; on other Linux they are variables.

| Key | Default | Meaning |
|---|---|---|
| `PG_INSTANCES` | 1 | database instances; 2 or more adds replicas behind the read-only name |
| `PG_MAX_SLOT_WAL_KEEP_SIZE` | `-1` (no limit) | the most WAL a replication slot may hold back, such as `50GB`. With a limit, a stalled reader loses its slot instead of filling the Postgres volume, and a replica that falls further behind must be copied again. No restart |
| `PG_STORAGE` | `1500Gi` | the volume's size label; the database can grow to fill the data disk |
| `PG_STORAGE_CLASS` | `local-path` | the storage class of the database volumes; it applies to volumes created after a change, so a running database stays where it is. See [Move the database to another disk](/onprem/components/postgresql/#move-the-database-to-another-disk) |
| `PG_MAX_CONNECTIONS` | 200 | Postgres's connection limit, 3 of them kept for superusers. See [Connections](/onprem/components/postgresql/#connections) |
| `PG_SHARED_BUFFERS` | `4GB` | Postgres shared memory |
| `PG_EFFECTIVE_CACHE_SIZE` | `12GB` | the planner's estimate of cache available |
| `PG_MEMORY_REQUEST`, `PG_MEMORY_LIMIT` | `6Gi`, `10Gi` | the database pod's memory |

See [PostgreSQL](/onprem/components/postgresql/) and [Hardware](/onprem/get-started/hardware/#how-the-memory-divides).

### Fast tablespace

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.db.fastTablespace.enable` | `PG_FAST_ENABLE` | false | a second tablespace, `fast`, on a faster disk |
| `onprem.db.fastTablespace.imageFile` | none | required | the fixed-size image file on the fast disk |
| `onprem.db.fastTablespace.size` | `PG_FAST_SIZE` | required | the image's size, such as `<N>G`; the variable takes a size with its unit, such as `<N>Gi` (a bare number means bytes) |
| `onprem.db.fastTablespace.mountPoint` | `PG_FAST_DIR` | `/var/lib/onprem-pgfast` | where the image is mounted; the variable is the volume directory, `<mountPoint>/data` |

One database instance only. See [Fast tablespace](/onprem/administer/fast-tablespace/).

## Backups

`onprem.backup.*` on NixOS, `BACKUP_*` variables on other Linux. Off by default.

| Settings | Page |
|---|---|
| store, schedule, retention, upload limit, server name | [Back up and restore Postgres](/onprem/administer/backups/#settings) |
| `mirror.*` | [Local store with an off-site mirror](/onprem/administer/backup-mirror/#settings) |
| `alert.*` | [Backup checks](/onprem/administer/backup-checks/#settings) |

## Object store

Also inside `onprem.extraConfig` on NixOS.

| Key | Default | Meaning |
|---|---|---|
| `GARAGE_DIR` | under the data directory | where Garage keeps its data; another disk leaves the data disk to Postgres |
| `GARAGE_DATA_SIZE` | `200Gi` | the volume's size |
| `GARAGE_CAPACITY` | `200G` | the capacity Garage plans for |
| `GARAGE_SNAPSHOT_INTERVAL` | `6h` | how often Garage copies its metadata database beside it, for a restore after a crash; `off` for none. Leave room for three times `meta/db.lmdb` |

See [Object store](/onprem/components/object-store/).

## Images and registry

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.images.registry` | `REGISTRY` | `packages.vulnes.is/vulnesis` | where images are pulled from; your mirror, if you keep one |
| `onprem.images.registryUsername` | `REGISTRY_USERNAME` | empty | your Vulnesis organization UUID. The key is `REGISTRY_PASSWORD` in the secrets file |
| `onprem.images.vdbApiTag` | `VDB_API_TAG` | `main` | the API version: `main`, a [release](/onprem/install/images/#releases) or a commit |
| `onprem.images.processorsTag` | `PROCESSORS_TAG` | `main` | the processors version: `main`, a release or a commit |
| `onprem.images.notifyTag` | `NOTIFY_TAG` | `main` | the notify version, used when notifications are on: `main`, a release or a commit |
| `onprem.images.processorsManifestUrl` | `PROCESSORS_MANIFEST_URL` | the Vulnesis download address | where `processors.json` is read from |

See [Images and releases](/onprem/install/images/) and [Access](/onprem/get-started/access/).

## Organizations

| Setting | Config key | Default | What it does |
|---|---|---|---|
| `onprem.organizations` | `ORGANIZATIONS_FILE` (JSON) | none | organizations made with an API key at a switch: see [Get your API key](/onprem/install/6-organisation/) |

## Processors

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.processors.disabled` | `PROCESSORS_DISABLED` | none | task names not to schedule |
| `onprem.processors.schedules` | `PROCESSORS_SCHEDULES` | none | your own cron, five fields in UTC, for named tasks; written `TASK=CRON` separated by semicolons in the variable |
| `onprem.processors.cpu` | `PROCESSORS_CPU` | 4 | CPU all processor runs together may reserve |
| `onprem.processors.memory` | `PROCESSORS_MEMORY` | `12Gi` | memory all processor runs together may reserve; the largest task needs 7 GiB at the default percentage |
| `onprem.processors.requestPercent` | `PROCESSORS_REQUEST_PERCENT` | 100 | how much of its limit each run reserves, 25 to 100. See [Fit more runs on a host](/onprem/get-started/hardware/#fit-more-runs-on-a-host) |
| `onprem.processors.writeStatementTimeout` | `PROCESSORS_WRITE_STATEMENT_TIMEOUT` | empty (180 seconds) | a longer limit for one write statement, such as `20min`, for Postgres on slow storage |
| `onprem.processors.queryTimeoutScale` | `PROCESSORS_QUERY_TIMEOUT_SCALE` | empty (no change) | a number from 1 to 20 that multiplies the processors' read query limits, for Postgres on slow storage. Any other value stops the processors step |

`just proc override` and [Headlamp](/onprem/observability/cluster/#processors) can turn a processor on or off, or give it another schedule, without a deployment. That wins over `disabled`, `resumed` and `schedules` until you clear it.

See [Processors](/onprem/components/processors/). The egress proxy of a source is a pair of credentials, not a setting: see [Egress proxy for a source](/onprem/components/processors/#egress-proxy-for-a-source).

## AI

| NixOS option | Variable | Meaning |
|---|---|---|
| `onprem.processors.ai.routing` | `AI_ROUTING_FILE` | [model routes](/onprem/components/ai/#model-routing) per activity; none |
| `onprem.processors.ai.gatewayUrl` | `AI_GATEWAY_URL` | your LLM gateway |
| `onprem.processors.ai.authHeader` | `AI_GATEWAY_AUTH_HEADER` | the header the gateway token is sent in |
| `onprem.processors.ai.embedUrl`, `embedModel` | `EMBED_URL`, `EMBED_MODEL` | your embeddings endpoint and model |
| `onprem.processors.ai.systemoneUrl`, `systemoneModel` | `SYSTEMONE_URL`, `SYSTEMONE_MODEL` | your decision model endpoint and model |
| `onprem.processors.ai.typesafeUrl`, `typesafeModel` | `TYPESAFE_URL`, `JEV_TYPESAFE_MODEL` | the fallback decision endpoint and model |

All are empty by default, which leaves that AI use off. See [AI](/onprem/components/ai/).

## Package Firewall

[Package Firewall](/onprem/components/package-firewall/) has the steps to turn it on and use it.

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.packageFirewall.hostname` | `FIREWALL_HOSTNAME` | empty (not installed) | the firewall's own name, such as `packages.example.com` |
| `onprem.images.firewallTag` | `FIREWALL_TAG` | `main` | the firewall version: `main`, a release or a commit |
| `onprem.packageFirewall.replicas` | `FIREWALL_REPLICAS` | 1 | firewall instances; each uses up to 10 Postgres connections and 640 MiB |
| `onprem.packageFirewall.logDays` | `FIREWALL_LOG_DAYS` | 90 | days the decision log is kept; 0 keeps it |
| `onprem.packageFirewall.policyFile` | `FIREWALL_POLICY_FILE` | `/etc/onprem-k3s/firewall-policy.yaml` | the policy file on the host, applied when it exists |
| `onprem.packageFirewall.policyOrg` | `FIREWALL_POLICY_ORG` | empty (the only one with an API key) | the organization the policy file and `just firewall` manage |

## AI Firewall

[AI Firewall](/onprem/components/ai-firewall/) has the steps to turn it on and use it.

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.aiFirewall.enable` | `AI_FIREWALL_ENABLE` | false | installs the gateway |
| `onprem.aiFirewall.subdomain` | `AI_FIREWALL_SUBDOMAIN` | `guardrails` | its name under your domain: `guardrails.<domain>` |
| `onprem.aiFirewall.auth` | `AI_FIREWALL_AUTH` | `local` | who checks the API keys: `local` (this host) or `authentik`; see [Sign-in](/onprem/components/ai-firewall/#sign-in) |
| `onprem.images.aiFirewallTag` | `AI_FIREWALL_TAG` | `main` | the gateway version: `main`, a release or a commit |
| `onprem.aiFirewall.replicas` | `AI_FIREWALL_REPLICAS` | 1 | gateway instances; each uses up to 8 Postgres connections and 512 MiB |
| `onprem.aiFirewall.logDays` | `AI_FIREWALL_LOG_DAYS` | 90 | days the request log is kept; 0 keeps it |
| `onprem.aiFirewall.policyFile` | `AI_FIREWALL_POLICY_FILE` | `/etc/onprem-k3s/ai-firewall-policy.yaml` | the policy file on the host, applied when it exists |
| `onprem.aiFirewall.policyOrg` | `AI_FIREWALL_POLICY_ORG` | empty (the only one with an API key) | the organization the policy file and `just ai-firewall` manage |
| `onprem.aiFirewall.alibabaUrl` | `AI_ALIBABA_URL` | empty (provider off) | your Alibaba Cloud workspace's address |

### Alibaba Cloud

Alibaba Cloud Model Studio gives each workspace an address of its own, so none is built in. Until you set yours, the provider `alibaba` answers `403 provider_disabled`.

1. Copy the OpenAI-compatible address from the Model Studio console of your workspace. It has the form `https://{workspace}.{region}.maas.aliyuncs.com/compatible-mode`. A `/v1` at the end is taken off.
2. Set it in your host file, then apply it with `just nixos-switch`, or `just up db` on other Linux.
3. Store the workspace's API key with `just ai-firewall-key alibaba`.

One address serves every organization on the host, and a running gateway uses a new one within 5 minutes. Taking the setting out leaves the last address in place; `just ai-firewall provider deny alibaba` stops its use.

## Notifications

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.notify.enable` | `NOTIFY_ENABLE` | true | run the notify service and point the processors at it |
| `onprem.notify.rulesDir` | `NOTIFY_RULES_DIR` | `/etc/onprem-k3s/notify` | the directory of rule files on the host |
| `onprem.notify.hostEnvFile` | `NOTIFY_HOST_ENV` | `/etc/onprem-k3s/notify-host.env` | where the service's address and token are written for senders on the host, such as Beszel and Netdata |
| `onprem.observability.beszel.notify` | none | as `onprem.notify.enable` | send Beszel's alerts through the notify service. See [Host alerts](/onprem/observability/alerts/#beszel) |
| `onprem.observability.netdata.notify` | none | false | send Netdata's host alerts through the notify service; needs `onprem.notify.enable`. See [Host alerts](/onprem/observability/alerts/) |
| `onprem.observability.events.notify` | none | as `onprem.notify.enable` | send the cluster's events to the notify service. See [Events as notifications](/onprem/observability/cluster/#events-as-notifications) |
| `onprem.observability.events.envFile` | none | `onprem.notify.hostEnvFile` | the address and token of a notify service that runs elsewhere |
| `onprem.notify.wireguard` | none | false | [serve the service to WireGuard peers](/onprem/components/notifications/#send-from-a-wireguard-peer) |
| `onprem.notify.wireguardPort` | none | 8091 | its port on the tunnel address |
| `onprem.notify.subdomain` | none | empty | a name for it under your domain, on the tunnel address |

Recipient credentials are the `NOTIFY_*` lines of the secrets file. See [Set up notifications](/onprem/administer/notifications/).

## Sandbox

The `onprem.sandbox.*` options and their `SANDBOX_*` variables are listed in [Sandbox for untrusted code](/onprem/components/sandbox/#settings).

## Remote access

| NixOS option | Default | Meaning |
|---|---|---|
| `onprem.wireguard.enable` | false | the WireGuard tunnel for administrators |
| `onprem.wireguard.address` | `10.77.0.1/24` | the host's tunnel address and subnet |
| `onprem.wireguard.listenPort` | 51820 | the UDP port, opened in the host firewall |
| `onprem.wireguard.privateKeyFile` | `/var/lib/wireguard/wg0.key` | the host's key, generated on first start |
| `onprem.wireguard.peers` | none | administrators allowed in: `name`, `publicKey`, `allowedIPs`, and `netdata` (default true) for [Netdata access](/onprem/observability/netdata-access/#wireguard) |

See [Break-glass access](/onprem/networking/break-glass/).

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.tunnel.enable` | `TUNNEL_ENABLE` | false | the Cloudflare Tunnel connector |
| `onprem.tunnel.ingress` | `TUNNEL_INGRESS` | none | the tunnel's routes, `hostname` to `db`, `db-ro`, `api`, `status` or a `cloudflared` service, in order |
| `onprem.tunnel.replicas` | `TUNNEL_REPLICAS` | 2 | connector pods, 1 to 4 |

The tunnel's run token is the credential `CLOUDFLARE_TUNNEL_TOKEN`. See [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/).

## Access Broker

| NixOS option | Default | Meaning |
|---|---|---|
| `onprem.accessBroker.enable` | false | [rules and a log in front of apps](/onprem/networking/access-broker/) |
| `onprem.accessBroker.{headlamp,status,traefik,garage,beszel,netdata}.{enable,port}` | follow each page | which pages it serves, and on which tunnel port |
| `onprem.accessBroker.ports`, `documents` | none | your own apps, sign-in methods, people and rules |
| `onprem.accessBroker.origin` | the first tunnel port | the broker's own address, for identity provider sign-ins |
| `onprem.accessBroker.replicas` | 1 | each uses up to 8 Postgres connections and 512 MiB |

## Observability

| NixOS option | Default | Meaning |
|---|---|---|
| `onprem.observability.beszel.enable` | true | [the monitoring pages](/onprem/observability/beszel/): host, services, containers, checks, alerts. Its other settings are [on its page](/onprem/observability/beszel/#settings) |
| `onprem.observability.netdata.enable` | false; true when the dashboard, `notify` or a claim token is set | more host metrics, beside Beszel |
| `onprem.observability.netdata.dashboard` | false | Netdata's web dashboard, under [its own licence](/onprem/observability/netdata-access/#the-dashboards-licence); `just netdata-dashboard` sets it |
| `onprem.observability.netdata.wireguard` | follows `onprem.wireguard.enable` | serve Netdata to [WireGuard peers](/onprem/observability/netdata-access/#wireguard) |
| `onprem.observability.netdata.claimTokenFile` | unset | a Netdata Cloud claim token file |
| `onprem.observability.netdata.notify` | false | send host alerts through the notification service |
| `onprem.observability.events.notify` | as `onprem.notify.enable` | send cluster events through the notification service |
| `onprem.observability.netdata.tailnetPort` | 19999 | Netdata's port on your tailnet |
| `onprem.observability.headlamp.enable` | true | the cluster dashboard |
| `onprem.observability.headlamp.operations.enable` | true | [the Vulnesis pages](/onprem/observability/cluster/#processors) in Headlamp |
| `onprem.observability.headlamp.operations.addresses` | none | [names the cluster cannot know](/onprem/observability/cluster/#where-each-part-answers), shown on Health |
| `onprem.observability.headlamp.operations.publicAddressLookup` | true | ask once an hour [which address the internet sees](/onprem/observability/cluster/#what-the-host-reports), for Health |
| `onprem.observability.headlamp.operations.services` | the stack's own, in `vdb-app` | [where a service you deploy yourself runs](/onprem/observability/cluster/#package-firewall-and-ai-firewall) |
| `onprem.observability.headlamp.extraPlugins` | none | [Headlamp plugins of your own](/onprem/observability/cluster/#your-own-pages) |
| `onprem.observability.headlamp.tailnetPort` | 8443 | Headlamp's port on your tailnet |
| `onprem.observability.headlamp.wireguard` | follows `onprem.wireguard.enable` | serve Headlamp to [WireGuard peers](/onprem/observability/cluster/#headlamp) |
| `onprem.observability.headlamp.wireguardPort` | 8080 | Headlamp's port on the tunnel address |
| `onprem.observability.headlamp.wireguardAutoLogin` | true | open Headlamp [without its token](/onprem/observability/cluster/#without-the-token-over-wireguard) for every WireGuard peer; false asks for the token |
| `onprem.observability.tailscale.enable` | false | join your tailnet and publish the dashboards on it |
| `onprem.observability.tailscale.authKeyFile` | unset | a tailnet auth key file |
| `onprem.observability.tailscale.tags` | none | tags the host advertises |

See [Observability](/onprem/observability/overview/) and [Netdata access](/onprem/observability/netdata-access/).

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.status.enable` | `STATUS_ENABLE` | true | the status page |
| `onprem.status.hostname` | `STATUS_HOSTNAME` | empty | a public name for it; empty keeps it private |
| `onprem.status.configDir` | `STATUS_CONFIG_DIR` | `/etc/onprem-k3s/status` | your own checks and branding |
| `onprem.status.wireguard` | none | follows `onprem.wireguard.enable` | serve it to WireGuard peers |
| `onprem.status.wireguardPort` | none | 8090 | its port on the tunnel address |
| `onprem.status.subdomain` | none | empty | a [private name](/onprem/observability/status-access/#private-name) for it on the tunnel address |
| `onprem.status.tailnetPort` | none | 8090 | its port on your tailnet |

See [Status page](/onprem/observability/status-page/) and [Status page access](/onprem/observability/status-access/).

## Stack and k3s

| NixOS option | Default | Meaning |
|---|---|---|
| `onprem.stack.enable` | true | start the stack at boot and after a change |
| `onprem.stack.processors` | true | schedule the processors |
| `onprem.stack.processorsInterval` | `6h` | how often `processors.json` is read again |
| `onprem.k3s.systemReserved` | 0.5 CPU, 2 GiB | held back for the operating system |
| `onprem.k3s.kubeReserved` | 0.5 CPU, 1 GiB | held back for Kubernetes itself |
| `onprem.k3s.evictionMemory` | 1 GiB | free memory below which pods are evicted |

## Record what you change

Keep site values in your host file and commit it to your own fork. A change to a shared file that would help every install belongs upstream as a pull request to `Vulnesis/onprem-k3s`. See [install step 3](/onprem/install/3-configure/#keep-site-changes-separate).
