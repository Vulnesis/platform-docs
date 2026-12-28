---
title: CLI commands
description: Flags, behaviour and exit codes for vulnesis package-firewall, its policy commands and vulnesis config set and get package-firewall.
order: 3
sources: [cli/cmd/package_firewall.go, vdb-api/internal/handler/v2_cli_package_firewall_policy.go, cli/pkg/packagefirewall/ecosystem.go, cli/cmd/config.go, cli/cmd/exit_codes.go]
checked: [cli@4c8c3b7]
updated: 28 Dec 2026
---

## vulnesis package-firewall

```text
vulnesis package-firewall <ecosystem> [--proxy-url URL] [--base-url URL] [--dry-run]
vulnesis package-firewall uninstall [ecosystem...] [flags]
```

| Subcommand | Configures | Writer |
|---|---|---|
| `go` | Go modules | yes |
| `go-dev` | pkgsite-cli (netrc only) | yes |
| `npm` | npm, pnpm, Bun, Yarn | yes |
| `pypi` | pip, uv | yes |
| `cargo` | Cargo | yes |
| `gem` | RubyGems, Bundler | yes |
| `hex` | Hex | yes |
| `pub` | Dart pub | yes |
| `maven` | Maven | yes |
| `nuget` | NuGet | yes |
| `composer` | Composer | yes |
| `conan` | Conan 2 | yes |
| `cran` | R | yes |
| `helm` | Helm | yes |
| `aur` | paru, yay, staged pacman files | yes |
| `homebrew` | Homebrew | yes |
| `conda`, `julia`, `docker`, `debian`, `rpm`, `alpine`, `chef`, `terraform` | none | no: exits 1 with `automatic <name> configuration is not implemented yet` |

| Flag | Default | Meaning |
|---|---|---|
| `--proxy-url` | `https://packages.vulnes.is` | Firewall base URL. Must be absolute. Its host is used for the netrc entry. |
| `--base-url` | VDB API default | VDB API used to verify the API key or derive one from SigV4 credentials. |
| `--dry-run` | `false` | Print what would change; write nothing. |

Each run writes the `~/.netrc` entry, then the ecosystem's files (see each [client page](/package-firewall/#ecosystems)). Files are written three ways:

| Write | Files | Re-run | Uninstall |
|---|---|---|---|
| Managed block between `# Vulnesis Package Firewall` and `# End Vulnesis Package Firewall` | `.npmrc`, `pip.conf`, `uv.toml`, Cargo files, `.gemrc`, `.bundle/config`, `.Rprofile`, `*.env`, `.yarnrc.yml`, shell rc | block replaced in place | block removed; file deleted if empty |
| Whole file | `settings.xml`, `NuGet.Config`, Composer and Conan JSON, `pub-tokens.json`, Helm `repositories.yaml`, staged Arch files | file replaced; an existing file is first copied to `<file>.vulnetix.bak` | backup restored, or the file deleted if it still points at the firewall |
| Merge | `paru.conf`, yay `config.json` | keys set, rest kept; backup written | backup restored, or the keys stripped |

## vulnesis package-firewall uninstall

Reverses the setup. Needs no authentication.

| Flag | Meaning |
|---|---|
| `[ecosystem...]` | Ecosystems to unconfigure |
| `--all` | Every supported ecosystem |
| `--except <csv>` | Every ecosystem except these |
| `--remove-credentials` | Also remove the shared `machine packages.vulnes.is` netrc entry |
| `--purge` | `--all` plus `--remove-credentials` |
| `--proxy-url` | Host to detect and strip, default `https://packages.vulnes.is` |
| `--dry-run` | Preview |

Exactly one of positional ecosystems, `--all` or `--except` is required. Details on [Uninstall](/package-firewall/reference/uninstall/).

## vulnesis package-firewall policy

Reads and changes the whole policy of your organisation: settings, mirrors, the allow and deny lists, and the decision log. It works with the hosted firewall and with [one you host](/onprem/components/package-firewall/). Needs CLI v0.12.0 or later.

```text
vulnesis package-firewall policy show
vulnesis package-firewall policy set NAME=VALUE...
vulnesis package-firewall policy mirror add|remove <ecosystem> <url>
vulnesis package-firewall policy list [allow|deny]
vulnesis package-firewall policy allow|deny <package>
vulnesis package-firewall policy remove allow|deny <package>
vulnesis package-firewall policy logs
vulnesis package-firewall policy stats
```

