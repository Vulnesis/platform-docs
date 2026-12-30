---
title: Docker and OCI images
nav: Docker and OCI
description: Pull public, private and rate-limited container images through the Package Firewall, with your own registry logins.
order: 18
sources: [package-firewall/internal/ecosystem/oci/oci.go, package-firewall/internal/ecosystem/ecosystem.go, package-firewall/internal/upstream/mirror.go, package-firewall/internal/handler/ecosystem_handler.go]
checked: [package-firewall@333285f]
updated: "30 Dec 2026"
---

| | |
|---|---|
| Registry host | `packages.vulnes.is` (OCI API under `/v2`) |
| Ecosystem ID | `oci` |
| Plan | Add-on |
| Mode | filter for `tags/list`; gate for manifests requested by tag; blobs and digest manifests streamed unchanged |
| Cooldown | no |
| Default mirror | `https://registry-1.docker.io` |
| Automatic setup | none: `vulnesis package-firewall docker` exits 1 |

A manifest pulled by tag is checked as `<repository>@<tag>`, for example `library/nginx@1.27`. A manifest or blob pulled by digest is checked against the known-bad digest set only.

## Pull by registry host

Log in once, then name the firewall as the registry:

```bash
printf '%s' "$VULNESIS_API_KEY" | docker login packages.vulnes.is -u "$VULNESIS_ORG_ID" --password-stdin
docker pull packages.vulnes.is/library/nginx:1.27
```

Docker Hub official images need the `library/` prefix. In a Dockerfile:

```dockerfile
FROM packages.vulnes.is/library/python:3.13-slim
```

The same works with Podman, containerd (`nerdctl`), Buildah and Kubernetes image pull secrets, because it is a normal authenticated registry.

## Daemon registry mirror

```json
{ "registry-mirrors": ["https://packages.vulnes.is"] }
```

in `/etc/docker/daemon.json`, then `sudo systemctl restart docker` and `docker info | grep -A1 'Registry Mirrors'`.

> [!CAREFUL] A refused mirror falls back to Docker Hub
> When a registry mirror fails, dockerd pulls from Docker Hub directly. That covers both a policy block and a mirror that rejects the daemon's credentials, so a mirror-only setup can be silently bypassed. A mirror also only applies to Docker Hub images. Prefer pulling by the `packages.vulnes.is` host, and check the [decision log](/package-firewall/operations/decision-log/) for `oci` entries to confirm pulls are reaching the firewall.

## Private and rate-limited registries

The firewall can sign in to a registry with your own login: to pull private images from registries such as `cgr.dev`, `registry.redhat.io` or `registry.os.wiz.io`, or to count Docker Hub pulls against your own limit. Storing the login needs the Pro plan or above.

### 1. Add the registry as a mirror

```bash
vulnesis package-firewall policy mirror add oci https://cgr.dev --priority 1
vulnesis package-firewall policy show
```

Or add it on the [Registries](https://package-firewall.vulnes.is/registries) page. Mirrors are tried in priority order, lowest first. Docker Hub alone needs no new mirror. To keep pulling from Docker Hub beside another registry, check that `https://registry-1.docker.io` is still listed, at priority 0.

### 2. Store the login

On [Private Registries](/organization/integrations/private-registries/) (`/resolve/registries`), add a connection with ecosystem `oci`, a username and a token or password. The URL is the bare host:

| Registry | URL |
|---|---|
| Docker Hub | `docker.io` |
| Chainguard | `cgr.dev` |
| Red Hat | `registry.redhat.io` |
| Wiz | `registry.os.wiz.io` |

Or keep it as code (CLI v0.16.3 or later):

```yaml
apiVersion: vulnetix.com/v1
kind: RegistryConnection
metadata:
  name: chainguard
spec:
  ecosystem: oci
  url: cgr.dev
  username: your-pull-identity
  secret: { env: CGR_TOKEN }
```

```bash
CGR_TOKEN=... vulnesis config apply -f chainguard.yaml --manager console
```

`--manager console` leaves the connection editable on the page. In a GitHub repository, leave it out to make the repository its [manager](/platform-iac/cli/plan/#the-manager).

### 3. Pull by the firewall host

```bash
printf '%s' "$VULNESIS_API_KEY" | docker login packages.vulnes.is -u "$VULNESIS_ORG_ID" --password-stdin
docker pull packages.vulnes.is/<repository>:<tag>
```

Leave the registry's own host out of the image name. Docker Hub official images need the `library/` prefix. A repository name that exists on two mirrors, such as `chainguard/*` on `cgr.dev` and Docker Hub, comes from the mirror with the lower priority number.

Your registry login stays with Vulnesis: machines and CI jobs that pull hold only their firewall credentials.

### When a pull fails

| You see | Cause |
|---|---|
| `502` with `all mirrors failed` and `401` | The image is private and no login served it: there is no enabled `oci` connection for that host, its scope leaves the repository out, or the registry refuses the login |
| An image from the wrong registry | An earlier mirror has a repository of the same name |

Public images pull without a stored login. Docker and Podman show only the status, so read the reason in the [decision log](/package-firewall/operations/decision-log/).
