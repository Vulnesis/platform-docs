---
title: "AI Firewall"
nav: "AI Firewall"
description: "Run the AI Firewall gateway on your own host: turn it on, connect clients, store provider keys, and manage rules by command or policy file."
order: 7
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/ai-firewall", "onprem-k3s/deploy/vdb-ai-firewall"]
checked: ["onprem-k3s@a2473e2", "vdb-ai-firewall@be488c9"]
updated: "28 Dec 2026"
---
The AI Firewall is optional and off by default. It is a gateway between your AI clients and the language model providers. It checks prompts, tools, MCP servers, skills and clients against your rules, then sends the request on with a provider key you stored, so people never hold that key. The rules are the same as in the hosted product: see [Policy](/ai-firewall/policy/overview/).

| Property | Value |
|---|---|
| Image | `vdb-ai-firewall:<tag>` from your registry |
| Namespace | `vdb-app` |
| Address | `https://<AI_FIREWALL_HOSTNAME>`, with its own certificate and the same TLS mode and allowed networks as the API |
| Sign-in | the organization ID and API key the VDB API uses |
| State | rules, sealed provider keys and the log, in your Postgres |
| Size | up to 512 MiB and 8 Postgres connections for each replica |
| Outbound | only the providers and model servers you use; no Vulnesis service |

## Turn it on

1. Choose a name of its own, such as `ai.example.com`. Set it as `onprem.aiFirewall.hostname` on NixOS, or `AI_FIREWALL_HOSTNAME` on other Linux. [Customisation](/onprem/administer/customisation/#ai-firewall) lists every setting.
2. Create the DNS record that `just dns` prints for it.
3. Bring it up and check it:

```bash
just up db api ai-firewall      # NixOS: just nixos-switch
just verify ai-firewall
```

To remove it, empty the name and apply again. Rules, provider keys and the log stay in the database.

## Connect a client

Store a provider key first. It is asked for at the prompt or read from a pipe, and cannot be read back.

```bash
just ai-firewall-key openai
```

Clients use this base URL, with the organization's API key in place of the provider's:

```text
https://ai.example.com/openai/ORG_UUID/v1
```

The [client pages](/ai-firewall/clients/overview/) show where each tool keeps these two values. Use your own name wherever they say `guardrails.vulnes.is`.

## Manage it by command

`just ai-firewall help` lists every command.

```bash
just ai-firewall set logsEnabled=true
just ai-firewall provider deny xai
just ai-firewall logs -decision block -since 24h
```

A running gateway follows a changed rule within 30 seconds, and a changed provider or key within 5 minutes.

## Keep the policy in a file

```yaml
# ai-firewall-policy.yaml
apiVersion: vulnetix.com/v1
kind: AiFirewallPolicy
metadata: {name: default}
spec:
  settings: {logsEnabled: true}
  providers:
    - {slug: openai, action: allow, key: {fromEnv: AI_PROVIDER_KEY_OPENAI}}
    - {slug: xai, action: deny}
  guardrails:
    - {name: Short chats, ruleType: max_messages, action: block, pattern: "200"}
```

```bash
just ai-firewall-policy ai-firewall-policy.yaml
```

This checks the file, keeps it on the host and applies it. Every later `just up ai-firewall` applies it again, and `just ai-firewall apply -dry-run` shows what that would change.

- **Keys are never in the file.** `fromEnv` names a line of the host's secrets file, which must start with `AI_PROVIDER_KEY_`. Add the line, run `just up ai-firewall`, then apply the file.
- What the file sets, only the file can change. A command that tries is refused and names the file.
- A rule, model decision or model server taken out of the file is removed. A setting, provider decision or key taken out keeps its value and can then be changed by command.
- The file also adds the [recommended rules](/ai-firewall/policy/recommended-baseline/), unless it says `baseline: {enabled: false}`.
- On a new host the file waits until an organization has an API key. Then run `just ai-firewall apply`. With several organizations, `AI_FIREWALL_POLICY_ORG` says whose policy the file and the commands manage.

## Model servers on your network

Add Ollama, vLLM or another OpenAI-compatible server as a provider of your own:

```bash
just ai-firewall provider add lab http://10.0.0.20:11434 -kind ollama -model qwen3:8b
```

Private addresses are allowed over HTTPS or HTTP. A public address needs HTTPS. The host itself, link-local addresses and cloud metadata are always refused. Whoever can add a provider can make the gateway call any host on the private network, so keep that to administrators.

## What is logged

A log row holds the model, the decision, the rules that matched, token counts and times. It never holds a prompt or an answer. The log is off until an organization turns it on, and rows are deleted after 90 days (`AI_FIREWALL_LOG_DAYS`).

## Stored provider keys

`AUTH_LOCAL_KEY` seals the provider keys in the database. If you change it, enter every provider key again.
