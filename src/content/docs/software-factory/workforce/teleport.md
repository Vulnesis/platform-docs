---
title: "Teleport: move a session between hosts"
nav: Teleport
description: Continue a session from another host, a Keleustes Sandbox or the web on the machine in front of you, with its conversation and its uncommitted changes.
order: 20
sources: [belai/docs/teleport.md, vdb-site/api/internal/handler/belai_teleport.go, vdb-site/api/internal/handler/belai_teleport_code.go]
checked: [belai@35506b9, vdb-site@284f1d6, website@a31d470]
updated: 21 Dec 2026
---

Teleport continues a session of your account on the machine you are at. The session may have run on another host, in a Keleustes Sandbox or on the web. **The original keeps running where it is.** The copy gets a new session id and opens in the terminal UI.

```sh
cd ~/src/api
belai -teleport 3f2a9c10-6b7e-4c1d-8a52-0d9e4f1b7a33
```

A session card on the website, and the session page, copy this command with one click.

## What moves

- The conversation, so the agent picks up where it was
- The agent profile and crew the session used, from your library
- Files the session attached
- **Code**: the session's uncommitted and unpushed changes

## How code moves

| Option | Moves the changes as |
|---|---|
| Default | A patch, replayed on this machine |
| `-teleport-push` | The origin host pushes them as one `belai/teleport/<id>` branch, which this machine fetches |

Whether the origin host pushes is its own `teleport.push` setting: `ask` (the default) pushes only when you passed `-teleport-push`, `allow` pushes whenever a teleport asks, and `never` always sends a patch. `-teleport-ref` checks out a ref or commit other than the one the session was at.

> [!CAREFUL] Teleport copies, it does not move
> Both sessions keep running. If you meant to hand the work over, stop the original once the copy is going, or the two will work over each other.

## Into a sandbox or another host from the web

The session page and the session card offer **Continue in a sandbox** and **Continue on another host** for a session of your account. You choose the host, one of the directories it offers, and what the continued session should do first. For a Keleustes Sandbox, the list is limited to sandboxes that hold the session's repository.

The target host then does what `belai -teleport` does, without a terminal: it checks the transcript, matches the repository, makes a worktree, installs the profile and crews, brings the code over as a branch or a replay, and starts a session that resumes the conversation. That new session is the one the website opens.

- The **push** checkbox agrees to the origin host pushing a branch. The origin host still decides by its own `teleport.push`.
- A host takes two of these requests at a time and gives each twelve minutes.
- If the session cannot be started, the host removes the worktree and the session it wrote.
- A session that ran another agent is not offered, because its transcript is that agent's own.

## API

| Method | Path |
|---|---|
| POST | `/v1/belai/hosts/{hostId}/teleports` |
| GET | `/v1/belai/hosts/{hostId}/teleports/{tid}`, `/entries`, `/files/{sha}` |
| POST | `/v1/belai/hosts/{hostId}/teleports/{tid}/ack`, `/replay` |
| PUT | `/v1/belai/hosts/{hostId}/teleports/{tid}/code` |
| GET | `/v1/belai/sandboxes/{id}/teleports` |
