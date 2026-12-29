---
title: "1. Prepare"
nav: "1. Prepare"
description: "Get the private onprem-k3s repository and the registry key, and install the workstation tools."
order: 2
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@3934434"]
updated: "30 Dec 2026"
---
## Steps

1. Send your Vulnesis admin the GitHub handle of each administrator. They get fork rights to `Vulnesis/onprem-k3s`.
2. Ask for your organization's UUID and registry key. Keep the key in your secret manager.
3. Install on your workstation: `git`, `just`, `ssh`, `rsync`, `python3`, `jq`, `envsubst`, `openssl` and `wireguard-tools`. You also need an ed25519 SSH key.
4. Fork the repository into your organization, clone it, and keep the original as `upstream`:

```bash
git clone git@github.com:YOUR_ORG/onprem-k3s.git && cd onprem-k3s
git remote add upstream git@github.com:Vulnesis/onprem-k3s.git
just test
```

## Next

[2. Install NixOS](/onprem/install/2-host/)
