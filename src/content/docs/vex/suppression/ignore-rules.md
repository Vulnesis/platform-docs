---
title: Ignore rules
description: Record a triage decision as an anchored, typed, expiring ignore rule with vulnesis ignore, stored in .vulnesis/memory.yaml and shared with your organisation.
order: 1
sources: [cli/cmd/suppress.go, cli/cmd/suppress_filter.go, cli/internal/suppress/suppress.go, cli/internal/memory/memory.go, cli/cmd/malscan_repo_rules.go]
checked: [cli@c77a7656d]
updated: "26 Dec 2026"
---

`vulnesis ignore` (alias `suppress`) records a decision not to act on a finding: a false positive, an accepted risk, a vulnerability mitigated another way. A rule is anchored to what it covers, typed by why it exists, carries a reason, and can expire.

```bash
vulnesis ignore add [flags]       # create a rule
vulnesis ignore list [flags]      # list local and remote rules
vulnesis ignore remove [flags]    # deactivate a rule
vulnesis ignore sync [flags]      # pull the organisation's rules into .vulnesis/memory.yaml
```

Credentials are optional. Without them, rules live in `.vulnesis/memory.yaml` and work offline. With `--scope org` and a sign-in, `add` also saves the rule to Vulnesis, and every scan reads the organisation's active rules for the repository and branch alongside the local ones.

## ignore add

At least one anchor is required: `--rule`, `--finding`, `--value` or `--file`.

| Flag | Type | Description |
|---|---|---|
| `--rule` | string | Rego rule id (the rego file id), e.g. `vnx-sec-001` |
| `--finding` | string | Finding id: a CVE or other vulnerability id |
| `--value` | string | Inventory component value: an algorithm SPDX id, certificate subject, model id or purl. For `--category crypto` and `ai`. |
| `--file` | string | File path. Matching is suffix-tolerant, except for `malware`. |
| `--scope` | string | `local` (default) or `org`. `org` also saves the rule to your organisation and needs a sign-in. |
| `--line` | int | One line within `--file`. Needs `--file`. |
| `--line-range` | string | Line range within the file, e.g. `10-14` |
| `--category` | string | `sast`, `secrets`, `iac`, `container`, `sca`, `license`, `malware`, `crypto`, `ai` |
| `--type` | string | Suppression type. Default `rego_rule` when `--rule` is set, otherwise `risk_accepted`. |
| `--reason` | string | Why. Stored on the rule. |
| `--expires-in` | int | Days until the rule expires. `0` is never. |
| `--path` | string | Repository path the rule is scoped to. Default `.`. |

The repository (`owner/repo`, from the git remote) and the current branch are recorded on the rule.

### Suppression types

| Type | Set by | Meaning |
|---|---|---|
| `false_positive` | you | The finding is not real in this context |
| `wont_fix` | you | Acknowledged; no fix is planned |
| `risk_accepted` | you | The risk is understood and accepted |
| `mitigated` | you | A compensating control is in place |
| `deferred` | you | Not now. Pair it with `--expires-in`. |
| `rego_rule` | you, or the default with `--rule` | Suppresses a rego rule id |
| `nosec` | the scanner | Came from an inline `nosec` comment |
| `test-code` | the scanner | Finding in the test suite, suppressed with `sast --suppress-test-code` |

`ignore add --type` accepts the first seven. `test-code` is only written by the scanner.

## How a rule matches

A rule hides a finding only when every anchor it sets matches, and it is active and not expired.

| Anchor | Compared with |
|---|---|
| `category` | The scanner category, case-insensitive |
| `rule` | The finding's rule id, case-insensitive |
| `finding` | The finding id, case-insensitive |
| `value` | The inventory component's identity, case-insensitive |
| `file` | The finding's path. `src/app.go` matches `repo/src/app.go`. Leading `./` and `\` separators are normalised. |
| `line-range` | The finding's line, when the scanner knows it. `14` or `10-14`. |

A rule with no anchor matches nothing, so "ignore everything" cannot be written. Matching applies in every pipeline: SAST, secrets, IaC and container (by rule id), SCA (by vulnerability id and manifest file), licence, malware, and the CBOM and AIBOM inventories (by value).

## Malware rules

