---
title: vulnesis ai-firewall commands
nav: Commands
description: Every vulnesis ai-firewall subcommand with its flags, defaults, credentials and exit codes.
order: 1
sources:
  - cli/cmd/ai_firewall.go
  - cli/cmd/ai_firewall_apply.go
  - cli/cmd/ai_firewall_policy.go
  - cli/cmd/ai_firewall_inventory.go
  - cli/cmd/ai_firewall_kiro.go
  - cli/cmd/config_ai_firewall.go
  - cli/cmd/package_firewall.go
  - cli/cmd/exit_codes.go
  - cli/pkg/aifirewall/provider.go
  - cli/pkg/aifirewall/clients.go
  - cli/pkg/aifirewall/snippet.go
  - cli/pkg/auth/credentials.go
  - vdb-api/internal/handler/v2_cli_ai_firewall.go
checked: [cli@c77a7656d, vdb-api@4145f0a]
updated: 28 Dec 2026
---

`vulnesis ai-firewall` wires the AI clients on a machine to the gateway at `https://guardrails.vulnes.is`, checks that they are wired, and edits the policy the gateway enforces for your organisation. It is separate from `vulnesis package-firewall`, which proxies package registries.

```text
vulnesis ai-firewall
├── install     [client...]   wire local AI clients to the gateway
├── uninstall   [client...]   remove that wiring (local files only)
├── status                    what is wired, and where it conflicts with policy
├── get                       print providers, model lists and guardrails
├── policy      provider | model | guardrail
├── key         set | remove  provider API keys (BYOK)
├── kiro        login         store a Kiro sign-in in the secrets vault
├── settings                  org-wide switches (inference logging)
├── baseline                  the server's recommended guardrails
├── apply                     reconcile the policy from .vulnesis/ai-firewall.yaml
├── export                    write the live policy to .vulnesis/ai-firewall.yaml
├── inventory                 tools, MCP servers and skills seen on the wire
└── snippet                   print code wired to the gateway
```

## Credentials

Every subcommand except `uninstall` needs a Vulnesis credential, found in this order: `VULNESIS_API_TOKEN`; `VULNESIS_API_KEY` with `VULNESIS_ORG_ID`; `VVD_ORG` with `VVD_SECRET`; `.vulnesis/credentials.json` in the project; `~/.vulnesis/credentials.json`; the Package Firewall netrc entry. See [CLI authentication](/cli/authentication/overview/).

`install`, `status`, `snippet`, `apply` and `export` also need the org's Vulnesis API key itself, because they write it into client config or compare it with `metadata.org`. They accept only an API key credential (`VULNESIS_API_KEY` with `VULNESIS_ORG_ID`, or a stored API key login) or a SigV4 credential, from which a derived API key is fetched. A `VULNESIS_API_TOKEN` credential fails with `unsupported authentication method`.

> [!CAREFUL] VULNESIS_API_KEY alone is not a credential
> The CLI uses `VULNESIS_API_KEY` only when `VULNESIS_ORG_ID` is also set. With the key alone it falls through to the stored login, or fails with `no credentials found`. In CI, set both.

## Flags shared by many subcommands

| Flag | Default | On | Meaning |
|---|---|---|---|
| `--base-url` | `https://api-vdb.vulnes.is` | every subcommand except `uninstall` | Vulnesis API the policy is read from and written to |
| `--gateway-url` | `https://guardrails.vulnes.is` | `install`, `uninstall`, `status`, `snippet` | Gateway written into client config, and the host `status` and `uninstall` look for |
| `-o`, `--output` | `pretty` | every subcommand | `pretty` or `json`. Anything else fails with `--output must be one of: pretty, json`. |

## install

```bash
vulnesis ai-firewall install [client...] [flags]
```

Points local AI clients at the gateway. With no client named, every client detected on this machine is wired. Only providers the org holds a key for, and does not deny, are wired. Details and the files each client gets are on [Wiring clients](/ai-firewall/cli/wiring-clients/).

Clients: `aider`, `claude-code`, `codex`, `continue`, `cursor`, `env`, `shell`, `windsurf`. `cursor` and `windsurf` are printed as manual instructions; nothing is written for them.

| Flag | Default | Meaning |
|---|---|---|
| `--provider <slug>[,<slug>]` | every provider with a stored key | Wire only these providers. Repeatable. |
| `--model <id>` | none | Default model to pin in agent configs. Refused if the policy would reject it. |
| `--scope user\|project` | per client | Where to write. Defaults: `shell`, `codex`, `continue`, `cursor`, `windsurf` user; `env`, `claude-code`, `aider` project. |
| `--embed-key` | `false` | Write the literal API key instead of a reference to `$VULNESIS_API_KEY`. |
| `--create-env` | `false` | Create a `.env` at the git root when there is no `.env`, `.envrc` or `Makefile`. |
| `--dry-run` | `false` | Print the planned changes and write nothing. |

