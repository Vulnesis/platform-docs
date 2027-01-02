---
title: "Host alerts as notifications"
nav: "Host alerts"
description: "Send the host alerts of Beszel and Netdata through the notification service to your chat channels, webhooks and devices: enable, route, test and turn off."
order: 6
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/nix/modules/observability.nix", "onprem-k3s/host/netdata-notify.conf", "onprem-k3s/scripts/notify"]
checked: ["onprem-k3s@38c71a6"]
updated: "02 Jan 2027"
---
Beszel and, when it is on, Netdata raise alerts for the host: a disk filling, memory running out, a service that failed. Each alert can go to the [notification service](/onprem/components/notifications/) and follows the same rules and recipients as processor events. One place then tells you about both the host and the processors.

## Beszel

[Beszel's alerts](/onprem/observability/beszel/#alerts) go to the notification service wherever that is on. They reach you once your rule files define a recipient called `ops`: two rules for it are shipped.

| Event | When | Severity |
|---|---|---|
| `beszel.health.alert.raised` | an alert is raised, a disk reports a bad SMART state, or Beszel itself is away for five minutes | `warning` or `critical` |
| `beszel.health.alert.cleared` | it is over | `info` |

Each alert is sent once when it is raised and once when it clears. To change or silence one of the rules, write your own with the same `id`. Test the way with `onprem-beszel-alert-test` on the host: it sends one raised and one cleared event. `onprem.observability.beszel.notify = false` stops the sending.

The rest of this page is about Netdata.

## How a Netdata alert travels

| Step | What happens |
|---|---|
| 1 | Netdata's alert changes state: to warning, to critical, or back to normal |
| 2 | Netdata posts an event to the notification service on the host |
| 3 | The service matches the event against your rule files |
| 4 | Each matching rule's recipients get one message |

## Events

| Event | When | Severity |
|---|---|---|
| `netdata.health.alert.raised` | an alert went to warning or critical | `warning` or `critical` |
| `netdata.health.alert.cleared` | an alert returned to normal | `info` |

Each message carries the alert's name and description, the host, the chart, the old and new state, the value, and a link to the chart in Netdata.

Which alerts exist, and their thresholds, are Netdata's own built-in rules. [Netdata](/onprem/observability/netdata/#alerts) lists the ones that matter on this host.

## Before you start

- A NixOS host. The setting below also turns Netdata on.
- Notifications set up and tested: [Set up notifications](/onprem/administer/notifications/) creates the recipients this page routes to.

## Steps

1. In the host file, set `onprem.observability.netdata.notify` to true, beside `onprem.notify.enable`. The build refuses the first without the second.
2. Run `just nixos-switch`.
3. Run `just notify templates`. The example rules for host alerts are `netdata/health.alert.raised.yaml` and `netdata/health.alert.cleared.yaml`.
4. Copy the ones you want into your rules directory. In each, set `enabled: true` and name your recipients.
5. Choose what reaches you with `min_severity` in the raised rule:

| `min_severity` | You receive |
|---|---|
| not set | warnings and critical alerts. The example rule ships this way. On slow storage, heavy loads raise disk warnings |
| `critical` | critical alerts only |

6. Run `just up notify` to load the rules.

Add the cleared rule if you want to be told when an alert ends. A cleared event has severity `info`, so leave `min_severity` out of its rule.

## Check

| Check | Passes when |
|---|---|
| `just notify rules` | the two rules are loaded and none is rejected |
| `just notify test netdata.health.alert.raised` | it lists your rule and recipient. Nothing is sent |
| `sudo onprem-netdata-alert-test`, on the host | it prints OK for a test warning, a test critical and a test clear, and your recipient receives them as your rules allow |

The on-host test sends Netdata's own test alerts through the whole path. A rule with `min_severity: critical` delivers only the critical one. The messages are titled with the state, the alert name `test_alarm` and the host's name.

## What changes on the host

| Change | Detail |
|---|---|
| Netdata's other alert channels | turned off; alerts go to the notification service only. Email from Netdata stops |
| A host environment file | `just up notify` writes the service's address and token to `onprem.notify.hostEnvFile` / `NOTIFY_HOST_ENV` (`/etc/onprem-k3s/notify-host.env`), readable by root and the `netdata` group |

Your own scripts on the host can read the same file to post events of their own. The [contract](/onprem/components/notifications/#the-contract) describes an event.

## Turn it off

Set `onprem.observability.netdata.notify` to false and run `just nixos-switch`. Netdata stops sending and processor notifications continue. Turning `onprem.notify.enable` off as well removes the service, its secrets and the host environment file; the processors keep running and send nothing.

## Other Linux

The setting is for NixOS hosts. On another distribution where you run Netdata yourself, the repository's `host/netdata-notify.conf` is the same sender: install it as Netdata's alert notification configuration with its three placeholders filled in.

## Related

- [Set up notifications](/onprem/administer/notifications/): recipients, credentials and rule files.
- [Notifications reference](/onprem/components/notifications/): matching, severities, layouts and delivery.
- [Netdata](/onprem/observability/netdata/): the alerts and what they mean.
- [Checks](/onprem/observability/checks/): the routine these notifications shorten.
