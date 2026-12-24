---
title: Helm
description: Add the Package Firewall as a Helm chart repository, and set the chart repository it fronts.
order: 22
sources: [cli/pkg/packagefirewall/config.go, package-firewall/internal/ecosystem/helm/helm.go, package-firewall/internal/handler/other_names.go, package-firewall/internal/ecosystem/ecosystem.go, cli/cmd/config.go]
checked: [cli@4c8c3b7, package-firewall@d92b256]
updated: 24 Dec 2026
---

| | |
|---|---|
| Repository URL | `https://packages.vulnes.is/helm` |
| Ecosystem ID | `helm` |
| Plan | Add-on |
| Mode | filter: `index.yaml` is filtered; `.tgz` and `.tar.gz` chart downloads are checked |
| Cooldown | yes, from each chart version's `created` time |
| Default mirror | `https://evgkrsk.github.io/nxs-universal-chart` |

Helm repositories are per URL, and the firewall serves the first active `helm` mirror that answers. The seeded default is a single third-party chart repository. Set your own:

```bash
vulnesis config set package-firewall helm https://charts.example.com --priority 0
vulnesis config set package-firewall helm https://evgkrsk.github.io/nxs-universal-chart --disable
```

## Automatic setup

```bash
vulnesis package-firewall helm
```

This replaces `~/.config/helm/repositories.yaml` (existing file backed up to `.vulnetix.bak`):

```yaml
apiVersion: v1
generated: "0001-01-01T00:00:00Z"
repositories:
- name: vulnetix
  url: "https://packages.vulnes.is/helm"
  username: "YOUR_ORG_UUID"
  password: "YOUR_API_KEY"
  pass_credentials_all: true
```

> [!CAREFUL] Other repositories are removed and macOS uses another path
> The written file holds only the `vulnetix` repository; your earlier repositories are in the backup. Helm on macOS reads `~/Library/Preferences/helm/repositories.yaml`, so the CLI's file is not seen there. Use the manual command below on macOS.

## Manual equivalent

```bash
helm repo add vulnetix https://packages.vulnes.is/helm \
  --username "$VULNESIS_ORG_ID" --password "$VULNESIS_API_KEY" --pass-credentials
```

## Use and verify

```bash
helm repo update
helm search repo vulnetix
helm install demo vulnetix/<chart>
```

## What is checked

| Request | Handling |
|---|---|
| `index.yaml` at the top, or in a folder of the mirror such as `/helm/stable/index.yaml` | Filtered |
| A chart file ending in `.tgz` or `.tar.gz`, in any case, also with `;key=value` after it | Checked as a chart |
| A chart file without a version in its name | `404` |
| A path with a `.` or `..` part, or with `?`, `#`, `\` or an encoded NUL | `404` |

Extra slashes in a path are fine.

A chart file is `<name>-<version>.tgz`, and both parts can contain `-`. When more than one `-` is followed by a digit, as in `my-2-app-9.9.9.tgz`, every possible split of name and version is checked (`my-2-app` 9.9.9 and `my` 2-app-9.9.9). A block on any of them blocks the download with that block's status, such as `423` for malware or `403` for a deny entry.

Each version is checked with and without a leading `v`: an entry for `1.2.3` also covers `v1.2.3`.
