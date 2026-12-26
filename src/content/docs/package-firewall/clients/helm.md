---
title: Helm
description: Add the Package Firewall as a Helm chart repository, set the repository it fronts, and see how it filters or refuses index.yaml.
order: 22
sources: [cli/pkg/packagefirewall/config.go, package-firewall/internal/ecosystem/helm/helm.go, package-firewall/internal/ecosystem/helm/index.go, package-firewall/internal/handler/index_share.go, package-firewall/internal/handler/other_names.go, package-firewall/internal/ecosystem/ecosystem.go, cli/cmd/config.go]
checked: [cli@4c8c3b7, package-firewall@cd0bd39]
updated: "25 Dec 2026"
---

| | |
|---|---|
| Repository URL | `https://packages.vulnes.is/helm` |
| Ecosystem ID | `helm` |
| Plan | Add-on |
| Mode | filter: `index.yaml` is filtered; `.tgz` and `.tar.gz` chart files requested from the firewall are checked |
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
```

If you use Helm, run `vulnesis package-firewall helm` again to refresh the repository entry.

> [!CAREFUL] Other repositories are removed and macOS uses another path
> The written file holds only the `vulnetix` repository; your earlier repositories are in the backup. Helm on macOS reads `~/Library/Preferences/helm/repositories.yaml`, so the CLI's file is not seen there. Use the manual command below on macOS.

If you set Helm up with an earlier CLI version, run the setup again. It replaces the entry.

## Manual equivalent

```bash
helm repo add vulnetix https://packages.vulnes.is/helm \
  --username "$VULNESIS_ORG_ID" --password "$VULNESIS_API_KEY"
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

## Index filtering

Blocked chart versions, and versions inside the cooldown, are removed from `index.yaml`. In an index written the way `helm repo index` writes it, all other text stays exactly as the repository wrote it. An index of up to 2 MB in another form, such as JSON or YAML with aliases across versions, is read as a whole and written back as YAML with every other field kept.

An index the firewall cannot check is refused, never passed on unfiltered. The answer is `502` with `"error": "the list cannot be checked"`, the cause in `reason`, and the mirror's `host` and the index size in `bytes` under `details`:

| Cause | Remedy |
|---|---|
| The index is over 64 MB | Serve a smaller index |
| The index is over 2 MB and not written the way Helm writes it | Write it with `helm repo index`, or serve a smaller one |
| A field appears twice, a field name is written in a form clients read differently, aliases expand to too much text, or the text is not YAML | Write it with `helm repo index` |

When many large indexes are being checked at once, the answer is `503` with the same message and `Retry-After: 10`. Retry the request.

## Self-hosted settings

These environment variables of the package firewall set the limits above. Values are whole MB.

| Variable | Default | Meaning |
|---|---|---|
| `HELM_INDEX_MEMORY_MB` | `128` | Memory for all index requests together |
| `HELM_INDEX_MAX_MB` | `64` | Largest index |
| `HELM_INDEX_WHOLE_MAX_MB` | `2` | Largest index read as a whole. Reading one takes about 100 times its size in memory. |
