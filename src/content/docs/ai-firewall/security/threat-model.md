---
title: Threat model
description: What the AI Firewall guarantees, what it does not, and which compromise exposes what, for security review and audit.
order: 4
sources:
  - vdb-ai-firewall/internal/api/handlers.go
  - vdb-ai-firewall/internal/api/proxy.go
  - vdb-ai-firewall/internal/netguard/netguard.go
  - vdb-ai-firewall/internal/config/config.go
  - vdb-ai-firewall/internal/client/client.go
  - vdb-ai-firewall/internal/policy/engine.go
  - vulnesis-ops/edge/kms/src/kms.js
checked: [vdb-ai-firewall@339de55]
updated: 28 Dec 2026
---

## Guarantees

| Property | Enforced by |
|---|---|
| Prompts and completions are not stored | No content column in the log table; responses are relayed, not buffered. See [Data handling](/ai-firewall/security/data-handling/). |
| A database dump does not yield provider keys | Keys are KMS ciphertext bound to organisation and provider by encryption context. See [Key custody](/ai-firewall/security/key-custody/). |
| Your Vulnesis key never reaches the provider | `Authorization` and `x-api-key` are stripped before the provider's own credential headers are added |
| Authentication fails closed | A key that cannot be checked is `503`. A key confirmed in the last 24 hours keeps working while the sign-in service is unreachable. |
| Policy fails closed | A failure to load the policy is `503` |
| No bypass for a valid key | Every inference route runs the same pipeline, including `count_tokens`. There is no exemption list or bypass header. |
| Guardrail matches never record content | A violation holds rule name, type, action and a generic detail |
| Custom provider endpoints cannot reach internal networks | `https` only; IP addresses and Vulnesis's own hosts are refused; requests go out over the public internet only, from Workers with no route to a private network; redirects are not followed |

## Not guaranteed

| Gap | Detail |
|---|---|
| The gateway sees plaintext in memory | It has to, to screen it. You trust the operator to run the published code. |
| The gateway can decrypt provider keys | It has to, to use them. The Resolve Platform API can also decrypt, for vault verification. |
| The provider | Retention, training and region are set by your provider contract |
| Responses are not inspected by default | Guardrails read the request. What the model sends back is relayed unscreened unless a rule [reads answers](/ai-firewall/policy/check-answers/). |
| Tool calls already run | A coding agent runs a tool on the developer's machine before its result reaches the gateway. A tool rule can remove the tool from the next request or refuse it; it cannot undo a run. |
| Guardrails are patterns | RE2 regex and name globs, not semantic analysis. An attacker who knows the rules can phrase around them. |
| Client identity is self-reported | `client_allow` and `client_deny` read request headers that any caller can set. Treat them as inventory and hygiene, not a security boundary. |
| Coverage | Only traffic sent to the gateway is screened. A client pointed straight at the provider is not, and a developer with the provider key can do that. Keep provider keys out of developers' hands: store them only in the gateway. |
| No region pinning | See [Jurisdictional control](/ai-firewall/security/jurisdictional-control/) |

## Blast radius

| Compromise | Prompts | Provider keys | Policy |
|---|---|---|---|
| The gateway database | Not present | Ciphertext only | Readable |
| A developer's laptop | That developer's traffic | Not present; the laptop holds a Vulnesis key | Unchanged |
| A leaked Vulnesis API key | Attacker can send requests as that principal and spend your provider quota, still under your policy | Not exposed | Unchanged; the CLI also needs it to edit policy, so treat it as an admin credential |
| A leaked provider key | Not through the gateway | That provider key | Bypassed: the key works directly at the provider. Rotate it with `key set`. |
| The provider | Whatever it retains | Its own copy | n/a |
| The gateway operator | In flight | Decryptable | Writable |

A leaked Vulnesis key is revoked by regenerating the secret; the gateway stops accepting it within about 1.5 minutes, or up to 24 hours while our own systems are down. One revocation cuts off every client using it.

## Related

- [Data handling](/ai-firewall/security/data-handling/)
- [Key custody](/ai-firewall/security/key-custody/)
- [Limitations and roadmap](/ai-firewall/reference/limitations-and-roadmap/)
