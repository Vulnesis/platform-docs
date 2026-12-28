---
title: "Sandbox for untrusted code"
nav: "Sandbox"
description: "The optional in-cluster sandbox for AI proof-of-concept sessions: how to turn it on, what a sandbox pod can reach, its egress proxy, sizing and checks."
order: 7
sources: ["onprem-k3s/docs/sandbox.md", "onprem-k3s/deploy/sandbox", "onprem-k3s/scripts/sandbox", "onprem-k3s/nix/modules/sandbox.nix"]
checked: ["onprem-k3s@18f2d31", "vdb-manager@5f74d642"]
updated: "28 Dec 2026"
---
AI proof-of-concept sessions clone a public repository and run commands that a model chose after reading it. The sandbox gives each session a pod of its own, with no credentials and no route to your database. It is off by default, and any self-hosted licence may turn it on.

> [!CAREFUL] It needs a processor release with the toolbox image
> The image was added on 27 December 2026, after the processor release of 23 December. Without it, applying the sandbox stops with `processors.json names no sandbox image (PROCESSORS_TAG is too old)`. Move `PROCESSORS_TAG` to the next release then. To check first: `sudo jq .sandbox.image /var/lib/onprem-k3s/processors.json` shows `null` when the image is missing.

| Property | Value |
|---|---|
| Used by | `aipoc-session-processor` |
| Isolation | a RuntimeClass, gVisor by default, and bubblewrap around each command |
| Namespaces | `vulnesis-sandbox` for the pods, `vulnesis-egress` for the proxy |
| Image | `go-processors:sandbox-toolbox-<commit>` from your registry |
| Runs as | uid 65532, read-only root filesystem, no capabilities, never root |
| Models | yours. Nothing is sent to Vulnesis |

## Turn it on

