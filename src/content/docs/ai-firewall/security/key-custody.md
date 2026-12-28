---
title: Key custody
description: How provider keys are encrypted, which services can decrypt them, how long a decrypted key lives, and how to rotate or revoke provider and Vulnesis keys.
order: 2
sources:
  - vulnesis-ops/edge/kms/src/kms.js
  - vulnesis-ops/edge/services/ai-firewall/wrangler.jsonc
  - vdb-ai-firewall/internal/kmssecret/kmssecret.go
  - vdb-ai-firewall/internal/api/handlers.go
  - vdb-ai-firewall/internal/api/proxy.go
  - vdb-ai-firewall/internal/api/vaultbundle.go
  - vdb-ai-firewall/internal/config/config.go
  - vdb-api/internal/handler/v2_cli_ai_firewall_key.go
  - cli/cmd/ai_firewall_policy.go
  - cli/cmd/ai_firewall.go
  - cli/pkg/aifirewall/config.go
checked: [vdb-ai-firewall@339de55, vdb-api@4145f0a, cli@4c8c3b7]
updated: 27 Dec 2026
---

Two keys are involved. Your applications hold the **Vulnesis API key** and send it to the gateway. The **provider key** (your OpenAI or Anthropic key) is stored once per organisation and provider, is never returned by any API, and is only ever sent to that provider. How to store one is on [Provider keys](/ai-firewall/get-started/provider-keys/).

## Encryption

| Property | Value |
|---|---|
| Algorithm | AES-256-GCM under the symmetric key `alias/vulnesis/byok` in the Vulnesis key service (`kms.vulnes.is`, which speaks the AWS KMS protocol). Values up to 4096 bytes are one `Encrypt` call (prefix `kms:v1:`); larger values, such as a vault bundle holding a Kiro sign-in, use a data key with AES-256-GCM (prefix `kms:v2:`). |
| Encryption context | `secretKind=ai_provider_api_key`, `orgUuid=<tenant>`, `providerUuid=<provider>` |
| Effect of the context | The key service refuses to decrypt a ciphertext under any other organisation or provider. A ciphertext copied to another row does not decrypt. |
| Stored in | `OrgAiProvider.apiKeyCiphertext`. Only `hasKey` and `keyUpdatedAt` are ever returned. |
| Key material | Stored only wrapped under a master key, and never returned by the key service. |
| Key rotation | Off. The key cannot be deleted through the key service. |

## Which services use the key

| Service | Operations | Why |
|---|---|---|
| Gateway | Decrypt | Decrypts a key to send it upstream |
| Vulnesis API | Encrypt, decrypt | Writes keys and vault entries; the vault verifies and rotates entries |
| VDB API | Decrypt | Verifies Vulnesis API keys, whose HMAC secrets are encrypted under the same key |

The same key also encrypts each organisation's HMAC secret (context `secretKind=authentik_hmac_secret`), from which Vulnesis API keys are derived.

## Using a key

1. The gateway works from a copy of the organisation's policy, which holds the ciphertext. A changed key reaches every location within about 1.5 minutes.
2. The decrypted value is cached in the gateway's memory for up to 15 minutes, keyed by the ciphertext. A replaced key has a new ciphertext, so its old value is not reused.
3. If the value is a vault bundle, the gateway picks the key granted to the principal whose Vulnesis key made the call and checks its expiry on every request (`403 vault_no_grant`, `403 vault_key_expired`).
4. The key is rendered into the provider's credential headers (`Authorization: Bearer`, or `x-api-key` for Anthropic). The caller's `Authorization` and `x-api-key` headers are removed first, so the Vulnesis key never reaches the provider.

The provider key is not written to a log, a trace or an error message. A decryption failure answers `502 provider key decryption failed` and logs only the org and provider.

## Validation on write

| Check | Where | Result |
|---|---|---|
| Empty | CLI and API | `the key is empty` / `apiKey is required` |
| Longer than 4096 bytes | CLI and API | Refused |
| Control characters, including newlines | CLI and API | Refused, because they would be injected into the upstream header |
| Provider disabled | API | `400 provider <slug> is disabled` |
| Key managed in the secrets vault | API | `409`: change it in the [vault](https://resolve.vulnes.is/settings/vault), because a CLI write would replace the bundle and drop its expiry and grants |
| Community shared org | API | `403 AI firewall configuration requires an authenticated Vulnesis org` |

## Rotating and revoking

| Action | Command | Takes effect |
|---|---|---|
| Rotate a provider key | `vulnesis ai-firewall key set openai --from-env NEW_OPENAI_KEY` | Within about 1.5 minutes. Keep the old key valid at the provider until then. |
| Revoke a provider key | `vulnesis ai-firewall key remove openai` | Within about 1.5 minutes: `403 provider_key_missing` |
| Revoke a Vulnesis API key | Regenerate the secret on the [Account page](https://www.vulnes.is/resolve/account) | Within about 1.5 minutes; up to 24 hours while our own systems are down |

`key set` reads the key from `--from-env <VAR>`, `--stdin` or `--key <value>`. `--key` warns, because the key lands in shell history and the process list.

## Keys on developer machines

`vulnesis ai-firewall install` writes a reference to `$VULNESIS_API_KEY` into client configs, never the value, with two exceptions:

| Case | File | Protection |
|---|---|---|
| `--embed-key` | The client's config, or Claude Code's `settings.local.json` | Refused if the file is inside a git repository and not git-ignored. Written with mode `0600`. |
| Continue | `~/.continue/.env` | Always a literal, because the IDE extension cannot read the shell environment. Mode `0600`. |

Run `vulnesis secrets` in a repository to check that no key was committed.

## Related

- [Data handling](/ai-firewall/security/data-handling/)
- [Threat model](/ai-firewall/security/threat-model/)
- [Wiring clients](/ai-firewall/cli/wiring-clients/)
