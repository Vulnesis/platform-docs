---
title: Remote control and connected hosts
nav: Remote control
description: Connect your own machine with belai rc so the Resolve Platform and the factory can start sessions and workers on it, with every flag and web session controls.
order: 19
sources: [belai/docs/remote-control.md, belai/docs/session-controls.md, belai/cmd/belai/rccmd.go, vdb-site/api/internal/handler/belai_rc.go, vdb-site/api/internal/handler/belai_commands.go]
checked: [belai@e051d8e, vdb-site@e63ed36, website@f95b8d5]
updated: 21 Dec 2026
---

`belai rc` connects a machine to Vulnesis. It then appears on the Keleustes Sandboxes page as a self-managed host, and the Resolve Platform can start Belai sessions on it, follow them live and prompt them. The factory can dispatch crews to it. Sessions run only in projects already trusted on the machine and in the directories you offer.

```sh
belai rc --dir ~/src/api --dir ~/src/web --detach
belai rc --status
belai rc --stop
```

`/rc` in the TUI is the same thing as a setup screen. It walks the checks below and offers a step for each gap.

Start with [Install and sign in](/software-factory/belai/install-and-sign-in/) if Belai is not on the machine yet.

**One free host on Community.** Community includes one self-hosted host. While it is running, `belai rc` on a second machine stops at the website check with "Community includes one self-hosted host; add more with Pro or a Keleustes Sandbox". Stop `belai rc` and Belai on the first machine and the second one can enrol after about 45 seconds. Pro, Business and Enterprise enrol any number of machines.

## What it needs

| Check | Needs |
|---|---|
 Vulnesis CLI | `vulnesis` on your `PATH` ||
| Vulnesis login | A browser login, `vulnesis auth login`. An API-token login is refused, because the website does not accept it for remote control. |
| Session sync | `sync.enabled` on (the default) |
| Guardrails | On. Remote control never runs a session nobody is watching without them. |
| Directories | At least one directory to offer |
| The website | Accepts the credential and the host. On Community, no other self-hosted host of the organisation is active. |

Run it signed in as the member whose workflows should use this machine. The factory uses only the hosts of a run's principal. See [Hosts and placement](/software-factory/workforce/hosts-and-placement/).

`belai rc` never opens a browser on the machine, and neither do the sessions it starts.

## Flags

| Flag | Default | Meaning |
|---|---|---|
| `--dir PATH` | | Offer this directory, and trust it. Repeatable. |
| `--max N` | `3` | Sessions to run at once. Without `--max-workers`, also the worker cap. |
| `--max-workers N` | `agents.max_workers` | Fleet workers to run at once |
| `--idle DURATION` | `30m` | End a session after this long without a prompt |
| `--detach` | | Run in the background. Logs go to `~/.vulnetix/belai/rc/rc.log`. |
| `--status`, `--stop` | | Show whether it is running; stop it and its sessions |
| `--web-controls` | off | Let web sessions change their own mode, model and switches. See below. |
| `--web-allow-guardrails-off` | off | With `--web-controls`, let a web session turn its guardrails off |
| `--web-project-settings` | off | Let the website read and edit each offered directory's project settings |
| `--web-shell` | off | Let web sessions run shell lines. See [Host shell](/software-factory/workforce/host-shell-and-web/). |
| `--allow-private-cidr CIDR` | | Let WebFetch reach this one private range. Never loopback or link-local. |
| `--no-clone` | | Never clone a repository a factory request names |

`belai rc on` and `belai rc off` switch it on or off from the command line, like `/rc`.

## Cloning for the factory

