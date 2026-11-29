---
title: Versions and release channels
nav: Versions and channels
description: How install.sh and the GitHub Actions choose a CLI version, what a major channel is, how a release moves the tag, and what the restart at 0.0.1 changed.
order: 12
sources: [cli/install.sh, cli/action-lib/install.sh, cli/.github/workflows/release.yml, cli/docs/PUBLISHING.md, cli/action.yml]
checked: [cli@v4.0.0]
updated: 29 Nov 2026
---

A version argument takes one of three forms, in `install.sh --version`, in the `version` input of every Vulnesis action, and in the `VERSION` environment variable of the script.

| Form | Example | Installs |
|---|---|---|
| Exact tag | `v0.0.1` | That release. Reproducible. |
| Major channel | `v0` (or `0`) | The newest stable release of that major |
| `latest` | `latest` | The newest stable release of any major. The default of `install.sh`. |

```sh
curl -fsSL https://cli.vulnes.is/install.sh | sh -s -- --version v0.0.1
```

## Versions restarted at 0.0.1

The CLI was renamed from `vulnetix` to `vulnesis`, and its versions started again at 0.0.1. Every earlier release (v1 to v4) was withdrawn, so these no longer resolve:

| Old | Use instead |
|---|---|
| `uses: Vulnesis/cli@v4`, `Vulnesis/cli/<name>@v4`, `@v3` or an exact `@v4.x.y` | `uses: Vulnesis/cli@v0.0.1`, `Vulnesis/cli/<name>@v0.0.1` (same sub-action paths) |
| `install.sh --version v4`, `v3` or `v4.x.y` | `--version v0.0.1`, or no version for the latest release |
| `with: { version: v4.x.y }` | `with: { version: v0.0.1 }`, or leave it empty |
| `brew install vulnetix/tap/vulnetix` | `brew install vulnesis/tap/vulnesis` |
| `scoop install vulnetix` | `scoop bucket add vulnesis https://github.com/Vulnesis/scoop-bucket`, then `scoop install vulnesis` |
| `go install github.com/vulnetix/cli/v4@latest` | `go install github.com/vulnesis/cli@latest` |
| `vulnetix <command>` | `vulnesis <command>`. There is no `vulnetix` command. |

## How a channel resolves

`install.sh` resolves a channel to a concrete tag before it downloads anything, and downloads the binary and `checksums.txt` for that tag. It prints `channel v0 resolved to v0.0.1`.

1. It asks for the latest release. If that release belongs to the major, it is the answer.
2. Otherwise it reads the tag list (`git ls-remote`, else the releases API) and takes the highest `vMAJOR.x.y`.

Prereleases such as `v0.1.0-rc.1` never match. When nothing resolves the script exits with `could not resolve the newest vN release`.

## In GitHub Actions

| You write | You get |
|---|---|
| `Vulnesis/cli/sca@v0.0.1` | The action files at that release, and by default the binary of that release |
| `Vulnesis/cli/sca@<sha>` | The action files at that commit |
| `with: { version: v0.0.1 }` | That binary, whatever the ref |
| `with: { binary-path: ./vulnesis }` | A binary you built earlier in the job. Nothing is downloaded. |

The `version` default is empty, which installs the release the action ref was cut from, so a lock file or SHA pin freezes the binary too (see [Lockfiles and pinning](/cli/ci-cd/actions-lockfile/)). For a fully reproducible job, pin the action to a commit SHA and `version` to an exact tag.

A second Vulnesis action in the same job that asks for the same `version` skips the download. The [setup action](/cli/github-actions/setup/) does only the install.

## The major tag and Latest

Every tag is published with its binaries. Only the newest stable tag across every major does the following:

- becomes the GitHub Latest release,
- moves the major tag (such as `v0`) that a `uses: Vulnesis/cli@v0` ref follows, once a canary has installed the release through its own `setup` action,
- updates Homebrew, Scoop and the Nix flake.

A prerelease never moves a major tag. Two pushes minutes apart each start a release and the earlier can finish last; the newer tag wins, so the older one is published and left there.
