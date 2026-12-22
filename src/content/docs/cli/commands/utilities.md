---
title: version, update, env and the bare command
nav: Utilities
description: vulnesis with no command, vulnesis version, vulnesis update and vulnesis env.
order: 10
sources: [cli/cmd/root.go, cli/cmd/version.go, cli/cmd/update.go, cli/cmd/env.go, cli/internal/update/updater.go, cli/internal/config/config.go, cli/cmd/env_render.go]
checked: [cli@c77a7656d]
updated: 23 Dec 2026
---

## vulnesis with no command

```sh
vulnesis
```

Prints the banner, then runs an authentication health check. Each source is checked against the API in turn: `VULNESIS_API_KEY` + `VULNESIS_ORG_ID`, `VVD_ORG` + `VVD_SECRET`, `./.vulnesis/credentials.json`, `~/.vulnesis/credentials.json` and the netrc entry, followed by the always-available community fallback. Under CREDENTIAL SOURCES each row ends in `verified` (with the method and organisation), `unusable` (with the error) or `not set`; the community row reads `available`. NEXT lists `vulnesis scan`, `vulnesis auth login` when no source was found, and `vulnesis --help`, then the docs link. With nothing set up:

```text
           ▄
  ▄      ██    █   █ ▄  ▄ █ ▄▄▄▄ ▄▄▄▄ ▄▄▄▄ ▀ ▄▄▄▄▀
   ██  ██      ▀▄ ▄▀ █  █ █ █  █ █▄▄█ █▄▄▄ █ █▄▄▄
     ██         ▀▄▀  █▄▄█ █ █  █ █▄▄▄ ▄▄▄█ █ ▄▄▄█

  v0.5.0 · community · package firewall off

  ✔ Authentication healthcheck  ━━━━━━━━━━━━━━━━━━━━━━━━  6 of 6  authentication healthcheck complete

  CREDENTIAL SOURCES  0 verified ─────────────────────────────────────────────

    · env      VULNESIS_API_KEY + VULNESIS_ORG_ID                      not set
    · env      VVD_ORG + VVD_SECRET                                    not set
    · project  .vulnesis/credentials.json                              not set
    · home     ~/.vulnesis/credentials.json                            not set
    · netrc    ~/.netrc machine packages.vulnes.is                     not set
    ✔ community  VDB lookups, no sign-in needed                      available

  NEXT ───────────────────────────────────────────────────────────────────────

    vulnesis scan         scan this directory
    vulnesis auth login   sign in for your own quota and snapshots
    vulnesis --help       what else it does

    Docs  https://docs.vulnes.is/cli/
```

It does not look at `VULNESIS_API_TOKEN`, keychain-held secrets or `VULNESIS_CREDENTIALS_DIR`. `vulnesis auth status` and `vulnesis auth verify` cover those.

## version

```sh
vulnesis version            # version, commit, build date, Go version and module versions
vulnesis version --short    # the bare version, e.g. 4.10.2
vulnesis --version          # the same as --short
```

## update

```sh
vulnesis update
```

Checks the latest GitHub release and, if it is newer, replaces this binary: the release asset for this OS and architecture is downloaded next to the binary and renamed over it. A binary in `$GOBIN`, `$GOPATH/bin` or `~/go/bin` is updated with `go install github.com/vulnesis/cli@latest` instead. A source build (version containing `-dev`, or no commit stamped) is refused. Prints `Already up to date (vX).` when there is nothing newer. The download is not checked against `checksums.txt`. Under Homebrew or Scoop, use the package manager. See [Install](/cli/get-started/install/#updating).

## env

```sh
vulnesis env
vulnesis env -o json
```

Prints what the CLI detects about where it runs, in four sections. VULNESIS CLI: the version, a `Build` row with the commit and build date, the platform (`cli`, `github`, `gitlab`, `azure`, `bitbucket`, `jenkins`, `kubernetes`, `podman`, `docker`), the OS, architecture and hostname, and the shell. GIT, inside a repository: the branch (marked when there are uncommitted changes), commit, commit message, author, remote and root. PACKAGE MANAGERS: the manifests found in the current directory for each package manager, and whether it has a lock file. MEMORY: the scan memory file and whether it exists. `-o json` prints the same as JSON; the Strix plugin reads it.

| Platform | Detected from |
|---|---|
| `github` | `GITHUB_ACTIONS=true` or `GITHUB_RUN_ID` |
| `gitlab` | `GITLAB_CI=true` or `CI_JOB_ID` |
| `azure` | `TF_BUILD=True`, `AZURE_HTTP_USER_AGENT` or `SYSTEM_TEAMFOUNDATIONCOLLECTIONURI` |
| `bitbucket` | `BITBUCKET_BUILD_NUMBER` or `BITBUCKET_COMMIT` |
| `jenkins` | `JENKINS_URL` or `BUILD_NUMBER` |
| `kubernetes` | `KUBERNETES_SERVICE_HOST` or `KUBERNETES_PORT` |
| `podman` | `container=podman` or `PODMAN_SYSTEMD_UNIT` |
| `docker` | `/.dockerenv` or `DOCKER_CONTAINER` |
| `cli` | none of the above |

The platform decides whether update checks run (only on `cli`) and how pipeline context is attributed to uploaded results.
