---
title: "4. Install the stack"
nav: "4. Install"
description: "Install the host from your Nix file, add the registry key, and check that everything started."
order: 5
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/nix/modules/stack.nix", "onprem-k3s/justfile"]
checked: ["onprem-k3s@3934434"]
updated: "30 Dec 2026"
---
## Steps

1. Install. This switches the host to your file and turns root SSH off.

```bash
just nixos-install root@HOST_ADDRESS
```

2. Add the registry key, saved in a file named `registry.token`:

```bash
printf 'REGISTRY_PASSWORD=%s\n' "$(cat registry.token)" | just secret-add
just secrets-sync && just up api organizations processors
```

3. Watch it start. The first start pulls every image.

```bash
just logs
```

## Check

```bash
just verify host && just verify s3
just db status
just k get pods -A
```

A pod in `ImagePullBackOff` means the registry UUID or key is wrong. Correct it and run `just secrets-sync`.

## Later changes

Edit the host file, or merge a new `upstream` release, then run `just nixos-switch`. To go back, run `sudo nixos-rebuild switch --rollback` on the host.

## Next

[5. Connect with WireGuard](/onprem/install/5-connect/)