Fails with `no provider is ready to wire` when no provider has a stored key.

## uninstall

```bash
vulnesis ai-firewall uninstall <client...> | --all | --except <client>[,<client>]
```

Removes what `install` wrote. Server policy and stored keys are not touched, and no credential is needed. Exactly one selector is required: client names, `--all` or `--except`.

| Flag | Default | Meaning |
|---|---|---|
| `--all` | `false` | Every client |
| `--except <client>` | none | Every client except these |
| `--dry-run` | `false` | Print the planned changes and write nothing |
| `--gateway-url` | `https://guardrails.vulnes.is` | Host whose settings are stripped |

## status

```bash
vulnesis ai-firewall status [--strict]
```

Prints the gateway, org, credential source, logging state, providers, guardrails, detected local clients and checks. The checks are listed on [Status and checks](/ai-firewall/cli/status-and-checks/).

| Flag | Default | Meaning |
|---|---|---|
| `--strict` | `false` | Exit `1` when any error-level check fails. Without it, `status` exits `0` with findings. |

## get

```bash
vulnesis ai-firewall get [-o json]
```

Prints the provider catalog with the org's action (`allow`, `deny` or `default (allow)`), the model allow/deny entries, and the guardrails in priority order. Same as `vulnesis config get ai-firewall`.

## policy

Edits one rule at a time. Each subcommand is also available under `config set`: `vulnesis config set ai-firewall provider`, `vulnesis config set ai-firewall model` and `vulnesis config set ai-firewall guardrail` run the same code.

### policy provider

```bash
vulnesis ai-firewall policy provider <slug> --allow | --deny | --clear
```

Exactly one of the three. `--clear` removes the org's association, which returns the provider to default-allow. `--allow` and `--deny` need the Pro plan.

### policy model

```bash
vulnesis ai-firewall policy model <model-id> (--allow | --deny | --remove) (--provider <slug> | --any-provider)
```

| Flag | Meaning |
|---|---|
| `--allow` | Add to the allow list. The first allow entry for a provider puts it into allowlist mode. |
| `--deny` | Add to the deny list. |
| `--remove` | Remove the entry. Not plan-gated. |
| `--provider <slug>` | The provider the entry applies to. |
| `--any-provider` | Expand across every provider whose catalog lists the model. |

Exactly one action and exactly one of `--provider` and `--any-provider`. See [Models](/ai-firewall/policy/models/).

### policy guardrail

```bash
vulnesis ai-firewall policy guardrail <name> --rule-type <type> --action <action> --pattern <pattern> [flags]
```

