---
title: "Notifications"
nav: "Notifications"
description: "The notify service: the events processors send, the event contract, rule files, wildcard matching, recipient types and what leaves your network."
order: 6
sources: ["notify/README.md", "notify/rules/templates", "notify/rules/recipients.example.yaml", "onprem-k3s/deploy/notify/notify.yaml", "onprem-k3s/scripts/notify"]
checked: ["notify@6b90bb3", "onprem-k3s@5edb2a6"]
updated: "29 Dec 2026"
---
A small service named `notify` runs beside the VDB API, on by default. It calls nobody until you name a recipient. The processors post events to it, it matches each event against rule files you write, and it delivers the matches to the recipients those rules name. [Set up notifications](/onprem/administer/notifications/) has the steps.

| Property | Value |
|---|---|
| Image | `notify:<tag>` from your registry |
| Namespace and address | `vdb-app`, `http://notify.vdb-app.svc.cluster.local:8080`; outside the cluster only for [WireGuard peers](#send-from-a-wireguard-peer), when you turn that on |
| State | none; rules and credentials are read at start |
| Runs as | uid 65532, read-only root filesystem, no capabilities |
| Rules | YAML files in `NOTIFY_RULES_DIR` on the host, mounted read-only |
| Credentials | the `NOTIFY_*` lines of the host's secrets file |
| Outbound | only the recipients you configure |

With no enabled rule, the service accepts every event and drops it.

## Events

On a self-hosted install the processors emit the events below. [Cluster events](/onprem/observability/cluster/#events-as-notifications), [host alerts](/onprem/observability/alerts/) and [backup checks](/onprem/administer/backup-checks/#get-notified) send their own. The VDB API sends no events.

| Event | Sent when | Severity |
|---|---|---|
| `vdb-manager.task.started` | a run begins | info |
| `vdb-manager.task.completed` | a run finishes | info |
| `vdb-manager.task.no_work` | a run found nothing new | info |
| `vdb-manager.task.truncated` | a run stopped at its soft deadline and resumes next time | notice |
| `vdb-manager.task.overtime` | a run passed its expected duration | warning |
| `vdb-manager.task.interrupted` | a run was stopped before it finished | warning |
| `vdb-manager.task.errored` | a run failed | critical |

Each event carries the task name as its subject, the run's counters, and for a failure the error text. The image holds an example rule for each event; the examples for events from Vulnesis's own hosted services are in the same directory and match nothing on your install.

## Event names

Every name is one dot-delimited hierarchy with the emitting service first: `<service>.<domain>.<entity>.<verb>`.

| Part | Rule |
|---|---|
| Whole name | 3 to 6 segments |
| First segment | the emitting service, lowercase with hyphens, such as `vdb-manager` |
| Other segments | lowercase letters, digits and underscores; the verb last, in the past tense |

The service keeps no list of emitters or events. A name is checked for syntax only, so an event from a new emitter is delivered as soon as a rule matches it.

## Rule files

A rule file holds one rule. Files may sit in subdirectories of `NOTIFY_RULES_DIR`; a directory named `templates.example` is never loaded.

```yaml
id: processors-failed
enabled: true
match: {event: "vdb-manager.task.errored", min_severity: warning}
recipients: [ops-slack, ops-phone]
render:
  title: "{{.subject}} failed"
  context:
    - "{{.timestamp}}"
```

| Key | Required | Meaning |
|---|---|---|
| `id` | yes | unique name of the rule |
| `enabled` | yes | `false` keeps the file as a template; its recipients are not checked |
| `match.event` | yes | an event name or a pattern |
| `match.min_severity` | no | drop events below `info`, `notice`, `warning` or `critical` |
| `recipients` | yes | names from your recipients file |
| `render` | no | your own layout; see [Layout](#layout) |

### Matching

| Pattern | Matches |
|---|---|
| `vdb-manager.task.errored` | that event only |
| `vdb-manager.task.*` | every processor task event |
| `vdb-manager.*` | everything from the processors |
| `*.task.*` | task events from any emitter |
| `*` | everything |

`*` stands for exactly one segment, except as the last segment, where it stands for one or more. Every matching rule fires. When several rules name the same recipient, it receives the event once, laid out by the most specific rule.

### Layout

An event arrives with ready-made content: a title, plain text, labelled fields, text sections, links and footer lines. A rule may replace any of these elements in `render`. For each element the rule's value is used when the rule defines it, and the event's own value otherwise.

`render` values are Go `text/template` strings over the event: `{{.subject}}`, `{{.severity}}`, `{{.event}}`, `{{.timestamp}}`, and `{{.data.<key>}}` for the event's raw values.

| Helper | Use |
|---|---|
| `{{opt .data "reason"}}` | a key that may be absent: empty, not an error |
| `{{default "none" .data.x}}` | a value when `x` is empty |
| `{{trunc 200 .text}}` | cut to 200 characters |
| `{{json .title}}` | JSON-quote a value, for a webhook `body` |
| `{{upper .severity}}` | upper case |

An element that renders empty is left out. If a template fails against one event, that element falls back to the event's own content and the notification is still sent.

## Recipients

Recipients are defined once, in a file with a `recipients:` map. A recipient names the variables that hold its credential; the value itself is never written in a rule file.

| Type | Keys | Sends |
|---|---|---|
| `slack` | `token_env` and `channel_env`, or `url_env` for an incoming webhook | a Block Kit message |
| `googlechat` | `url_env` | a card |
| `discord` | `url_env` | one embed |
| `ntfy` | `url_env` (includes the topic), optional `token_env` | a push notification to phones and desktops |
| `webhook` | `url_env`, optional `token_env` (sent as Bearer), `headers`, `headers_env`, `body` | the event as JSON, or your `body` template |

A `slack` recipient with `token_env` and `channel_env` can post under its own name and picture: add `sender: {name: Ops, icon: "https://example.com/icon.png"}`. Both keys are optional, and `icon` must be an https URL. A rule can set the same map under `render`; it then replaces the recipient's `sender` completely, so a rule with only `name` uses no icon. Without either, Slack shows the app's own name and icon. The Slack app needs the `chat:write.customize` scope. `sender` on any other recipient type, or on a Slack incoming webhook, rejects that recipient.

A notify image older than this setting rejects `sender` as an unknown key and drops that recipient. `just notify deploy` restarts the service on the current image when the rules change, and `just notify rules` then shows whether every recipient loaded.

A `webhook` with a `body` template reaches any service that takes JSON over HTTP. In onprem-k3s every variable a recipient names must start with `NOTIFY_`, because those are the secrets-file lines the service receives.

```yaml
recipients:
  ops-slack: {type: slack, token_env: NOTIFY_SLACK_TOKEN, channel_env: NOTIFY_SLACK_CHANNEL}
  ops-phone: {type: ntfy, url_env: NOTIFY_NTFY_URL}
  pager:
    type: webhook
    url_env: NOTIFY_PAGER_URL
    headers_env: {X-Api-Key: NOTIFY_PAGER_KEY}
    body: '{"summary": {{json .title}}, "details": {{json .plain}}, "level": {{json .severity}}}'
```

## Validation

Each rule and recipient is validated on its own before it is loaded. One that fails is logged with its file, name and reason, and skipped. Everything that passes is loaded and the service runs normally on that set.

| Rejected for | Example |
|---|---|
| YAML that does not parse, or an unknown key | `recipient:` for `recipients:` |
| a bad event pattern or severity | two segments; `min_severity: high` |
| an unknown recipient type | `type: teams` |
| a recipient whose variable is not set | `NOTIFY_SLACK_TOKEN` missing from the secrets file |
| an enabled rule naming a missing or rejected recipient | |
| a duplicate `id`, or a template that does not parse | |
| `sender` on a recipient other than a Slack bot token, or an `icon` that is not https | `sender` on a `url_env` Slack recipient |

`just notify rules` prints the counts and every rejection.

## Delivery

- Each delivery is tried up to three times, 10 seconds per attempt, with a doubling wait. A `429` or `5xx` answer is retried and `Retry-After` is honoured up to 30 seconds.
- A delivery that fails three times is logged by the service and dropped. Events are not stored.
- An event with the same id from the same service within 10 minutes is delivered once.
- A processor run never fails because a notification could not be sent.

## The contract

Anything on your cluster can send an event: `POST /v1/events` with `Authorization: Bearer <NOTIFY_TOKEN>`. Only `service` and `event` are required, and `service` must equal the first segment of `event`.

| Field | Meaning |
|---|---|
| `service`, `event` | the emitter and the event name |
| `id` | optional; suppresses duplicates |
| `severity` | `info` (default), `notice`, `warning`, `critical` |
| `timestamp` | RFC 3339; defaults to the time received |
| `subject` | what the event is about |
| `data` | any JSON object, for rules to lay out |
| `title`, `text`, `fields`, `sections`, `links`, `context` | ready-made content |

The answer is `202` with the rules and recipients that matched. `?dry_run=1` routes without sending. The token is generated on the host and held in the `notify` Secret in `vdb-app`.

## Send from a WireGuard peer

To send events from a machine outside the cluster, serve the service on the host's tunnel address. It is off by default, and needs [WireGuard](/onprem/networking/break-glass/) on a NixOS host:

```nix
onprem.notify = { wireguard = true; subdomain = "notify"; wireguardPort = 8091; };
```

Run `just nixos-switch`. With a `subdomain`, create the record that `just dns` prints; without one, use the tunnel address, such as `http://10.77.0.1:8091`. Only listed peers reach it, and every event still needs the token. There is no web page.

```bash
curl -X POST http://notify.example.com:8091/v1/events \
  -H "Authorization: Bearer $NOTIFY_TOKEN" \
  -d '{"service":"ci","event":"ci.build.failed","severity":"warning","title":"Nightly build failed"}'
```

The same suits a CI runner, a backup script on another server or your monitoring, each with a rule that matches its event name.

## Related

- [Set up notifications](/onprem/administer/notifications/): the steps.
- [Customisation](/onprem/administer/customisation/#notifications): the settings.
- [Runtime traffic](/onprem/networking/runtime-traffic/): outbound connections.
