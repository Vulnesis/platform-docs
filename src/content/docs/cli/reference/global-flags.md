---
title: Global flags
description: The flags every vulnesis command accepts, and the environment conditions that change the same behaviour.
order: 1
sources: [cli/cmd/root.go, cli/pkg/vdb/baseurl.go, cli/cmd/banner.go, cli/internal/analytics/ga4.go, cli/internal/display/context.go, cli/cmd/help.go]
checked: [cli@c46c6c7a9]
updated: "25 Dec 2026"
---

Persistent flags, accepted by every command and subcommand. The FLAGS section of `vulnesis --help` lists `-v, --verbose`, `--silent`, `--no-banner` and `--no-progress`; `vulnesis help --all` lists them all.

| Flag | Default | Effect |
|---|---|---|
| `--org-id <uuid>` | | Organisation for commands that act on one (`upload`, `gha upload`, `--bom-manufacturer` fallback). Credentials still come from the normal sources. |
| `--silent` | off | Suppress log output; print only the final result. Also suppresses the banner. |
| `-v`, `--verbose` | off | Counted. `-v` adds diagnostics (rate limits, cache status, auth notes, retry and backoff messages, org policy overrides) and per-advisory version checks; `-vv` adds the raw evidence. |
| `--no-progress` | off | No progress bars or spinners |
| `--no-banner` | off | No startup banner |
| `--no-analytics` | off | No anonymous usage analytics for this run (sets `VULNESIS_NO_ANALYTICS=1`) |
| `--artifact-manifest <file>` | | Record every file the command writes in this JSON Lines [artifact manifest](/cli/reference/artifact-manifest/). Also `VULNESIS_ARTIFACT_MANIFEST`. |
| `--api-url <url>` | | VDB API base URL for every request. It overrides `VULNESIS_API_URL`, which overrides `api_url` in `~/.vulnesis/config.json` (written by `auth login --api-url`); with none set, the public API is used. A trailing `/v1` or `/v2` is ignored. A value that is not an absolute `http(s)` URL exits with code 2. |
| `--disable-memory` | off | Do not read or write `.vulnesis/memory.yaml`. VDB commands skip their memory side effects. |
| `--version` | | Print the bare version and exit |
| `-h`, `--help` | | Help for the command |

## Banner

The banner is the Vulnesis mark and wordmark with one status line under it: the version, `signed in` or `community`, and the Package Firewall ecosystems configured on this machine (`package firewall off` when there are none), for example `v0.5.1 · signed in · package firewall: npm, PyPI`. A terminal narrower than 50 columns gets the mark with the name beside it. Without a UTF-8 locale (`LC_ALL`, `LC_CTYPE` or `LANG`), or with `TERM=dumb`, it is one plain line. Without colour the shapes are the same. It goes to stderr, so it never mixes with `-o json-cyclonedx` or other stdout output. It is not printed when any of these hold: `--no-banner`, `--silent`, `CI=true`, `DO_NOT_TRACK=1`, or the command is answering an agent hook.

## Analytics

The CLI sends anonymous usage events (the command name and path, the auth method on login) with a client ID hashed from hostname, OS and architecture. They are off when:

| Condition | |
|---|---|
| `--no-analytics` | This run |
| `VULNESIS_NO_ANALYTICS` set to any value | Every run |
| `VULNETIX_NO_ANALYTICS` set to any value | Every run, from v0.6.3 |
| `--dry-run` | This run, from v0.6.3. It also looks for no update. |
| `DO_NOT_TRACK=1` | Every run |
| `CI=true` and not GitHub Actions | Automatically. Under GitHub Actions they stay on unless turned off. |

A dry run and `--list-default-rules` send nothing about the project. A fix plan (`vulnesis fix --dry-run`, or `vulnesis scan --sca-autofix --dry-run`) still sends the package list, the manifests and the repository context, which the server stores as a scan when you are signed in.

## Output streams

Results go to stdout; logs, progress, warnings, the banner, update notices and errors go to stderr. `Error: <message>` is printed once on stderr before a non-zero exit, except where a command has already rendered its own verdict (gate breaches and jail verdicts). See [Exit codes](/cli/reference/exit-codes/).
