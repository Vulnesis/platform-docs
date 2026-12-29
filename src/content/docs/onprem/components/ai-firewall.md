---
title: "AI Firewall"
nav: "AI Firewall"
description: "Run the AI Firewall gateway on your own host: turn it on, connect clients, store provider keys, and manage rules by command or policy file."
order: 7
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/ai-firewall", "onprem-k3s/deploy/vdb-ai-firewall"]
checked: ["onprem-k3s@d1c0cf9", "vdb-ai-firewall@c305c83"]
updated: "29 Dec 2026"
---
The AI Firewall is optional and off by default. It is a gateway between your AI clients and the language model providers. It checks prompts, tools, MCP servers, skills and clients against your rules, then sends the request on with a provider key you stored, so people never hold that key. The rules are the same as in the hosted product: see [Policy](/ai-firewall/policy/overview/).

| Property | Value |
|---|---|
| Image | `vdb-ai-firewall:<tag>` from your registry |
| Namespace | `vdb-app` |
| Address | `https://guardrails.<domain>`, with its own certificate and the same TLS mode and allowed networks as the API |
| Sign-in | the organization ID and API key the VDB API uses, checked on this host; [an Authentik server](#sign-in) is the other choice |
| State | rules, sealed provider keys and the log, in your Postgres |
| Size | up to 512 MiB and 8 Postgres connections for each replica |
| Outbound | only the providers and model servers you use; no Vulnesis service |

## Turn it on

1. Set `onprem.aiFirewall.enable = true` on NixOS, or `AI_FIREWALL_ENABLE=true` on other Linux. The gateway answers at `guardrails.<domain>`. For another name under your domain, set `onprem.aiFirewall.subdomain` or `AI_FIREWALL_SUBDOMAIN`. [Customisation](/onprem/administer/customisation/#ai-firewall) lists every setting.
2. Create the DNS record that `just dns` prints for it.
3. Bring it up and check it:

```bash
just up db api ai-firewall      # NixOS: just nixos-switch
just verify ai-firewall
```

To remove it, set it to `false` and apply again. Rules, provider keys and the log stay in the database.

## Connect a client

Store a provider key first. It is asked for at the prompt or read from a pipe, and cannot be read back.

```bash
just ai-firewall-key openai
```

Clients use this base URL, with the organization's API key in place of the provider's:

```text
https://guardrails.example.com/openai/ORG_UUID/v1
```

The [client pages](/ai-firewall/clients/overview/) show where each tool keeps these two values. Use your own name wherever they say `guardrails.vulnes.is`.

## Keep it on your own network

The gateway is open to the same address ranges as the API. To serve only your own network, list your private ranges in `onprem.api.httpAllow` or `HTTP_ALLOW`. [Internal-only installs](/onprem/networking/dns/#internal-only-installs) covers the DNS records and the certificate.

With sign-in on this host and a model server on your network, requests need no internet connection.

## Sign-in

`onprem.aiFirewall.auth` or `AI_FIREWALL_AUTH` says who checks the organization's API key.

| Value | Who checks the key | Provider keys | Managed by |
|---|---|---|---|
| `local` (default) | this host, with the keys from `just org-key create` | sealed on this host | the commands and policy file on this page |
| `authentik` | an Authentik server of yours that holds the organizations and their keys | sealed by AWS KMS | the system that holds those keys; the commands and policy file on this page refuse to run |

`authentik` reads its settings from the host's secrets file:

| Line | Value |
|---|---|
| `AI_FIREWALL_AUTHENTIK_API_URL` | required: the server's address without a path, such as `https://id.example.com` |
| `AI_FIREWALL_AUTHENTIK_API_TOKEN` | required: a token that may read the users |
| `AI_FIREWALL_BYOK_KMS_KEY_ARN` | required: the KMS key that sealed the provider keys |
| `AI_FIREWALL_AWS_REGION`, `AI_FIREWALL_AWS_ACCESS_KEY_ID`, `AI_FIREWALL_AWS_SECRET_ACCESS_KEY` | the AWS login that may decrypt with that key |
| `AI_FIREWALL_AWS_ENDPOINT_URL_KMS` | optional: another address for KMS |

If a required line is missing, `just up ai-firewall` stops and names it, and the running gateway stays as it was. The two choices keep their provider keys apart: a key stored for one is never read or replaced by the other.

## Manage it by command

`just ai-firewall help` lists every command. On a NixOS host, [Headlamp](/onprem/observability/cluster/#package-firewall-and-ai-firewall) has a page that does the same. From another machine, use [`vulnesis ai-firewall policy`](/ai-firewall/cli/commands/#policy-on-a-self-hosted-gateway) against your VDB API.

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