```bash
# Report without blocking, but only for npm
vulnesis package-firewall policy set ecosystems.npm=warn

# Block a compromised release, with the reason for reviewers
vulnesis package-firewall policy deny pkg:npm/event-stream@3.3.6 --reason "compromised release"

# What was blocked in the last day
vulnesis package-firewall policy logs --action block --since 24h
```

A package is a purl (`pkg:npm/lodash@4.17.21`) or `ecosystem/name[@version]` (`helm/argo-cd`). Without a version the entry covers every version. An allow entry waives the policy, never known malware, and a deny entry always wins.

`set` saves all the names given, or none:

| Name | Value |
|---|---|
| `mode` | `enforce`, `warn`, `allowlist_only` |
| `thresholds.cvss`, `thresholds.epss`, `thresholds.cess` | A score; `0` turns the rule off |
| `block.malware`, `block.eol`, `block.kev`, `block.weaponized`, `block.active`, `block.poc`, `block.badActors` | `true`, `false` |
| `cooldownDays`, `versionLag` | Integer; `0` turns the rule off |
| `review.staleDecisionDays`, `review.staleUsageDays` | Days |
| `ecosystems.<ecosystem>` | A mode for one ecosystem; `inherit` removes it |

| Command | Flags |
|---|---|
| `allow`, `deny` | `--reason`, `--when` (a CEL condition, such as `'ageDays < 30'`); `allow` also takes `--scope full` (the default) or `bad_actor` |
| `remove` | `--reason` |
| `list` | `--ecosystem`, `--package`, `--limit` (default 100, up to 500), `--offset` |
| `logs` | `--action block\|warn\|pass\|error`, `--ecosystem`, `--package`, `--since`, `--limit` |
| `stats` | `--since` (default `7d`) |

Every command takes `--base-url` and `-o json`. Changes for an ecosystem outside the free ones need the Package Firewall add-on; reads and removals do not. A setting declared in a [policy file](/platform-iac/kinds/package-firewall-policy/) on a self-hosted install is changed in the file.

## vulnesis config set package-firewall

```text
vulnesis config set package-firewall [flags]
vulnesis config set package-firewall <ecosystem> <url> [--priority N] [--enable | --disable]
```

Without arguments it updates the policy. Only the flags you pass change.

| Flag | Value | API field |
|---|---|---|
| `--cvss-threshold` | `0` to `10` | `cvssThreshold` |
| `--epss-threshold` | `0` to `1` | `epssThreshold` |
| `--cess-threshold` | `0` to `10` | `cessThreshold` |
| `--block-malware` | `true`, `false` | `blockMalware` |
| `--block-eol` | `true`, `false` | `blockEol` |
| `--block-kev` | `true`, `false` | `blockKev` |
| `--block-weaponized-exploits` | `true`, `false` | `blockWeaponized` |
| `--block-active-exploits` | `true`, `false` | `blockActive` |
| `--block-poc-exploits` | `true`, `false` | `blockPoc` |
| `--block-bad-actors` | `true`, `false` | `blockBadActors` |
| `--cooldown-days` | integer `>= 0` | `cooldownDays` |
| `--version-lag` | integer `>= 0` | `versionLag` |
| `--base-url` | URL | |
| `-o`, `--output` | `pretty`, `json` | |

With `<ecosystem> <url>` it adds or updates a [mirror](/package-firewall/operations/mirrors/):

| Flag | Meaning |
|---|---|
| `--priority N` | Order within the ecosystem, lower first. Omitted: `max(priority)+1`. |
| `--enable`, `--disable` | Set `isActive` on the mirror matched by ecosystem and URL. |

This command does not set the enforcement mode, per-ecosystem modes, review settings or the allow and deny lists. Use [`package-firewall policy`](#vulnesis-package-firewall-policy) or the [Package Firewall app](https://package-firewall.vulnes.is/).

## vulnesis config get package-firewall

```bash
vulnesis config get package-firewall
vulnesis config get package-firewall -o json
```

Prints the policy and every mirror. `-o json` returns `{"config": {...}, "mirrors": [...]}`. An organization with no stored policy prints `No policy configured` and the proxy applies the open defaults.

## Exit codes

| Code | Meaning |
|---|---|
| `0` | Written, already current, or `--dry-run` finished |
| `1` | Any error: no credentials (`authentication required`), the key failed verification (`authentication test failed`), `--proxy-url must be an absolute URL`, no writer for the ecosystem, or a file could not be written |
