---
title: "Set up notifications"
nav: "Notifications"
description: "Turn on the notify service in onprem-k3s: add recipient credentials, enable rule files, apply them and send a test event."
order: 4
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/notify", "onprem-k3s/config/example.env", "notify/README.md"]
checked: ["notify@e0d8865", "onprem-k3s@5edb2a6"]
updated: "28 Dec 2026"
---
These steps send [notifications](/onprem/components/notifications/) to a channel you choose: processor failures, and cluster trouble. Each `just` recipe runs from your workstation against the host.

## Before you start

- The stack is up and the processors are scheduled ([Administrator tools](/onprem/administer/administrator-tools/)).
- Your registry serves the `notify` image. `packages.vulnes.is/vulnesis` does; a mirror needs `notify:<tag>` copied into it.
- A credential for each recipient: a Slack bot token and channel id, a webhook URL for Slack, Google Chat or Discord, an ntfy topic URL, or the URL of your own endpoint.
- An outbound route from the host to each recipient.

## Steps

1. The service already runs, so there is nothing to turn on. An install on another Linux whose `config/<name>.env` says `NOTIFY_ENABLE=false` sets it to `true` and runs `just up notify processors`.

2. Copy the example rule files out of the image:

   ```
   HOST=vdb1 just notify templates
   ```

   They land on the host in `/etc/onprem-k3s/notify/templates.example`, which the service never loads.

3. Add each recipient credential to the host's secrets file. The key must start with `NOTIFY_`; choose the rest of the name.

   ```
   printf 'NOTIFY_SLACK_TOKEN=%s\n' "$(cat slack.token)" | HOST=vdb1 just secret-add
   printf 'NOTIFY_SLACK_CHANNEL=%s\n' C0123456789       | HOST=vdb1 just secret-add
   ```

4. On the host, write `/etc/onprem-k3s/notify/recipients.yaml`. Start from `templates.example/recipients.example.yaml` and keep only the recipients you use, naming your own variables:

   ```yaml
   recipients:
     ops: {type: slack, token_env: NOTIFY_SLACK_TOKEN, channel_env: NOTIFY_SLACK_CHANNEL}
   ```

Naming a recipient `ops` also turns on the shipped [cluster alerts](/onprem/observability/cluster/#events-as-notifications) at the next apply.

5. Copy the rule templates you want beside it, for example `templates.example/templates/vdb-manager/task.errored.yaml`. In each copy set `enabled: true` and replace the placeholder recipient:

   ```yaml
   id: vdb-manager.task.errored
   enabled: true
   match: {event: "vdb-manager.task.errored"}
   recipients: [ops]
   ```

   Keep the template's `render` block or remove it. One rule with `event: "vdb-manager.task.*"` and `min_severity: warning` covers failed, overtime and interrupted runs together.

6. Apply the rules and credentials:

   ```
   HOST=vdb1 just up notify
   ```

7. Send a test event. The first command prints the rules and recipients that match without sending. The second delivers one test message.

   ```
   HOST=vdb1 just notify test vdb-manager.task.errored
   HOST=vdb1 just notify test vdb-manager.task.errored --send
   ```

## Check

| Command | Expect |
|---|---|
| `just notify status` | the `notify` Deployment with 1 of 1 ready |
| `just notify rules` | your enabled rules and recipients counted, and `0 rejected` |
| `just notify test EVENT` | `matched` lists your rule and `recipients` lists your recipient |
| `just notify test EVENT --send` | the test message arrives |

| `just notify rules` reports | Cause | Fix |
|---|---|---|
| `REJECTED recipient ... is not set` | the variable the recipient names is not in the secrets file, or does not start with `NOTIFY_` | add it with `just secret-add`, then `just up notify` |
| `REJECTED rule ... recipient` | the rule names a recipient that is missing or was rejected | fix the name, or the recipient |
| `REJECTED file ... yaml` | the file does not parse, or has an unknown key | correct the file |

A rejected file never stops the valid ones from working. The service's own log names each delivery and each failure: `just k -n vdb-app logs deploy/notify`.

## Change or turn off

| To | Do |
|---|---|
| add or change a rule or recipient | edit the files in `NOTIFY_RULES_DIR`, then `just up notify` |
| rotate a credential | `just secret-add` the new value, then `just up notify` |
| remove a credential | delete its line from the secrets file, then `just up notify` |
| upgrade | set `onprem.images.notifyTag` / `NOTIFY_TAG`, then `just nixos-switch` or `just up notify` |
| turn notifications off | set the flag to false and apply as in step 1; the service and its Secrets are removed and the processors send nothing |

`just up notify` replaces the service's pod, because rules and credentials are read at start. A processor reads the service's address when its job starts, so a run already in progress when you first turn notifications on sends nothing.

## Next

- [Notifications](/onprem/components/notifications/): events, rule keys, patterns, recipient types and the contract.