| Flag | Default | Meaning |
|---|---|---|
| `--rule-type` | required on create | `blocked_pattern`, `max_messages`, `pii_redact`, `delimiter_integrity`, `tool_allow`, `tool_deny`, `mcp_allow`, `mcp_deny`, `skill_allow`, `skill_deny`, `client_allow`, `client_deny` |
| `--action` | `flag` on create | `block`, `redact`, `strip`, `flag` |
| `--pattern` | none | RE2 regex for `blocked_pattern` and `pii_redact`, an integer for `max_messages`, a glob for capability rules, empty for `delimiter_integrity` |
| `--priority` | `100` on create | Evaluation order, lowest first |
| `--enable`, `--disable` | enabled on create | Mutually exclusive |
| `--when` | none | Self-hosted gateway: a CEL condition over the request, on any rule, such as `"model == 'gpt-4o'"`. The rule type `expression` has only the condition. |
| `--direction` | `request` | What the rule reads: `request`, `answer` or `both`. `blocked_pattern` and `pii_redact` only. See [Check the model's answers](/ai-firewall/policy/check-answers/). |
| `--uuid` | none | Update the guardrail with this UUID instead of creating one. Only changed flags are sent. |
| `--delete` | `false` | Delete the guardrail. Requires `--uuid`. |

Guardrails need the Business plan; deleting one does not. Which actions each rule type accepts is on [Policy file reference](/ai-firewall/reference/policy-file/#rule-types-actions-and-patterns). Find a guardrail's UUID with `vulnesis ai-firewall get -o json`.

```bash
vulnesis ai-firewall policy guardrail "Block AWS keys" \
  --rule-type blocked_pattern --action block \
  --pattern '\b(?:AKIA|ASIA)[A-Z0-9]{16}\b' --priority 10
```

### policy on a self-hosted gateway

For a [gateway you host](/onprem/components/ai-firewall/), with its `local` sign-in, these read and change the policy the Resolve Platform would manage. The hosted service answers `403` to them. Point the CLI at your own VDB API with `--api-url` or `VULNESIS_API_URL`. Needs CLI v0.13.0 or later.

| Command | Does | Flags |
|---|---|---|
| `policy show` | The whole policy, and what a policy file sets | |
| `policy set NAME=VALUE...` | `logsEnabled`, `holdUnknown`, `holdTimeoutMinutes` (`0` is never), `holdTimeoutAction` (`wait`, `deny`, `allow`) | |
| `policy custom-provider add <name> <url>` | Add or change a model server of your own. The address is scheme, host and port only; `http` is for private addresses. Store its key with `ai-firewall key set <name>`. Needs the organisation's own API key, not a member's. | `--model` (repeatable), `--kind openai-compatible\|ollama\|llama-server`, `--protocol openai-chat\|openai-responses\|anthropic-messages`, `--auth bearer\|x-api-key\|cf-aig`, `--title` |
| `policy custom-provider remove <name>` | Remove it, with its key and models | |
| `policy holds` | What was held for review | `--state held\|allowed\|denied\|expired`, `--limit` |
| `policy review allow\|deny <kind> <name>` | Decide about a `tool`, `mcp_server`, `skill` or `client`, for every client. A denial adds a blocking rule. | |
| `policy logs` | Requests, metadata only, written while `logsEnabled` is on | `--decision`, `--provider`, `--model`, `--since`, `--limit` |
| `policy stats` | Request counts | `--since` (default `7d`) |

```bash
export VULNESIS_API_URL=https://api.example.com

# Refuse anything nobody has reviewed, and decide after an hour
vulnesis ai-firewall policy set holdUnknown=true holdTimeoutMinutes=60 holdTimeoutAction=deny
vulnesis ai-firewall policy holds --state held
vulnesis ai-firewall policy review allow mcp_server github

# Route to a model server on your network
vulnesis ai-firewall policy custom-provider add vllm http://vllm.internal:8000 --model llama-3.3-70b
```

## key

```bash
vulnesis ai-firewall key set <provider> --from-env <VAR> | --stdin | --key <key>
vulnesis ai-firewall key remove <provider>
```

Stores or removes the provider API key the gateway uses upstream. The key is encrypted with KMS under a context bound to the org and provider and is never returned. See [Provider keys](/ai-firewall/get-started/provider-keys/).

| Flag | Meaning |
|---|---|
| `--from-env <VAR>` | Read the key from this environment variable |
| `--stdin` | Read the first line of stdin |
| `--key <key>` | The key on the command line. Prints a warning, because it lands in shell history and the process list. |

Exactly one source. The key is trimmed and must be 1 to 4096 bytes with no control characters. `key set kiro` is refused; use `kiro login`. A key managed in the secrets vault is refused with `409`; change it at `https://resolve.vulnes.is/settings/vault`. Storing a key for a disabled provider fails with `400 provider <slug> is disabled`.

```bash
vulnesis ai-firewall key set openai --from-env OPENAI_API_KEY
printf '%s\n' "$ANTHROPIC_API_KEY" | vulnesis ai-firewall key set anthropic --stdin
```

## kiro login

```bash
vulnesis ai-firewall kiro login [flags]
```

Kiro has no API key. This signs in with an AWS Builder ID, or an IAM Identity Center start URL, and stores the sign-in in the secrets vault as the `kiro` provider's key, granted to the AI Firewall. The gateway mints a short-lived Kiro access token from it for each request. Clients send their Vulnesis API key to `https://guardrails.vulnes.is/kiro/<org-uuid>/v1`. Needs an API key sign-in (`vulnesis auth login` with an API key).

| Flag | Default | Meaning |
|---|---|---|
| `--start-url <url>` | AWS Builder ID | IAM Identity Center start URL |
| `--region <region>` | `us-east-1` | Region of the sign-in |
| `--api-region <region>` | the profile's region, else the sign-in region | Kiro API region |
| `--profile-arn <arn>` | prompt when there are several | CodeWhisperer profile to use (Identity Center) |
| `--import` | `false` | Reuse the sign-in the Kiro IDE (`kiro-auth-token.json` in the AWS SSO cache) or kiro-cli holds. GitHub and Google Kiro sign-ins cannot be used. |
| `--name <name>` | `kiro` | Vault entry name when one is created |
| `--owner <uuid>` | every API key owner | Principals whose API keys may use the entry. Repeatable. |
| `--expires-in-days <n>` | `0` (never) | Expire the vault entry |
| `--no-browser` | `false` | Print the sign-in URL without opening a browser |

Run it again when requests fail with `vault_kiro_relogin`; it replaces the value of the existing vault entry and keeps its grants.

## settings

```bash
vulnesis ai-firewall settings --logs | --no-logs
```

Turns [inference logging](/ai-firewall/operations/logs/) on or off. Logging records metadata only. Enabling needs a paid plan; disabling never does. Exactly one flag is required.

## baseline

```bash
vulnesis ai-firewall baseline [--ref recommended] [--catalog <file>]
```

Prints the recommended guardrail set (id, name, rule type, action, priority) from the server. The rules are on [Recommended baseline](/ai-firewall/policy/recommended-baseline/).

| Flag | Default | Meaning |
|---|---|---|
| `--ref` | `recommended` | Named set: `default` or `recommended` |
| `--catalog <file>` | none | Read a local JSON or YAML baseline instead |

When the server cannot serve the set, `baseline` prints `No baseline available` and exits `0`.

## apply

```bash
vulnesis ai-firewall apply [-f .vulnesis/ai-firewall.yaml] [flags]
```

Makes the live policy match a policy file. See [Policy as code](/ai-firewall/cli/policy-file-workflow/) and [Policy file reference](/ai-firewall/reference/policy-file/).

| Flag | Default | Meaning |
|---|---|---|
| `-f`, `--file` | `.vulnesis/ai-firewall.yaml` | Policy file |
| `--dry-run` | `false` | Print the plan and change nothing |
| `--prune` | `false` | Delete guardrails and model entries the file does not mention. Never providers. |
| `--no-baseline` | `false` | Do not compose in the recommended guardrails |
| `--baseline-required` | `false` | Fail when the baseline cannot be fetched or does not validate |
| `--catalog <file>` | none | Local baseline file instead of the server's |
| `--ref` | `recommended` | Baseline set; overrides `spec.baseline.ref` |
| `--force` | `false` | Apply even when `metadata.org` differs from your credential's org |

## export

```bash
vulnesis ai-firewall export [-f .vulnesis/ai-firewall.yaml] [--stdout] [--force]
```

Writes the live policy as a policy file with `metadata.org` set and `spec.baseline.enabled: false`. Keys are never written.

| Flag | Default | Meaning |
|---|---|---|
| `-f`, `--file` | `.vulnesis/ai-firewall.yaml` | Where to write. Parent directories are created. |
| `--stdout` | `false` | Print instead of writing a file |
| `--force` | `false` | Overwrite an existing file |

## inventory

```bash
vulnesis ai-firewall inventory [--kind tool|mcp_server|skill] [--client <name>] [--search <text>] [--limit 200] [--clear]
```

Lists the tools, MCP servers and skills the gateway has seen this org's agents carry. See [Inventory](/ai-firewall/operations/inventory/).

| Flag | Default | Meaning |
|---|---|---|
| `--kind` | all | `tool`, `mcp_server` or `skill` |
| `--client <name>` | all | Client name, such as `claude-code` |
| `--search <text>` | none | Substring match on the identity |
| `--limit <n>` | `200` | 1 to 1000 rows |
| `--clear` | `false` | Delete the whole inventory instead of reading it |

## snippet

```bash
vulnesis ai-firewall snippet [--lang python] [--sdk openai] [flags]
```

Prints a runnable program with the gateway URL, org UUID and model filled in. See [Code snippets](/ai-firewall/cli/snippets/).

| Flag | Default | Meaning |
|---|---|---|
| `--lang` | `python` | `go`, `python`, `sh`, `ts` |
| `--sdk` | `openai` | `anthropic`, `curl`, `langchain`, `llamaindex`, `openai`, `vercel-ai` |
| `--provider <slug>` | first provider with a stored key | Provider to call |
| `--model <id>` | an allowed model, else `gpt-4o` or `claude-sonnet-4-5` | Model to call. Refused if the policy would reject it. |
| `--output-file <path>` | stdout | Write to a file |
| `--force` | `false` | Overwrite the output file |

## Exit codes

| Code | When |
|---|---|
| `0` | Success. Also `status` with findings and no `--strict`, `apply --dry-run` with pending changes, and `baseline` with no baseline available. |
| `1` | Any failure: credentials, network, API error, plan-locked write, invalid flags, invalid policy file, `metadata.org` mismatch, a failed change partway through `apply`, or `status --strict` with an error-level check. |

`status --help` says `--strict` exits `2`. It exits `1`: the command returns a plain error and the CLI maps every error without its own code to `1`.

## Related

- [Wiring clients](/ai-firewall/cli/wiring-clients/)
- [Status and checks](/ai-firewall/cli/status-and-checks/)
- [Policy as code](/ai-firewall/cli/policy-file-workflow/)
- [Troubleshooting](/ai-firewall/reference/troubleshooting/)
