---
title: Data handling and retention
nav: Data handling
description: What the gateway holds in memory, what it writes and where, what it never stores, and which retention promises belong to your provider instead.
order: 1
sources:
  - vdb-ai-firewall/internal/inference/inference.go
  - vdb-ai-firewall/internal/db/inference_log.go
  - vdb-ai-firewall/internal/api/middleware.go
  - vdb-ai-firewall/internal/api/handlers.go
  - vdb-ai-firewall/internal/api/proxy.go
  - vdb-ai-firewall/internal/inventory/inventory.go
  - vdb-ai-firewall/internal/guardian/guardian.go
  - vdb-ai-firewall/internal/policy/engine.go
  - ai-firewall/src/gateway.ts
  - ai-firewall/deploy/workers.mjs
  - vulnesis-ops/edge/cf2/terraform/ai-edge.tf
  - saas/prisma/models/ai-firewall.prisma
  - saas/prisma/migrations/20260713000004_ai_firewall_logs_no_content/migration.sql
checked: [vdb-ai-firewall@339de55, saas@50cedf3]
updated: 28 Dec 2026
---

The gateway has to read a request to screen it. It does not store request or response content anywhere: not in its database, not in its logs, not in the SIEM copy. What it does write is metadata, listed below with the switch that controls each store.

## What is in memory during a request

| Item | How long |
|---|---|
| The request body (up to 8 MiB) | One request: parsed, evaluated, rewritten if a redact, strip or sealed-block rule changed it, forwarded |
| The response | Relayed as it arrives. When logging is on it passes a scanner that keeps only the token counts. Streams are relayed frame by frame and never reassembled. With a rule that [reads answers](/ai-firewall/policy/check-answers/), a whole answer is held in memory until it is checked, and a stream is held back by a short window of text. |
| Your decrypted provider key | Kept in process memory for up to 15 minutes, keyed by its ciphertext |
| Your policy, compiled | 30 seconds in process memory |

## What is copied to the gateway's locations

The gateway keeps these copies in Cloudflare's storage, so that a request does not wait for our database:

| Copy | Contents | How long |
|---|---|---|
| Your policy | Rules, settings, approvals, custom providers, and provider keys as KMS ciphertext | Until it is replaced by a newer one or the organisation is deleted |
| A verified sign-in | The principal and organisation a key belongs to, under a hash. Never the key | 24 hours |
| Log, inventory and hold rows on their way to the database | The metadata listed below | Usually about a minute, longer while the database is unreachable |

## What is written, and where

| Store | Written when | Contents | Never contains |
|---|---|---|---|
| Operational request log | Every request | Method, path, status, duration | Bodies, headers, keys |
| `AiFirewallLog` ([inference log](/ai-firewall/operations/logs/)) | Only with logging on and a Pro or higher plan | Provider, model, decision, matched rule names and types, token counts, latency, status, client name, capability hash and counts | Prompt or completion text, matched text, tool arguments or results |
| `AiFirewallInventory` ([inventory](/ai-firewall/operations/inventory/)) | Every organisation, once per configuration per hour | Tool, MCP server and skill names, MCP server URLs, client name and version | Any conversation content |
| `AiFirewallHold` | Hold for review on, when something is held | Kind, identity, client, state, times | Content |
| Software Factory source events | First sighting of a capability, each hold, each hold expiry | Kind, identity, client | Content |
| Guardian (SIEM) | Each logged inference (logging on) and each hold | The same metadata as the log row | Content |

The `AiFirewallLog` table has no prompt or completion column. A migration (`20260713000004_ai_firewall_logs_no_content`) removed them, so a future bug has no field to write content into.

A recorded violation is `policy_uuid`, `policy_name`, `rule_type`, `action` and a generic `detail` such as `content matched pattern for policy "AWS access key id"`. It never holds the text that matched, which also means a `flag` rule tells you that it matched, not what it matched.

## Retention

| Store | Retention |
|---|---|
| Request content | None; never written |
| `AiFirewallLog` | No automatic deletion. Turning logging off stops new rows; existing rows remain until the organisation is deleted. |
| `AiFirewallInventory` | Until cleared with `vulnesis ai-firewall inventory --clear` |
| Guardian copy | Governed by the SIEM's own retention; see [SIEM](/siem/) |

> [!CAREFUL] The provider still has your request
> Once a request passes policy it is sent to the provider on your own account. What the provider keeps, for how long, and whether it trains on it is set by your agreement with that provider. Zero retention at the gateway does not change it. For end-to-end zero retention, you need it in the provider contract as well.

## Where the gateway runs

The hosted gateway runs on Cloudflare Workers, usually in the Cloudflare location nearest to the client, and calls the provider from there. Requests to Fireworks are the exception: they run near its US region, because Fireworks refuses calls from some places. The database with the log, the inventory and your policy is on infrastructure Vulnesis operates in Australia; requests and answers do not go there. There is no regional choice; see [Jurisdictional control](/ai-firewall/security/jurisdictional-control/).

## Checking it yourself

- The log viewer and `GET /ai-firewall/logs` return every stored field. There is no prompt field to show.
- `vulnesis ai-firewall status` shows whether logging is on.
- The `X-Vulnetix-Firewall-*` response headers carry rule names and counts, never matched text.

## Related

- [Key custody](/ai-firewall/security/key-custody/)
- [Threat model](/ai-firewall/security/threat-model/)
