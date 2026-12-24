---
title: Go modules
nav: Go
description: Point the go command at the Package Firewall's module proxy with GOPROXY and GOAUTH, and what each @v request is checked for.
order: 1
sources: [cli/cmd/package_firewall.go, cli/internal/managedfile/shell.go, package-firewall/internal/handler/proxy.go, package-firewall/internal/upstream/mirror.go, package-firewall/internal/ecosystem/ecosystem.go]
checked: [cli@v4.10.2, package-firewall@d92b256]
updated: 24 Dec 2026
---

| | |
|---|---|
| Proxy URL | `https://packages.vulnes.is` (served at the root) |
| Ecosystem ID | `go` |
| Plan | Add-on |
| Mode | native module proxy |
| Cooldown | yes, on `@v/<version>.info` |
| Default mirrors | `https://proxy.golang.org` (0), `https://goproxy.io` (1), `https://goproxy.cn` (2) |

## Automatic setup

```bash
vulnesis package-firewall go
```

| Writes | Content |
|---|---|
| `~/.netrc` | `machine packages.vulnes.is` entry |
| Shell rc, chosen from `$SHELL` | A `# Vulnesis Package Firewall` block setting `GOPROXY` to the firewall with a fallback, and `GOAUTH` |
| `.env`, `.envrc`, `Makefile` at the git root | `GOPROXY` and `GOAUTH` lines, only if the file already exists |
| Windows | The user environment variables `GOPROXY` and `GOAUTH` |

The shell rc is `~/.bashrc` (bash), `~/.zshrc` (zsh), `~/.config/fish/config.fish` (fish), `~/.tcshrc` or `~/.cshrc` (csh family), otherwise `~/.profile`.

```bash
# Vulnesis Package Firewall
export GOPROXY="https://packages.vulnes.is|https://proxy.golang.org|direct"
export GOAUTH="netrc"
# End Vulnesis Package Firewall
```

fish gets `set -gx GOPROXY "https://packages.vulnes.is|https://proxy.golang.org|direct"`. Open a new shell after setup.

### The fallback, and `--fail-closed`

The `|` separator matters. After a comma, `go` moves to the next proxy only on HTTP 404 or 410, so a firewall that answers 402 (the Package Firewall add-on is not active on the organisation) or is unreachable would stop every build. After a pipe, `go` moves on after any error.

> [!CAREFUL] The fallback also covers a policy block
> When the firewall refuses a module by policy, `go` fetches it from `proxy.golang.org` instead, so the default setup records the decision but does not enforce it. To make a refusal stop the build, write the firewall alone:
>
> ```bash
> vulnesis package-firewall go --fail-closed
> ```
>
> This writes `GOPROXY="https://packages.vulnes.is"`. Without the add-on every module fetch then fails with HTTP 402.

| Flag | Type | Default | Description |
|---|---|---|---|
| `--fail-closed` | bool | `false` | Write `GOPROXY` as the firewall alone, with no `proxy.golang.org` or `direct` fallback |

## Manual configuration

```bash
go env -w GOPROXY="https://packages.vulnes.is|https://proxy.golang.org|direct" GOAUTH=netrc
# or, to let a refusal stop the build
go env -w GOPROXY=https://packages.vulnes.is GOAUTH=netrc
```

and the netrc entry from [Authentication](/package-firewall/get-started/authentication/). Go reads `~/.netrc` for proxy credentials by default. `GOAUTH` (Go 1.24 and later) makes that explicit; a `GOAUTH` set to something else, such as `off`, sends no credentials and gets `401`.

## Use and verify

```bash
go env GOPROXY GOAUTH
go clean -modcache
go get rsc.io/quote@v1.5.2
```

## What is checked

| Request | Checked |
|---|---|
| `@v/<version>.info` | deny list, allowlist-only, policy, then cooldown against the `Time` in the upstream `.info` |
| `@v/<version>.mod`, `@v/<version>.zip` | deny list, allowlist-only, policy |
| `@v/list`, `@latest` | deny list and allowlist-only only. The version list is not filtered. |

A version with capital letters, such as `v1.0.0-RC1`, is requested as `v1.0.0-!r!c1`. It is checked and logged under its real name. A wrongly escaped version gets `404`.

Because the list is not filtered, `go get example.com/mod@latest` fails with the block status when the newest version is blocked or inside the cooldown. Pin an older version, wait out the cooldown, or add an [allow entry](/package-firewall/curation/lists/). On Go any allow entry waives the cooldown, including one for a single version; a namespace entry such as `github.com/acme/*` covers every module under it.

## Notes

- Private modules that must not go through the proxy: set `GOPRIVATE` (or `GONOPROXY` and `GONOSUMDB`) to their path patterns.
- The checksum database (`sum.golang.org`) is not proxied. Go still verifies module hashes against it.
- Remove the setup with `vulnesis package-firewall uninstall go`.