1. Set `onprem.sandbox.enable = true` (NixOS) or `SANDBOX_ENABLE=true`.
2. Set the model. Point `AI_GATEWAY_URL` at your [gateway](/onprem/components/ai/#llm-gateway) and name the model with `onprem.sandbox.model` / `AIPOC_MODEL`, or `just models set vulnetix.aipoc MODEL`. The [SystemOne settings](/onprem/components/ai/#systemone-decision-models) decide which findings get a session.
3. Apply: `just nixos-switch` on NixOS. On other Linux, `just host-install`, then `just up sandbox processors`.
4. Check: `just sandbox verify`. It uses no model.
5. Run a session by hand: `just proc run aipoc-session-processor`. The schedule stays suspended until you name the processor in `onprem.processors.resumed` / `PROCESSORS_RESUMED` and apply the processors again.

To turn it off, set the value to false and apply the same way. The namespaces, policies and proxy are removed.

## What a sandbox pod can do

| Area | Rule |
|---|---|
| Kernel | its own, from the RuntimeClass. A session refuses to start on the node's kernel |
| Commands | each inside bubblewrap: empty environment, read-only root, writable `/workspace` and `/tmp` |
| Credentials | none: no service account token, Secret, ConfigMap or host volume |
| Inbound network | none |
| IPv6 link-local | dropped between pods and the node by a host rule, because network policy does not see it |
| Outbound network | the egress proxy only. No cluster DNS |
| Time | a session ends after 20 minutes |
| Pod specification | the API server refuses a pod in the sandbox namespace that breaks these rules |

## Egress proxy

A proxy in `vulnesis-egress`, run from the toolbox image, is the only way out. This page describes the default profile, `poc`. The other profile, `scan`, is for repository scans: its pods run in `vulnesis-sandbox-scan` and reach only the relay that takes their results.

| Request | Result |
|---|---|
| `CONNECT` to port 443 of a listed host, with a TLS handshake naming that host | allowed |
| A host that is not listed | refused before any DNS lookup |
| A handshake naming another host, or hiding it with ECH | closed |
| A private, link-local, loopback or node address | refused, except a mirror listed with its range |
| Anything other than `CONNECT` to 443 | refused |

| Listed by default | Hosts |
|---|---|
| GitHub | `github.com`, `codeload.github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `raw.githubusercontent.com` |
| Package registries | `registry.npmjs.org`, `registry.yarnpkg.com`, `pypi.org`, `files.pythonhosted.org`, `proxy.golang.org`, `sum.golang.org`, `index.crates.io`, `static.crates.io`, `rubygems.org`, `repo.maven.apache.org`, `repo.packagist.org`, `api.nuget.org`, `dl-cdn.alpinelinux.org` |

Add your own mirrors with `onprem.sandbox.egressExtra` / `SANDBOX_EGRESS_EXTRA`:

| Entry | Allows |
|---|---|
| `npm.example.com` | that host, at a public address |
| `.example.com` | the domain and its subdomains, at public addresses |
| `mirror.example.com=10.0.0.5/32` | that host, only at an address in that range |

## Settings

| NixOS option | Variable | Default | Meaning |
|---|---|---|---|
| `onprem.sandbox.enable` | `SANDBOX_ENABLE` | false | turn the sandbox on |
| `onprem.sandbox.runtime` | `SANDBOX_RUNTIME` | `gvisor` | the RuntimeClass. `gvisor` is installed for you; any other name must already exist |
| `onprem.sandbox.profiles` | `SANDBOX_PROFILES` | `poc` | egress profiles to deploy |
| `onprem.sandbox.cpu` | `SANDBOX_CPU` | `2` | CPU of one sandbox |
| `onprem.sandbox.memory` | `SANDBOX_MEMORY` | `4Gi` | memory of one sandbox |
| `onprem.sandbox.disk` | `SANDBOX_DISK` | `10Gi` | scratch disk of one sandbox |
| `onprem.sandbox.concurrency` | `SANDBOX_CONCURRENCY` | 1 | sandboxes at once |
| `onprem.sandbox.egressExtra` | `SANDBOX_EGRESS_EXTRA` | none | your mirrors |
| `onprem.sandbox.model` | `AIPOC_MODEL` | empty | the session model |
| `onprem.sandbox.baseUrl` | `AIPOC_BASE_URL` | empty | another OpenAI-compatible endpoint; its key is `AIPOC_API_KEY` in the secrets file |
| none | `SANDBOX_VERIFY_HOSTS` | GitHub, npm, PyPI, Go proxy | hosts `just sandbox verify` must reach; `none` without internet |

## Sizing

The sandbox is beside the [processor budget](/onprem/get-started/hardware/#how-the-memory-divides), not inside it. With the defaults, a running session reserves 2 CPU and 4 GiB, and the proxy 100m and 128 MiB. A sandbox pod requests as much as its limit, so it starts only when that much is free.

## Air-gapped and mirrored installs

Mirror the toolbox image into your registry and list your package mirrors in `onprem.sandbox.egressExtra`. A session that cannot reach a registry cannot install the project's dependencies.

## Limits

- Only public repositories can be checked out.
- A tool that ignores `HTTPS_PROXY`, such as Maven without its own proxy settings, cannot download.
- A background process ends with the command that started it.
- The bundled gVisor is x86_64.
- The proxy sees the TLS server name, not the request inside. A content network that routes on the HTTP `Host` header would let another of its sites be reached through a listed one.
- The proxy refuses the node's addresses as they were when last applied. Apply again after they change.

## Check

| `just sandbox verify` says | Cause and fix |
|---|---|
| `commands do not run in the sandbox` | the runtime blocks the namespaces bubblewrap needs. Use gVisor |
| `runtime class ... does not isolate` | the RuntimeClass runs on the node's kernel |
| `still reaches ...` | network policy is not enforced in your cluster |
| `cannot reach ...` | the proxy is not ready. `just sandbox status` |
| `allowed host ... is not reachable` | the proxy has no route out. Set `SANDBOX_VERIFY_HOSTS` |

## Related

- [AI](/onprem/components/ai/): gateway, decision models and what is sent to them.
- [Runtime traffic](/onprem/networking/runtime-traffic/): outbound hosts.
- [Processors](/onprem/components/processors/): schedules and runs.