A rule for a malware finding needs `--category malware` and has to name the finding: `--rule` with `--value` (the matched indicator), or the finding's fingerprint. With `--scope org`, `--value` is required. `--file` is the whole path below the scan root, not a suffix.

A rule from the repository hides a malware finding but does not clear `malscan`'s exit code or `--block-malware`; an organisation rule does. See [Which rules clear the malware verdict](/malware/guides/suppression/#which-rules-clear-the-malware-verdict).

## ignore list

Prints local rules from `.vulnesis/memory.yaml` and, when authenticated, the organisation's rules for this repository.

```text
SOURCE  ACTIVE  TYPE           CATEGORY  ANCHOR          FILE                       REASON                       UUID
local   true    risk_accepted  sca       CVE-2024-0001                              vulnerable path is not rea…  6f1c9c3e-…
remote  true    rego_rule      any       vnx-sec-001     internal/handler/login.go  input validated by the gate…  0b7d…
```

`ACTIVE` is false for a deactivated or expired rule. `CATEGORY any` means the rule has no category anchor.

A rule a [`VexSource`](/platform-iac/kinds/vex-source/) made from a VEX statement is listed with the source `VexSource/<name>` and, as its anchor, the vulnerability and product it is about (CLI v4.4.0). It has no rule id; it is the source's, not an ignore rule you wrote.

## ignore remove

Deactivates rather than deletes, so the audit trail stays.

| Flag | Description |
|---|---|
| `--uuid` | Deactivate this exact rule |
| `--rule` | Deactivate rules with this rego rule id |
| `--finding` | Deactivate rules with this finding id |
| `--value` | Deactivate inventory rules with this value |
| `--reason` | Why it was removed |

One of `--uuid`, `--rule`, `--finding` or `--value` is required. Use the `UUID` column of `ignore list` for a rule anchored only on a file.

A rule a `VexSource` owns cannot be removed here, since the source's next refresh would write it back. `ignore remove --uuid` refuses it with `the rule for <vulnerability> belongs to VexSource/<name> (<type>) and cannot be removed here`, and a removal by `--finding` never reaches it. The API answers a deactivation of such a rule with `409`. Change or remove the statement at the source, or the `VexSource`. A scan still applies these statements as VEX; see [Statements the Resolve Platform holds](/vex/scans/vex-file/#statements-the-resolve-platform-holds).

## ignore sync

Pulls every rule the organisation holds for this repository into `.vulnesis/memory.yaml`, except the rules a `VexSource` owns: those stay where they are, a scan reads them from Vulnesis, and the command prints how many it left. It needs credentials and does not push local rules: a rule you write reaches Vulnesis when `ignore add` runs with `--scope org`.

## .vulnesis/memory.yaml

```yaml
suppressions:
  - uuid: 6f1c9c3e-...
    rule_id: vnx-sec-001
    category: sast
    type: risk_accepted
    reason: "input is validated upstream by the gateway"
    file_path: internal/handler/login.go
    line_range: "42-58"
    repository_full_name: acme/api
    branch: main
    created_at: 1721174400
    expires_at: 1729036800
    is_active: true
    origin: cli
```

Other keys: `finding_id`, `target_value`, `line_number`, and for nosec rules `snippet`, `last_seen_commit` and `last_seen_at`. Times are Unix seconds; `expires_at: 0` is never.

## Examples

```bash
# Accept a CVE for 90 days
vulnesis ignore add --finding CVE-2024-0001 --category sca --type risk_accepted \
  --reason "vulnerable path is not reachable; upstream fix tracked in JIRA-123" --expires-in 90

# One SAST rule in one file range
vulnesis ignore add --rule vnx-sec-001 --file internal/handler/login.go --line-range 42-58 \
  --reason "input validated by the gateway"

# Secrets false positive in a sample file
vulnesis ignore add --file config/example.env --category secrets --type false_positive --reason "sample values only"

# An inventory component
vulnesis ignore add --category crypto --value SHA-1 --type risk_accepted --reason "non-security checksum"

vulnesis ignore list
vulnesis ignore remove --finding CVE-2024-0001 --reason "fixed upstream"
```

## In the Resolve Platform

The Suppression Policies page lists every rule by repository and category, with extend, deactivate and delete actions. The "Ignore this finding" action on a finding creates a rule. Rules created from VEX documents appear there too; see [VEX sent to Vulnesis](/vex/suppression/sent-to-vulnetix/).
