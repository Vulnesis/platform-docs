---
title: auth
description: Every flag of vulnesis auth, auth login, auth status, auth verify and auth logout.
order: 8
sources: [cli/cmd/auth.go, cli/internal/upload/client.go, cli/cmd/auth_status_render.go]
checked: [cli@c77a7656d]
updated: 23 Dec 2026
---

How the methods and stores behave is on [Authentication](/cli/authentication/overview/). This page is the flag reference.

## auth login

```sh
vulnesis auth login [flags]
vulnesis auth [flags]          # the same
```

| Flag | Default | Effect |
|---|---|---|
| `--api-key <key>` | | ApiKey; needs `--org-id`. A leading `<orgId>:` is stripped. |
| `--secret <secret>` | | SigV4 secret; needs `--org-id` |
| `--token <token>` | | Bearer token; no org needed. Hidden from help. |
| `--org-id <uuid>` | | Organisation for `--api-key` or `--secret`. Prompted for on a terminal. |
| `--noninteractive` | off | ApiKey from flags or `VULNESIS_API_KEY` and `VULNESIS_ORG_ID`; never a browser or prompt |
| `--store <s>` | `home` | `home`, `project` or `keyring`. In the browser flow on a terminal you are asked instead. |
| `--store-dir <dir>` | `$HOME/.vulnesis` | Write the home or keyring metadata file here, for this login only. Not read back; see [Storage](/cli/authentication/storage/#custom-directory). |
| `--method <m>` | | Deprecated; fails when used without a credential flag |

`--api-key`, `--secret` and `--token` are mutually exclusive. A SigV4 secret is exchanged with the server on every login; when the server refuses it, nothing is saved. With none of them, the browser device flow runs. On the parent `vulnesis auth`, `--token`'s help text calls it a deprecated alias for `--api-key`, but it is handled as a bearer token, as on `auth login`.

## auth status

```sh
vulnesis auth status [--base-url <url>]
```

Prints the credential in use (organisation, method, source, plan, masked secret) under a `Signed in` headline, or `Community, not signed in` when there is none, then every source's state, and the Package Firewall ecosystems: the configured ones, then the rest in `Free` and `Add-on` groups. `--base-url` (default `https://api-vdb.vulnes.is/v1`) is where the plan is looked up, with a 3-second limit. Always exits `0`; it does not prove the credential works.

## auth verify

```sh
vulnesis auth verify
```

Loads the credential in use and calls an authenticated VDB endpoint. For SigV4 it also exchanges the secret for a new token with the server, so a token cached by an earlier command never makes it pass. API keys and API tokens are sent on every request. Writes nothing. Exits `0` when accepted, `1` when nothing is found (`no credentials found`) or the API refuses it (`verification failed: ...`).

`--base-url` sets the API it verifies against; without it, the API the CLI is configured for is used.

## auth logout

```sh
vulnesis auth logout
```

Deletes `./.vulnesis/credentials.json` and the home credentials file, and the keychain entries they reference. Leaves environment variables and netrc alone. Exits `1` only when a file cannot be removed.
