---
title: "Status page"
nav: "Status page"
description: "A page that shows whether each service of a self-hosted install is up, with history: what it checks, your own checks and branding, and turning it off."
order: 7
sources: ["onprem-k3s/scripts/status", "onprem-k3s/deploy/status", "onprem-k3s/nix/modules/status.nix", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@38b046f"]
updated: "29 Dec 2026"
---
The status page answers one question at a glance: is each service up? It shows every check's state, recent history and response time, with failing checks first. It is on by default on every host and is reached from the host only, until you [open it to others](/onprem/observability/status-access/).

The page is [Gatus](https://github.com/TwiN/gatus), which is open source under Apache-2.0. It runs in your cluster, and the page loads nothing from another host.

![A status page with custom checks and branding: each service with its state, response time and recent history](/img/onprem-status-page-dark.webp)

## Open it

On your workstation, with `HOST` set to the host's SSH alias, run `just status-page`, then open `http://localhost:8090`. Close it with Ctrl-C.

## What it checks

| Check | Passes when | Runs every |
|---|---|---|
| API | the VDB API answers its health route inside the cluster | minute |
| API data | the VDB API has loaded its data from the database | minute |
| API address | the health route answers on the API's name, through the cluster's own gateway | minute |
| API certificate | the certificate has more than 7 days left. Not shown with TLS set to `none` | 10 minutes |
| Database | the Postgres primary accepts a connection | minute |
| Object store | Garage answers | minute |
| Notifications | the notification service answers. Shown when [notifications](/onprem/components/notifications/) are on | minute |

With [`onprem.api.enable = false`](/onprem/administer/customisation/#domain-tls-and-access), the four API checks are left out. They are in `api.yaml`; a `checks.yaml` of your own replaces them too, so do not name them again in another file, as the page does not start with two checks of one name.

The checks run inside the cluster, so they report on the services themselves. For the path from outside, use `just verify-from-here`. For processors use `just proc status`, for backups `just backup status`, and for disks [Netdata](/onprem/observability/netdata/).

## Commands

| Command | Result |
|---|---|
| `just status-page` | opens the page over SSH; add a port number to use one other than 8090 |
| `just status` | prints each check's state and last error, and whether the page is public |
| `just status check` | reads your check files and names any mistake; changes nothing |
| `just up status` | applies your settings and check files |
| `just verify status` | tests the page, and for a public one, that it shows no address or error |

## Settings

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.status.enable` | `STATUS_ENABLE` | true | run the page |
| `onprem.status.hostname` | `STATUS_HOSTNAME` | empty | a public name for the page. Empty keeps it private |
| `onprem.status.configDir` | `STATUS_CONFIG_DIR` | `/etc/onprem-k3s/status` | the directory of your own files on the host |
| `onprem.status.wireguard` | none | follows `onprem.wireguard.enable` | serve the page to WireGuard peers |
| `onprem.status.wireguardPort` | none | 8090 | its port on the tunnel address |
| `onprem.status.subdomain` | none | empty | a [private name](/onprem/observability/status-access/#private-name) on the tunnel address |
| `onprem.status.tailnetPort` | none | 8090 | its HTTPS port on your tailnet |

## Add your own checks

Checks are YAML files in the settings directory on the host. A file with a new name adds its checks to the page. A file with the name of a shipped one replaces it. The shipped files are in `deploy/status/config` in your fork.

1. Copy `deploy/status/config/notify.yaml` to the settings directory under a new name, such as `partners.yaml`.
2. Edit the check. Give it a name, a group, an address, an interval and at least one condition.
3. Keep the five `hide-` lines under `ui` as they are. They hide the check's details on a public page and show them on a private one.
4. Run `just status check`, then `just up status`.

| Field | Meaning | Example |
|---|---|---|
| `name`, `group` | how the check appears on the page | `Payments partner`, `Partners` |
| `url` | what to check: an `https://`, `http://`, `tcp://` or other address Gatus supports | `https://api.example.com/health` |
| `interval` | how often | `5m` |
| `conditions` | what must be true | `[STATUS] == 200`, `[RESPONSE_TIME] < 2000`, `[CERTIFICATE_EXPIRATION] > 168h` |
| `headers` | request headers | an `Authorization` header |

Gatus's own [documentation](https://github.com/TwiN/gatus#configuration) lists every check type and condition.

**Credentials.** Add a line whose name starts with `STATUS_`, such as `STATUS_PARTNER_TOKEN`, to the secrets file with `just secret-add`. Write `${STATUS_PARTNER_TOKEN}` in the check file where the value belongs, then run `just up status`.

**Files in your fork.** On NixOS, keep the files in a directory beside your host file and set `onprem.status.configDir` to `"${./status}"`. They are then versioned and applied with the rest of the host.

## Use your own branding

1. Copy `deploy/status/config/brand.yaml` to the settings directory under the same name.
2. Edit the title, description, header, logo and colours. The logo can be an `https://` address or an inline image.
3. Run `just up status`.

## Check

- `just status` lists your checks, each `OK`.
- `just verify status` ends with every line `PASS`.

| Symptom | Likely cause |
|---|---|
| `is not valid YAML` | a mistake in the file it names |
| `not safe for a public page` | a check in that file is missing one of the five `hide-` lines. The page keeps running as it was |
| `the page did not start` | Gatus refused a value. The lines that follow name it; correct the file and run `just up status` again |
| `API data` is down after a restart | the VDB API is still loading its data |

## Turn it off

Set `onprem.status.enable` to false and run `just nixos-switch`, or set `STATUS_ENABLE=false` and run `just up status`. The history is kept for when you turn it on again.

## Related

- [Status page access](/onprem/observability/status-access/): SSH, WireGuard, Tailscale, a public name and Cloudflare Tunnel.
- [Checks](/onprem/observability/checks/): the routine, and what to do about a symptom.
- [Set up notifications](/onprem/administer/notifications/): messages when a processor or the host needs attention.