With `agents.clone` on (the default), when the factory asks for a GitHub repository this machine does not offer, `belai rc` clones it under its worktrees directory (`repos/<owner>/<name>`) using the GitHub CLI's credential, offers it, and starts the workers there. A repository on another forge is named `host/owner/name` and carries its host, kind and exact `https` clone URL, is cloned under `repos/<host>/<owner>/<name>`, and authenticates with the token this machine holds for that host (`BELAI_FORGE_TOKEN_<HOST>`, else `GITEA_TOKEN`, `FORGEJO_TOKEN` or `GITLAB_TOKEN`), read by a git credential helper and never put in a URL. A Gitea or Forgejo host must be named in Belai's `forges` setting; see [Git](/software-factory/belai/git/#other-forges). Workers run in that checkout only when it is clean and on the default branch; otherwise they run in a worktree for the branch. `--no-clone` turns this off for the daemon.

## Session controls from the web

With `--web-controls`, a web session can change itself with the TUI's own slash commands and keys: the mode (`shift+tab`, `f5`), the model (`/model`, `ctrl+q`), the effort (`f6`), guardrails (`f3`), ask (`f4`), caveman (`f2`), auto-commit, the reasoning and tool displays, the tests run after a turn, language servers, and Jev jobs and thresholds. The session page shows them as a strip, and the keys work while the page has focus.

- **For that session only.** A control changes the running session and is never written to a settings file.
- **Only the table.** The host checks each command against a fixed table and each value against its rules. A model must be one this host has credentials for. Anything else is refused with a reason.
- **Guardrails stay on** unless you also pass `--web-allow-guardrails-off`. Turning them back on never needs it.
- **Ask.** With ask on, a tool call that would ask is put to the web session and waits. An unanswered ask is denied after ten minutes.

Web sessions can also run your custom slash commands, if `sync.commands` is on.

## Session actions and interrupt

With `--web-controls`, the session page's actions menu runs the host's own code for these TUI commands:

| Action | Does |
|---|---|
| `compact` | Summarises the conversation to free context. Takes an optional focus. |
| `undo` | Reverts the last turn's file changes |
| `rewind` | Goes back to an earlier point in the conversation |
| `commit` | Commits the session's changes |
| `rename` | Renames the session |
| `btw` | Asks a side question that does not join the conversation |
| `relay` | Replaces the conversation with a summary, after you approve it |

Words a model reads (a focus, a relay direction, a side question) are classified like a prompt, and an argument is at most 4,096 characters. Every action but `rename` is refused while a turn runs. A relay raises a `relay_review` question and changes nothing until a person approves it.

**Interrupt** stops the running turn and leaves the session waiting for your next prompt. **Stop** ends the session.

## Resume, fork and one-off workers

- **Resume** continues an ended session of the same host and project, in the directory it ran in.
- **Fork from here** on a transcript entry continues from that entry in a new session and leaves the original as it was.
- **Title** names a new session: up to 64 letters, digits, spaces and `._:-`.
- **One-off worker** starts a worker from a prompt in place of a profile, like `belai agent start -prompt`. You give the prompt (up to 16 KiB), up to 64 tool names, one board list to claim from, and whether it runs read-only.

## Attachments

The composer and the New session sheet take files and images by paste, drop or pick.

| Limit | Value |
|---|---|
| Files per prompt | 8 |
| Images | PNG and JPEG, up to 8 MiB each |
| Text | UTF-8 `text/plain`, up to 64 KiB each |
| In all | 16 MiB |

The browser uploads each file by its SHA-256. The prompt carries only the name, type, hash and size, and the host fetches the bytes and checks them against the hash. An image is decoded and re-encoded, and text goes through the host's classifier. One refused file refuses the whole prompt, with the reason, and no turn runs. Uploaded files are deleted after 30 days.

## Other agents and the terminal view

A host lists the third-party agents it found installed and able to start. The New session sheet's agent picker starts one in place of a Belai session, in one of that agent's own permission modes.

- **Keys.** No key travels from the website. The agent uses its own login on the host, or with **hand off** the provider key the host already holds, passed only to that agent's process.
- **The terminal tab** shows the agent's own terminal, live, while you are watching. It is output only. With nobody watching, the host sends nothing.
- **Keys you can press** are sent as session commands, and only the ones that agent's profile allows: `enter`, `esc`, `tab`, `up`, `down`, `left`, `right`, `space`, `backspace`, `ctrl-c`, `y`, `n`, `p` and `1` to `4`.
- Prompts typed for the agent pass the host's classifier first.

A Keleustes Sandbox image carries six of these agents today. The others are listed on the sandbox as not yet available.

## What a host supports

Each control above appears only when the host says it supports it, so an older Belai shows fewer controls instead of failing.

| Feature | Control |
|---|---|
| `actions` | The actions menu |
| `signal` | Interrupt |
| `shell_stop` | Stop a running shell line |
| `resume`, `fork`, `title` | Resume, Fork from here, the title field |
| `adhoc` | One-off worker |
| `attachments` | Files and images on a prompt |
| `harness`, `screen` | Other agents, the terminal tab |
| `teleport_in` | [Continue in a sandbox or on another host](/software-factory/workforce/teleport/#into-a-sandbox-or-another-host-from-the-web) |

## Project settings from the web

With `--web-project-settings`, the Settings page's **Project overrides** section can read and edit each offered directory's project settings on this machine. Each value shows where it comes from: `flag`, `env`, `state`, `project_prefs`, `project`, `global` or `default`. See [The settings document](/software-factory/control/settings-document/).

## The session process

`belai rc` starts each session as a `belai rc-session` process and passes it these flags. You never pass them yourself; they are listed so you can read a host's process list:

| Flag | Meaning |
|---|---|
| `-session-id`, `-dispatch` | The session id the daemon minted, and the website request it answers |
| `-mode` | `agent`, `plan`, `goal`, `code` or `pix-assistant` |
| `-provider`, `-model`, `-effort` | The model, if the request chose one |
| `-profile` | An agent profile to engage |
| `-ask` | `on` or `off`, from the request |
| `-git-sync` | `on` or `off`: sync the branch with the default branch before turns |
| `-idle` | End after this long without a prompt |
| `-add-dir` | Extra workspace directories the daemon checked |
| `-controls`, `-allow-guardrails-off`, `-shell` | The web switches above |

## Related

- [Teleport](/software-factory/workforce/teleport/)
- [Host schedules](/software-factory/workforce/host-schedules/)
- [Library](/software-factory/workforce/library/)

## API

| Method | Path |
|---|---|
| GET | `/v1/belai/hosts` |
| POST | `/v1/belai/hosts/{hostId}/rc/heartbeat`, `/rc/offline` (the host) |
| GET | `/v1/belai/hosts/{hostId}/inbox` (the host's long-poll) |
| POST | `/v1/belai/sessions/{id}/commands` (a session control from the web) |
| DELETE | `/v1/belai/sessions/{id}/shell/{cid}` (stop a running shell line) |
| PUT | `/v1/belai/session-files/{sha}` (upload an attachment) |
| GET | `/v1/belai/hosts/{hostId}/session-files/{sha}` (the host fetching it) |
| GET | `/v1/belai/sessions/{id}/screen/stream` (the terminal view) |
| POST | `/v1/belai/hosts/{hostId}/sessions/{id}/screen` (the host posting terminal output) |
